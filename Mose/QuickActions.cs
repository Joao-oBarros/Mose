using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Win32;
using Windows.Devices.Radios;
using Windows.Networking.Connectivity;
using Windows.Networking.NetworkOperators;
using Windows.System.Power;

namespace Mose;

/// <summary>
/// Mose: os atalhos do painel (no lugar das Configurações rápidas do Windows).
/// Cada atalho tem um "nível", conforme a pesquisa em reports/Substituir Configurações rápidas do Windows.md:
///  - alterna de verdade: Wi-Fi e Bluetooth (API de rádios), Legendas ao vivo, Lupa, Narrador (programas do
///    Windows), Teclas de aderência (SystemParametersInfo), Projetar (SetDisplayConfig);
///  - só lê o estado e abre as Configurações: Economia de energia, Compartilhamento por proximidade,
///    Filtros de cor, Áudio mono (não há caminho oficial para mudar sem administrador);
///  - só abre: Modo avião, Hotspot, Luz noturna; Transmitir abre a tela nativa (Win+K).
/// Tudo sem administrador e sem pacote. Os nomes internos do Windows ficam aqui e em TaskbarClick.cs.
/// </summary>
static class QuickActions
{
    static Radio? _wifi, _bt;
    static bool _radiosAsked;

    /// <summary>Um rádio mudou (pelo Mose ou por fora). Chamado fora da thread da interface.</summary>
    public static event Action? Changed;

    public static async Task InitRadiosAsync()
    {
        if (_radiosAsked) return;
        _radiosAsked = true;
        try
        {
            if (await Radio.RequestAccessAsync() != RadioAccessStatus.Allowed) return;
            foreach (var r in await Radio.GetRadiosAsync())
            {
                if (r.Kind == RadioKind.WiFi && _wifi == null) _wifi = r;
                else if (r.Kind == RadioKind.Bluetooth && _bt == null) _bt = r;
                else continue;
                r.StateChanged += (_, _) => Changed?.Invoke();
            }
            Changed?.Invoke();
        }
        catch (Exception ex) { Debug.WriteLine(ex); }
    }

    // ---------- leitura (uma vez por segundo com o painel aberto: tudo barato) ----------

    public static object Snapshot()
    {
        string? net = null;
        try
        {
            var p = NetworkInformation.GetInternetConnectionProfile();
            if (p != null && p.IsWlanConnectionProfile) net = p.ProfileName;   // nome do perfil (não pede localização)
        }
        catch { }

        string saver = "off";
        try { saver = PowerManager.EnergySaverStatus switch { EnergySaverStatus.On => "on", EnergySaverStatus.Disabled => "disabled", _ => "off" }; } catch { }

        int? pct = null; bool charging = false;
        try
        {
            if (PowerManager.BatteryStatus != BatteryStatus.NotPresent)
            {
                pct = PowerManager.RemainingChargePercent;
                charging = PowerManager.BatteryStatus == BatteryStatus.Charging || PowerManager.PowerSupplyStatus != PowerSupplyStatus.NotPresent;
            }
        }
        catch { }

        return new
        {
            type = "qs",
            wifi = _wifi == null ? null : new { on = _wifi.State == RadioState.On, net },
            bt = _bt == null ? null : new { on = _bt.State == RadioState.On },
            saver,
            battery = pct == null ? null : new { pct, charging },
            captions = Running("LiveCaptions"),
            magnifier = Running("Magnify"),
            narrator = Running("Narrator"),
            sticky = StickyKeys,
            colorFilter = RegInt(@"Software\Microsoft\ColorFiltering", "Active") == 1,
            mono = RegInt(@"Software\Microsoft\Multimedia\Audio", "AccessibilityMonoMixState") == 1,
            nearShare = RegInt(@"Software\Microsoft\Windows\CurrentVersion\CDP", "NearShareChannelUserAuthzPolicy"),
            project = ProjectMode(),
            plane = AirplaneMode(),
            hotspot = HotspotState(),
        };
    }

    static bool Running(string name)
    {
        var ps = Process.GetProcessesByName(name);
        bool any = ps.Length > 0;
        foreach (var p in ps) p.Dispose();
        return any;
    }

    static int RegInt(string key, string value)
    {
        try { using var k = Registry.CurrentUser.OpenSubKey(key); return k?.GetValue(value) is int i ? i : 0; }
        catch { return 0; }
    }

    // ---------- ações ----------

