using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Timer = System.Windows.Forms.Timer;

namespace Mose;

/// <summary>Uma janela de limite (ex.: sessão de 5 h, semana). Used vai de 0 a 1; ResetsAt em ms desde 1970 (0 = sem data).</summary>
sealed record AiWindow(string Id, double Used, long ResetsAt, long DurationMin);

/// <summary>Leitura de uma IA. Status: "ok", "login" (precisa entrar de novo), "off" (sem login no PC), "wait" (limitado pelo servidor), "error".
/// NextAt: com "wait", quando o servidor deixa ler de novo (ms desde 1970); os números são da última leitura boa.</summary>
sealed record AiProvider(string Id, string Name, string Status, string? Plan, List<AiWindow> Windows, long FetchedAt, long NextAt = 0);

/// <summary>O que fica salvo entre uma abertura e outra (sem token nenhum): última leitura e esperas pedidas pelo servidor.</summary>
sealed class AiLimitsState
{
    public AiProvider? Claude { get; set; }
    public AiProvider? Codex { get; set; }
    public long ClaudeWaitUntil { get; set; }
    public long CodexWaitUntil { get; set; }
    public long LastFetch { get; set; }
}

/// <summary>
/// Uso dos limites do Claude Code e do Codex, mostrado na ilha.
/// Ideia e endereços tirados do Codenotch (github.com/vinzdg/codenotch, licença MIT).
/// Lê o login que cada ferramenta já guarda no PC (~/.claude/.credentials.json e ~/.codex/auth.json),
/// só para perguntar o uso ao servidor da própria empresa. Nada é salvo, copiado ou enviado para outro lugar,
/// e o token nunca vai para log nem para a tela. Não renova token direto: vencido o do Claude, pede ao Claude Code (RenewClaudeAsync).
/// Os endereços não são API pública documentada e podem mudar sem aviso.
/// </summary>
static class AiLimits
{
    public static event Action? Changed;
    public static AiProvider? Claude { get; private set; }
    public static AiProvider? Codex { get; private set; }

    const string ClaudeUrl = "https://api.anthropic.com/api/oauth/usage";
    const string CodexUrl = "https://chatgpt.com/backend-api/wham/usage";

