using System;
using System.Linq;
using System.Threading;
using System.Windows.Forms;

namespace Mose;

static class Program
{
    /// <summary>Mose.exe --dev : habilita F12 (DevTools), abre o mixer ao iniciar e não fecha ao perder o foco.</summary>
    internal static bool DevMode { get; private set; }

    /// <summary>Mose.exe --test-greet : o mascote da ilha dá oi ao iniciar, como se o PC tivesse acabado de ligar.</summary>
    internal static bool TestGreeting { get; private set; }

    /// <summary>Mose.exe --settings=ai : abre as configurações nessa seção ao iniciar (null = não abre).</summary>
    internal static string? OpenSettingsPage { get; private set; }

    /// <summary>Sinal que uma segunda cópia do Volum manda para a que já está aberta: "abra o mixer".</summary>
    internal const string OpenSignalName = "Mose_OpenMixer";

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool AllowSetForegroundWindow(int processId);

    [STAThread]
    static void Main(string[] args)
    {
        // Mose: processo auxiliar do "Compartilhar por perto" (NearShare.cs). Roda e sai, antes de tudo:
        // não abre janela nem conta como segunda cópia do Mose.
        if (args.Length == 2 && args[0] == "--nearshare" && int.TryParse(args[1], out int nsMode))
        {
            Environment.Exit(NearShare.RunHelper(nsMode));
            return;
        }

        DevMode = args.Contains("--dev", StringComparer.OrdinalIgnoreCase);
        TestGreeting = args.Contains("--test-greet", StringComparer.OrdinalIgnoreCase);
        // --settings=ai : abre as configurações já numa seção (para testar o visual)
        OpenSettingsPage = args.FirstOrDefault(a => a.StartsWith("--settings", StringComparison.OrdinalIgnoreCase)) is string sp
            ? (sp.Contains('=') ? sp[(sp.IndexOf('=') + 1)..] : "general") : null;

        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        // Uma única instância por vez. Abrir o Volum de novo (ícone fixado num dock, atalho da área de
        // trabalho, menu Iniciar) avisa o que já está rodando, que abre ou fecha o mixer.
        using var mutex = new Mutex(true, "Mose_SingleInstance", out bool created);
        if (!created)
        {
            AllowSetForegroundWindow(-1);   // quem foi clicado pode passar a vez: o mixer vem para a frente
            try
            {
                using var signal = EventWaitHandle.OpenExisting(OpenSignalName);
                signal.Set();
            }
            catch { /* versão antiga aberta, sem o sinal: não faz nada, como antes */ }
            return;
        }

        // Só a versão instalada mexe sozinha no "iniciar com o Windows": a cópia de desenvolvimento
        // (pasta bin) não pode trocar o caminho para ela mesma.
        bool firstRun = false;
        if (AppInfo.IsRelease)
        {
            // Primeira execução: já deixa para abrir com o Windows (dá para desligar nas configurações)
            var settings = AppSettings.Current;
            if (!settings.FirstRunDone)
            {
                AutoStart.Set(true);
                settings.FirstRunDone = true;
                settings.TourSeen = IslandForm.TourVersion;   // instalação nova: o passeio das configurações já apresenta tudo
                firstRun = true;

                settings.Save();
            }
            AutoStart.RefreshPath();
        }

        using var tray = new TrayController();
        if (firstRun)   // primeiro contato: abre as configurações, onde o passeio guiado começa
        {
            var first = new System.Windows.Forms.Timer { Interval = 1500 };
            first.Tick += (_, _) => { first.Dispose(); SettingsForm.ShowWindow(); };
            first.Start();
        }
        MemoryTrim.Run();
        Application.Run();
    }
}
