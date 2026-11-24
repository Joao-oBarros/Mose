# Rede nas Configurações rápidas: Wi-Fi, hotspot móvel e modo avião (app desktop .NET 8 sem pacote, usuário padrão, Windows 11 24H2/25H2)

Pesquisa feita em 24/11/2026. Fontes lidas: documentação da Microsoft Learn, README do ManagedNativeWifi, fórum do NetSetMan, gist do hotspot em PowerShell, projeto RadioMan e resultados de busca. Stack Overflow, VBForums e ecosyste.ms recusaram a leitura automática (401/403), então o que vem deles aparece só pelos trechos da busca e está marcado assim. Nada foi testado em máquina: tudo aqui é documentação ou relato, e as conclusões próprias ficam na seção "Inferences" de cada pergunta.

## 1. Ligar e desligar o Wi-Fi (Windows.Devices.Radios e alternativas)

### Takeaway
Há dois caminhos oficiais: `Windows.Devices.Radios` (`Radio.RequestAccessAsync` e depois `Radio.SetStateAsync`) e o Native Wifi (`WlanSetInterface` com `wlan_intf_opcode_radio_state`, que é o que o ManagedNativeWifi usa em `TurnOnRadio`/`TurnOffRadio`). Os dois mudam só o rádio por software. Nenhuma fonte encontrada confirma nem descarta que `Radio.SetStateAsync` funcione num app desktop sem identidade de pacote, então isso precisa de teste no 25H2.

