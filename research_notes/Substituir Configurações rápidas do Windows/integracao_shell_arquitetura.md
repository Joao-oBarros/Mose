# Integração com o shell e arquitetura: substituir as Configurações rápidas (Quick Settings) do Windows 11 24H2/25H2 por um painel próprio

Escopo: app desktop não empacotado (C# .NET 8, WinForms + WebView2, usuário padrão, sem admin) que já intercepta o clique esquerdo nos ícones de som/rede/bateria (WH_MOUSE_LL + UI Automation em `SystemTray.OmniButtonCenter` / `SystemTray.AccentButton` no explorer.exe; painel nativo = `ShellHost.exe`, classe de janela `ControlCenterWindow`).
Pesquisa feita em 24/11/2026. Níveis usados: **oficial** (documentado pela Microsoft), **não documentado** (funciona, usado por projetos conhecidos, sem contrato), **frágil** (depende de símbolos internos, árvore XAML ou timing; quebra com atualização).
Verificação local (esta máquina, Windows 11 build 10.0.26200 = 25H2, 24/11/2026): `ShellHost.exe` em execução em `C:\Windows\System32\ShellHost.exe`; chave de layout das Configurações rápidas lida no registro (ver seção 7).

## 1. Interceptar Win+A (e Win+N)

### Takeaway
`RegisterHotKey` não serve para Win+A: atalhos com a tecla Windows são reservados ao sistema. O caminho viável é WH_KEYBOARD_LL engolindo o `A` enquanto Win está pressionado e injetando uma "tecla fantasma" antes de soltar o Win, para o menu Iniciar não abrir — é exatamente o que AutoHotkey (`A_MenuMaskKey`) e PowerToys Keyboard Manager (`DUMMY_KEY = 0xFF`) fazem. Nível: **não documentado, mas estável** (técnica antiga e amplamente usada).

### Cited Findings
- Documentação de `RegisterHotKey`: "Keyboard shortcuts that involve the WINDOWS key are reserved for use by the operating system"; a função também falha se a combinação já estiver registrada por outro — [RegisterHotKey (learn.microsoft.com)](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-registerhotkey)
- Relatos de combinações Win+letra silenciosamente ignoradas a partir do Windows 10 (ex.: Win+J) — [wxPython discuss](https://discuss.wxpython.org/t/binding-some-global-hotkeys-fails-on-windows-10/34247); Raymond Chen nota que novos atalhos Win são adicionados com o tempo e a reserva é difícil de descobrir — [The Old New Thing, 30/11/2007](https://devblogs.microsoft.com/oldnewthing/20071130-00/?p=24333)
- No hook de teclado de baixo nível, retornar valor diferente de zero "prevent[s] the system from passing the message to the rest of the hook chain or the target window procedure" — [LowLevelKeyboardProc](https://learn.microsoft.com/en-us/windows/win32/winmsg/lowlevelkeyboardproc)
- AutoHotkey: o Iniciar e a barra de menus ativam quando Win/Alt é solto sozinho; por isso o AHK envia automaticamente uma "mask key" após um hotkey suprimido com Win pressionado. Padrão atual `vk11sc01D` (Ctrl esquerdo); sugere `vkE8` (não atribuído) e alerta que a Microsoft pode atribuir efeito a códigos "não atribuídos" (ex.: vk07 passou a abrir a Game Bar) — [A_MenuMaskKey (AutoHotkey v2)](https://www.autohotkey.com/docs/v2/lib/_MenuMaskKey.htm)
- PowerToys Keyboard Manager: `DUMMY_KEY = 0xFF` ("Dummy key event used in between key up and down events to prevent certain global events from happening") e `KEYBOARDMANAGER_SUPPRESS_FLAG = 0x111` em `dwExtraInfo` para marcar eventos próprios — [KeyboardManagerConstants.h](https://github.com/microsoft/PowerToys/blob/main/src/modules/keyboardmanager/common/KeyboardManagerConstants.h); envio do par down/up do dummy em [Helpers.cpp](https://github.com/microsoft/PowerToys/blob/main/src/modules/keyboardmanager/common/Helpers.cpp)
- Um mod Windhawk em produção abre a página "Som" nativa enviando via `SendInput` a sequência Win+Ctrl+V (atalho nativo do painel de som) — mostra que injetar atalhos Win de processo de usuário funciona no 24H2+ — [refined-quick-settings-and-sound.wh.cpp, `OpenNativeSound()`](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/refined-quick-settings-and-sound.wh.cpp)

### Inferences
- Receita para o Mose: no WH_KEYBOARD_LL, rastrear estado de LWin/RWin (pelo próprio hook, porque `GetAsyncKeyState` ainda não reflete a tecla dentro do callback — ver nota na doc do LowLevelKeyboardProc); em `A` keydown com Win pressionado → retornar 1 (engolir) e postar para a thread de UI "abrir painel"; engolir também o keyup do `A`; antes do keyup do Win, injetar `vkE8` (ou 0xFF) down/up com `dwExtraInfo` marcado para o próprio hook ignorar. Ignorar eventos com flag `LLKHF_INJECTED` que não sejam seus.
- Win+N abre a Central de Notificações (outro painel, `ShellExperienceHost`/ShellHost); só interceptar se o Mose também for substituí-la. Win+Ctrl+V (página de som) e Win+K (Cast) também abrem subpáginas do painel nativo — decidir se cada um deve ir para o Mose.
- `RegisterHotKey` pode ser testado em tempo de execução (checar retorno/GetLastError), mas não contar com ele para Win+A.

### Gaps
- Não encontrei documentação oficial listando Win+A como reservado especificamente; a reserva é genérica para "WINDOWS key". Não testei nesta máquina se `RegisterHotKey(MOD_WIN, 'A')` retorna erro.
- Não verifiquei se, no 25H2, o shell trata Win+A via hotkey registrado no explorer (afetaria a ordem hook → shell); hooks LL rodam antes da entrega ao alvo, então a inferência é que engolir funciona.

## 2. Outros caminhos que abrem o painel nativo e fallback "detectar e fechar"

### Takeaway
O painel abre por: clique/toque nos ícones da bandeja, teclado (foco no ícone + Enter/Espaço), Win+A, Win+Ctrl+V/Win+K (subpáginas) e, possivelmente, o protocolo `ms-actioncenter:` (não documentado para o painel de Configurações rápidas). Um hook de mouse cobre só o clique; um fallback com `SetWinEventHook` (evento de foreground/show de `ControlCenterWindow`) pega os demais, mas fechar depois de aberto sempre gera um "piscar". Ocultar a janela nativa (estilo FluentFlyout/HideVolumeOSD) é técnica comprovada para o OSD de volume no explorer, mas não encontrei ninguém aplicando ao `ControlCenterWindow` do ShellHost. Nível: **não documentado + frágil**.

### Cited Findings
- `SetWinEventHook` (oficial) permite ouvir `EVENT_SYSTEM_FOREGROUND` / `EVENT_OBJECT_SHOW` fora de contexto (`WINEVENT_OUTOFCONTEXT`), sem injetar DLL — [SetWinEventHook](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setwineventhook)
- Mods Windhawk identificam o painel no 24H2+ exatamente pela classe `ControlCenterWindow` dentro do `ShellHost.exe` (e, no layout antigo, `Windows.UI.Core.CoreWindow` em ShellExperienceHost com descrição de thread `QuickActions`) — [shell-flyout-positions.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/shell-flyout-positions.wh.cpp); [refined-quick-settings-and-sound.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/refined-quick-settings-and-sound.wh.cpp)
- Técnica FluentFlyout para sumir com o OSD de volume nativo (derivada de gpkgpk/HideVolumeOSD): procura `XamlExplorerHostIslandWindow` → filho `Windows.UI.Composition.DesktopWindowContentBridge` ("DesktopWindowXamlSource") → `Windows.UI.Input.InputSite.WindowClass`; aplica `WS_EX_LAYERED | WS_EX_TRANSPARENT`, `SetWindowPos(-99999,-99999)` e `ShowWindow(SW_SHOWMINNOACTIVE)`; restaura o estilo original para reexibir — [FluentFlyout VolumeMixerWindow.xaml.cs (commit de 24/11/2026)](https://github.com/unchihugo/FluentFlyout/blob/master/FluentFlyoutWPF/Windows/VolumeMixerWindow.xaml.cs); origem: [HideVolumeOSD](https://github.com/UnlimitedStack/HideVolumeOSD)
- Release FluentFlyout v2.11.0 oferece opção que "will disable Windows 11's native volume flyout" — [newreleases.io / FluentFlyout v2.11.0](https://newreleases.io/project/github/unchihugo/FluentFlyout/release/v2.11.0)
- Protocolo: `ms-settings:controlcenter` abre uma página do app Configurações, não o painel — [Launch the Windows Settings app](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings); `ms-actioncenter:` é citado por terceiros como protocolo dos painéis (Notification Center/Quick Settings) — [Appuals](https://appuals.com/youll-need-a-new-app-to-open-this-ms-actioncenter-link), [WinAero](https://winaero.com/windows-11-uri-commands-to-launch-apps-directly/amp)

### Inferences
- Ordem recomendada de defesa: (1) hook de mouse (já existe) + hook de teclado para Win+A → abre o Mose sem o nativo aparecer; (2) `SetWinEventHook(EVENT_OBJECT_SHOW/EVENT_SYSTEM_FOREGROUND)` filtrando processo `ShellHost.exe` + classe `ControlCenterWindow` como rede de segurança para toque, teclado no ícone, Narrador, URI etc.; ao detectar, fechar o nativo e abrir o Mose. Fechar: o mais limpo é enviar Esc ao painel em foreground (o painel fecha ao perder foco/Escape — comportamento observado de flyouts, não documentado); alternativa: ativar a janela do Mose (o painel nativo fecha ao desativar). Evitar `WM_CLOSE`/`DestroyWindow` em janela de outro processo do shell.
- Ocultar o `ControlCenterWindow` por estilo/posição (técnica HideVolumeOSD) é arriscado: diferente do OSD (janela no explorer, reutilizada e sem foco), o painel é uma janela ativável, com animação de entrada, gerenciada pelo próprio ShellHost (que a reposiciona — ver `shell-flyout-positions`, que precisa hookear de dentro do processo para movê-la). Mexer de fora pode deixar o painel "aberto invisível" segurando foco/teclado. Se ShellHost rodar com integridade acima de média ou com UIAccess, `SetWindowLong/SetWindowPos` de fora falharia por UIPI (não verificado).
- `ms-actioncenter:controlcenter/` não tem documentação oficial; tratar como gatilho possível a cobrir pelo fallback, não como API.

### Gaps
- Não verifiquei o nível de integridade/UIAccess do `ShellHost.exe` (exige ferramenta como Process Explorer). Isso decide se o Mose consegue alterar estilo/posição da janela de fora.
- Não encontrei projeto que esconda o `ControlCenterWindow` de fora do processo; também não encontrei medição de quanto dura o "piscar" no fallback.
- Não confirmei a sintaxe exata `ms-actioncenter:controlcenter/` em fonte confiável.

## 3. Alternativa Windhawk (hook dentro do explorer/ShellHost)

### Takeaway
Windhawk permite interceptar o clique **antes** do shell agir, dentro do explorer.exe, por símbolos internos: `VolumeSystemTrayIconDataModel::OnIconClicked` (usado pelo mod Taskbar Volume Control) ou, mais genérico, `SystemTray::implementation::IconView::OnTappedHandler` (usado pelo Refined Quick Settings and Sound para trocar o clique do ícone de volume pela página Som). Isso elimina o piscar e cobre mouse, toque e caneta, mas exige Windhawk instalado e injetando em processos do sistema, e quebra a cada mudança de símbolos. Nível: **frágil** (mas mantido ativamente pela comunidade).

### Cited Findings
- Hook de clique no ícone de volume: em `SystemTray.dll` o símbolo é `winrt::impl::produce<winrt::SystemTray::implementation::VolumeSystemTrayIconDataModel, winrt::SystemTray::IIconDataModel>::OnIconClicked(void*)` (implementação inlined no thunk COM); em outro módulo, `winrt::SystemTray::implementation::VolumeSystemTrayIconDataModel::OnIconClicked(IconClickedEventArgs const&)`. O mod retorna `S_OK` sem chamar o original para "consumir" o clique (ex.: middle-click para mudo) — [taskbar-volume-control.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/taskbar-volume-control.wh.cpp)
- Hook mais amplo: `winrt::SystemTray::implementation::IconView::OnTappedHandler(IInspectable const&, TappedRoutedEventArgs)` em `SystemTray.dll`; o comentário do autor: interceptar "before it activates Quick Settings. A later UIElement.Tapped subscription cannot cancel an action already performed by this handler"; marca `args.Handled(true)` e não chama o original — [refined-quick-settings-and-sound.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/refined-quick-settings-and-sound.wh.cpp)
- Esse mod declara compatibilidade "Windows 11 24H2 or later (Quick Settings hosted by ShellHost), x86-64", testado no build 26300 e alerta que depende de "internal shell XAML elements and symbols which can change with Windows updates"; injeta em `explorer.exe` e `ShellHost.exe`; descobre o Control Center por hooks de interface COM em `ControlCenter.dll` + árvore XAML pública (sem XAML Diagnostics) — mesma fonte
- "Windows 11 Notification Center Styler" (v1.8) injeta em `ShellExperienceHost.exe` e `ShellHost.exe` e aplica estilos XAML por alvo; o guia de estilos endereça tiles por AutomationId, ex. `ControlCenter.PaginatedToggleButton#ToggleButton[AutomationProperties.AutomationId=Microsoft.QuickAction.WiFi]` — [windows-11-notification-center-styler.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/windows-11-notification-center-styler.wh.cpp); [windows-11-notification-center-styling-guide](https://github.com/ramensoftware/windows-11-notification-center-styling-guide)
- "Windows 10 Action Center Restorer on Windows 11 24H2+" mostra outra via: virtualiza `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Control Center\UseLiteLayout = 1` só dentro dos processos injetados (hook de `RegGetValueW`/`RegQueryValueExW`/`RegOpenKeyExW`) para o shell abrir o painel antigo — [windows-10-action-center-restorer.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/windows-10-action-center-restorer.wh.cpp)
- Outros mods que tocam o mesmo painel: `quick-share-tile`, `quick-settings-media-progress-bar`, `notification-center-follows-taskbar`, `floating-taskbar` (todos hookeiam `ControlCenter.dll`) — [windhawk-mods/mods](https://github.com/ramensoftware/windhawk-mods/tree/main/mods)

### Inferences
- Arquitetura híbrida possível: um mod Windhawk mínimo e próprio do Mose que, no `IconView::OnTappedHandler`, marca `Handled` e avisa o Mose (ex.: `PostMessage` para uma janela registrada ou named pipe) — sem piscar, cobre toque. O Mose continua funcionando sem Windhawk usando o hook de mouse atual como plano B.
- O Notification Center Styler consegue esconder/reestilizar tiles (ex. `Visibility=Collapsed`) mas não "substitui" o painel; esconder o painel inteiro por estilo deixaria uma janela invisível com foco — pior que fechar.
- Prós vs. hook atual: sem piscar, sem UIA polling, cobre toque/caneta. Contras: dependência de terceiro com injeção em processos do sistema (antivírus/antitrapaça podem reclamar), quebra por atualização, só x64, conflitos entre mods que mexem no mesmo controle (o próprio mod Refined pede para desativar outros).

### Gaps
- Não verifiquei se existem equivalentes `NetworkSystemTrayIconDataModel` / `BatterySystemTrayIconDataModel::OnIconClicked`; o `IconView::OnTappedHandler` parece cobrir todos os ícones (o mod filtra pelo de volume), mas não testei.
- Não verifiquei se o clique por teclado (Enter no ícone) passa por `OnTappedHandler` (provavelmente não; seria outro handler de Invoke).

## 4. Ler/acionar tiles nativos via UI Automation do `ControlCenterWindow`

### Takeaway
Os tiles nativos expõem AutomationIds estáveis `Microsoft.QuickAction.*` e há catálogos públicos de automação (UIAL) que clicam neles, então **ler o estado e alternar com o painel aberto e visível** é viável. Abrir o painel "escondido fora da tela" para acionar tiles sem o usuário ver não tem precedente encontrado e é frágil (abre com animação e foco, precisa da página certa do paginador, e o painel some ao perder foco). Nível: **não documentado / frágil**.

### Cited Findings
- AutomationIds existem como strings em `QuickActionsDataModel.dll` e `NetworkUX.dll` (ex. `Microsoft.QuickAction.WiFi`) — [WinDLLsExports 10.0.22622.601](https://github.com/WinDLLsExports/10_0_22622_601)
- Catálogo UIAL com contextos para Configurações rápidas do Windows 11 (ex. `WifiButton [ControlType="Button", AutomationId="Microsoft.QuickAction.WiFi"]`, `ToggleWifiButton`) — [Remi05/uial_catalog windows11/quick_settings.uial](https://github.com/Remi05/uial_catalog/blob/main/windows11/quick_settings.uial)
- Os tiles são `ControlCenter.PaginatedToggleButton` dentro de um paginador (`QuickActionsPager`, um `PipsPager`), ou seja, só a página visível está necessariamente materializada — [styling guide](https://github.com/ramensoftware/windows-11-notification-center-styling-guide); [refined-quick-settings-and-sound.wh.cpp](https://github.com/ramensoftware/windhawk-mods/blob/main/mods/refined-quick-settings-and-sound.wh.cpp)
- Lista completa de tiles desta máquina (25H2, 26200), lida do registro em 24/11/2026: WiFi, Bluetooth, Cellular, WindowsStudio, AirplaneMode, Accessibility, Vpn, RotationLock, BatterySaver, EnergySaverAcOnly, LiveCaptions, BlueLightReduction, MobileHotspot, NearShare, ColorProfile, Cast, ProjectL2, LocalBluetooth, A9, AudioSharing, PowerBattery, MobileDevices; sliders Brightness e VolumeNoTimer (verificação local, ver seção 7)

### Inferences
- Uso realista: (a) ler estado só quando o painel nativo estiver aberto (pouco útil para um substituto); (b) para tiles sem API pública (Near Share, Live Captions, Cast, Project, Acessibilidade, Hotspot), preferir abrir a superfície nativa equivalente (ex.: `ms-settings:` específico, Win+K para Cast, Win+P para Projetar, Win+Ctrl+L para legendas ao vivo) em vez de pilotar o painel escondido.
- "Abrir escondido + Toggle() + fechar" exige: abrir (Win+A injetado), esperar a janela, navegar até a página do tile no pager, `TogglePattern.Toggle()` ou `InvokePattern.Invoke()`, fechar — tudo com o painel visível por ~centenas de ms, a menos que se oculte a janela (riscos da seção 2). Alto custo para pouco ganho.

### Gaps
- Não encontrei nenhum projeto que acione tiles nativos com o painel oculto.
- Não verifiquei se os tiles expõem `TogglePattern` (ToggleState) ou só `InvokePattern` no 25H2.

## 5. Identidade de pacote para app não empacotado (packaging with external location / sparse package)

### Takeaway
Oficial e suportado desde 10.0.19041: um pacote de identidade assinado, registrado com `AddPackageByUriAsync` + `ExternalLocationUri`, dá ao exe atual (sem mudar instalador) identidade de pacote — notificações toast, tarefas em segundo plano, startup task, extensões, e **prompts de consentimento de privacidade** (ex.: localização, que o Windows exige para ler SSID do Wi-Fi). Para uso pessoal funciona com certificado autoassinado confiado em `Cert:\CurrentUser\TrustedPeople` (sem admin). Vale a pena só se o Mose precisar de SSID/rádios com consentimento ou de toasts nativos; para o resto, não.

### Cited Findings
- Benefícios declarados: "toast and push notifications, background tasks, app extensions, share targets, file associations, startup tasks, privacy consent prompts, and Windows AI Foundry APIs — all without switching to full MSIX packaging" — [Grant package identity by packaging with external location manually (atualizado em 03/10/2026)](https://learn.microsoft.com/en-us/windows/apps/desktop/modernize/grant-identity-to-nonpackaged-apps)
- Manifesto: `uap10:AllowExternalContent=true`, capacidades `runFullTrust` e `unvirtualizedResources`, `Application` com `uap10:TrustLevel="mediumIL"` e `uap10:RuntimeBehavior="win32App"`, `AppListEntry="none"`; o exe precisa de um manifesto lado a lado com `<msix publisher= packageName= applicationId=>` idênticos — mesma fonte
- Empacotar com `MakeAppx.exe pack ... /nv`; assinar com `SignTool`; certificado autoassinado exige importar o `.cer` público em `Cert:\CurrentUser\TrustedPeople` (per-user, sem elevação), senão `CERT_E_UNTRUSTEDROOT (0x800B0109)`; `LocalMachine` exige elevação — mesma fonte
- Registro per-user: `PackageManager.AddPackageByUriAsync(packageUri, new AddPackageOptions { ExternalLocationUri = ... })`; erros comuns: `0x80073CF9` (versão já registrada), `0x80073D54` (manifestos não batem), identidade ausente se o caminho externo não for exatamente a pasta do exe — mesma fonte
- Apps que usam câmera, microfone ou localização ganham toggle próprio em Privacidade e prompt de consentimento — mesma fonte; sample oficial: [PackageWithExternalLocation](https://aka.ms/sparsepkgsample)
- Caminho alternativo no Visual Studio — [Grant identity in Visual Studio](https://learn.microsoft.com/windows/apps/desktop/modernize/grant-identity-to-nonpackaged-apps-visual-studio); visão geral — [Overview](https://learn.microsoft.com/windows/apps/desktop/modernize/grant-identity-to-nonpackaged-apps-overview)

### Inferences
- Para o Mose (pessoal, distribuído a amigos via zip): o certificado autoassinado obriga cada amigo a importar o `.cer` (dá para fazer no `install-mose.ps1` per-user, sem admin). O instalador atual (`%LOCALAPPDATA%\Programs\Mose`) é compatível porque a pasta externa é fixa.
- Capacidades como `wiFiControl`, `radios`, `bluetooth`, `location` são declaradas como `DeviceCapability`; o ganho prático principal é o consentimento de **localização** para o SSID (desde 24H2, apps desktop sem consentimento de localização perdem acesso a SSID/BSSID — tema da outra frente de pesquisa, não verificado aqui).
- Custo: SDK (MakeAppx/SignTool), versionar o pacote a cada mudança do manifesto, desregistrar no desinstalador. Para um app pessoal, adiar até existir uma função que realmente precise.

### Gaps
- Não verifiquei nesta frente quais APIs de rádio/Wi-Fi exigem identidade vs. só consentimento de localização em app não empacotado (fica para a frente de APIs).

## 6. Como projetos de flyout substituto se estruturam (posição, DPI, fechar ao perder foco)

### Takeaway
Os projetos maduros (EarTrumpet, FluentFlyout, ModernFlyouts) ancoram o flyout na barra de tarefas usando `SHAppBarMessage(ABM_GETTASKBARPOS / ABM_GETSTATE)` para borda e auto-ocultar, `GetDpiForMonitor`/`GetDpiForWindow` para escala por monitor e `MonitorFromPoint` para o monitor do cursor/clique, e fecham ao desativar. Nenhum projeto aberto encontrado substitui o painel de Configurações rápidas inteiro; os existentes cobrem mídia/volume/brilho/OSD.

### Cited Findings
- EarTrumpet `WindowsTaskbar.cs`: `FindWindow("Shell_TrayWnd")`, `SHAppBarMessage(GetTaskbarPos)` ("Understands Taskbar auto-hide"), `SHAppBarMessage(GetState)` com `ABS_AUTOHIDE`, `GetDpiForWindow` — [EarTrumpet WindowsTaskbar.cs](https://github.com/File-New-Project/EarTrumpet/blob/master/EarTrumpet/Interop/Helpers/WindowsTaskbar.cs)
- FluentFlyout (WPF, GPL-3.0) usa `MonitorFromPoint(cursor, DEFAULTTONEAREST)` e `GetDpiForMonitor(MDT_EFFECTIVE_DPI)` em `MonitorUtil.cs` — [FluentFlyout repo](https://github.com/unchihugo/FluentFlyout)
- ModernFlyouts (MIT) substituía flyouts de volume, brilho, modo avião e lock keys; listado como descontinuado — [ModernFlyouts](https://github.com/ShankarBUS/ModernFlyouts)
- Microsoft está testando novas Configurações rápidas (dark mode, "Edit quick settings" por botão) no build 26300.7965 via ViVeTool IDs 59956305 e 59149945 (artigo de 11/03/2026) — [Pureinfotech](https://pureinfotech.com/windows-11-26h2-quick-settings-dark-mode-toggle/)

### Inferences
- Convenções práticas para o Mose: ancorar no canto da área de trabalho do monitor da barra que recebeu o clique (`MonitorInfo.rcWork`), margem ~12 px (convenção visual dos flyouts do Win11, não documentada), entrar com deslize curto de baixo; considerar barras secundárias (`Shell_SecondaryTrayWnd`) em multi-monitor; usar `WM_ACTIVATE(WA_INACTIVE)` / `Deactivate` para fechar; ignorar o clique que reabre no mesmo ícone logo após fechar (debounce ~200 ms) para o ícone funcionar como toggle.
- O redesenho do 26H2 pode trocar classes/AutomationIds (`ControlCenterWindow`, `SystemTray.OmniButtonCenter`), então isolar todas as strings de identificação num único módulo com detecção por versão.

### Gaps
- Não li o código de ModernFlyouts/Rectify11/TranslucentFlyouts nesta rodada; não encontrei "clone de Quick Settings" WinUI aberto e ativo.

## 7. Personalizar/reordenar tiles: onde o Windows guarda o layout nativo

### Takeaway
No 24H2/25H2 o layout fica em `HKCU\Control Panel\Quick Actions\Control Center`, valor `UserLayoutPaginated` (REG_SZ com JSON: páginas "Toggles" e "Sliders" com `FriendlyName` = `Microsoft.QuickAction.*`). Ler é seguro e útil para espelhar a ordem do usuário na primeira execução; escrever é não documentado. Recomendação: configuração própria do Mose, com importação opcional do layout nativo.

### Cited Findings
- Verificação local (25H2 build 26200, 24/11/2026): existem `HKCU\Control Panel\Quick Actions\Control Center` com `UserLayoutPaginated` (JSON listado na seção 4) e `PreviousControlCenterHeight` (QWORD), e uma chave vazia `HKCU\Control Panel\Quick Actions\Pinned` (dado observado nesta máquina, não documentado).
- Scripts de terceiros escrevem em `HKCU\Control Panel\Quick Actions\Control Center\Unpinned` com valores `Microsoft.QuickAction.WiFi` (REG_NONE) para tirar tiles — [threader/AltanOS harden-AltanOS.cmd](https://github.com/threader/AltanOS/blob/main/src/harden-AltanOS.cmd)
- Documentação de fabricantes (Mobile/Windows customization) usa os mesmos IDs `Microsoft.QuickAction.*` — [commercialization-public configure-quick-settings.md](https://github.com/Banani-Rath/commercialization-public/blob/main/customize/mobile/mcsf/configure-quick-settings.md)
- Microsoft planeja restaurar a personalização de botões nas novas Configurações rápidas — [Pureinfotech](https://pureinfotech.com/windows-11-26h2-quick-settings-dark-mode-toggle/)

### Inferences
- Espelhar 1x (importar ordem) é barato; sincronizar continuamente não compensa (formato pode mudar no 26H2). Não escrever na chave nativa.

### Gaps
- Não verifiquei se a CloudStore (`...\CloudStore\Store\DefaultAccount\Current`) ainda guarda algo de Quick Actions no 25H2 (busca rápida nessa chave não achou entradas com "quickaction/controlcenter").

## 8. Riscos: antivírus/antitrapaça, LowLevelHooksTimeout, UIPI, multi-monitor

### Takeaway
Hooks LL são legítimos mas: o Windows remove silenciosamente o hook se o callback passar do `LowLevelHooksTimeout` (máx. 1000 ms desde o 1709); hooks de processo de integridade média não veem entrada destinada a janelas elevadas (UIPI); e hooks de teclado globais são sinal clássico de keylogger para heurísticas de AV/antitrapaça. Nível: riscos **documentados** (timeout) e **comunitários** (UIPI, AV).

### Cited Findings
- Timeout: o callback deve terminar antes de `HKCU\Control Panel\Desktop\LowLevelHooksTimeout`; "on Windows 7 and later, the hook is silently removed without being called. There is no way for the application to know whether the hook is removed"; desde o Windows 10 1709 o máximo é 1000 ms. A Microsoft recomenda thread dedicada que repassa o trabalho e retorna na hora, e sugere Raw Input para só monitorar — [LowLevelKeyboardProc](https://learn.microsoft.com/en-us/windows/win32/winmsg/lowlevelkeyboardproc); [LowLevelMouseProc](https://learn.microsoft.com/windows/win32/winmsg/lowlevelmouseproc)
- O hook LL é chamado no contexto da thread que o instalou, por mensagem; a thread precisa de loop de mensagens — [LowLevelKeyboardProc](https://learn.microsoft.com/en-us/windows/win32/winmsg/lowlevelkeyboardproc)
- UIPI: relatos de WH_MOUSE_LL deixando de disparar com Gerenciador de Tarefas (elevado) em primeiro plano; contorno é `uiAccess="true"` (exige assinatura e instalação em pasta protegida) — [Microsoft Q&A](https://learn.microsoft.com/en-in/answers/questions/2259268/blocking-mouse-hook-for-a-vb-net-application-when); [UIPI (Wikipedia)](https://en.wikipedia.org/wiki/User_Interface_Privilege_Isolation)

### Inferences
- Para o Mose: rodar os dois hooks numa thread dedicada com loop próprio, sem UIA nem I/O dentro do callback (UIA síncrona no callback é o caminho mais provável para estourar 1000 ms e perder o hook silenciosamente); reinstalar o hook periodicamente ou ao detectar inatividade (não há notificação de remoção).
- Com janela elevada em foco, o clique na bandeja vai para o explorer (não elevado), então o hook de mouse ainda deve funcionar para a bandeja; já Win+A com app elevado em foco pode não passar pelo hook → o fallback `SetWinEventHook` cobre (inferência, não testado).
- Antitrapaça (jogos com kernel anti-cheat) e alguns AV podem sinalizar hooks de teclado globais; manter o hook de teclado opcional (ligável nas configurações) e instalar só quando o recurso "substituir Win+A" estiver ativo. Assinar o exe reduz alertas.
- Multi-monitor: os ícones de sistema também aparecem em barras secundárias (`Shell_SecondaryTrayWnd`) no 24H2+; posicionar no monitor do clique, não no principal.

### Gaps
- Não encontrei documentação oficial da Microsoft descrevendo o bloqueio UIPI para hooks LL; só fontes comunitárias.
- Não encontrei relatos específicos de antitrapaça (Vanguard, EAC, BattlEye) bloqueando apps com WH_KEYBOARD_LL em 2026.
