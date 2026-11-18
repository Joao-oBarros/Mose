using System;
using System.Text.Json;
using System.Windows.Forms;
using Timer = System.Windows.Forms.Timer;

namespace Mose;

/// <summary>
/// Mose: vigia das animações com código ("Meus temas" com JavaScript/GSAP).
/// A animação roda numa janelinha isolada (shared.js → codeScene), que já se desliga sozinha se travar ou pesar.
/// Este vigia cobre o caso em que a página inteira congela (a janelinha às vezes roda no mesmo processo da ilha):
/// enquanto a cena está ligada, a página manda "codeAlive" a cada 2 s; se passar de 7 s sem sinal, a página é
/// recarregada e a animação com código fica desligada até o Mose ser aberto de novo.
/// Também decide se a animação com código pode rodar agora (opção ligada, sem bloqueio, fora da bateria e do modo leve).
/// </summary>
sealed class CodeGuard
{
    /// <summary>Motivo do bloqueio nesta sessão ("travou", "pesada", "pagina") ou null.</summary>
    public static string? BlockedReason { get; private set; }
    public static event Action? Changed;

    public static bool Allowed
    {
        get
        {
            var s = AppSettings.Current;
            return s.AllowCodeThemes && BlockedReason == null && !s.LightMode
                && SystemInformation.PowerStatus.PowerLineStatus != PowerLineStatus.Offline;
        }
    }

    static void Block(string reason)
    {
        if (BlockedReason != null) return;
        BlockedReason = reason;
        DevLog.Write("animação com código desligada: " + reason);
        Changed?.Invoke();
        // A outra janela (ilha ou mixer) também para, e a página Temas mostra o motivo
        IslandForm.ApplyStyle();
        MixerForm.SkinChanged();
        SettingsForm.IslandMoved();
    }

    /// <summary>Deixa tentar de novo (ex.: a pessoa religou a opção).</summary>
    public static void Reset() { BlockedReason = null; }

    readonly Timer _timer = new() { Interval = 1000 };
    readonly Action _reload;
    bool _on;
    DateTime _last;

    public CodeGuard(Action reloadPage)
    {
        _reload = reloadPage;
        _timer.Tick += (_, _) =>
        {
            if (!_on || (DateTime.UtcNow - _last).TotalSeconds < 7) return;
            _on = false;
            _timer.Stop();
            Block("pagina");
            try { _reload(); } catch { }
        };
    }

    /// <summary>Mensagens da página sobre a cena. Devolve true se era uma delas.</summary>
    public bool Handle(string? type, JsonElement root)
    {
        switch (type)
        {
            case "codeScene":
                _on = root.TryGetProperty("on", out var on) && on.GetBoolean();
                _last = DateTime.UtcNow;
                if (_on) _timer.Start(); else _timer.Stop();
                return true;
            case "codeAlive":
                _last = DateTime.UtcNow;
                return true;
            case "codeKilled":
                _on = false;
                _timer.Stop();
                Block(root.TryGetProperty("reason", out var r) && r.GetString() is "travou" or "pesada" ? r.GetString()! : "travou");
                return true;
        }
        return false;
    }

    /// <summary>A janela fechou ou recarregou: para de vigiar.</summary>
    public void Stop() { _on = false; _timer.Stop(); }
}
