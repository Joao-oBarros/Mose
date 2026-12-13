using System;
using System.Linq;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Mose;

/// <summary>
/// Janela de configurações (engrenagem do mixer ou menu da bandeja): tema, idioma, iniciar com o Windows,
/// modo leve, atalho, lembrete de água e "Sobre". A interface é o settings.html da wwwroot.
/// Uma janela normal do Windows (com barra de título); só existe enquanto está aberta: ao fechar,
/// o WebView2 dela é descartado e a memória volta.
/// </summary>
sealed class SettingsForm : Form
{
    static SettingsForm? s_open;

    static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    readonly WebView2 _web = new();
    readonly AppSettings _settings = AppSettings.Current;   // a mesma do mixer

    /// <summary>Abre a janela (ou traz para a frente, se já estiver aberta).</summary>
    /// <param name="page">Seção para abrir direto (ex.: "support", pelo coração do mixer); nada = a última/Geral.</param>
    public static void ShowWindow(string? page = null)
    {
        if (s_open != null && !s_open.IsDisposed)
        {
            if (s_open.WindowState == FormWindowState.Minimized) s_open.WindowState = FormWindowState.Normal;
            if (page != null) s_open.Post(new { type = "page", page });
            s_open.Activate();
            return;
        }
        s_pendingPage = page;
        s_open = new SettingsForm();
        s_open.Show();
        s_open.Activate();
    }

    static string? s_pendingPage;   // seção pedida antes de a página carregar

    // ---------- Mose: temas ----------
    // Na mesma ordem dos cartões da página Temas (settings.js → SKINS)
    static readonly string[] SkinOrder = { "default", "glass", "capa", "miami", "sunset", "christmas", "snowy", "candy", "sleigh" };

    /// <summary>Troca o tema e aplica em tudo na hora: ilha, mixer e a própria janela de configurações (se aberta).</summary>
    public static void SetSkin(string skin)
    {
        bool ok = Array.IndexOf(SkinOrder, skin) >= 0
            || (CustomThemes.IsCustom(skin) && CustomThemes.Exists(skin[CustomThemes.Prefix.Length..]));   // Mose: "Meus temas"
        if (!ok) return;
        var s = AppSettings.Current;
        s.Skin = skin;
        s.Save();
        IslandForm.ApplyStyle();
        MixerForm.SkinChanged();
        if (s_open != null && !s_open.IsDisposed) s_open.PostSettings();
    }

    /// <summary>Botão de tema da ilha e do mixer: cada clique vai para o próximo tema (o último volta ao primeiro).</summary>
    public static void CycleSkin()
    {
        // Oficiais primeiro, depois os "Meus temas" (do mais antigo ao mais novo)
        var all = SkinOrder.Concat(CustomThemes.List().Select(t => CustomThemes.Prefix + t.Id)).ToList();
        int i = all.IndexOf(AppSettings.Current.Skin);
        SetSkin(all[(i + 1) % all.Count]);
    }

    /// <summary>A ilha foi arrastada para outro lugar: a página Ilha (se aberta) mostra a posição nova.</summary>
    public static void IslandMoved()
    {
        if (s_open != null && !s_open.IsDisposed) s_open.PostSettings();
    }

    SettingsForm()
    {
        float k = DeviceDpi / 96f;
        Text = Strings.Get(_settings.Language, "settingsTitle");
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size((int)(780 * k), (int)(560 * k));
        MinimumSize = new Size((int)(620 * k), (int)(440 * k));
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

        // Fundo da cor da página, para não piscar branco enquanto o WebView2 carrega
        var bg = IsDark() ? Color.FromArgb(9, 9, 9) : Color.White;   // fundo #090909 da identidade do Volum
        BackColor = bg;
        _web.DefaultBackgroundColor = bg;
        _web.Dock = DockStyle.Fill;
        Controls.Add(_web);

        Water.Changed += OnWaterChanged;
        AiLimits.Changed += OnAiUsageChanged;
        AiUsage.Changed += OnAiUsageChanged;
        Microsoft.Win32.SystemEvents.UserPreferenceChanged += OnUserPreferenceChanged;
        _ = InitAsync();
    }

    bool IsDark() => _settings.Theme == ThemeMode.System ? MixerForm.WindowsIsDark() : _settings.Theme == ThemeMode.Dark;

