using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using NAudio.CoreAudioApi;
using Windows.Devices.Bluetooth;
using Windows.Devices.Enumeration;

namespace Mose;

/// <summary>
/// Mose: subpainel de Bluetooth. Lista os aparelhos pareados (API oficial Windows.Devices.Enumeration), com
/// a bateria que o Windows guarda (propriedade {104EA319-...} 2, não documentada, lida no nó do aparelho
/// pelo ContainerId) e "Conectar/Desconectar" para fones e caixas de som.
///
/// Conectar fone não tem API pública: o caminho é o mesmo do ToothTray (github.com/m2jean/ToothTray).
/// Pela Core Audio, vai da saída de som do fone até o filtro KS do driver de áudio Bluetooth e manda
/// KSPROPERTY_ONESHOT_RECONNECT / _DISCONNECT (conjunto KSPROPSETID_BtAudio, documentado para drivers).
/// O fone é achado pelo ContainerId, que é o mesmo na saída de som e no aparelho Bluetooth.
/// Nada exige administrador. Mouse e teclado não têm "conectar": voltam sozinhos.
/// </summary>
static class BluetoothPanel
{
    const string BatteryKey = "{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2";
    static readonly NAudio.CoreAudioApi.PropertyKey ContainerKey = new(new Guid("8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c"), 2);

    public sealed record Dev(string Id, string Name, string Kind, bool Connected, int? Battery, bool CanConnect);

