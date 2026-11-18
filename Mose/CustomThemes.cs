using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Mose;

/// <summary>
/// Mose: "Meus temas". Cada tema é uma receita (só cores, degradês, brilho e movimento) guardada em
/// %APPDATA%\Mose\temas\&lt;id&gt;.json. Quem confere as regras e monta o visual é o JS (shared.js → cleanTheme),
/// toda vez que o tema é usado; aqui só guardamos, listamos e apagamos, com limite de tamanho e nome de arquivo seguro.
/// O tema escolhido fica no Skin das configurações como "custom:&lt;id&gt;".
/// </summary>
static class CustomThemes
{
    public const string Prefix = "custom:";
    const int MaxBytes = 16 * 1024;
    static readonly Regex IdOk = new("^[a-z0-9-]{1,48}$");

    static string Folder => Path.Combine(AppSettings.DataFolder, "temas");

    public static bool IsCustom(string? skin) => skin != null && skin.StartsWith(Prefix, StringComparison.Ordinal);

    static string? PathOf(string id) => IdOk.IsMatch(id) ? Path.Combine(Folder, id + ".json") : null;

    /// <summary>Receita do tema (ou null se não existir / estiver inválida).</summary>
    public static JsonElement? Get(string id)
    {
        try
        {
            var p = PathOf(id);
            if (p == null || !File.Exists(p) || new FileInfo(p).Length > MaxBytes) return null;
            using var doc = JsonDocument.Parse(File.ReadAllText(p));
            return doc.RootElement.ValueKind == JsonValueKind.Object ? doc.RootElement.Clone() : null;
        }
        catch { return null; }
    }

    /// <summary>Receita do tema escolhido, se for um tema próprio.</summary>
    public static JsonElement? ForSkin(string? skin) => IsCustom(skin) ? Get(skin![Prefix.Length..]) : null;

    public static bool Exists(string id) => Get(id) != null;

    /// <summary>Todos os temas próprios, do mais antigo para o mais novo.</summary>
    public static List<(string Id, JsonElement Theme)> List()
    {
        var list = new List<(string, JsonElement, DateTime)>();
        try
        {
            if (!Directory.Exists(Folder)) return new();
            foreach (var f in Directory.GetFiles(Folder, "*.json"))
            {
                var id = Path.GetFileNameWithoutExtension(f);
                if (Get(id) is JsonElement t) list.Add((id, t, File.GetCreationTimeUtc(f)));
            }
        }
        catch { }
        return list.OrderBy(x => x.Item3).Select(x => (x.Item1, x.Item2)).ToList();
    }

    /// <summary>Guarda uma receita nova e devolve o id (ou null se não der). O nome do arquivo vem do nome do tema.</summary>
    public static string? Save(JsonElement theme)
    {
        try
        {
            if (theme.ValueKind != JsonValueKind.Object) return null;
            var json = JsonSerializer.Serialize(theme, new JsonSerializerOptions { WriteIndented = true, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
            if (Encoding.UTF8.GetByteCount(json) > MaxBytes) return null;
            string name = theme.TryGetProperty("nome", out var n) && n.ValueKind == JsonValueKind.String ? n.GetString()! : "tema";
            var slug = Slug(name);
            Directory.CreateDirectory(Folder);
            var id = slug;
            for (int i = 2; File.Exists(Path.Combine(Folder, id + ".json")); i++) id = $"{slug}-{i}";
            File.WriteAllText(Path.Combine(Folder, id + ".json"), json);
            return id;
        }
        catch { return null; }
    }

    public static void Delete(string id)
    {
        try { var p = PathOf(id); if (p != null && File.Exists(p)) File.Delete(p); } catch { }
    }

    // "Timão Discreto!" → "timao-discreto"
    static string Slug(string s)
    {
        var norm = s.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var ch in norm)
        {
            if (System.Globalization.CharUnicodeInfo.GetUnicodeCategory(ch) == System.Globalization.UnicodeCategory.NonSpacingMark) continue;
            char c = char.ToLowerInvariant(ch);
            sb.Append(c is >= 'a' and <= 'z' or >= '0' and <= '9' ? c : '-');
        }
        var slug = Regex.Replace(sb.ToString(), "-+", "-").Trim('-');
        if (slug.Length > 40) slug = slug[..40].Trim('-');
        return slug.Length == 0 ? "tema" : slug;
    }
}
