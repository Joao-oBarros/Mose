using System;
using System.IO;
using System.Windows.Forms;

namespace Mose;

/// <summary>
/// Informações do Mose instalado. O Mose não tem loja nem atualizador automático: é instalado (ou atualizado)
/// pelo install-mose.ps1 em %LOCALAPPDATA%\Programs\Mose, ou roda solto a partir do .zip para amigos.
/// </summary>
static class AppInfo
{
    /// <summary>Nunca é pacote da Microsoft Store (mantido para os trechos herdados que perguntam isso).</summary>
    public const bool IsStore = false;

    /// <summary>Versão "de verdade" (instalada ou do .zip), e não a cópia de desenvolvimento da pasta bin:
    /// só ela usa a pasta de dados "Mose" e mexe sozinha no "iniciar com o Windows".</summary>
    public static bool IsRelease { get; } = DetectRelease();

    /// <summary>Versão do Mose (do Mose.csproj, ex.: "0.1.0").</summary>
    public static string Version => Application.ProductVersion.Split('+')[0];

    static bool DetectRelease()
    {
        try
        {
            var dir = Path.GetFullPath(Path.GetDirectoryName(Environment.ProcessPath) ?? "").TrimEnd('\\');
            var installed = Path.GetFullPath(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Mose")).TrimEnd('\\');
            if (string.Equals(dir, installed, StringComparison.OrdinalIgnoreCase)) return true;
            // Cópia de desenvolvimento: roda de dentro de ...\bin\Debug ou ...\bin\Release do projeto
            return !dir.Contains(Path.DirectorySeparatorChar + "bin" + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
        }
        catch { return false; }
    }
}
