using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading.Tasks;
using Windows.Devices.WiFi;
using Windows.Networking.Connectivity;
using Windows.Security.Credentials;

namespace Mose;

/// <summary>
/// Mose: subpainel de Wi-Fi (lista de redes, conectar com senha, desconectar), pela API oficial
/// Windows.Devices.WiFi. Desde o Windows 11 24H2, listar redes exige que a pessoa deixe o app usar a
/// localização: o Windows pergunta uma vez (WiFiAdapter.RequestAccessAsync) e, se negar, o Mose mostra
/// o caminho para Privacidade → Localização. Nada exige administrador.
/// A senha só passa pela memória até o PasswordCredential do Windows: não é guardada nem registrada.
/// </summary>
static class WifiPanel
{
    static WiFiAdapter? _adapter;
    static WiFiNetworkReport? _report;
    static bool _busy;

    public sealed record Net(string Ssid, int Bars, bool Secure, bool Connected);

    /// <summary>"ok" | "denied" (sem permissão de localização) | "noadapter" | "error"</summary>
    public static async Task<(string State, List<Net> Networks)> ScanAsync()
    {
        try
        {
            // Regra do sistema desligando a localização (programas de "privacidade" costumam ligar): a tela de
            // Configurações fica cinza ("gerenciada pela organização"), então não adianta mandar a pessoa para lá.
            if (LocationBlockedByPolicy()) return ("blocked", new());
            var access = await WiFiAdapter.RequestAccessAsync();
            if (access != WiFiAccessStatus.Allowed) return ("denied", new());
            if (_adapter == null)
            {
                var all = await WiFiAdapter.FindAllAdaptersAsync();
                _adapter = all.FirstOrDefault();
                if (_adapter == null) return ("noadapter", new());
            }
            if (!_busy)
            {
                _busy = true;
                try { await _adapter.ScanAsync(); } finally { _busy = false; }
            }
            _report = _adapter.NetworkReport;
            string? connected = await ConnectedSsidAsync();
            var list = _report.AvailableNetworks
                .Where(n => !string.IsNullOrWhiteSpace(n.Ssid))
                .GroupBy(n => n.Ssid)
                .Select(g => g.OrderByDescending(n => n.NetworkRssiInDecibelMilliwatts).First())
                .Select(n => new Net(n.Ssid, n.SignalBars, IsSecure(n), n.Ssid == connected))
                .OrderByDescending(n => n.Connected).ThenByDescending(n => n.Bars).ThenBy(n => n.Ssid, StringComparer.CurrentCultureIgnoreCase)
                .ToList();
            return ("ok", list);
        }
        catch (UnauthorizedAccessException) { return ("denied", new()); }
        catch (Exception ex) { Debug.WriteLine(ex); return ("error", new()); }
    }

    static bool LocationBlockedByPolicy()
    {
        try
        {
            using var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors");
            return k?.GetValue("DisableLocation") is int v && v == 1;
        }
        catch { return false; }
    }

    static bool IsSecure(WiFiAvailableNetwork n)
    {
        var a = n.SecuritySettings.NetworkAuthenticationType;
        return a != Windows.Networking.Connectivity.NetworkAuthenticationType.Open80211
            && a != Windows.Networking.Connectivity.NetworkAuthenticationType.None;
    }

    static async Task<string?> ConnectedSsidAsync()
    {
        try
        {
            if (_adapter == null) return null;
            var p = await _adapter.NetworkAdapter.GetConnectedProfileAsync();
            if (p == null || !p.IsWlanConnectionProfile) return null;
            return p.WlanConnectionProfileDetails.GetConnectedSsid();
        }
        catch { return null; }
    }

    /// <summary>"connected" | "needPassword" | "badPassword" | "failed"</summary>
    public static async Task<string> ConnectAsync(string ssid, string? password, bool auto)
    {
        try
        {
            if (_adapter == null || _report == null) return "failed";
            var net = _report.AvailableNetworks.Where(n => n.Ssid == ssid).OrderByDescending(n => n.NetworkRssiInDecibelMilliwatts).FirstOrDefault();
            if (net == null) return "failed";
            var kind = auto ? WiFiReconnectionKind.Automatic : WiFiReconnectionKind.Manual;
            WiFiConnectionResult r;
            if (string.IsNullOrEmpty(password)) r = await _adapter.ConnectAsync(net, kind);   // usa o perfil salvo, se houver
            else r = await _adapter.ConnectAsync(net, kind, new PasswordCredential { Password = password });
            switch (r.ConnectionStatus)
            {
                case WiFiConnectionStatus.Success: return "connected";
                case WiFiConnectionStatus.InvalidCredential:
                    return string.IsNullOrEmpty(password) ? "needPassword" : "badPassword";
                default:
                    // rede com senha e sem perfil salvo: o Windows nem sempre diz "senha inválida"
                    return string.IsNullOrEmpty(password) && IsSecure(net) ? "needPassword" : "failed";
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex); return "failed"; }
    }

    public static void Disconnect()
    {
        try { _adapter?.Disconnect(); } catch { }
    }
}