    static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };
    // 5 minutos: o mesmo piso do Codenotch, para não levar bloqueio (HTTP 429)
    static readonly Timer FetchTimer = new() { Interval = 5 * 60 * 1000 };
    static bool _on, _busy;
    static long _claudeWaitUntil, _codexWaitUntil;

    const long MinGapMs = 5 * 60 * 1000;

    static AiLimits()
    {
        FetchTimer.Tick += async (_, _) => await FetchAsync();
        LoadState();
    }

    static long Now => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    static string Home => Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
    static string StatePath => Path.Combine(AppSettings.DataFolder, "ai-usage.json");

    static long _lastFetch;
    public static bool IsOn => _on;

    /// <summary>Liga/desliga conforme a ilha e a opção nas configurações.
    /// Abrir o app de novo não lê na hora se a última leitura tem menos de 5 min: mostra a salva
    /// (abrir e fechar várias vezes fazia a Anthropic bloquear por um tempo, HTTP 429).</summary>
    public static void Apply(bool islandOn)
    {
        bool on = islandOn && AppSettings.Current.AiLimitsOn;
        if (on == _on) return;
        _on = on;
        FetchTimer.Stop();
        if (!on) { Changed?.Invoke(); return; }
        FetchTimer.Start();
        if (Now - _lastFetch >= MinGapMs) _ = FetchAsync();
        else Changed?.Invoke();
    }

    /// <summary>Leituras para mostrar: só as IAs ligadas nas configurações e só com o medidor ligado.</summary>
    public static AiProvider? ShownClaude => _on && AppSettings.Current.AiClaude ? Claude : null;
    public static AiProvider? ShownCodex => _on && AppSettings.Current.AiCodex ? Codex : null;

    static void LoadState()
    {
        try
        {
            if (!File.Exists(StatePath)) return;
            var s = JsonSerializer.Deserialize<AiLimitsState>(File.ReadAllText(StatePath));
            if (s == null) return;
            Claude = s.Claude; Codex = s.Codex;
            _claudeWaitUntil = s.ClaudeWaitUntil; _codexWaitUntil = s.CodexWaitUntil;
            _lastFetch = s.LastFetch;
        }
        catch { }
    }

    static void SaveState()
    {
        try
        {
            Directory.CreateDirectory(AppSettings.DataFolder);
            File.WriteAllText(StatePath, JsonSerializer.Serialize(new AiLimitsState
            {
                Claude = Claude, Codex = Codex,
                ClaudeWaitUntil = _claudeWaitUntil, CodexWaitUntil = _codexWaitUntil,
                LastFetch = _lastFetch,
            }));
        }
        catch { }
    }

    /// <summary>Mudou a chave geral ou a de uma IA (Configurações → IAs): liga/desliga e lê de novo na hora.</summary>
    public static void Reconfigure(bool islandOn)
    {
        bool was = _on;
        Apply(islandOn);
        if (was && _on) _ = FetchAsync();   // continuou ligado: só mudou qual IA aparece
    }

    /// <summary>"Atualizar agora": lê de novo, no máximo uma vez por minuto (e respeitando a espera depois de um 429).</summary>
    public static void Refresh() { if (_on && Now - _lastFetch > 60_000) _ = FetchAsync(); }

    static async Task FetchAsync()
    {
        if (_busy) return;
        _busy = true;
        try
        {
            var now = Now;
            var s = AppSettings.Current;
            _lastFetch = now;
            // IA desligada nas configurações: não lê nada dela (nem o arquivo de login); a última leitura fica guardada
            var claude = !s.AiClaude ? Task.FromResult(Claude) : now >= _claudeWaitUntil ? FetchClaudeAsync() : Task.FromResult(Claude);
            var codex = !s.AiCodex ? Task.FromResult(Codex) : now >= _codexWaitUntil ? FetchCodexAsync() : Task.FromResult(Codex);
            Claude = await claude;
            Codex = await codex;
            SaveState();
            if (_on) Changed?.Invoke();
        }
        catch { }
        finally { _busy = false; }
    }

    // ---------------- Claude Code ----------------

    static async Task<AiProvider?> FetchClaudeAsync()
    {
        const string id = "claude", name = "Claude";
        var (ok, token, plan, expiresAt) = ReadClaudeLogin();
        if (!ok) return new(id, name, "error", null, new(), Now);
        if (string.IsNullOrWhiteSpace(token)) return new(id, name, "off", null, new(), Now);
        // Token vencido: o Mose nunca renova direto no servidor. Pede ao próprio Claude Code (mensagem mínima),
        // que renova e grava o login novo no mesmo arquivo; aí lê de novo.
        if (expiresAt > 0 && expiresAt <= Now)
        {
            if (!await RenewClaudeAsync()) return Keep(Claude, id, name, "login", plan);
            (ok, token, plan, expiresAt) = ReadClaudeLogin();
            if (!ok || string.IsNullOrWhiteSpace(token) || (expiresAt > 0 && expiresAt <= Now)) return Keep(Claude, id, name, "login", plan);
        }

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, ClaudeUrl);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + token);
            req.Headers.TryAddWithoutValidation("anthropic-beta", "oauth-2025-04-20");
            using var resp = await Http.SendAsync(req);
            if (resp.StatusCode == HttpStatusCode.Unauthorized) return await RenewClaudeAsync() ? await FetchClaudeAsync() : Keep(Claude, id, name, "login", plan);
            if (resp.StatusCode == HttpStatusCode.TooManyRequests)
            {
                _claudeWaitUntil = Now + RetryAfterMs(resp);
                return Keep(Claude, id, name, "wait", plan, _claudeWaitUntil);
            }
            if (!resp.IsSuccessStatusCode) return Keep(Claude, id, name, "error", plan);

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var r = doc.RootElement;
            var windows = new List<AiWindow>();
            // five_hour e seven_day: { utilization: 0-100, resets_at: "2026-11-18T20:00:00Z" }
            foreach (var (field, wid, min) in new[] { ("five_hour", "session", 300L), ("seven_day", "week", 7 * 24 * 60L) })
            {
                if (!r.TryGetProperty(field, out var w) || w.ValueKind != JsonValueKind.Object) continue;
                if (!w.TryGetProperty("utilization", out var u) || u.ValueKind != JsonValueKind.Number) continue;
                long reset = 0;
                if (Str(w, "resets_at") is string rs && DateTimeOffset.TryParse(rs, out var dt)) reset = dt.ToUnixTimeMilliseconds();
                windows.Add(new(wid, Math.Clamp(u.GetDouble() / 100.0, 0, 1), reset, min));
            }
            return new(id, name, "ok", plan, windows, Now);
        }
        catch { return Keep(Claude, id, name, "error", plan); }
    }

    // ---------------- Codex ----------------

    static async Task<AiProvider?> FetchCodexAsync()
    {
        const string id = "codex", name = "Codex";
        string? token = null, account = null, plan = null;
        try
        {
            var home = Environment.GetEnvironmentVariable("CODEX_HOME");
            if (string.IsNullOrWhiteSpace(home)) home = Path.Combine(Home, ".codex");
            var path = Path.Combine(home, "auth.json");
            if (!File.Exists(path)) return new(id, name, "off", null, new(), Now);
            using var doc = JsonDocument.Parse(File.ReadAllText(path));
            if (doc.RootElement.TryGetProperty("tokens", out var t))
            {
                token = Str(t, "access_token")?.Trim();
                account = Str(t, "account_id")?.Trim();
                // Plano (plus, pro...) vem dentro do id_token, só como rótulo
                if (Str(t, "id_token") is string idt && JwtClaims(idt) is JsonElement c
                    && c.TryGetProperty("https://api.openai.com/auth", out var a)) plan = Str(a, "chatgpt_plan_type");
            }
        }
        catch { return new(id, name, "error", null, new(), Now); }

        if (string.IsNullOrEmpty(token) || string.IsNullOrEmpty(account)) return new(id, name, "off", null, new(), Now);

        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, CodexUrl);
            req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + token);
            req.Headers.TryAddWithoutValidation("ChatGPT-Account-Id", account);
            req.Headers.TryAddWithoutValidation("Accept", "application/json");
            req.Headers.TryAddWithoutValidation("Cache-Control", "no-cache, no-store");
            req.Headers.TryAddWithoutValidation("User-Agent", "Mose (Windows)");
            using var resp = await Http.SendAsync(req);
            if (resp.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) return Keep(Codex, id, name, "login", plan);
            if (resp.StatusCode == HttpStatusCode.TooManyRequests)
            {
                _codexWaitUntil = Now + RetryAfterMs(resp);
                return Keep(Codex, id, name, "wait", plan, _codexWaitUntil);
            }
            if (!resp.IsSuccessStatusCode) return Keep(Codex, id, name, "error", plan);

            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
            var windows = new List<AiWindow>();
            // rate_limit.primary_window / secondary_window: { used_percent, limit_window_seconds, reset_at (s) | reset_after_seconds }
            if (doc.RootElement.TryGetProperty("rate_limit", out var rl) && rl.ValueKind == JsonValueKind.Object)
            {
                foreach (var (field, wid) in new[] { ("primary_window", "session"), ("secondary_window", "week") })
                {
                    if (!rl.TryGetProperty(field, out var w) || w.ValueKind != JsonValueKind.Object) continue;
                    if (Num(w, "used_percent") is not double pct) continue;
                    long reset = 0;
                    if (Num(w, "reset_at") is double ra) reset = (long)(ra * 1000);
                    else if (Num(w, "reset_after_seconds") is double rs) reset = Now + (long)(rs * 1000);
                    long min = Num(w, "limit_window_seconds") is double sec ? (long)(sec / 60) : 0;
                    windows.Add(new(wid, Math.Clamp(pct / 100.0, 0, 1), reset, min));
                }
            }
            return new(id, name, "ok", plan, windows, Now);
        }
        catch { return Keep(Codex, id, name, "error", plan); }
    }

    /// <summary>Lê o login que o Claude Code guarda (~/.claude/.credentials.json). ok = false: arquivo ilegível.</summary>
    static (bool ok, string? token, string? plan, long expiresAt) ReadClaudeLogin()
    {
        try
        {
            var path = Path.Combine(Home, ".claude", ".credentials.json");
            if (!File.Exists(path)) return (true, null, null, 0);
            using var doc = JsonDocument.Parse(File.ReadAllText(path));
            var root = doc.RootElement;
            var oauth = root.TryGetProperty("claudeAiOauth", out var o) ? o : root;
            long exp = oauth.TryGetProperty("expiresAt", out var e) && e.ValueKind == JsonValueKind.Number ? (long)e.GetDouble() : 0;
            return (true, Str(oauth, "accessToken"), Str(oauth, "subscriptionType"), exp);
        }
        catch { return (false, null, null, 0); }
    }

    // Mose: renovação do login do Claude. O app do Claude (desktop) guarda o login em outro lugar e não atualiza o
    // arquivo; quem atualiza é o Claude Code de terminal ao ser usado. Então, vencido, o Mose roda o próprio Claude Code
    // com uma mensagem mínima no modelo mais leve (gasta um tiquinho do limite) e ele renova sozinho, do jeito oficial.
    // No máximo uma tentativa por hora; sem o Claude Code instalado, fica o aviso de antes.
    static long _lastRenew;
    const long RenewGapMs = 60 * 60 * 1000;

    static async Task<bool> RenewClaudeAsync()
    {
        if (Now - _lastRenew < RenewGapMs) return false;
        _lastRenew = Now;
        var exe = FindClaudeExe();
        if (exe == null) return false;
        try
        {
            var psi = new System.Diagnostics.ProcessStartInfo(exe)
            {
                UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardOutput = true, RedirectStandardError = true,
                WorkingDirectory = AppSettings.DataFolder,
            };
            foreach (var a in new[] { "-p", "ok", "--model", "haiku" }) psi.ArgumentList.Add(a);
            // Sem herdar variáveis de uma sessão do Claude (senão ele usaria o login do app e não renovaria o arquivo)
            foreach (var k in new List<string>(psi.Environment.Keys))
                if (k.StartsWith("CLAUDE", StringComparison.OrdinalIgnoreCase) || k.StartsWith("ANTHROPIC", StringComparison.OrdinalIgnoreCase))
                    psi.Environment.Remove(k);
            using var p = System.Diagnostics.Process.Start(psi);
            if (p == null) return false;
            _ = p.StandardOutput.ReadToEndAsync(); _ = p.StandardError.ReadToEndAsync();   // não deixa o processo travar
            var done = p.WaitForExitAsync();
            if (await Task.WhenAny(done, Task.Delay(90_000)) != done) { try { p.Kill(true); } catch { } return false; }
            return p.ExitCode == 0;
        }
        catch { return false; }
    }

    /// <summary>Botão "Entrar": abre o login oficial da ferramenta numa janela própria (o navegador abre e a
    /// pessoa entra lá; o Mose nunca vê a senha). Quando a janela fecha, lê de novo.
    /// Precisa porque o login do Claude Code de terminal vence com o tempo ("loginEnded: time_limit") e
    /// aí nem a renovação automática resolve; o app do Claude guarda o login dele à parte.</summary>
    public static bool Login(string id)
    {
        string? exe = id == "claude" ? FindClaudeExe() : FindExe("codex.cmd") ?? FindExe("codex.exe");
        if (exe == null) return false;
        try
        {
            var psi = new System.Diagnostics.ProcessStartInfo(exe, id == "claude" ? "auth login" : "login") { UseShellExecute = true, WorkingDirectory = Home };
            var p = System.Diagnostics.Process.Start(psi);
            if (p == null) return false;
            _ = Task.Run(async () => { try { await p.WaitForExitAsync(); _lastRenew = 0; Refresh(); } catch { } });
            return true;
        }
        catch { return false; }
    }

    static string? FindExe(string file)
    {
        foreach (var dir in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator))
        {
            try { var f = Path.Combine(dir.Trim(), file); if (File.Exists(f)) return f; } catch { }
        }
        return null;
    }

    static string? FindClaudeExe()
    {
        var local = Path.Combine(Home, ".local", "bin", "claude.exe");
        if (File.Exists(local)) return local;
        foreach (var dir in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator))
        {
            try { var f = Path.Combine(dir.Trim(), "claude.exe"); if (File.Exists(f)) return f; } catch { }
        }
        return null;
    }

    // ---------------- ajudantes ----------------

    /// <summary>Falhou: guarda a última leitura boa (os números continuam na tela, marcados com o status novo).</summary>
    static AiProvider Keep(AiProvider? last, string id, string name, string status, string? plan, long nextAt = 0) =>
        new(id, name, status, plan ?? last?.Plan, last?.Windows ?? new(), last?.FetchedAt ?? 0, nextAt);

    /// <summary>Quanto esperar depois de um 429: o Retry-After do servidor, no mínimo 5 min.</summary>
    static long RetryAfterMs(HttpResponseMessage resp)
    {
        long ms = 0;
        var ra = resp.Headers.RetryAfter;
        if (ra?.Delta is TimeSpan d) ms = (long)d.TotalMilliseconds;
        else if (ra?.Date is DateTimeOffset at) ms = at.ToUnixTimeMilliseconds() - Now;
        return Math.Max(ms, 5 * 60 * 1000);
    }

    static string? Str(JsonElement e, string key) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    static double? Num(JsonElement e, string key)
    {
        if (e.ValueKind != JsonValueKind.Object || !e.TryGetProperty(key, out var v)) return null;
        if (v.ValueKind == JsonValueKind.Number) return v.GetDouble();
        if (v.ValueKind == JsonValueKind.String && double.TryParse(v.GetString(), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var d)) return d;
        return null;
    }

    /// <summary>Parte do meio de um JWT (base64url) → JSON. Só para ler o rótulo do plano; nada é verificado aqui.</summary>
    static JsonElement? JwtClaims(string jwt)
    {
        try
        {
            var part = jwt.Split('.')[1].Replace('-', '+').Replace('_', '/');
            part = part.PadRight(part.Length + (4 - part.Length % 4) % 4, '=');
            using var doc = JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(part)));
            return doc.RootElement.Clone();
        }
        catch { return null; }
    }
}
