@echo off
rem =========================================================
rem  Preview do Mose: ve suas mudancas na sua maquina, sem instalar nada.
rem  1. fecha o Mose que estiver aberto (instalado ou de teste)
rem  2. compila o projeto
rem  3. abre o Mose de teste (modo --dev): salvou o CSS/JS/HTML, ele recarrega sozinho
rem  Para voltar ao Mose normal: feche o de teste (Sair) e abra "Mose" no menu Iniciar.
rem =========================================================
cd /d "%~dp0"
taskkill /im Mose.exe /f >nul 2>&1
echo Compilando...
dotnet build -c Release -v quiet -nologo
if errorlevel 1 (
  echo.
  echo Deu erro na compilacao. Veja a mensagem acima.
  pause
  exit /b 1
)
start "" "bin\Release\net8.0-windows10.0.19041.0\Mose.exe" --dev
echo Preview aberto!
