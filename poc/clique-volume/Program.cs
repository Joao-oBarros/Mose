// Prova de conceito (etapa 4): clique esquerdo no ícone de som da barra de tarefas abre o Mose
// em vez das Configurações rápidas do Windows.
//
// Como funciona, sem tocar no explorer:
//  1. Um leitor de acessibilidade guarda, a cada segundo, onde está o botão de som
//     (classe XAML "SystemTray.OmniButtonCenter") em cada barra de tarefas.
//  2. Um gancho global de mouse (WH_MOUSE_LL) segura o clique esquerdo que cai nesse retângulo.
//  3. Fora do gancho, confere com ElementFromPoint se o ponto é mesmo o botão de som.
//     - É: manda o sinal "Mose_OpenMixer" (o mesmo que uma 2ª cópia do Mose usa). Sem Mose aberto,
//       devolve o clique ao Windows, que abre o painel normal.
//     - Não é (o ícone mudou de lugar): devolve o clique ao Windows.
//  Shift + clique sempre vai para o Windows. Se este programa travar, o Windows descarta o gancho sozinho.
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using Interop.UIAutomationClient;

namespace CliqueVolume;

static class Program
{
    const string OpenSignalName = "Mose_OpenMixer";
    const string ButtonClass = "SystemTray.OmniButtonCenter";
    static readonly IntPtr Marker = new(0x4D6F7365);   // "Mose": marca os cliques que nós mesmos devolvemos

    static readonly string LogPath = Path.Combine(AppContext.BaseDirectory, "clique-volume.log");
    static IntPtr _hook;
    static LowLevelMouseProc? _proc;               // segura a referência (o GC não pode coletar)
    static volatile RECT[] _rects = Array.Empty<RECT>();
    static volatile bool _holding;                 // segurando um clique (down já engolido, up ainda não)
    static POINT _heldAt;
    static readonly BlockingQueueLite<POINT> _work = new();
    public static volatile bool Enabled = true;

    [STAThread]
    static void Main()
    {
        using var single = new Mutex(true, "MoseCliqueVolume_Unico", out bool first);
        if (!first) return;
        Log("iniciado");

        new Thread(RectLoop) { IsBackground = true, Name = "leitor" }.Start();
        new Thread(WorkLoop) { IsBackground = true, Name = "conferencia" }.Start();

        _proc = HookProc;
        _hook = SetWindowsHookEx(WH_MOUSE_LL, _proc, GetModuleHandle(null), 0);
        Log(_hook == IntPtr.Zero ? $"ERRO: gancho não instalado ({Marshal.GetLastWin32Error()})" : "gancho instalado");

        Application.EnableVisualStyles();
        using var icon = new NotifyIcon { Icon = SystemIcons.Application, Text = "Mose · clique no som (teste)", Visible = true };
        var menu = new ContextMenuStrip();
        var toggle = new ToolStripMenuItem("Ativo") { Checked = true, CheckOnClick = true };
        toggle.CheckedChanged += (_, _) => { Enabled = toggle.Checked; Log("ativo=" + Enabled); };
        menu.Items.Add(toggle);
        menu.Items.Add("Abrir registro", null, (_, _) => Process.Start(new ProcessStartInfo(LogPath) { UseShellExecute = true }));
        menu.Items.Add("Sair", null, (_, _) => Application.Exit());
        icon.ContextMenuStrip = menu;
        Application.Run();

        if (_hook != IntPtr.Zero) UnhookWindowsHookEx(_hook);
        Log("encerrado");
    }

    // ---------- gancho: precisa ser rápido, nada de acessibilidade aqui ----------
    static IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            var m = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
            int msg = wParam.ToInt32();
            if (m.dwExtraInfo == Marker) return CallNextHookEx(_hook, nCode, wParam, lParam);   // nosso, devolvido