    // Barra de título clara ou escura, acompanhando o tema
    void ApplyTitleBar()
    {
        if (!IsHandleCreated) return;
        try
        {
            int dark = IsDark() ? 1 : 0;
            DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));   // DWMWA_USE_IMMERSIVE_DARK_MODE
            // Barra de título e borda na cor da página (Windows 11; no 10 é ignorado). COLORREF = 0x00BBGGRR
            int caption = dark == 1 ? 0x00090909 : 0x00FFFFFF, border = dark == 1 ? 0x001C1C1C : 0x00E6E6E6;
            DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));   // DWMWA_CAPTION_COLOR
            DwmSetWindowAttribute(Handle, 34, ref border, sizeof(int));    // DWMWA_BORDER_COLOR
        }
        catch { }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyTitleBar();
    }

    async Task InitAsync()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, MixerForm.WebViewDataFolder);
            await _web.EnsureCoreWebView2Async(env);
            var core = _web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = Program.DevMode;
            core.Settings.AreDevToolsEnabled = Program.DevMode;
            core.Settings.AreBrowserAcceleratorKeysEnabled = Program.DevMode;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.NavigationStarting += (_, e) =>
            {
                if (!e.Uri.StartsWith("https://app.volum/", StringComparison.OrdinalIgnoreCase)) e.Cancel = true;
            };
            core.WebMessageReceived += OnWebMessage;

            var sourceRoot = Program.DevMode ? MixerForm.FindSourceWwwroot() : null;
            core.SetVirtualHostNameToFolderMapping("app.volum",
                sourceRoot ?? Path.Combine(AppContext.BaseDirectory, "wwwroot"), CoreWebView2HostResourceAccessKind.Allow);
            core.Navigate("https://app.volum/settings.html");
        }
        catch (Exception ex)
        {
            MessageBox.Show(Strings.Get(_settings.Language, "webviewError") + "\n\n" + ex.Message,
                "Mose", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            Close();
        }
    }

    void Post(object message)
    {
        try { _web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(message, Json)); }
        catch (Exception ex) { Debug.WriteLine(ex); }
    }

    async Task SetAppNotesAsync(bool want)
    {
        bool ok = await IslandForm.SetAppNotesAsync(want);
        _settings.IslandAppNotes = want && ok;
        _settings.Save();
        if (!IsDisposed) Post(new { type = "appNotes", on = _settings.IslandAppNotes, denied = want && !ok });
    }

    async Task SetWeatherAsync(string city)
    {
        string? place = await IslandForm.WeatherCityChangedAsync(city);
        if (!IsDisposed) Post(new { type = "weatherCity", place, empty = city.Length == 0, error = place == null ? Weather.LastError : "" });
    }

    async Task SetCalendarAsync(string url)
    {
        _settings.CalendarUrl = url;
        _settings.Save();
        int n = await IslandForm.CalendarChangedAsync();
        if (!IsDisposed) Post(new { type = "calendar", count = n, empty = url.Length == 0, error = n < 0 ? Agenda.LastError : "" });
    }

    void PostSettings()
    {
        var w = Water.Data;
        Post(new
        {
            type = "settings",
            theme = _settings.Theme.ToString().ToLowerInvariant(),
            language = Strings.Normalize(_settings.Language),
            autostart = AutoStart.IsEnabled,
            lite = _settings.LightMode,
            taskbarPanel = _settings.TaskbarPanel,
            settingsTour = !_settings.SettingsTourSeen,
            skin = _settings.Skin,
            customThemes = CustomThemes.List().Select(t => new { id = t.Id, theme = t.Theme }).ToList(),   // Mose: "Meus temas"
            allowCode = _settings.AllowCodeThemes,
            codeBlocked = CodeGuard.BlockedReason,
            systemDark = MixerForm.WindowsIsDark(),
            hotkey = new { mods = _settings.HotkeyMods, key = _settings.HotkeyKey },
            water = new { enabled = w.Enabled, goalMl = w.GoalMl, intervalMin = w.IntervalMin, cupMl = w.CupMl, todayMl = w.TodayMl, sound = w.Sound },
            version = AppInfo.Version,
            store = AppInfo.IsStore,
            ai = new { use = _settings.AiDetectUse, tokens = _settings.AiTokens, bubble = _settings.AiBubble, limits = _settings.AiLimitsOn, claude = _settings.AiClaude, codex = _settings.AiCodex },
            aiStatus = AiStatus(),
            aiApps = AiUsage.AppList(),
            island = _settings.IslandEnabled,
            islandStyle = _settings.IslandStyle == "float" ? "float" : "notch",
            appNotes = _settings.IslandAppNotes && AppNotifications.Supported,
            appNotesSupported = AppNotifications.Supported,
            calendarUrl = _settings.CalendarUrl ?? "",
            weatherCity = _settings.WeatherCity ?? "",
            weatherShow = _settings.WeatherShow,
            weatherUnit = _settings.WeatherUnit,
            focus = new
            {
                pomodoro = _settings.PomodoroEnabled,
                focusMin = _settings.FocusMin,
                shortMin = _settings.ShortBreakMin,
                longMin = _settings.LongBreakMin,
                every = _settings.LongBreakEvery,
                pomoSound = _settings.PomodoroSound,
                osd = _settings.IslandOsd,
                otherScreen = _settings.IslandOtherScreen,
                tuck = _settings.IslandTuck,
                todo = _settings.TodoEnabled,
                devices = _settings.DevicesEnabled,
                system = _settings.SystemEnabled,
                tuckLine = _settings.IslandTuckLine,
                autoHide = _settings.IslandAutoHide,
                autoHideSec = _settings.IslandAutoHideSec,
                stowOpacity = _settings.IslandStowOpacity,
                islandScale = _settings.IslandScale,
                monitor = _settings.IslandMonitor ?? "primary",
                // Monitores da esquerda para a direita (o principal vira "primary"), para os botões da página Ilha
                monitors = Screen.AllScreens.OrderBy(s => s.Bounds.X).ThenBy(s => s.Bounds.Y)
                    .Select(s => new { id = s.Primary ? "primary" : s.DeviceName, primary = s.Primary, w = s.Bounds.Width, h = s.Bounds.Height }).ToArray(),
                screens = Screen.AllScreens.Length,
                posH = _settings.IslandPosH,
                posV = _settings.IslandPosV,
                standUp = _settings.StandUpEnabled,
                standMin = _settings.StandUpMin
            }
        });
    }

    // Situação de cada IA para a página IAs (plano, % usado, sem login...). Nunca leva o token.
    static object AiStatus() => new { claude = AiLimits.Claude, codex = AiLimits.Codex };

    void OnAiUsageChanged()
    {
        if (!IsDisposed && IsHandleCreated) BeginInvoke(new Action(() =>
        {
            Post(new { type = "aiStatus", status = AiStatus(), apps = AiUsage.AppList() });
        }));
    }

    void OnWaterChanged()
    {
        var w = Water.Data;
        if (!IsDisposed) Post(new { type = "water", water = new { enabled = w.Enabled, goalMl = w.GoalMl, intervalMin = w.IntervalMin, cupMl = w.CupMl, todayMl = w.TodayMl, sound = w.Sound } });
    }

    // Trocou o tema do Windows com a janela aberta
    void OnUserPreferenceChanged(object? sender, Microsoft.Win32.UserPreferenceChangedEventArgs e)
    {
        if (e.Category != Microsoft.Win32.UserPreferenceCategory.General || IsDisposed) return;
        BeginInvoke(new Action(() =>
        {
            ApplyTitleBar();
            Post(new { type = "systemTheme", dark = MixerForm.WindowsIsDark() });
        }));
    }

    void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            switch (root.GetProperty("type").GetString())
            {
                case "ready":
                    PostSettings();
                    if (s_pendingPage != null) { Post(new { type = "page", page = s_pendingPage }); s_pendingPage = null; }
                    break;

                case "setTheme":   // vale para o mixer na próxima vez que ele abrir
                    if (Enum.TryParse<ThemeMode>(root.GetProperty("mode").GetString(), true, out var mode))
                    {
                        _settings.Theme = mode;
                        _settings.Save();
                        ApplyTitleBar();
                    }
                    break;

                case "setLanguage":   // a ilha muda na hora; o menu da bandeja e o mixer leem na próxima vez que abrirem
                    _settings.Language = Strings.Normalize(root.GetProperty("lang").GetString());
                    _settings.Save();
                    Text = Strings.Get(_settings.Language, "settingsTitle");
                    IslandForm.ApplyStyle();
                    break;

                case "setAllowCode":   // Mose: permitir temas com animação em código
                    _settings.AllowCodeThemes = root.GetProperty("on").GetBoolean();
                    _settings.Save();
                    if (_settings.AllowCodeThemes) CodeGuard.Reset();
                    IslandForm.ApplyStyle();
                    MixerForm.SkinChanged();
                    PostSettings();
                    break;

                case "saveTheme":   // Mose: importou um tema (receita já conferida pela página): guarda e já usa
                    if (root.TryGetProperty("theme", out var th) && CustomThemes.Save(th) is string newId)
                        SetSkin(CustomThemes.Prefix + newId);
                    else Post(new { type = "themeSaveFailed" });
                    break;

                case "deleteTheme":   // Mose: apagar um dos "Meus temas" (se estava em uso, volta ao Padrão)
                    if (root.TryGetProperty("id", out var did) && did.GetString() is string delId)
                    {
                        bool inUse = _settings.Skin == CustomThemes.Prefix + delId;
                        CustomThemes.Delete(delId);
                        if (inUse) SetSkin("default"); else PostSettings();
                    }
                    break;

                case "copyText":   // Mose: copiar o kit da IA ou o código de um tema
                    if (root.TryGetProperty("text", out var ct) && ct.GetString() is { Length: > 0 and < 100_000 } txt)
                        try { Clipboard.SetText(txt); Post(new { type = "copied" }); } catch { }
                    break;

                case "setSkin":   // Temas: a ilha e o mixer mudam na hora
                    if (root.TryGetProperty("skin", out var sk) && sk.GetString() is string skinId) SetSkin(skinId);
                    break;

                case "settingsTourDone":   // acabou (ou pulou) o passeio pelas configurações
                    _settings.SettingsTourSeen = true;
                    _settings.Save();
                    if (root.TryGetProperty("island", out var isl) && isl.GetBoolean()) IslandForm.ReplayTour();
                    break;

                case "setTaskbarPanel":   // Mose: clique na barra de tarefas abre o Mose no lugar do painel do Windows
                    _settings.TaskbarPanel = root.GetProperty("enabled").GetBoolean();
                    _settings.Save();
                    TaskbarClick.Apply(_settings.TaskbarPanel);
                    break;

                case "setLightMode":
                    _settings.LightMode = root.GetProperty("enabled").GetBoolean();
                    _settings.Save();
                    break;

                case "setAutostart":
                    AutoStart.Set(root.GetProperty("enabled").GetBoolean());
                    break;

                case "hotkeyRecord":   // começou/cancelou a gravação de um atalho novo
                    if (root.GetProperty("on").GetBoolean()) GlobalHotkey.Pause();
                    else GlobalHotkey.Resume();
                    break;

                case "setHotkey":      // gravou um atalho novo (key 0 = desligar)
                {
                    uint mods = root.GetProperty("mods").GetUInt32(), key = root.GetProperty("key").GetUInt32();
                    bool ok = GlobalHotkey.Set(mods, key);
                    if (ok)
                    {
                        _settings.HotkeyMods = mods;
                        _settings.HotkeyKey = key;
                        _settings.Save();
                    }
                    else GlobalHotkey.Set(_settings.HotkeyMods, _settings.HotkeyKey);   // em uso por outro app: volta o antigo
                    Post(new { type = "hotkey", ok, mods = _settings.HotkeyMods, key = _settings.HotkeyKey });
                    break;
                }

                case "setWater":   // lembrete de água
                    Water.Configure(
                        root.GetProperty("enabled").GetBoolean(),
                        root.GetProperty("goalMl").GetInt32(),
                        root.GetProperty("intervalMin").GetInt32(),
                        root.GetProperty("cupMl").GetInt32(),
                        !root.TryGetProperty("sound", out var snd) || snd.GetBoolean());
                    break;

                case "testWater":   // "Testar aviso": mostra o lembrete de água agora (pela ilha, se ligada)
                    Water.Test();
                    break;

                case "setIsland":   // liga/desliga a ilha no topo da tela
                    _settings.IslandEnabled = root.GetProperty("enabled").GetBoolean();
                    _settings.Save();
                    IslandForm.Apply(_settings.IslandEnabled);
                    break;

                case "setAppNotes":   // notificações dos outros apps na ilha (só Store): o Windows pede a permissão
                {
                    _ = SetAppNotesAsync(root.GetProperty("on").GetBoolean());   // continua nesta thread (a da janela)
                    break;
                }

                case "setWeatherOpts":   // aba Clima: o que aparece na ilha fechada e a unidade
                    if (root.TryGetProperty("show", out var wsh) && wsh.GetString() is "both" or "icon" or "off") _settings.WeatherShow = wsh.GetString()!;
                    if (root.TryGetProperty("unit", out var wu) && wu.GetString() is "auto" or "c" or "f") _settings.WeatherUnit = wu.GetString()!;
                    _settings.Save();
                    IslandForm.WeatherOptionsChanged();
                    break;

                case "setWeather":   // cidade do clima: procura e baixa a previsão para conferir
                    _ = SetWeatherAsync((root.GetProperty("city").GetString() ?? "").Trim());
                    break;

                case "setCalendar":   // endereço iCal da agenda: salva e baixa para conferir
                {
                    _ = SetCalendarAsync((root.GetProperty("url").GetString() ?? "").Trim());
                    break;
                }

                case "setIslandStyle":   // formato da ilha: grudada no topo ou flutuante
                    _settings.IslandStyle = root.GetProperty("style").GetString() == "float" ? "float" : "notch";
                    _settings.Save();
                    IslandForm.ApplyStyle();
                    break;

                case "setFocus":   // Pomodoro e aviso de levantar (página Ilha)
                    int Get(string key, int def, int min, int max) =>
                        root.TryGetProperty(key, out var v) && v.TryGetInt32(out var n) ? Math.Clamp(n, min, max) : def;
                    _settings.PomodoroEnabled = root.GetProperty("pomodoro").GetBoolean();
                    _settings.FocusMin = Get("focusMin", 25, 5, 120);
                    _settings.ShortBreakMin = Get("shortMin", 5, 1, 30);
                    _settings.LongBreakMin = Get("longMin", 15, 5, 60);
                    _settings.LongBreakEvery = Get("every", 4, 2, 8);
                    if (root.TryGetProperty("pomoSound", out var ps) && Array.IndexOf(PomodoroSound.Names, ps.GetString()) >= 0)
                        _settings.PomodoroSound = ps.GetString()!;
                    _settings.StandUpEnabled = root.GetProperty("standUp").GetBoolean();
                    if (root.TryGetProperty("osd", out var osd)) _settings.IslandOsd = osd.GetBoolean();
                    if (root.TryGetProperty("otherScreen", out var os)) _settings.IslandOtherScreen = os.GetBoolean();
                    if (root.TryGetProperty("tuck", out var tk)) _settings.IslandTuck = tk.GetBoolean();
                    if (root.TryGetProperty("todo", out var td)) _settings.TodoEnabled = td.GetBoolean();
                    bool devBefore = _settings.DevicesEnabled;
                    if (root.TryGetProperty("devices", out var dv)) _settings.DevicesEnabled = dv.GetBoolean();
                    bool sysBefore = _settings.SystemEnabled;
                    if (root.TryGetProperty("system", out var sy)) _settings.SystemEnabled = sy.GetBoolean();
                    bool lineBefore = _settings.IslandTuckLine;
                    if (root.TryGetProperty("tuckLine", out var tl)) _settings.IslandTuckLine = tl.GetBoolean();
                    if (root.TryGetProperty("autoHide", out var ah)) _settings.IslandAutoHide = ah.GetBoolean();
                    _settings.IslandAutoHideSec = Get("autoHideSec", 10, 5, 300);
                    _settings.IslandStowOpacity = Get("stowOpacity", 50, 10, 100);
                    _settings.IslandScale = Get("islandScale", 100, 75, 130);
                    if (root.TryGetProperty("monitor", out var mo) && mo.GetString() is { Length: > 0 } mon) _settings.IslandMonitor = mon;
                    if (root.TryGetProperty("posH", out var ph) && ph.GetString() is "left" or "center" or "right")
                    {
                        // Escolheu Esquerda/Centro/Direita: vale mais que o ponto onde a ilha foi arrastada
                        if (ph.GetString() != _settings.IslandPosH || root.TryGetProperty("posHClick", out _)) _settings.IslandPosX = -1;
                        _settings.IslandPosH = ph.GetString()!;
                    }
                    if (root.TryGetProperty("posV", out var pv) && pv.GetString() is "top" or "bottom" or "left" or "right") _settings.IslandPosV = pv.GetString()!;
                    _settings.StandUpMin = Get("standMin", 60, 20, 240);
                    _settings.Save();
                    if (!_settings.PomodoroEnabled) Pomodoro.Stop();
                    Pomodoro.Configure();
                    StandUp.Apply();
                    IslandForm.ApplyOsd();
                    if (devBefore != _settings.DevicesEnabled) IslandForm.ApplyDevices();
                    if (sysBefore != _settings.SystemEnabled) IslandForm.ApplySystem();
                    if (lineBefore != _settings.IslandTuckLine) IslandForm.ApplyTuckLine();
                    IslandForm.ApplyHideAndScreen();
                    IslandForm.ApplyTodo();
                    IslandForm.SettingsChanged();
                    break;

                case "testPomoSound":   // escolheu um som do Pomodoro: toca para a pessoa ouvir
                    PomodoroSound.Play(root.GetProperty("sound").GetString());
                    break;

                case "testStand":   // "Testar aviso" do levantar
                    StandUp.Test();
                    break;

                case "setAi":   // IAs: chave geral e uma por IA
                                        _settings.AiTokens = root.GetProperty("tokens").GetBoolean();
                    if (root.TryGetProperty("use", out var useEl)) _settings.AiDetectUse = useEl.GetBoolean();
                    if (root.TryGetProperty("bubble", out var bubEl)) _settings.AiBubble = bubEl.GetBoolean();
                    _settings.AiLimitsOn = root.GetProperty("limits").GetBoolean();
                    _settings.AiClaude = root.GetProperty("claude").GetBoolean();
                    _settings.AiCodex = root.GetProperty("codex").GetBoolean();
                    _settings.Save();
                    AiUsage.Apply(IslandForm.IsOn, _settings.AiTokens, _settings.AiDetectUse);
                    AiLimits.Reconfigure(IslandForm.IsOn);
                    if (!AiLimits.IsOn) Post(new { type = "aiStatus", status = AiStatus() });
                    break;

                case "setAiApp":   // liga/desliga uma IA do tempo e tokens
                    AiUsage.SetApp(root.GetProperty("id").GetString() ?? "", root.GetProperty("on").GetBoolean());
                    break;

                case "aiLogin":   // botão "Entrar" ao lado do Claude ou do Codex sem login
                    if (!AiLimits.Login(root.GetProperty("id").GetString() ?? "")) Post(new { type = "aiLoginFail" });
                    break;

                case "aiRefresh":   // "Atualizar agora"
                    AiLimits.Refresh();
                    break;

                case "openSite":   // "Sobre": créditos (Volum e Codenotch no GitHub)
                    MixerForm.OpenSite(root.TryGetProperty("section", out var sec) ? sec.GetString() : null);
                    break;
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex); }
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        GlobalHotkey.Resume();   // fechou no meio da gravação de um atalho novo: volta o antigo
        Water.Changed -= OnWaterChanged;
        AiLimits.Changed -= OnAiUsageChanged;
        AiUsage.Changed -= OnAiUsageChanged;
        Microsoft.Win32.SystemEvents.UserPreferenceChanged -= OnUserPreferenceChanged;
        if (s_open == this) s_open = null;
        base.OnFormClosed(e);   // janela aberta com Show(): o WinForms descarta ela (e o WebView2) sozinho
        BeginInvokeTrim();
    }

    // Depois de fechar, devolve a memória do WebView2 da janela
    static void BeginInvokeTrim()
    {
        var t = new System.Windows.Forms.Timer { Interval = 500 };
        t.Tick += (_, _) => { t.Dispose(); MemoryTrim.Run(); };
        t.Start();
    }

    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
}
