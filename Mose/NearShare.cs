using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace Mose;

/// <summary>
/// Mose: Compartilhar por perto (Desligado / Meus aparelhos / Todos por perto).
///
/// Gravar o registro (CDP\NearShareChannelUserAuthzPolicy) NÃO vale na hora (testado em 24/11/2026). O que vale
/// é a mesma peça que o app Configurações usa: SettingsHandlers_SharedExperiences_Rome.dll, função GetSetting,
/// ajustes "SystemSettings_SharedExperiences_NearShareEnabled" (liga/desliga) e "..._NearShareAuthzLevel2"
/// (1 = desligado, 2 = meus aparelhos, 3 = todos; descoberto testando). Não é documentada e, se algo der errado, ela derruba o processo inteiro
/// (fail-fast no ucrtbase). Por isso roda sempre num processo à parte ("Mose.exe --nearshare ..."): se cair,
/// o Mose continua de pé e o atalho abre as Configurações. Regra descoberta no teste: ler o NearShareEnabled
/// ANTES do AuthzLevel2 (chamar o AuthzLevel2 primeiro derruba o processo).
/// O estado mostrado vem do registro (0 desligado, 1 meus aparelhos, 2 todos), que o Windows atualiza.
/// </summary>
static class NearShare
{
    const string Dll = @"SettingsHandlers_SharedExperiences_Rome.dll";
    const string IdEnabled = "SystemSettings_SharedExperiences_NearShareEnabled";
    const string IdLevel = "SystemSettings_SharedExperiences_NearShareAuthzLevel2";

    /// <summary>0 desligado, 1 meus aparelhos, 2 todos por perto (lido do registro).</summary>
    public static int Mode()
    {
        try
        {
            using var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\CDP");
            return k?.GetValue("NearShareChannelUserAuthzPolicy") is int i ? i : 0;
        }
        catch { return 0; }
    }

    /// <summary>Muda pelo processo auxiliar. true = deu certo.</summary>
    public static async Task<bool> SetModeAsync(int mode)
    {
        try
        {
            var psi = new ProcessStartInfo(Environment.ProcessPath!, "--nearshare " + Math.Clamp(mode, 0, 2))
            {
                UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true,
            };
            using var p = Process.Start(psi)!;
            var output = p.StandardOutput.ReadToEndAsync();
            var exited = p.WaitForExitAsync();
            if (await Task.WhenAny(exited, Task.Delay(8000)) != exited) { try { p.Kill(); } catch { } return false; }
            return p.ExitCode == 0 && (await output).Contains("ok");
        }
        catch (Exception ex) { Debug.WriteLine(ex); return false; }
    }

    /// <summary>Roda dentro do processo auxiliar (Program.Main com "--nearshare N"). Código de saída 0 = ok.</summary>
    public static unsafe int RunHelper(int mode)
    {
        try
        {
            var lib = NativeLibrary.Load(System.IO.Path.Combine(Environment.SystemDirectory, Dll));
            var getSetting = (delegate* unmanaged[Stdcall]<IntPtr, IntPtr*, int>)NativeLibrary.GetExport(lib, "GetSetting");

            ISettingItem Get(string id)
            {
                IntPtr p;
                int hr = getSetting(HString(id), &p);
                Marshal.ThrowExceptionForHR(hr);
                return (ISettingItem)Marshal.GetObjectForIUnknown(p);
            }
            void Set(ISettingItem item, object value)
            {
                var pv = value is bool b ? Windows.Foundation.PropertyValue.CreateBoolean(b) : Windows.Foundation.PropertyValue.CreateUInt32((uint)value);
                var abi = WinRT.MarshalInspectable<object>.FromManaged(pv);
                Marshal.ThrowExceptionForHR(item.SetValue(HString("Value"), abi));
            }

            var enabled = Get(IdEnabled);               // sempre primeiro (ver acima)
            enabled.GetValue(HString("Value"), out _);
            if (mode == 0) { Set(enabled, false); Console.WriteLine("ok"); return 0; }
            Set(enabled, true);
            var level = Get(IdLevel);
            level.GetValue(HString("Value"), out _);
            Set(level, (uint)(mode + 1));   // no AuthzLevel2: 1 = desligado, 2 = meus aparelhos, 3 = todos (0 não é aceito)
            Console.WriteLine("ok");
            return 0;
        }
        catch (Exception ex) { Console.WriteLine("erro " + ex.Message); return 1; }
    }

    static IntPtr HString(string s) { WindowsCreateString(s, s.Length, out var h); return h; }
    [DllImport("combase.dll", CharSet = CharSet.Unicode)] static extern int WindowsCreateString(string s, int len, out IntPtr h);

    // Interface interna do app Configurações (ISettingItem). Só a ordem dos métodos importa.
    [ComImport, Guid("40C037CC-D8BF-489E-8697-D66BAA3221BF"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISettingItem
    {
        [PreserveSig] int GetIids(out uint n, out IntPtr iids);          // IInspectable
        [PreserveSig] int GetRuntimeClassName(out IntPtr name);
        [PreserveSig] int GetTrustLevel(out int level);
        [PreserveSig] int get_Id(out IntPtr id);
        [PreserveSig] int get_SettingType(out int type);
        [PreserveSig] int get_IsSetByGroupPolicy(out byte v);
        [PreserveSig] int get_IsEnabled(out byte v);
        [PreserveSig] int get_IsApplicable(out byte v);
        [PreserveSig] int get_Description(out IntPtr d);
        [PreserveSig] int get_IsUpdating(out byte v);
        [PreserveSig] int GetValue(IntPtr name, out IntPtr value);
        [PreserveSig] int SetValue(IntPtr name, IntPtr value);
    }
}
