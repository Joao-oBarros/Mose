using System;
using System.Linq;
using System.Management;
using System.Threading;
using System.Threading.Tasks;

namespace Mose;

/// <summary>
/// Mose: brilho da tela embutida (notebook), pelo WMI do Windows (WmiMonitorBrightness), o mesmo que o
/// slider "Brilho" das Configurações rápidas usa. Monitores externos não respondem a isso: aí o slider some.
/// </summary>
static class Brightness
{
    static int _pending = -1;
    static int _busy;

    /// <summary>Brilho atual (0 a 100) ou null quando a tela não deixa mudar.</summary>
    public static int? Get()
    {
        try
        {
            using var s = new ManagementObjectSearcher(@"root\WMI", "SELECT CurrentBrightness FROM WmiMonitorBrightness WHERE Active=TRUE");
            foreach (ManagementObject o in s.Get())
                using (o) return Convert.ToInt32(o["CurrentBrightness"]);
        }
        catch { }
        return null;
    }

    /// <summary>Muda o brilho. Arrastar o slider manda muitos valores: só o último vale, sem fila.</summary>
    public static void Set(int value)
    {
        Interlocked.Exchange(ref _pending, Math.Clamp(value, 0, 100));
        if (Interlocked.Exchange(ref _busy, 1) == 1) return;
        Task.Run(() =>
        {
            try
            {
                int v;
                while ((v = Interlocked.Exchange(ref _pending, -1)) >= 0)
                {
                    using var s = new ManagementObjectSearcher(@"root\WMI", "SELECT * FROM WmiMonitorBrightnessMethods WHERE Active=TRUE");
                    foreach (ManagementObject o in s.Get().Cast<ManagementObject>())
                        using (o) o.InvokeMethod("WmiSetBrightness", new object[] { (uint)1, (byte)v });
                }
            }
            catch { }
            finally { Interlocked.Exchange(ref _busy, 0); }
            if (Volatile.Read(ref _pending) >= 0) Set(Volatile.Read(ref _pending));   // chegou outro valor no fim
        });
    }
}