    public static async Task<List<Dev>> ListAsync()
    {
        var result = new List<Dev>();
        var audioContainers = AudioContainers();
        string[] props = { "System.Devices.Aep.ContainerId", "System.Devices.Aep.IsConnected" };

        // Clássico (fones, caixas, celulares)
        foreach (var d in await DeviceInformation.FindAllAsync(BluetoothDevice.GetDeviceSelectorFromPairingState(true), props))
        {
            string kind = "other"; bool connected = Prop(d, "System.Devices.Aep.IsConnected") is true;
            try
            {
                using var b = await BluetoothDevice.FromIdAsync(d.Id);
                if (b != null)
                {
                    connected = b.ConnectionStatus == BluetoothConnectionStatus.Connected;
                    kind = b.ClassOfDevice.MajorClass switch
                    {
                        BluetoothMajorClass.AudioVideo => "audio",
                        BluetoothMajorClass.Peripheral => "input",
                        BluetoothMajorClass.Phone => "phone",
                        BluetoothMajorClass.Computer => "computer",
                        _ => "other",
                    };
                }
            }
            catch { }
            string? container = Prop(d, "System.Devices.Aep.ContainerId")?.ToString();
            bool canConnect = container != null && audioContainers.Contains(container);
            if (canConnect) kind = "audio";
            int? battery = connected && container != null ? await BatteryAsync(container) : null;
            result.Add(new Dev(d.Id, d.Name, kind, connected, battery, canConnect));
        }

        // Bluetooth LE (mouses, teclados, canetas). Entradas "fantasma" de apps de fone (sem tipo e desconectadas) ficam de fora.
        foreach (var d in await DeviceInformation.FindAllAsync(BluetoothLEDevice.GetDeviceSelectorFromPairingState(true), props))
        {
            if (result.Any(r => r.Name == d.Name)) continue;   // fone com as duas formas: fica a clássica
            try
            {
                using var b = await BluetoothLEDevice.FromIdAsync(d.Id);
                if (b == null) continue;
                bool connected = b.ConnectionStatus == BluetoothConnectionStatus.Connected;
                ushort cat = b.Appearance.Category;
                if (cat == 0 && !connected) continue;
                string kind = cat switch { 0x0F => "input", 0x03 => "audio", 0x01 => "phone", _ => cat == 0 ? "other" : "input" };
                string? container = Prop(d, "System.Devices.Aep.ContainerId")?.ToString();
                int? battery = connected && container != null ? await BatteryAsync(container) : null;
                result.Add(new Dev(d.Id, d.Name, kind, connected, battery, false));
            }
            catch { }
        }
        return result.OrderByDescending(r => r.Connected).ThenBy(r => r.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    static object? Prop(DeviceInformation d, string key) => d.Properties.TryGetValue(key, out var v) ? v : null;

    static async Task<int?> BatteryAsync(string container)
    {
        try
        {
            var nodes = await DeviceInformation.FindAllAsync($"System.Devices.ContainerId:=\"{{{container}}}\"",
                new[] { BatteryKey }, DeviceInformationKind.Device);
            foreach (var n in nodes)
                if (n.Properties.TryGetValue(BatteryKey, out var v) && v != null) return Convert.ToInt32(v);
        }
        catch { }
        return null;
    }

    /// <summary>ContainerIds das saídas/entradas de som (inclusive desconectadas) e o id de cada uma.</summary>
    static HashSet<string> AudioContainers() => new(AudioEndpointsByContainer().Keys);

    static Dictionary<string, List<string>> AudioEndpointsByContainer()
    {
        var map = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        try
        {
            using var en = new MMDeviceEnumerator();
            foreach (var dev in en.EnumerateAudioEndPoints(DataFlow.All, DeviceState.Active | DeviceState.Unplugged))
            {
                try
                {
                    if (!dev.Properties.Contains(ContainerKey)) continue;
                    string c = dev.Properties[ContainerKey].Value?.ToString() ?? "";
                    if (c.Length == 0 || c.StartsWith("00000000", StringComparison.Ordinal)) continue;
                    c = c.Trim('{', '}');
                    if (!map.TryGetValue(c, out var l)) map[c] = l = new();
                    l.Add(dev.ID);
                }
                finally { dev.Dispose(); }
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex); }
        return map;
    }

    /// <summary>Conecta ou desconecta um fone/caixa. true = o driver aceitou o pedido (a conexão leva uns segundos).</summary>
    public static async Task<bool> SetConnectedAsync(string deviceId, bool connect)
    {
        try
        {
            var d = await DeviceInformation.CreateFromIdAsync(deviceId, new[] { "System.Devices.Aep.ContainerId" });
            string? container = Prop(d, "System.Devices.Aep.ContainerId")?.ToString();
            if (container == null) return false;
            if (!AudioEndpointsByContainer().TryGetValue(container, out var endpoints)) return false;
            return await Task.Run(() =>
            {
                var done = new HashSet<string>();
                foreach (var ep in endpoints)
                    if (OneShot(ep, connect ? KSPROPERTY_ONESHOT_RECONNECT : KSPROPERTY_ONESHOT_DISCONNECT, done)) return true;
                return false;
            });
        }
        catch (Exception ex) { Debug.WriteLine(ex); return false; }
    }

    // saída de som → topologia → conector → filtro KS do driver Bluetooth → IKsControl
    static bool OneShot(string endpointId, uint propId, HashSet<string> done)
    {
        object? enumObj = null, devObj = null, topoObj = null, conn = null, other = null, ks = null;
        try
        {
            enumObj = Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"))!);
            var enumerator = (IMMDeviceEnumerator)enumObj!;
            if (enumerator.GetDevice(endpointId, out var device) != 0 || device == null) return false;
            devObj = device;
            var iidTopo = typeof(IDeviceTopology).GUID;
            if (device.Activate(ref iidTopo, CLSCTX_ALL, IntPtr.Zero, out topoObj) != 0) return false;
            var topo = (IDeviceTopology)topoObj;
            if (topo.GetConnector(0, out var c) != 0 || c == null) return false;
            conn = c;
            if (c.GetConnectedTo(out var o) != 0 || o == null) return false;
            other = o;
            var part = (IPart)o;
            if (part.GetTopologyObject(out var filterTopo) == 0 && filterTopo != null)
            {
                filterTopo.GetDeviceId(out var filterId);
                Marshal.ReleaseComObject(filterTopo);
                if (filterId != null && !done.Add(filterId)) return false;   // esse filtro já recebeu o pedido
            }
            var iidKs = typeof(IKsControl).GUID;
            if (part.Activate(CLSCTX_INPROC_SERVER, ref iidKs, out ks) != 0 || ks == null) return false;
            var prop = new KSPROPERTY { Set = KSPROPSETID_BtAudio, Id = propId, Flags = KSPROPERTY_TYPE_GET };
            int hr = ((IKsControl)ks).KsProperty(ref prop, (uint)Marshal.SizeOf<KSPROPERTY>(), IntPtr.Zero, 0, out _);
            return hr >= 0;
        }
        catch (Exception ex) { Debug.WriteLine(ex); return false; }
        finally
        {
            foreach (var x in new[] { ks, other, conn, topoObj, devObj, enumObj })
                if (x != null && Marshal.IsComObject(x)) Marshal.ReleaseComObject(x);
        }
    }

    // ---------- interop (Core Audio: Device Topology; Kernel Streaming) ----------
    const uint CLSCTX_INPROC_SERVER = 0x1, CLSCTX_ALL = 0x17;
    const uint KSPROPERTY_ONESHOT_RECONNECT = 0, KSPROPERTY_ONESHOT_DISCONNECT = 1, KSPROPERTY_TYPE_GET = 0x1;
    static readonly Guid KSPROPSETID_BtAudio = new("7FA06C40-B8F6-4C7E-8556-E8C33A12E54D");

    [StructLayout(LayoutKind.Sequential)] struct KSPROPERTY { public Guid Set; public uint Id; public uint Flags; }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int flow, uint mask, out IntPtr devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IntPtr device);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
        [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr client);
        [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr client);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, uint clsctx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
        [PreserveSig] int OpenPropertyStore(uint access, out IntPtr store);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetState(out uint state);
    }

