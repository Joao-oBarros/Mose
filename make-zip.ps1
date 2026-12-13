# Gera dist\Mose-para-amigos.zip: o Mose completo, que roda sem instalar nada (já traz o .NET junto).
# A pessoa extrai a pasta onde quiser e abre o Mose.exe. Precisa do WebView2, que já vem no Windows 11
# (no Windows 10 atualizado também).
# Uso: powershell -ExecutionPolicy Bypass -File make-zip.ps1
$ErrorActionPreference = 'Stop'
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

$project = Join-Path $PSScriptRoot 'Mose\Mose.csproj'
$dist = Join-Path $PSScriptRoot 'dist'
$stage = Join-Path $dist 'Mose'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force $stage | Out-Null

Write-Host 'Compilando o Mose (com o .NET junto)...'
dotnet publish $project -c Release -r win-x64 --self-contained true -o $stage -nologo -v quiet `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -p:DebugType=none
if ($LASTEXITCODE -ne 0) { throw 'Deu erro na compilação.' }

Copy-Item (Join-Path $PSScriptRoot 'LICENSE') (Join-Path $stage 'LICENSE.txt')
@'
MOSE
====
1. Extraia esta pasta onde quiser (ex.: Documentos). Não rode de dentro do .zip.
2. Abra o Mose.exe.
3. Se aparecer "O Windows protegeu o computador": clique em "Mais informações" e depois em "Executar assim mesmo"
   (o app não tem assinatura digital, só isso).

A ilha aparece no topo da tela. Passe o mouse para abrir; para mudar de lugar, segure a barrinha no alto dela e leve
para qualquer borda. O ícone de paleta na ilha e no mixer troca o tema. O mixer abre com Ctrl + Alt + V ou pelo ícone perto do relógio.

Uso das IAs: aparece sozinho se você usa o Claude Code ou o Codex neste PC (ele lê o login que já está aqui).

Para remover: ícone perto do relógio > Sair, e apague a pasta. As configurações ficam em %APPDATA%\Mose.

Créditos: projeto pessoal do João. Parte do Volum (Esdras Tomé) e se inspira no Codenotch (Vinz), ambos MIT. Detalhes no LICENSE.txt.
'@ | Set-Content (Join-Path $stage 'LEIA-ME.txt') -Encoding utf8

$zip = Join-Path $dist 'Mose-para-amigos.zip'
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path $stage -DestinationPath $zip
Write-Host ("Pronto: $zip ({0:N1} MB)" -f ((Get-Item $zip).Length / 1MB))
