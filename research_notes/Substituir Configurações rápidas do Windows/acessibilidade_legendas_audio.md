# Acessibilidade, Legendas ao vivo e extras de áudio nas Configurações rápidas (app desempacotado, C# .NET 8, sem admin, Win 11 24H2/25H2)

Escopo: o que o sub-painel "Acessibilidade" das Configurações rápidas contém e como um app WinForms + WebView2 sem identidade de pacote, rodando como usuário comum, pode ler, alternar e acompanhar cada item. Também cobre os extras de áudio (som espacial, atenuação de comunicações, painel "Saída de som").
Data da pesquisa: 24/11/2026. Máquina de referência: Windows 11 **25H2** (DisplayVersion lida no registro local).
Legenda de nível: **Oficial** = API ou documento da Microsoft; **Não documentado** = registro, COM ou comportamento descoberto pela comunidade; **Frágil** = depende de UI, atalho ou processo interno e pode mudar em qualquer build.

---

## 1. O que o sub-painel "Acessibilidade" das Configurações rápidas contém (24H2/25H2)

### Takeaway
Pela página de suporte da Microsoft, o painel tem seis botões de liga/desliga: Lupa, Filtros de cor, Narrador, Áudio mono, Legendas ao vivo e Teclas de aderência. Embaixo fica o botão "Mais configurações de acessibilidade", que abre Configurações > Acessibilidade. A página não traz Acesso por voz nem Fala. A página não informa a versão do Windows, então a lista ainda precisa ser conferida na 25H2.