    [ComImport, Guid("2A07407E-6497-4A18-9787-32F79BD0D98F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDeviceTopology
    {
        [PreserveSig] int GetConnectorCount(out uint count);
        [PreserveSig] int GetConnector(uint index, out IConnector connector);
        [PreserveSig] int GetSubunitCount(out uint count);
        [PreserveSig] int GetSubunit(uint index, out IntPtr subunit);
        [PreserveSig] int GetPartById(uint id, out IntPtr part);
        [PreserveSig] int GetDeviceId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetSignalPath(IntPtr from, IntPtr to, bool rejectMixedPaths, out IntPtr parts);
    }

    [ComImport, Guid("9c2c4058-23f5-41de-877a-df3af236a09e"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IConnector
    {
        [PreserveSig] int GetConnectorType(out int type);
        [PreserveSig] int GetDataFlow(out int flow);
        [PreserveSig] int ConnectTo(IConnector other);
        [PreserveSig] int Disconnect();
        [PreserveSig] int IsConnected(out bool connected);
        [PreserveSig] int GetConnectedTo(out IConnector other);
        [PreserveSig] int GetConnectorIdConnectedTo([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetDeviceIdConnectedTo([MarshalAs(UnmanagedType.LPWStr)] out string id);
    }

    [ComImport, Guid("AE2DE0E4-5BCA-4F2D-AA46-5D13F8FDB3A9"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPart
    {
        [PreserveSig] int GetName([MarshalAs(UnmanagedType.LPWStr)] out string name);
        [PreserveSig] int GetLocalId(out uint id);
        [PreserveSig] int GetGlobalId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetPartType(out int type);
        [PreserveSig] int GetSubType(out Guid subtype);
        [PreserveSig] int GetControlInterfaceCount(out uint count);
        [PreserveSig] int GetControlInterface(uint index, out IntPtr iface);
        [PreserveSig] int EnumPartsIncoming(out IntPtr parts);
        [PreserveSig] int EnumPartsOutgoing(out IntPtr parts);
        [PreserveSig] int GetTopologyObject(out IDeviceTopology topology);
        [PreserveSig] int Activate(uint clsctx, ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
        [PreserveSig] int RegisterControlChangeCallback(ref Guid iid, IntPtr notify);
        [PreserveSig] int UnregisterControlChangeCallback(IntPtr notify);
    }

    [ComImport, Guid("28F54685-06FD-11D2-B27A-00A0C9223196"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IKsControl
    {
        [PreserveSig] int KsProperty(ref KSPROPERTY property, uint propertyLength, IntPtr data, uint dataLength, out uint bytesReturned);
        [PreserveSig] int KsMethod(IntPtr method, uint methodLength, IntPtr data, uint dataLength, out uint bytesReturned);
        [PreserveSig] int KsEvent(IntPtr evt, uint eventLength, IntPtr data, uint dataLength, out uint bytesReturned);
    }
}