    /// <summary>Liga/desliga um atalho que alterna de verdade. Os outros abrem as Configurações (pela interface).</summary>
    public static async Task ToggleAsync(string id, bool on)
    {
        try
        {
            switch (id)
            {
                case "wifi": if (_wifi != null) await _wifi.SetStateAsync(on ? RadioState.On : RadioState.Off); break;
                case "bt": if (_bt != null) await _bt.SetStateAsync(on ? RadioState.On : RadioState.Off); break;
                case "captions": ToggleProgram("LiveCaptions", on); break;
                case "magnifier": ToggleProgram("Magnify", on); break;
                case "narrator":
                    if (on) ToggleProgram("Narrator", true);
                    else Keys(VK_LWIN, VK_CONTROL, VK_RETURN);   // o próprio atalho do Narrador desliga com calma
                    break;
                case "sticky": StickyKeys = on; break;
                case "plane": SetAirplaneMode(on); break;
                case "hotspot": await SetHotspotAsync(on); break;
                case "near": await SetNearShareAsync(on ? _lastNear : 0); break;
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex); }
        Changed?.Invoke();
    }

    static void ToggleProgram(string name, bool on)
    {
        if (on)
        {
            if (Running(name)) return;
            var exe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), name + ".exe");
            Process.Start(new ProcessStartInfo(exe) { UseShellExecute = true })?.Dispose();
        }
        else
        {
            foreach (var p in Process.GetProcessesByName(name))
                using (p) { try { if (!p.CloseMainWindow()) p.Kill(); } catch { } }
        }
    }

    /// <summary>Abre uma página das Configurações (ms-settings:...) ou outro endereço do Windows.</summary>
    public static void Open(string uri)
    {
        if (!uri.StartsWith("ms-settings:", StringComparison.OrdinalIgnoreCase)) return;   // só páginas do Windows
        try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true })?.Dispose(); } catch { }
    }

    /// <summary>Transmitir: não há API para espelhar a tela; abre a tela nativa de conexão (Win+K).</summary>
    public static void Cast() => Keys(VK_LWIN, 0x4B);

    // ---------- Modo avião (não documentado: Radio Management API do Windows, a mesma do botão nativo) ----------
    // IRadioManager (RadioMgr / serviço RmSvc). GetSystemRadioState devolve "rádios do sistema ligados":
    // 1 = modo avião DESLIGADO (conferido nesta máquina em 24/11/2026). Se falhar, o atalho abre as Configurações.

    static bool? AirplaneMode()
    {
        try
        {
            var rm = (IRadioManager)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_RadioManagementAPI)!)!;
            try { return rm.GetSystemRadioState(out int enabled, out _, out _) == 0 ? enabled == 0 : null; }
            finally { Marshal.ReleaseComObject(rm); }
        }
        catch { return null; }
    }

    static void SetAirplaneMode(bool on)
    {
        var rm = (IRadioManager)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_RadioManagementAPI)!)!;
        try { Marshal.ThrowExceptionForHR(rm.SetSystemRadioState(on ? 0 : 1)); }
        finally { Marshal.ReleaseComObject(rm); }
    }

    static readonly Guid CLSID_RadioManagementAPI = new("581333F6-28DB-41BE-BC7A-FF201F12F3F6");

    [ComImport, Guid("DB3AFBFB-08E6-46C6-AA70-BF9A34C30AB7"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IRadioManager
    {
        [PreserveSig] int IsRMSupported(out uint supported);
        [PreserveSig] int GetUIRadioInstances(out IntPtr instances);
        [PreserveSig] int GetSystemRadioState(out int enabled, out int policyEnabled, out int changeReason);
        [PreserveSig] int SetSystemRadioState(int enabled);
        [PreserveSig] int Refresh();
        [PreserveSig] int OnHardwareSliderChange(int a, int b);
    }

    // ---------- Hotspot móvel (oficial: NetworkOperatorTetheringManager; ligar/desligar testado sem admin) ----------

    static NetworkOperatorTetheringManager? Tethering()
    {
        var p = NetworkInformation.GetInternetConnectionProfile();
        if (p == null || NetworkOperatorTetheringManager.GetTetheringCapabilityFromConnectionProfile(p) != TetheringCapability.Enabled) return null;
        return NetworkOperatorTetheringManager.CreateFromConnectionProfile(p);
    }

    static object? HotspotState()
    {
        try
        {
            var m = Tethering();
            if (m == null) return null;   // sem internet para compartilhar (ou o adaptador não deixa)
            var st = m.TetheringOperationalState;
            return new { on = st == TetheringOperationalState.On, busy = st == TetheringOperationalState.InTransition, clients = (int)m.ClientCount, name = m.GetCurrentAccessPointConfiguration().Ssid };
        }
        catch { return null; }
    }

    static async Task SetHotspotAsync(bool on)
    {
        var m = Tethering();
        if (m == null) return;
        var r = on ? await m.StartTetheringAsync() : await m.StopTetheringAsync();
        if (r.Status != TetheringOperationStatus.Success) Debug.WriteLine("hotspot: " + r.Status + " " + r.AdditionalErrorMessage);
    }

    // ---------- Compartilhar por perto (NearShare.cs, por processo auxiliar) ----------

    static int _lastNear = 1;   // o atalho liga no último nível usado (começa em "meus aparelhos")

    public static async Task SetNearShareAsync(int mode)
    {
        if (mode > 0) _lastNear = mode;
        if (!await NearShare.SetModeAsync(mode)) Open("ms-settings:crossdevice");   // não deu: a tela do Windows
        Changed?.Invoke();
    }

    // ---------- Teclas de aderência (oficial) ----------

    static bool StickyKeys
    {
        get
        {
            var s = new STICKYKEYS { cbSize = (uint)Marshal.SizeOf<STICKYKEYS>() };
            return SystemParametersInfo(SPI_GETSTICKYKEYS, s.cbSize, ref s, 0) && (s.dwFlags & SKF_STICKYKEYSON) != 0;
        }
        set
        {
            var s = new STICKYKEYS { cbSize = (uint)Marshal.SizeOf<STICKYKEYS>() };
            if (!SystemParametersInfo(SPI_GETSTICKYKEYS, s.cbSize, ref s, 0)) return;
            s.dwFlags = value ? s.dwFlags | SKF_STICKYKEYSON : s.dwFlags & ~SKF_STICKYKEYSON;
            SystemParametersInfo(SPI_SETSTICKYKEYS, s.cbSize, ref s, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE);
        }
    }

    // ---------- Projetar (oficial: SetDisplayConfig) ----------

    /// <summary>"pc" | "clone" | "extend" | "external" | null (não deu para ler)</summary>
    static string? ProjectMode()
    {
        try
        {
            if (GetDisplayConfigBufferSizes(QDC_DATABASE_CURRENT, out uint np, out uint nm) != 0) return null;
            var paths = new byte[Math.Max(1, np) * 72];
            var modes = new byte[Math.Max(1, nm) * 64];
            if (QueryDisplayConfig(QDC_DATABASE_CURRENT, ref np, paths, ref nm, modes, out uint topo) != 0) return null;
            return topo switch { 1 => "pc", 2 => "clone", 4 => "extend", 8 => "external", _ => null };
        }
        catch { return null; }
    }

    public static void Project(string mode)
    {
        uint topo = mode switch { "pc" => 1u, "clone" => 2u, "extend" => 4u, "external" => 8u, _ => 0u };
        if (topo == 0) return;
        try { SetDisplayConfig(0, IntPtr.Zero, 0, IntPtr.Zero, SDC_APPLY | topo); } catch { }
    }

    // ---------- teclado (atalhos do próprio Windows) ----------

    static void Keys(params ushort[] vks)
    {
        var list = new INPUT[vks.Length * 2];
        for (int i = 0; i < vks.Length; i++)
        {
            list[i].type = 1; list[i].ki.wVk = vks[i];
            list[vks.Length * 2 - 1 - i].type = 1; list[vks.Length * 2 - 1 - i].ki.wVk = vks[i]; list[vks.Length * 2 - 1 - i].ki.dwFlags = KEYEVENTF_KEYUP;
        }
        SendInput((uint)list.Length, list, Marshal.SizeOf<INPUT>());
    }

    // ---------- Win32 ----------
    const ushort VK_LWIN = 0x5B, VK_CONTROL = 0x11, VK_RETURN = 0x0D;
    const uint KEYEVENTF_KEYUP = 0x2;
    const uint SPI_GETSTICKYKEYS = 0x003A, SPI_SETSTICKYKEYS = 0x003B, SKF_STICKYKEYSON = 0x1, SPIF_UPDATEINIFILE = 0x1, SPIF_SENDCHANGE = 0x2;
    const uint QDC_DATABASE_CURRENT = 0x4, SDC_APPLY = 0x80;

    [StructLayout(LayoutKind.Sequential)] struct STICKYKEYS { public uint cbSize, dwFlags; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit, Size = 40)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KEYBDINPUT ki; }

    [DllImport("user32.dll", SetLastError = true)] static extern bool SystemParametersInfo(uint action, uint param, ref STICKYKEYS v, uint winIni);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
    [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint flags, out uint paths, out uint modes);
    [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint flags, ref uint np, byte[] paths, ref uint nm, byte[] modes, out uint topology);
    [DllImport("user32.dll")] static extern int SetDisplayConfig(uint np, IntPtr paths, uint nm, IntPtr modes, uint flags);
}