### Cited Findings
- `Radio.SetStateAsync` só aceita `RadioState.On` e `RadioState.Off`. O app deve chamar `RequestAccessAsync` pelo menos uma vez, na thread de UI, antes de `SetStateAsync`, porque em algumas regiões e configurações mudar o rádio exige permissão do usuário. — [Radio.SetStateAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.setstateasync?view=winrt-26100); [Radio.RequestAccessAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.requestaccessasync?view=winrt-26100)
- `Radio.GetRadiosAsync` só devolve rádios quando a arquitetura do processo é igual à do sistema (x64 em x64, ARM64 em ARM64). Um processo x86 num Windows x64 costuma receber lista vazia. (Trecho da busca sobre os remarks de GetRadiosAsync.) — [Radio.GetRadiosAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.GetRadiosAsync)
- Uma resposta no Microsoft Q&A diz que `Radio.RequestAccessAsync()` seguido de `SetStateAsync` funcionou num app WPF com CsWinRT no Windows 10 22H2 (caso do Bluetooth). Não diz se o app tinha pacote. — [Microsoft Q&A: ligar e desligar Bluetooth em WPF](https://learn.microsoft.com/en-us/answers/questions/2146771/i-want-to-enable-disable-(i-e-lock-unlock)-the-blu)
- `WlanSetInterface` com `wlan_intf_opcode_radio_state` muda o rádio por software de uma PHY e recebe uma estrutura `WLAN_PHY_RADIO_STATE`. O rádio por hardware não pode ser mudado assim, e o campo `dot11HardwareRadioState` é ignorado. A PHY fica desligada se qualquer um dos dois estados estiver desligado. Mudar o estado por software pode afetar o Hosted Network e os adaptadores virtuais. — [WlanSetInterface](https://learn.microsoft.com/en-us/windows/win32/api/wlanapi/nf-wlanapi-wlansetinterface)
- O ManagedNativeWifi oferece `GetRadio`, `TurnOnRadio` e `TurnOffRadio`, que mudam só o estado por software. Se o rádio estiver desligado por hardware, "the radio cannot be turned on programatically". O exemplo do README captura `UnauthorizedAccessException` em `TurnOnAsync`. — [ManagedNativeWifi (GitHub)](https://github.com/emoacht/ManagedNativeWifi)
- Um dos exemplos oficiais é o "RadioManager" de Windows universal samples. — [Exemplo RadioManager](https://learn.microsoft.com/samples/microsoft/windows-universal-samples/radiomanager)

### Inferences
- Rota sugerida: (1) `Radio.GetRadiosAsync()` filtrando `Kind == RadioKind.WiFi`, depois `RequestAccessAsync` na thread de UI, depois `SetStateAsync`. (2) Se o retorno for `RadioAccessStatus.DeniedBySystem` ou vier exceção, cair para `WlanSetInterface` (pelo ManagedNativeWifi). (3) Em último caso, abrir `ms-settings:network-wifi`. Tanto o projeto .NET quanto o processo devem ser x64 para não receber a lista vazia.
- Desativar o adaptador inteiro (por exemplo `netsh interface set interface ... disable` ou o `Disable-NetAdapter`) muda configuração do sistema. Pela regra geral do Windows isso pede administrador, mas nenhuma fonte desta pesquisa confirma. Além disso, não é o que o botão do Wi-Fi do Windows faz: ele mexe no rádio, não no adaptador. Melhor evitar.
- Como `WlanSetInterface` para o rádio não aparece na lista de chamadas afetadas pela mudança de localização (ver seção 2), ele provavelmente funciona sem consentimento de localização. Não foi verificado.

### Gaps
- Não achei relato confiável de `Radio.SetStateAsync` num app desktop sem pacote no 24H2/25H2. Fica o teste.
- Não achei documentação dizendo se `WlanSetInterface(radio_state)` exige administrador ou ACL específica no 24H2+. Esta pesquisa não tem fonte para a afirmação comum de que funciona como usuário padrão.

## 2. Listar redes Wi-Fi (SSID, sinal, segurança, conectada) e a regra de localização do 24H2

### Takeaway
Desde o 24H2, as APIs de varredura e BSSID, tanto em `wlanapi.h` quanto em `Windows.Devices.WiFi`, exigem que o app tenha permissão de **localização precisa**. Sem ela, as chamadas Win32 devolvem `ERROR_ACCESS_DENIED`. O que o app sem pacote precisa fazer: disparar o pedido de permissão do sistema num momento em que o usuário fez algo relacionado (com `WiFiAdapter.RequestAccessAsync`), conferir o estado com `AppCapability.CheckAccess("wiFiControl")`, acompanhar mudanças com `AccessChanged` e, se for negado, mandar o usuário para `ms-settings:privacy-location`.

### Cited Findings
- O acesso às APIs que entregam BSSIDs fica restrito aos apps que o usuário autorizou a usar a localização precisa, em Configurações > Privacidade e segurança > Localização. Isso pode ser definido para o dispositivo, o usuário ou cada app. Na primeira vez que um app é bloqueado, o sistema mostra um aviso único. — [Microsoft Learn: Changes to API behavior for Wi-Fi access and location](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- Cronograma oficial: Insider em outubro de 2023 e versão comercial no outono de 2024, que é o 24H2. Para testar: Canary build 25976 ou superior. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- Sem consentimento, estas chamadas devolvem `ERROR_ACCESS_DENIED`: `WlanGetAvailableNetworkList`, `WlanGetNetworkBssList`, `WlanQueryInterface` com `wlan_intf_opcode_current_connection` e `WlanScan`. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- Em `Windows.Devices.WiFi`, `WiFiAdapter.RequestAccessAsync` devolve `DeniedBySystem` e as outras APIs lançam "Access is denied". — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- O aviso único por app só aparece se o processo roda no contexto do usuário e fora de `C:\Windows\System32`. As chamadas aparecem no ícone de "localização em uso" da bandeja e na atividade recente de localização. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- `WlanRegisterNotification` com `WLAN_NOTIFICATION_SOURCE_MSM` exige a capacidade `wiFiControl`. Sem ela, devolve `ERROR_ACCESS_DENIED`, e pedir `wiFiControl` passa a exigir consentimento de localização. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- `NetworkInformation.GetLanIdentifiers` deixa de trazer dados de WLAN sem consentimento. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- Recomendações da Microsoft: para saber só o SSID conectado, usar `WlanConnectionProfileDetails.GetConnectedSsid`; disparar o aviso com `WiFiAdapter.RequestAccessAsync` ligado a uma ação do usuário; consultar `AppCapability.CheckAccess` com `wiFiControl` (devolve `AppCapabilityAccessStatus.UserPromptRequired` se a próxima chamada vai mostrar o aviso); assinar `AppCapability.AccessChanged`; se negado, abrir `ms-settings:privacy-location` via `Launcher.LaunchUriAsync`; limitar a frequência de varreduras para o ícone de localização não aparecer o tempo todo. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- ManagedNativeWifi: "On Windows 11 (24H2) or newer, some methods require user's permission to access location information". Sem a permissão, lança `UnauthorizedAccessException`. Oferece `ScanNetworksAsync` (com `ScanMode.OnlyNotConnected`, para não atrapalhar a conexão atual). Versão 3.1.0, alvos .NET 8.0 e .NET Standard 2.0, pacote NuGet `ManagedNativeWifi`. — [ManagedNativeWifi (GitHub)](https://github.com/emoacht/ManagedNativeWifi)
- NetSetMan (app desktop Win32): o suporte confirma que o acesso à API de Wi-Fi fica atrás da privacidade de localização. Se o usuário nunca mexeu na configuração, o Windows pergunta na primeira chamada. Se "acesso de apps desktop à localização" estiver desligado, é preciso ligar à mão. O NetSetMan planejou uma checagem e um botão de "ativar com um clique" (que, pelo relato, leva às Configurações). — [Fórum NetSetMan: Wi-Fi API Access in Windows 11 24H2](https://www.netsetman.com/support/viewtopic.php?id=1414)
- Fornecedores (Cisco NAM, 3Shape, Citrix) mandam ligar "Permitir que apps da área de trabalho acessem sua localização". O Cisco cita reinício depois de mudar a opção. Em ambiente gerenciado, a política de Intune "Let apps access location" aceita só Package Family Names, o que atrapalha apps sem pacote. (Resumo do resultado da busca; páginas não abertas uma a uma.) — [Citrix: Location and Network improvements in Windows 11 24H2](https://docs.citrix.com/en-us/device-trust/25-7/kb/properties/location_and_network_improvements_in_windows11_24h2/); [Microsoft Q&A: Cisco NAM no 24H2](https://learn.microsoft.com/en-us/answers/a/1884468); [Tech Community: location services 24H2](https://techcommunity.microsoft.com/discussions/microsoft-intune/location-services-24h2/4398556/replies/4405308)

### Inferences
- O que o usuário vê, com base na doc: na primeira listagem, aparece o aviso do sistema "permitir acesso à localização precisa". Depois, o ícone de localização em uso na bandeja sempre que o Mose varrer. Se o usuário negar ou se a localização estiver desligada no sistema, o Mose deve mostrar um estado vazio com o botão "Abrir configurações de localização".
- Rota sugerida para a lista: ManagedNativeWifi (Native Wifi), que já traz SSID, sinal, segurança e estado de conexão e trata o `ERROR_ACCESS_DENIED` como exceção. O `WiFiAdapter.RequestAccessAsync` (WinRT via CsWinRT ou TFM `net8.0-windows10.0.19041.0`) serve só para disparar o aviso na hora certa. Varrer só com o painel aberto e com intervalo mínimo entre varreduras.
- Para mostrar só "conectado a X" sem pedir localização, a doc indica `WlanConnectionProfileDetails.GetConnectedSsid`. Não confirmei se essa chamada escapa do bloqueio em todos os casos.

### Gaps
- Não achei o texto exato nem uma captura do aviso de consentimento no 25H2, além da imagem da doc.
- Não achei documentação confirmando que `AppCapability.CheckAccess("wiFiControl")` funciona num processo sem pacote. A doc não distingue apps com e sem pacote.

## 3. Conectar, desconectar e esquecer redes

### Takeaway
Para redes abertas e WPA2/WPA3-Personal, a rota é Native Wifi: gerar o XML do perfil, chamar `WlanSetProfile`, depois `WlanConnect` (no ManagedNativeWifi: `SetProfile` e `ConnectNetworkAsync`). Para desconectar e esquecer, `DisconnectNetworkAsync` e `DeleteProfile`. Redes corporativas (802.1X) e portais cativos devem ser entregues ao fluxo do Windows.

### Cited Findings
- ManagedNativeWifi: `ConnectNetwork`/`ConnectNetworkAsync` (a versão async só devolve true depois de conectar de fato), `DisconnectNetwork`/`DisconnectNetworkAsync`, `EnumerateProfiles`, `SetProfile`, `SetProfilePosition`, `RenameProfile` e `DeleteProfile`. Criar o XML do perfil do zero fica fora do escopo da biblioteca. — [ManagedNativeWifi (GitHub)](https://github.com/emoacht/ManagedNativeWifi)
- `wiFiControl` é capacidade de manifesto de app empacotado e, desde o 24H2, também passa pelo consentimento de localização. — [Microsoft Learn: Wi-Fi access and location](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)

### Inferences
- Sem pacote não existe manifesto para declarar `wiFiControl`. O que manda é o consentimento de localização do usuário para apps desktop (seção 2). Então `WiFiAdapter.RequestAccessAsync` deve funcionar sem a capacidade declarada, mas não foi verificado.
- O XML do perfil precisa de `connectionMode` `auto` ou `manual` (que é a opção "conectar automaticamente"), `authentication` `open`/`WPA2PSK`/`WPA3SAE`, `encryption` AES e `sharedKey` com `keyType` `passPhrase`. Esses valores vêm do esquema WLAN_profile da Microsoft, que **não foi aberto nesta pesquisa**. Conferir na doc "WLAN_profile Schema" antes de implementar.
- Para 802.1X e portais cativos, o mais seguro é abrir `ms-settings:network-wifi` ou o painel do Windows (seção 4).

### Gaps
- Não li a página do `WiFiAdapter.ConnectAsync` com `PasswordCredential`, nem o esquema de perfil. Os dois estão pendentes.

## 4. Painel nativo de redes como reserva (`ms-availablenetworks:`)

### Takeaway
`ms-availablenetworks:` aparece só em listas da comunidade, não na doc oficial de URIs. A reserva oficial e estável é `ms-settings:network-wifi`.

### Cited Findings
- Winaero e mywindowshub listam `ms-availablenetworks:` como o URI do "Available Networks". O artigo do Winaero sobre Windows 10 sugere um atalho com `explorer.exe ms-availablenetworks:`. — [Winaero: Windows 11 URI commands](https://winaero.com/windows-11-uri-commands-to-launch-apps-directly); [Winaero: show available networks shortcut (Windows 10)](https://winaero.com/show-available-networks-shortcut-windows-10)
- A doc oficial "Launch the Windows Settings app" cobre `ms-settings:` (como `ms-settings:network-wifi`) e não traz `ms-availablenetworks:`. — [Microsoft Learn: Launch Settings](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings)
- No Windows 11, a lista de Wi-Fi fica dentro das Configurações rápidas, na página "Gerenciar conexões Wi-Fi", que ganhou um botão de atualizar no Canary. — [Pureinfotech](https://pureinfotech.com/?p=161283); [Neowin](https://www.neowin.net/news/microsoft-is-finally-working-on-wi-fi-refresh-button-for-windows-11)

### Inferences
- Como o Mose quer substituir o painel do Windows, abrir o painel nativo como reserva pode fazer aparecer justamente a interface que ele quer esconder. Usar `ms-settings:network-wifi` como reserva para redes corporativas e casos de erro.

### Gaps
- Não verifiquei o que `ms-availablenetworks:` abre hoje no 24H2/25H2. Testar no Win+R.

## 5. Hotspot móvel (NetworkOperatorTetheringManager)

### Takeaway
A rota é `NetworkOperatorTetheringManager.CreateFromConnectionProfile(NetworkInformation.GetInternetConnectionProfile())`, depois `StartTetheringAsync`/`StopTetheringAsync` e leitura de `TetheringOperationalState`. A doc só lista a capacidade `wiFiControl`. Scripts PowerShell da comunidade chamam essa API fora de pacote, mas o tutorial mais conhecido roda o script "com privilégios mais altos". Funcionar como usuário padrão não está confirmado.

### Cited Findings
- Membros: `ClientCount`, `MaxClientCount`, `TetheringOperationalState`, `ConfigureAccessPointAsync`, `CreateFromConnectionProfile(ConnectionProfile)` e a sobrecarga com `NetworkAdapter` (1607), `GetCurrentAccessPointConfiguration`, `GetTetheringCapabilityFromConnectionProfile`, `GetTetheringClients`, `StartTetheringAsync()`, `StartTetheringAsync(NetworkOperatorTetheringSessionAccessPointConfiguration)`, `StopTetheringAsync`, e `Enable/DisableNoConnectionsTimeout(Async)` e `IsNoConnectionsTimeoutEnabled` (2004; desliga sozinho 5 minutos depois que o último cliente sai). Capacidade: `wiFiControl`. A doc recomenda chamar `StopTetheringAsync` antes de iniciar. — [Microsoft Learn: NetworkOperatorTetheringManager](https://learn.microsoft.com/en-us/uwp/api/Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager)
- A sobrecarga por sessão não mexe na configuração salva. SSID, senha, banda e autenticação podem ser salvos via `ConfigureAccessPointAsync`. — [mesma página](https://learn.microsoft.com/en-us/uwp/api/Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager); [StartTetheringAsync](https://learn.microsoft.com/en-us/uwp/api/windows.networking.networkoperators.networkoperatortetheringmanager.starttetheringasync)
- Uma resposta do Microsoft Q&A traz uma linha de PowerShell: pegar o perfil de internet, criar o manager e chamar `StartTetheringAsync()`. Sem notas sobre permissões. — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/7035137)
- Gist de hotspot em PowerShell: usa `System.Runtime.WindowsRuntime` e um helper `Await`, alterna o hotspot pelo `TetheringOperationalState`. O tutorial manda agendar com "Run with highest privileges", mas um comentarista rodou como o próprio usuário. Problemas relatados: no Windows 11 é preciso ter Wi-Fi ou Ethernet com internet; estado preso em `InTransition`; atualizações de junho de 2022 quebraram o compartilhamento; regras de firewall do ICS se multiplicando no LTSB. — [Gist primaryobjects](https://gist.github.com/primaryobjects/8b54f7f4219960127f1f620116315a37)
- O caminho antigo `netsh wlan ... hostednetwork` está obsoleto e não é o "Hotspot móvel". — [Microsoft Q&A: mobile hotspot command line](https://learn.microsoft.com/en-us/answers/questions/4200678/mobile-hotspot-command-line)

### Inferences
- Checar `GetTetheringCapabilityFromConnectionProfile` antes de mostrar o botão. Usar o resultado `NetworkOperatorTetheringOperationResult.Status` (`TetheringOperationStatus`) para dar a mensagem de erro, sem depender de exceção. Se não houver perfil de internet, o botão fica desabilitado, como no Windows.
- O hotspot liga o rádio Wi-Fi e, pela regra da seção 2, pode cair no consentimento de localização por causa do `wiFiControl`. Não verificado.
- Para mudar nome e senha, abrir `ms-settings:network-mobilehotspot` é mais seguro do que `ConfigureAccessPointAsync`.

### Gaps
- Nenhuma fonte confirma se `StartTetheringAsync` funciona como usuário padrão sem elevação no 24H2/25H2. É o principal teste pendente.

## 6. Modo avião

### Takeaway
Não há API pública documentada para ligar ou desligar o modo avião. O caminho que a comunidade usa é a COM não documentada `RadioManagementAPI` / `IRadioManager` (IID `db3afbfb-08e6-46c6-aa70-bf9a34c30ab7`), com `GetSystemRadioState`/`SetSystemRadioState`, descoberta por engenharia reversa. É frágil. A alternativa oficial é desligar todos os rádios via `Windows.Devices.Radios`, o que **não** é a mesma coisa que o modo avião do sistema.

### Cited Findings
- A doc oficial descreve o estado de rádio do sistema como gerenciado pelo Radio Management Service (RmSvc), com um Radio Manager COM que repassa comandos de ligar e desligar. É o modelo dos fabricantes (`RadioMgr.idl`). — [Windows Radio Management Sample](https://learn.microsoft.com/en-us/samples/microsoft/windows-driver-samples/windows-radio-management-sample)
- RadioMan (twinBASIC): "IRadioManager" é a interface do modo avião, IID `db3afbfb-08e6-46c6-aa70-bf9a34c30ab7`, coclass `RadioManagementAPI`, métodos `GetSystemRadioState`/`SetSystemRadioState`. É não documentada, só parcialmente decifrada, e funciona no Windows 10 em diante. As interfaces por rádio (`IMediaRadioManager`, `IRadioInstance`, `IRadioCollection`) exigem Windows 8+. O README não fala de administrador. — [fafalone/RadioMan](https://github.com/fafalone/RadioMan); [espelho xxdoc/RadioMan](https://github.com/xxdoc/RadioMan)
- Pelos trechos da busca (páginas bloqueadas): uma resposta no Stack Overflow tem código C++ com a vtable e lê o estado antes de inverter. Uma fonte trata o retorno 0 como "avião desligado" e o VBForums diz que o primeiro valor indica se há rádios ativos (0 = avião ligado). **As fontes se contradizem** sobre o significado. — [Stack Overflow 30814580 (espelho)](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/30814580/programmatically-turn-airplane-mode-on-or-off-windows); [VBForums](https://www.vbforums.com/showthread.php?p=5638819)
- O CLSID `{581333F6-28DB-41BE-BC7A-FF201F12F3F6}` citado no pedido **não apareceu em nenhuma fonte encontrada** (a busca exata não teve resultado). — busca sem resultado relevante

### Inferences
- Rota sugerida: (1) Implementar `IRadioManager` via `[ComImport]` em C# com base no código C++ ou twinBASIC, conferindo o CLSID no registro da máquina (procurar `RadioManagementAPI` em `HKCR\CLSID`) e o significado do retorno empiricamente. Tratar qualquer falha escondendo o botão. (2) Reserva: abrir `ms-settings:network-airplanemode`. (3) Para ler o estado sem COM: se todos os rádios de `Radio.GetRadiosAsync` estão `Off`, é um indício, mas não distingue o modo avião de rádios desligados um a um.
- Risco: por ser não documentada, a vtable pode mudar entre versões. Validar a cada atualização grande.

### Gaps
- CLSID confirmado, assinatura completa da vtable e eventos de mudança do `IRadioManager`: não verificados.
- Necessidade de administrador para `SetSystemRadioState`: sem fonte.

## 7. Acompanhar mudanças de estado

### Takeaway
Há eventos oficiais: `Radio.StateChanged` (por rádio), `WlanRegisterNotification` (rádio e conexão; a fonte MSM exige consentimento desde o 24H2), `NetworkInformation.NetworkStatusChanged` e `AppCapability.AccessChanged` (permissão de localização). Para o modo avião não achei evento documentado.

### Cited Findings
- `WlanRegisterNotification` com `WLAN_NOTIFICATION_SOURCE_MSM` exige `wiFiControl` e o consentimento de localização, ou devolve `ERROR_ACCESS_DENIED`. — [Microsoft Learn: Wi-Fi access and location](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- `AppCapability.AccessChanged` avisa quando o usuário muda o consentimento de localização. — [mesma página](https://learn.microsoft.com/en-us/windows/win32/nativewifi/wi-fi-access-location-changes)
- ManagedNativeWifi expõe `RadioStateChanged`, `SignalQualityChanged` e `ConnectionChanged` (a 3.1.0 acrescentou `ReasonCode` e `ReasonMeaning`). — [ManagedNativeWifi (GitHub)](https://github.com/emoacht/ManagedNativeWifi)
- `Radio.StateChanged` é membro da classe `Radio`. — [Radio Class](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio?view=winrt-18362)

### Inferences
- `NetworkInformation.NetworkStatusChanged` (sem restrição de localização, pelo que a doc lista) serve para atualizar "conectado/desconectado" e o hotspot. O modo avião se acompanha indiretamente, pelo `Radio.StateChanged` de todos os rádios, ou consultando o `IRadioManager` ao abrir o painel.

### Gaps
- Não achei como o hotspot avisa mudanças além de consultar `TetheringOperationalState`.

## 8. Projetos de código aberto

### Takeaway
A referência central é o ManagedNativeWifi (C#, .NET 8, MIT, ativo em 2026). Para o modo avião, só RadioMan (twinBASIC) e trechos C++. Não achei, nesta rodada, substitutos do painel de rede em C# nem mods do Windhawk sobre isso.

### Cited Findings
- [emoacht/ManagedNativeWifi](https://github.com/emoacht/ManagedNativeWifi): varredura, conexão, perfis, rádio, notificações e aviso sobre o 24H2.
- [fafalone/RadioMan](https://github.com/fafalone/RadioMan): modo avião e rádios por COM não documentada.
- [Gist hotspot PowerShell](https://gist.github.com/primaryobjects/8b54f7f4219960127f1f620116315a37): uso de `NetworkOperatorTetheringManager` fora de pacote.
- [Exemplo RadioManager da Microsoft](https://learn.microsoft.com/samples/microsoft/windows-universal-samples/radiomanager): `Windows.Devices.Radios`.

### Gaps
- Não pesquisei SimpleWifi, Rectify11, Windhawk nem outros substitutos do painel de rede por limite de chamadas. Busca sugerida no GitHub: "network flyout" WinUI, "wifi flyout" C#, ou "windhawk" "quick settings" network.