### Cited Findings
- O painel lista, nesta ordem: Magnifier, Color filters, Narrator, Mono audio, Live captions, Sticky keys. Cada um é um botão de liga/desliga. O tipo de filtro de cor não é escolhido no painel, e sim em Configurações. — [Microsoft Support: navigate the Windows Accessibility Flyout](https://support.microsoft.com/en-US/accessibility/windows/use-a-screen-reader-and-keyboard-to-navigate-the-windows-accessibility-flyout)
- Atalhos: Lupa com Win + "+"; Narrador com Win+Ctrl+Enter; Teclas de aderência ajustadas em Win+U. Legendas ao vivo no painel precisam de permissão de microfone em Acessibilidade apenas para legendar o próprio microfone. — mesma fonte
- O botão "more Accessibility settings" fica no rodapé. A mesma página diz que ali também se escolhem os recursos que aparecem no painel. — mesma fonte
- O painel é aberto pela tela de Configurações rápidas (Win+A) → bloco Acessibilidade. — [Microsoft Support (via resultado de busca)](https://support.microsoft.com/en-gb/accessibility/windows/use-a-screen-reader-and-keyboard-to-navigate-the-windows-accessibility-flyout)
- **Verificação local (25H2, somente leitura):** em `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Accessibility\ATs` estão registrados, entre outros, `magnifierpane` (StartExe `C:\WINDOWS\System32\Magnify.exe`), `Narrator` (`Narrator.exe`), `osk` (`osk.exe`), `LiveCaptions` (`LiveCaptions.exe`, sem `ATExe`), `VoiceAccess` (`VoiceAccess.exe`), `SpeechReco` (`sapisvr.exe`), `CursorIndicator` (`EoaExperiences.exe`), `colorfiltering` (StartExe=`22`, índice interno), `stickykeys` (StartExe=`4`), `highcontrast` (`1`) e um item **`ScreenTint`** (StartExe=`screentint`). Os executáveis `Magnify.exe`, `Narrator.exe`, `osk.exe`, `VoiceAccess.exe`, `LiveCaptions.exe` e `AtBroker.exe` existem em System32. — verificação executada nesta máquina; o formato das chaves está documentado em [Ease of Access AT Registration (Microsoft Learn)](https://learn.microsoft.com/en-us/windows/win32/winauto/ease-of-access---assistive-technology-registration)

### Inferences
- O Mose pode reproduzir exatamente os seis botões oficiais e deixar Acesso por voz e Teclado virtual como extras opcionais.
- A entrada `ScreenTint` sugere um recurso novo de tonalidade da tela no 25H2. Não encontrei documentação sobre ele e não sei se aparece no painel.

### Gaps
- Não achei uma lista oficial, separada por versão, dos botões do painel na 24H2 e na 25H2 (por exemplo, se "Acesso por voz" pode ser adicionado). É preciso conferir na tela, abrindo Win+A → Acessibilidade → editar.
- Não sei se a escolha dos botões visíveis fica salva em algum lugar legível. Não pesquisei.

---

## 2. Lupa (Magnifier)

### Takeaway
Para ligar, inicie `Magnify.exe`. Para saber se está ligada, verifique se o processo `Magnify` existe. Para desligar, encerre o processo; o mesmo processo do usuário pode fazer isso sem admin, mas o certo é testar, ou enviar Win+Esc. Nível: **Frágil, mas usado até pela Microsoft**. O projeto de código aberto TypeAgent, da própria Microsoft, faz exatamente isso: inicia e mata processos.

### Cited Findings
- O registro AT `magnifierpane` aponta para `C:\WINDOWS\System32\Magnify.exe` com `ATExe=Magnify.exe`. O valor `ATExe` é o que "Windows uses ... to determine whether the accessibility application is running". — [MS Learn: AT Registration](https://learn.microsoft.com/en-us/windows/win32/winauto/ease-of-access---assistive-technology-registration) + verificação local
- O repositório `microsoft/TypeAgent` (`dotnet/autoShell/Handlers/Settings/AccessibilitySettingsHandler.cs`) liga a Lupa com `Process.Start("magnify.exe")` e desliga com `GetProcessesByName("Magnify")` + kill. O comentário no código diz "Magnifier and Narrator require process start/kill". — [GitHub microsoft/TypeAgent](https://github.com/microsoft/TypeAgent/blob/main/dotnet/autoShell/Handlers/Settings/AccessibilitySettingsHandler.cs) (lido com `gh api`)
- Atalhos oficiais: Win + "+" liga e aproxima, Win + "-" afasta, Win+Esc desliga. — [Which? / resumo da busca](https://www.which.co.uk/news/article/how-to-make-windows-11-easier-to-use-ayfDw1q3LC6f); [Microsoft Support flyout](https://support.microsoft.com/en-US/accessibility/windows/use-a-screen-reader-and-keyboard-to-navigate-the-windows-accessibility-flyout)
- Também dá para iniciar pelo agente de AT: `atbroker.exe /start magnifierpane`. Os nomes aceitos por `/start` são as chaves de `ATs`. Regras de segurança da comunidade (Sigma) tratam `/start` com esses nomes, incluindo `livecaptions` e `voiceaccess`, como uso legítimo. — [SigmaHQ regra atbroker](https://github.com/SigmaHQ/sigma/blob/master/rules/windows/process_creation/proc_creation_win_atbroker_uncommon_ats_execution.yml); [LOLBAS AtBroker](https://lolbas-project.github.io/lolbas/Binaries/Atbroker/)

### Inferences
- Para receber aviso de mudança, não existe evento oficial. A saída é observar o processo: WMI `Win32_ProcessStartTrace` exige admin; sem admin, sobra fazer polling de `Process.GetProcessesByName("Magnify")` a cada ~1 s quando o painel estiver aberto, ou usar `SetWinEventHook(EVENT_OBJECT_CREATE/SHOW)` filtrando a janela da Lupa.
- Matar o processo pode deixar a tela ampliada por um instante ou perder o estado salvo. Enviar Win+Esc com `SendInput` imita melhor o desligamento normal, mas é frágil (depende do foco).
- A API de ampliação (`Magnification.dll`, `MagSetFullscreenTransform`) serve para **criar** uma lupa própria, não para controlar a Lupa do Windows. Não vale para este caso.

### Gaps
- Não confirmei na documentação as restrições da Magnification API (UIAccess, assinatura) no 24H2. Fica como hipótese.
- Não testei se `taskkill` na Lupa sem admin funciona no 25H2. Pela lógica, funciona porque o processo é do próprio usuário, mas não verifiquei.

---

## 3. Narrador

### Takeaway
Para ligar, rode `Narrator.exe` ou `atbroker /start Narrator`. Para desligar, envie Win+Ctrl+Enter ou encerre o processo. Para saber se está ativo, verifique o processo `Narrator`. **Não use `SPI_GETSCREENREADER`**: a Microsoft documenta que o Narrador não liga esse sinalizador. Nível: Frágil/Não documentado. O atalho é oficial; o controle por processo, não.

### Cited Findings
- "Narrator, the screen reader that is included with Windows, does not set the SPI_SETSCREENREADER or SPI_GETSCREENREADER flags." — [MS Learn: Screen reader parameter](https://learn.microsoft.com/en-us/windows/win32/winauto/screen-reader-parameter)
- O fórum JUCE relata falso positivo na detecção do Narrador pelo valor `HKCU\Control Panel\Accessibility\Blind Access\On` e sugere checar o mutex do Narrador. — [JUCE forum](https://forum.juce.com/t/narrator-checking-false-positive-accessibility/53744)
- O TypeAgent, da Microsoft, liga e desliga o Narrador iniciando e matando `narrator.exe` / processo `Narrator`. — [microsoft/TypeAgent](https://github.com/microsoft/TypeAgent/blob/main/dotnet/autoShell/Handlers/Settings/AccessibilitySettingsHandler.cs)
- Atalho oficial: Win+Ctrl+Enter liga e desliga. — [Microsoft Support flyout](https://support.microsoft.com/en-US/accessibility/windows/use-a-screen-reader-and-keyboard-to-navigate-the-windows-accessibility-flyout)
- Registro AT local: `Narrator` → `C:\WINDOWS\System32\Narrator.exe`, `ATExe=Narrator.exe`. — verificação local

### Inferences
- Desligar com Win+Ctrl+Enter via `SendInput` é o caminho mais "limpo", porque o Narrador fala "Saindo do Narrador" e grava o estado. Matar o processo pode deixar o realce de foco na tela.
- O aviso de mudança, de novo, depende de observar o processo.

### Gaps
- Não encontrei um argumento de linha de comando oficial para sair do Narrador (algo como `/quit`).

---

## 4. Filtros de cor

### Takeaway
O estado fica em `HKCU\Software\Microsoft\ColorFiltering`: `Active` (DWORD 0/1) e `FilterType` (DWORD). Só escrever no registro **não aplica na hora**. A resposta aceita no Microsoft Q&A escreve `Active` e depois roda `atbroker.exe /colorfiltershortcut /resettransferkeys` para aplicar. O argumento `/colorfiltershortcut` não tem documentação, e pelo nome é o mesmo atalho Win+Ctrl+C, ou seja, provavelmente **alterna** em vez de definir um estado. Nível: **Não documentado / Frágil**.

### Cited Findings
- Resposta aceita (Castorix31) com código C#: `rk.SetValue("Active", 1, RegistryValueKind.DWord)` em `Software\Microsoft\ColorFiltering`, seguido de `atbroker.exe` com argumentos `/colorfiltershortcut /resettransferkeys`. Diz ainda que o app Configurações também usa `SHSetValue`. Não há API .NET. — [Microsoft Q&A 862266](https://learn.microsoft.com/en-us/answers/questions/862266/any-net-api-available-to-toggle-the-color-filter-w)
- `Active` liga (1) ou desliga (0). O tipo de filtro fica em outro valor. Um guia diz que é preciso reiniciar, outro que não. — resumo da busca: [Winaero](https://winaero.com/how-to-enable-color-filters-in-windows-11), [Pureinfotech](https://pureinfotech.com/enable-color-filters-windows-11/)
- O atalho Win+Ctrl+C só funciona se a opção "Permitir tecla de atalho" estiver marcada em Configurações. Esse valor também fica em `ColorFiltering` (`HotkeyEnabled`, segundo guias da comunidade). — [ElevenForum tutorial](https://elevenforum.com/t/enable-or-disable-color-filters-win-ctrl-c-keyboard-shortcut-in-windows-11.2099/); [Geekrewind](https://geekrewind.com/how-to-turn-on-or-off-the-color-filters-keyboard-shortcut-win-ctrl-c-in-windows-11/)
- Não encontrei documentação oficial do argumento `/colorfiltershortcut`. — resultado negativo da busca
- O AT `colorfiltering` está registrado com StartExe=`22`, um índice interno e não um executável. — verificação local
- Verificação local: nesta máquina a chave `HKCU\Software\Microsoft\ColorFiltering` **não existe**, porque o recurso nunca foi usado. O app precisa tratar a chave ausente como "desligado". — verificação local

### Inferences
- Receita provável para "definir estado": ler `Active`; se for diferente do desejado, chamar `atbroker.exe /colorfiltershortcut /resettransferkeys`, que alterna, e reler. Isso independe de `HotkeyEnabled`. Precisa ser testado. Também dá para escrever `FilterType` antes (valores dos guias: 0=Escala de cinza, 1=Invertido, 2=Escala de cinza invertida, 3=Deuteranopia, 4=Protanopia, 5=Tritanopia; **sem verificação oficial**).
- Para avisos: `RegNotifyChangeKeyValue` em `HKCU\Software\Microsoft\ColorFiltering` (oficial e sem admin) captura mudanças feitas pelo app Configurações ou pelo atalho.
- Alternativa só visual: `MagSetFullscreenColorEffect` (Magnification API) aplica uma matriz de cor, mas **não** é o recurso do Windows e não sincroniza com Configurações.

### Gaps
- Falta testar na 25H2 se `atbroker /colorfiltershortcut` alterna mesmo com `HotkeyEnabled=0`.
- Não encontrei os valores de `FilterType` em fonte oficial.

---

## 5. Áudio mono

### Takeaway
O estado fica em `HKCU\Software\Microsoft\Multimedia\Audio\AccessibilityMonoMixState` (DWORD 1=mono, 0=estéreo). Ler é fácil e é **o único jeito comprovado** de saber o estado. **Escrever só no registro não aplica ao vivo.** Todos os projetos abertos que analisei reiniciam o serviço `audiosrv` (o que **exige admin**) ou o Explorer. O app Configurações aplica na hora por um mecanismo interno que não encontrei. Nível: **Não documentado**; aplicar sem admin está **sem solução conhecida**.

### Cited Findings
- Valor `AccessibilityMonoMixState`: 1 liga, 0 desliga. Receitas aplicam com `Stop-Process explorer` ou reiniciando o serviço de áudio. — [NinjaOne](https://www.ninjaone.com/blog/how-to-turn-off-mono-audio-in-windows-11/); [Winaero](https://winaero.com/enable-mono-audio-windows-10)
- O TypeAgent (Microsoft) trata o mono como simples "registry toggle" de `AccessibilityMonoMixState` e não envia nenhuma notificação no handler. — [microsoft/TypeAgent](https://github.com/microsoft/TypeAgent/blob/main/dotnet/autoShell/Handlers/Settings/AccessibilitySettingsHandler.cs)
- `samaBR85/MonoStereoToggle` (C#, MIT): grava `AccessibilityMonoMixState`, adiciona/remove `monoaudio` em `HKCU\...\Windows NT\CurrentVersion\Accessibility\Configuration` e transmite `WM_SETTINGCHANGE` duas vezes (lParam = caminho da chave Accessibility e `"AccessibilityMonoMixState"`). Também chama `SPI_SETACCESSTIMEOUT` com `SPIF_SENDCHANGE`. **Mesmo assim** encerra `audiodg` e reinicia `audiosrv`, e o manifesto pede `requireAdministrator`. Isso indica que a notificação sozinha não basta. — [GitHub samaBR85/MonoStereoToggle MainForm.cs e app.manifest](https://github.com/samaBR85/MonoStereoToggle) (lidos com `gh api`)
- O texto do blog do mesmo autor diverge do código: cita um valor `EnableMonoMixing` e diz que basta o broadcast. **Não é confiável.** — [blog samabr85](https://samabr85.github.io/blog/windows-utility-csharp/)
- `dontdamn-me/mono-audio-toggler` (Go): grava o valor e roda `net stop audiosrv` / `net start audiosrv`. — [GitHub](https://github.com/dontdamn-me/mono-audio-toggler)
- Verificação local: nesta máquina `AccessibilityMonoMixState = 1` agora. — leitura local

### Inferences
- Para o Mose sem admin, há três opções: (a) ler e mostrar o estado e, ao clicar, abrir `ms-settings:easeofaccess-audio`, que é seguro; (b) automatizar o botão do app Configurações via UI Automation, o que é frágil; (c) pesquisar a interface COM interna que o app Configurações usa (provavelmente uma RPC do `AudioSrv`), o que exige engenharia reversa e é arriscado. A primeira opção é a recomendada.
- Avisos: `RegNotifyChangeKeyValue` em `HKCU\Software\Microsoft\Multimedia\Audio`.

### Gaps
- Não encontrei como o app Configurações aplica o mono ao vivo. Nenhuma fonte documenta isso.
- Não testei se gravar o valor seguido de mudar o dispositivo padrão (o que recria o fluxo do motor de áudio) aplica o mono sem admin. É uma hipótese a testar.

---

## 6. Teclas de aderência (Sticky Keys) e Alto contraste / temas de contraste

### Takeaway
São as funções com API **oficial**: `SystemParametersInfo` com `SPI_GETSTICKYKEYS`/`SPI_SETSTICKYKEYS` (estrutura `STICKYKEYS`, sinalizador `SKF_STICKYKEYSON`) e `SPI_GETHIGHCONTRAST`/`SPI_SETHIGHCONTRAST` (`HIGHCONTRAST`, `HCF_HIGHCONTRASTON`). Funcionam sem admin e aplicam ao vivo com `SPIF_SENDCHANGE`.

### Cited Findings
- `SystemParametersInfo` é a função documentada para ler e gravar parâmetros de acessibilidade, incluindo `SPI_GETSCREENREADER`. — [MS Learn: SystemParametersInfoA](https://msdn2.microsoft.com/en-us/library/ms724947.aspx)
- O TypeAgent (Microsoft) liga as Teclas de aderência por `ISystemParametersService.SetStickyKeys(enable)`, um encapsulamento de `SystemParametersInfo`. — [microsoft/TypeAgent](https://github.com/microsoft/TypeAgent/blob/main/dotnet/autoShell/Handlers/Settings/AccessibilitySettingsHandler.cs)
- `stickykeys` e `highcontrast` aparecem como ATs internos (StartExe=`4` e `1`). — verificação local

### Inferences
- Para avisos, escute `WM_SETTINGCHANGE` numa janela oculta. Com `wParam = SPI_SETSTICKYKEYS` / `SPI_SETHIGHCONTRAST`, o sistema avisa quando outro processo muda o valor com `SPIF_SENDCHANGE`.
- Cuidado: ao gravar `STICKYKEYS`, preserve os demais sinalizadores (`SKF_HOTKEYACTIVE` etc.). Leia antes e só inverta `SKF_STICKYKEYSON`.
- No Windows 11 o "Alto contraste" virou "Temas de contraste". `SPI_SETHIGHCONTRAST` com `lpszDefaultScheme` ainda funciona pela documentação, mas o tema aplicado pode não bater com o escolhido em Configurações. Precisa de teste.

### Gaps
- Não busquei a página específica da estrutura `STICKYKEYS`; os nomes vêm de conhecimento consolidado da Win32 e não de leitura nesta pesquisa.

---

## 7. Teclado virtual (osk.exe) e teclado de toque (TabTip)

### Takeaway
O OSK é um processo comum (`osk.exe` / `atbroker /start osk`): para saber se está aberto, verifique o processo `osk`; para fechar, encerre-o. O teclado de toque usa a interface COM **não documentada** `ITipInvocation.Toggle(HWND)` (CLSID `4ce576fa-83dc-4F88-951c-9d0782b4e376`, IID `37c994e7-432b-4834-a2f7-dce1f13b834b`). Ela só **alterna**, então é preciso checar a visibilidade antes.

### Cited Findings
- `ITipInvocation` com `Toggle(GetDesktopWindow())` via CLSID `UIHostNoLaunch`; o método alterna o estado. — [Stack Overflow (espelho kiwix)](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/a/40921638); [gist mozesa](https://gist.github.com/mozesa/7f203bb926dab37eb41d783933cb48d2)
- No Windows 11, abrir `TabTip.exe` direto às vezes não mostra o teclado (relatos de usuários). — [Microsoft Q&A 923058](https://learn.microsoft.com/en-us/answers/questions/923058/windows-11-touch-keyboard-run-from-code-cmd-ps)
- AT local `osk` → `C:\WINDOWS\System32\osk.exe`. — verificação local

### Gaps
- Não verifiquei como detectar a visibilidade do teclado de toque no 25H2 (classe de janela `IPTip_Main_Window` em versões antigas; no 11 isso mudou para TextInputHost).

---

## 8. Acesso por voz (Voice Access)

### Takeaway
Registrado como AT `VoiceAccess` → `C:\WINDOWS\System32\VoiceAccess.exe`. Para ligar: `VoiceAccess.exe` ou `atbroker /start voiceaccess`. Para saber se está ativo: verifique o processo `VoiceAccess`. Para desligar: encerre o processo, ou use o atalho padrão Alt+Shift+B, que só funciona se ativado. Nível: Frágil.

### Cited Findings
- Para iniciar sozinho no login: `HKCU\Software\Microsoft\Windows NT\CurrentVersion\Accessibility\Configuration` = `voiceaccess` (REG_SZ). — [Winaero](https://winaero.com/how-to-enable-voice-access-in-windows-11)
- `Configuration` é uma lista separada por vírgulas com nomes de AT, iniciados no login e na área de trabalho segura. — [MS Learn AT Registration](https://learn.microsoft.com/en-us/windows/win32/winauto/ease-of-access---assistive-technology-registration)
- Registro local `VoiceAccess`, `ATExe=VoiceAccess.exe`. — verificação local

### Gaps
- Não encontrei um argumento oficial para sair. Não confirmei o atalho de desligar do Acesso por voz na 25H2.

---

## 9. Legendas ao vivo (Live Captions)

### Takeaway
Para ligar: `LiveCaptions.exe` (registrado como AT `LiveCaptions`), `atbroker /start livecaptions` ou Win+Ctrl+L. Para saber se está ativo: verifique o processo `LiveCaptions`; o registro AT **não tem `ATExe`**, então o Windows não o acompanha por ali. Para desligar: encerre o processo, que é o único método citado além do X da janela, ou Win+Ctrl+L, que alterna. Requer 22H2 ou posterior. A tradução precisa de Copilot+ PC com 24H2. Nível: Frágil.

### Cited Findings
- Ligar pelo botão nas Configurações rápidas ou pelo painel de Acessibilidade, Win+Ctrl+L, Iniciar > Acessibilidade > Legendas ao vivo, ou Configurações > Acessibilidade > Legendas. Na primeira vez pede consentimento e baixa o pacote de fala; o processamento é no próprio aparelho. Opções: encaixado em cima ou embaixo, ou flutuante; áudio do microfone (desligado por padrão); filtro de palavrões; estilo; idioma. A tradução para inglês ou chinês exige Copilot+ PC com 24H2. — [Microsoft Support: Use live captions](https://support.microsoft.com/topic/b52da59c-14b8-4031-aeeb-f6a47e6055df)
- Fechar: pelo X da barra de legendas ou encerrando `LiveCaptions.exe` no Gerenciador de Tarefas. Não há linha de comando documentada. — [ElevenForum tutorial (via busca)](https://www.elevenforum.com/t/turn-on-or-off-live-captions-in-windows-11.4719)
- Preferências por usuário em `HKCU\Software\Microsoft\LiveCaptions\UI` (ex.: `IncludeScreenReaderAudioOn`, ligado a feature flag). — [ElevenForum (via busca)](https://www.elevenforum.com/t/turn-on-or-off-live-captions-in-windows-11.4719/latest)
- `livecaptions`, `voiceaccess` e `speechreco` constam na lista de ATs legítimos de `atbroker /start` em regras de detecção recentes. — [regra Sigma (cópia CrowdSentinels)](https://github.com/thomasxm/CrowdSentinels-AI-MCP)
- Registro local: `LiveCaptions` StartExe=`C:\WINDOWS\System32\LiveCaptions.exe`, sem `ATExe`. — verificação local

### Inferences
- No modo encaixado, as Legendas reservam espaço na tela (appbar). Matar o processo pode deixar esse espaço reservado até o Explorer reorganizar a tela. É preferível mandar `WM_CLOSE` para a janela principal do processo. Precisa ser testado.
- Na primeira vez, o processo abre a tela de consentimento e download. O Mose deve ler o estado do processo e não presumir que está "ligado".

### Gaps
- Não encontrei API pública nem um sinalizador no registro que diga "legendas ativas". A detecção é só pelo processo.

---

## 10. Extras de áudio: som espacial, atenuação de comunicações e o painel "Saída de som" (24H2/25H2)

### Takeaway
Som espacial (Windows Sonic, Dolby Atmos, DTS) **não tem API pública para ligar ou escolher o formato** de um dispositivo; a Microsoft confirmou isso no Q&A. `ISpatialAudioClient` só consulta. A atenuação de comunicações ("Ao detectar atividade de comunicação") tem valor no registro, sem API. O painel nativo "Saída de som" tem: lista de dispositivos, botão de som espacial, mixer por app e "Mais configurações de volume".

### Cited Findings
- Spatial audio por código: "not supported yet" (Junjie Zhu, MSFT, 22/01/2023). Não há registro conhecido. `ISpatialAudioClient` (`GetMaxDynamicObjectCount`, `GetSupportedAudioObjectFormatEnumerator`) só consulta capacidades. — [Microsoft Q&A 1162227](https://learn.microsoft.com/en-us/answers/questions/1162227/how-can-i-enable-microsoft-spatial-audio-with-code)
- `SpatialAudioDeviceConfiguration.SetDefaultSpatialAudioFormatAsync` existe, mas "the caller must be the app that owns this spatial audio format". Não serve para um seletor genérico. — [MS Learn UWP SpatialAudioDeviceConfiguration](https://learn.microsoft.com/en-us/uwp/api/windows.media.audio.spatialaudiodeviceconfiguration)
- O mantenedor do SoundSwitch diz que não tem acesso fácil a essa API e que o recurso não está planejado. — [SoundSwitch discussion #1160](https://www.github.com/Belphemur/SoundSwitch/discussions/1160)
- O som espacial é configurado por dispositivo de saída. — [Microsoft Support: turn on spatial sound](https://support.microsoft.com/en-US/Windows/Hardware/Drivers/how-to-turn-on-spatial-sound-in-windows)
- O novo mixer das Configurações rápidas (originado nas builds Insider 23493/25309) tem slider global, um slider por app que está tocando, troca de dispositivo de saída e botão de Som espacial (Dolby Atmos/Windows Sonic). Atalho Win+Ctrl+V. — [Pureinfotech](https://pureinfotech.com/windows-11-new-volume-mixer-quick-settings/); [Windows Central](https://www.windowscentral.com/software-apps/windows-11/windows-11-is-finally-getting-a-much-better-sound-output-quick-settings-menu)
- O painel não permite escolher o dispositivo de saída por app; isso fica no mixer de Configurações. — [TweakTown](https://www.tweaktown.com/guides/11658/this-free-open-source-app-does-what-the-windows-11-volume-mixer-still-makes-me-dig-for/index.html)

### Inferences
- O Mose pode mostrar o som espacial como **somente leitura** e, ao clicar, abrir `ms-settings:sound` / propriedades do dispositivo. Ler o formato ativo pode ser possível pela propriedade do endpoint em `IPropertyStore`, mas não encontrei a PKEY. Isso é um gap.
- Atenuação de comunicações: o valor da comunidade é `HKCU\Software\Microsoft\Multimedia\Audio\UserDuckingPreference` (0=silenciar, 1=reduzir 80%, 2=reduzir 50%, 3=não fazer nada). **Não verifiquei nesta pesquisa**: confirmar antes de usar. A janela de Som clássica (`mmsys.cpl`, aba Comunicações) continua sendo o caminho de UI. A versão por app (`IAudioSessionControl2::SetDuckingPreference`) só vale para o próprio processo.

### Gaps
- Não achei PKEY nem API para ler qual formato espacial está ativo num dispositivo.
- `UserDuckingPreference` não foi confirmado em fonte desta rodada.
- Não confirmei se a 25H2 mudou o painel "Saída de som" em relação ao 23H2/24H2 (por exemplo, o botão de compartilhar áudio Bluetooth LE). É preciso conferir na tela.
