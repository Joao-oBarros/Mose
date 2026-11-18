# Instala (ou atualiza) o Mose neste PC, sem loja nem instalador:
#  1. fecha o Mose que estiver aberto
#  2. compila a versão final em %LOCALAPPDATA%\Programs\Mose
#  3. cria o atalho no menu Iniciar
#  4. abre o Mose (na primeira vez ele já liga o "Iniciar com o Windows"; dá para desligar em Configurações → Geral)
# Uso: clique com o botão direito → "Executar com o PowerShell", ou: powershell -ExecutionPolicy Bypass -File install-mose.ps1
# Para desinstalar: feche o Mose (bandeja → Sair), apague a pasta %LOCALAPPDATA%\Programs\Mose e o atalho "Mose" do menu Iniciar.
$ErrorActionPreference = 'Stop'
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

$project = Join-Path $PSScriptRoot 'Mose\Mose.csproj'
$target = Join-Path $env:LOCALAPPDATA 'Programs\Mose'

Get-Process Mose -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500

# Pasta limpa a cada instalação (as configurações ficam em %APPDATA%\Mose, não aqui)
if (Test-Path $target) { Remove-Item $target -Recurse -Force }

Write-Host 'Compilando o Mose...'
dotnet publish $project -c Release -r win-x64 --self-contained false -o $target -nologo -v quiet
if ($LASTEXITCODE -ne 0) { throw 'Deu erro na compilação.' }

$exe = Join-Path $target 'Mose.exe'
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Mose.lnk'
$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut($startMenu)
$lnk.TargetPath = $exe
$lnk.WorkingDirectory = $target
$lnk.IconLocation = "$exe,0"
$lnk.Description = 'Mose: mixer, ilha e uso das IAs'
$lnk.Save()

# Abre a partir da própria pasta (senão o Mose "prende" a pasta do projeto e ela não pode ser movida ou apagada)
Start-Process $exe -WorkingDirectory $target
Write-Host "Mose instalado em $target"
