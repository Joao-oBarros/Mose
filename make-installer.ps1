# Gera dist\Mose-Setup-<versão>.exe (instalador). Precisa do Inno Setup 6 (winget install JRSoftware.InnoSetup).
# Uso: powershell -ExecutionPolicy Bypass -File make-installer.ps1
$ErrorActionPreference = 'Stop'
$iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 não encontrado. Instale com: winget install JRSoftware.InnoSetup' }
& (Join-Path $PSScriptRoot 'make-zip.ps1')   # monta dist\Mose (o mesmo conteúdo do zip)
$versao = ([xml](Get-Content (Join-Path $PSScriptRoot 'Mose\Mose.csproj'))).Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1
Push-Location $PSScriptRoot
& $iscc "/DVersao=$versao" installer.iss
Pop-Location
if ($LASTEXITCODE -ne 0) { throw 'Deu erro ao gerar o instalador.' }
Get-Item (Join-Path $PSScriptRoot "dist\Mose-Setup-$versao.exe") | ForEach-Object { "Pronto: $($_.FullName) ({0:N1} MB)" -f ($_.Length / 1MB) }
