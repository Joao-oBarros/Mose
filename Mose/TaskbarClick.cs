using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using Interop.UIAutomationClient;

namespace Mose;

/// <summary>
/// Mose: o clique esquerdo nos ícones de som, Wi-Fi e bateria da barra de tarefas abre o Mose no lugar
/// das Configurações rápidas do Windows (Configurações → Geral, desligado por padrão).
///
/// Nada entra no explorer. Um leitor de acessibilidade guarda onde esses ícones estão (classes XAML
/// "SystemTray.OmniButtonCenter" = som e "SystemTray.AccentButton" = rede e bateria), um gancho global
/// de mouse segura o clique que cai ali e, fora do gancho, ElementFromPoint confere o ponto.
/// Se não for um desses ícones (mudou de lugar), o clique é devolvido ao Windows.
/// Shift + clique vai sempre para o Windows. Se o Mose travar, o Windows descarta o gancho sozinho
/// (limite LowLevelHooksTimeout) e o painel nativo volta.
/// Pesquisa completa: pesquisa/integracao-botao-volume.md
/// </summary>
static class TaskbarClick
{
    static readonly HashSet<string> Classes = new() { "SystemTray.OmniButtonCenter", "SystemTray.AccentButton" };
    const string SoundClass = "SystemTray.OmniButtonCenter";
    static readonly IntPtr Marker = new(0x4D6F7365);   // "Mose": cliques que nós mesmos devolvemos ao Windows

    /// <summary>Clicaram num dos ícones. Chamado na thread da interface.</summary>
    public static event Action? Clicked;

    static SynchronizationContext? _ui;
    static Thread? _hookThread, _readerThread, _workThread;
    static uint _hookThreadId;
    static volatile bool _on;
    static volatile RECT[] _rects = Array.Empty<RECT>();
    static volatile bool _holding;
    static POINT _heldAt;
    static readonly Queue<POINT> _work = new();
    static LowLevelMouseProc? _proc;

