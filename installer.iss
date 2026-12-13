; Instalador do Mose (Inno Setup 6). Gere com make-installer.ps1.
; Instala só para o usuário atual, sem pedir administrador.
#ifndef Versao
  #define Versao "0.6.0"
#endif

[Setup]
AppId={{6B0E5C1A-4F43-4B1B-9D52-4D6F0A7E5C21}
AppName=Mose
AppVersion={#Versao}
AppPublisher=João
DefaultDirName={autopf}\Mose
DefaultGroupName=Mose
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=Mose-Setup-{#Versao}
SetupIconFile=Mose\Mose.ico
UninstallDisplayIcon={app}\Mose.exe
LicenseFile=LICENSE
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=force
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked

[Files]
Source: "dist\Mose\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Mose"; Filename: "{app}\Mose.exe"
Name: "{autodesktop}\Mose"; Filename: "{app}\Mose.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Mose.exe"; Description: "{cm:LaunchProgram,Mose}"; Flags: nowait postinstall skipifsilent