            if (msg == WM_LBUTTONDOWN && Enabled && !_holding && (GetAsyncKeyState(VK_SHIFT) & 0x8000) == 0 && Inside(m.pt))
            {
                _holding = true;
                _heldAt = m.pt;
                return (IntPtr)1;                    // engole o "apertar"
            }
            if (msg == WM_LBUTTONUP && _holding)
            {
                _holding = false;
                _work.Add(_heldAt);                  // decide fora do gancho
                return (IntPtr)1;                    // engole o "soltar"
            }
        }
        return CallNextHookEx(_hook, nCode, wParam, lParam);
    }

    static bool Inside(POINT p)
    {
        foreach (var r in _rects)
            if (p.X >= r.Left && p.X < r.Right && p.Y >= r.Top && p.Y < r.Bottom) return true;
        return false;
    }

    // ---------- leitor: onde está o botão de som ----------
    static void RectLoop()
    {
        var uia = new CUIAutomation8();
        var cond = uia.CreatePropertyCondition(UIA_PropertyIds.UIA_ClassNamePropertyId, ButtonClass);
        string last = "";
        while (true)
        {
            try
            {
                var list = new List<RECT>();
                foreach (var cls in new[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" })
                {
                    IntPtr h = IntPtr.Zero;
                    while ((h = FindWindowEx(IntPtr.Zero, h, cls, null)) != IntPtr.Zero)
                    {
                        var bar = uia.ElementFromHandle(h);
                        var found = bar.FindAll(TreeScope.TreeScope_Descendants, cond);
                        for (int i = 0; i < found.Length; i++)
                        {
                            var r = found.GetElement(i).CurrentBoundingRectangle;
                            if (r.right > r.left) list.Add(new RECT { Left = r.left, Top = r.top, Right = r.right, Bottom = r.bottom });
                        }
                    }
                }
                _rects = list.ToArray();
                string now = string.Join(" ", list.Select(r => $"{r.Left},{r.Top}-{r.Right},{r.Bottom}"));
                if (now != last) { Log("botão de som em: " + (now == "" ? "(não achado)" : now)); last = now; }
            }
            catch (Exception ex) { _rects = Array.Empty<RECT>(); Log("leitor falhou: " + ex.Message); }
            Thread.Sleep(1000);
        }
    }

    // ---------- conferência e decisão ----------
    static void WorkLoop()
    {
        var uia = new CUIAutomation8();
        while (true)
        {
            var p = _work.Take();
            var sw = Stopwatch.StartNew();
            string cls = "";
            try { cls = uia.ElementFromPoint(new tagPOINT { x = p.X, y = p.Y }).CurrentClassName ?? ""; } catch { }
            if (cls != ButtonClass)
            {
                Log($"clique em {p.X},{p.Y} não era o som ({cls}); devolvido ao Windows ({sw.ElapsedMilliseconds} ms)");
                Replay(p);
                continue;
            }
            try
            {
                using var signal = EventWaitHandle.OpenExisting(OpenSignalName);
                foreach (var pr in Process.GetProcessesByName("Mose")) { AllowSetForegroundWindow(pr.Id); pr.Dispose(); }
                signal.Set();
                Log($"clique no som em {p.X},{p.Y}: Mose avisado ({sw.ElapsedMilliseconds} ms)");
            }
            catch
            {
                Log($"clique no som em {p.X},{p.Y}: Mose fechado, devolvido ao Windows");
                Replay(p);
            }
        }
    }

    // Devolve o clique ao Windows com a nossa marca (o gancho deixa passar)
    static void Replay(POINT p)
    {
        GetCursorPos(out var now);
        SetCursorPos(p.X, p.Y);
        var inputs = new INPUT[2];
        inputs[0].type = 0; inputs[0].mi.dwFlags = MOUSEEVENTF_LEFTDOWN; inputs[0].mi.dwExtraInfo = Marker;
        inputs[1].type = 0; inputs[1].mi.dwFlags = MOUSEEVENTF_LEFTUP; inputs[1].mi.dwExtraInfo = Marker;
        SendInput(2, inputs, Marshal.SizeOf<INPUT>());
        if (now.X != p.X || now.Y != p.Y) SetCursorPos(now.X, now.Y);
    }

    static readonly object _logLock = new();
    public static void Log(string s)
    {
        lock (_logLock)
            try { File.AppendAllText(LogPath, $"{DateTime.Now:HH:mm:ss.fff} {s}\r\n", Encoding.UTF8); } catch { }
    }

    // ---------- Win32 ----------
    const int WH_MOUSE_LL = 14, WM_LBUTTONDOWN = 0x0201, WM_LBUTTONUP = 0x0202, VK_SHIFT = 0x10;
    const uint MOUSEEVENTF_LEFTDOWN = 0x0002, MOUSEEVENTF_LEFTUP = 0x0004;
    delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct MSLLHOOKSTRUCT { public POINT pt; public uint mouseData, flags, time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public MOUSEINPUT mi; }
    [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int id, LowLevelMouseProc fn, IntPtr mod, uint thread);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string? name);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string? title);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
}

/// Fila simples entre o gancho e a conferência.
sealed class BlockingQueueLite<T>
{
    readonly Queue<T> _q = new();
    public void Add(T v) { lock (_q) { _q.Enqueue(v); Monitor.Pulse(_q); } }
    public T Take() { lock (_q) { while (_q.Count == 0) Monitor.Wait(_q); return _q.Dequeue(); } }
}