    /// <summary>Liga ou desliga (vem da configuração TaskbarPanel).</summary>
    public static void Apply(bool on)
    {
        _ui ??= SynchronizationContext.Current;
        if (on == _on) return;
        _on = on;
        if (on)
        {
            _readerThread ??= Start(ReaderLoop, "Mose: posição dos ícones");
            _workThread ??= Start(WorkLoop, "Mose: conferência do clique");
            _hookThread = Start(HookLoop, "Mose: gancho do mouse");
            DevLog.Write("barra de tarefas: captura do clique ligada");
        }
        else
        {
            if (_hookThreadId != 0) PostThreadMessage(_hookThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
            _hookThread = null;
            _holding = false;
            DevLog.Write("barra de tarefas: captura do clique desligada");
        }
    }

    static Thread Start(ThreadStart fn, string name)
    {
        var t = new Thread(fn) { IsBackground = true, Name = name };
        t.Start();
        return t;
    }

    /// <summary>Abre as Configurações rápidas originais do Windows (botão "Painel do Windows").
    /// Usa o comando de acessibilidade do próprio botão de som, que não passa pelo gancho.</summary>
    public static void OpenNative()
    {
        var t = new Thread(() =>
        {
            try
            {
                var uia = new CUIAutomation8();
                var bar = uia.ElementFromHandle(FindWindow("Shell_TrayWnd", null));
                var btn = bar.FindFirst(TreeScope.TreeScope_Descendants,
                    uia.CreatePropertyCondition(UIA_PropertyIds.UIA_ClassNamePropertyId, SoundClass));
                ((IUIAutomationInvokePattern)btn.GetCurrentPattern(UIA_PatternIds.UIA_InvokePatternId)).Invoke();
            }
            catch (Exception ex) { DevLog.Write("painel do Windows não abriu: " + ex.Message); }
        }) { IsBackground = true };
        t.Start();
    }

    // ---------- gancho (thread própria, com fila de mensagens) ----------

    static void HookLoop()
    {
        _hookThreadId = GetCurrentThreadId();
        _proc = HookProc;
        var hook = SetWindowsHookEx(WH_MOUSE_LL, _proc, GetModuleHandle(null), 0);
        if (hook == IntPtr.Zero) { DevLog.Write("barra de tarefas: gancho não instalado"); return; }
        while (GetMessage(out var msg, IntPtr.Zero, 0, 0) > 0) { TranslateMessage(ref msg); DispatchMessage(ref msg); }
        UnhookWindowsHookEx(hook);
        _hookThreadId = 0;
    }

    // Precisa ser rápido: nada de acessibilidade aqui dentro
    static IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0 && _on)
        {
            var m = Marshal.PtrToStructure<MSLLHOOKSTRUCT>(lParam);
            if (m.dwExtraInfo != Marker)
            {
                int msg = wParam.ToInt32();
                if (msg == WM_LBUTTONDOWN && !_holding && (GetAsyncKeyState(VK_SHIFT) & 0x8000) == 0 && Inside(m.pt))
                {
                    _holding = true;
                    _heldAt = m.pt;
                    return (IntPtr)1;   // engole o "apertar"
                }
                if (msg == WM_LBUTTONUP && _holding)
                {
                    _holding = false;
                    lock (_work) { _work.Enqueue(_heldAt); Monitor.Pulse(_work); }
                    return (IntPtr)1;   // engole o "soltar"; a decisão sai daqui
                }
            }
        }
        return CallNextHookEx(IntPtr.Zero, nCode, wParam, lParam);
    }

    static bool Inside(POINT p)
    {
        foreach (var r in _rects)
            if (p.X >= r.Left && p.X < r.Right && p.Y >= r.Top && p.Y < r.Bottom) return true;
        return false;
    }

    // ---------- onde estão os ícones (a cada segundo, só enquanto ligado) ----------

    static void ReaderLoop()
    {
        CUIAutomation8? uia = null;
        IUIAutomationCondition? cond = null;
        while (true)
        {
            if (!_on) { _rects = Array.Empty<RECT>(); Thread.Sleep(1000); continue; }
            try
            {
                if (uia == null)
                {
                    uia = new CUIAutomation8();
                    cond = uia.CreateOrCondition(
                        uia.CreatePropertyCondition(UIA_PropertyIds.UIA_ClassNamePropertyId, "SystemTray.OmniButtonCenter"),
                        uia.CreatePropertyCondition(UIA_PropertyIds.UIA_ClassNamePropertyId, "SystemTray.AccentButton"));
                }
                var list = new List<RECT>();
                foreach (var cls in new[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" })
                {
                    IntPtr h = IntPtr.Zero;
                    while ((h = FindWindowEx(IntPtr.Zero, h, cls, null)) != IntPtr.Zero)
                    {
                        var found = uia.ElementFromHandle(h).FindAll(TreeScope.TreeScope_Descendants, cond);
                        for (int i = 0; i < found.Length; i++)
                        {
                            var r = found.GetElement(i).CurrentBoundingRectangle;
                            if (r.right > r.left) list.Add(new RECT { Left = r.left, Top = r.top, Right = r.right, Bottom = r.bottom });
                        }
                    }
                }
                _rects = list.ToArray();
            }
            catch { _rects = Array.Empty<RECT>(); uia = null; }   // explorer reiniciou, por exemplo: tenta de novo
            Thread.Sleep(1000);
        }
    }

    // ---------- conferência: é mesmo um dos ícones? ----------

    static void WorkLoop()
    {
        var uia = new CUIAutomation8();
        while (true)
        {
            POINT p;
            lock (_work) { while (_work.Count == 0) Monitor.Wait(_work); p = _work.Dequeue(); }
            string cls = "";
            try { cls = uia.ElementFromPoint(new tagPOINT { x = p.X, y = p.Y }).CurrentClassName ?? ""; } catch { }
            if (!Classes.Contains(cls) || Clicked == null || _ui == null)
            {
                Replay(p);
                continue;
            }
            _ui.Post(_ => { try { Clicked?.Invoke(); } catch (Exception ex) { Debug.WriteLine(ex); } }, null);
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

    /// <summary>
    /// Traz uma janela para a frente mesmo quando o Windows bloquearia (o clique engolido não dá ao Mose
    /// o direito de ficar em primeiro plano). Liga a fila de entrada à do app da frente por um instante.
    /// </summary>
    public static void ForceForeground(IntPtr hwnd)
    {
        var fg = GetForegroundWindow();
        if (fg == hwnd) return;
        uint fgThread = GetWindowThreadProcessId(fg, out _);
        uint me = GetCurrentThreadId();
        bool attached = fgThread != 0 && fgThread != me && AttachThreadInput(me, fgThread, true);
        try
        {
            BringWindowToTop(hwnd);
            SetForegroundWindow(hwnd);
        }
        finally
        {
            if (attached) AttachThreadInput(me, fgThread, false);
        }
    }

    // ---------- Win32 ----------
    const int WH_MOUSE_LL = 14, WM_LBUTTONDOWN = 0x0201, WM_LBUTTONUP = 0x0202, VK_SHIFT = 0x10;
    const uint WM_QUIT = 0x0012, MOUSEEVENTF_LEFTDOWN = 0x0002, MOUSEEVENTF_LEFTUP = 0x0004;
    delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct MSLLHOOKSTRUCT { public POINT pt; public uint mouseData, flags, time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public MOUSEINPUT mi; }
    [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam, lParam; public uint time; public POINT pt; }
    [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int id, LowLevelMouseProc fn, IntPtr mod, uint thread);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string? name);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint min, uint max);
    [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG m);
    [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG m);
    [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread, uint msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string? title);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string? title);
    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
}
