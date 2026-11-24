# Bluetooth e Compartilhamento por proximidade no painel do Mose (app C# .NET 8, WinForms + WebView2, sem pacote, usuário comum, Windows 11 24H2/25H2)

Pesquisa feita em 24/11/2026. Legenda dos níveis: **oficial** (API documentada pela Microsoft), **não documentado** (funciona, mas a Microsoft não promete nada), **frágil** (heurística, pode quebrar a cada atualização).
Teste local feito (só leitura): registro HKCU\...\CDP desta máquina (build 26200 = 25H2). Nenhum código foi executado contra o Bluetooth.

## 1. Ligar/desligar o rádio Bluetooth

### Takeaway
Caminho recomendado: `Windows.Devices.Radios.Radio` (`GetRadiosAsync` → filtrar `RadioKind.Bluetooth` → `RequestAccessAsync` → `SetStateAsync(On/Off)` → confirmar por `StateChanged`). Nível **oficial**; não pede admin nem capability em app de desktop sem pacote, mas o processo precisa ter a mesma arquitetura do Windows (x64 em x64).

### Cited Findings
- `SetStateAsync` só aceita `RadioState.On` e `RadioState.Off`; `RadioState.Disabled` é reservado ao sistema. Retorna `RadioAccessStatus`; `Allowed` significa só que o pedido foi aceito, a transição é assíncrona e hardware (chave física) ou política podem impedir; a doc manda observar `StateChanged` ou reler `State` para confirmar. Também recomenda não encadear On/Off rápidos (agrupar cliques). — [Radio.SetStateAsync (Microsoft Learn)](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.setstateasync?view=winrt-26100)
- Fluxo de permissão oficial: chamar `RequestAccessAsync` cedo (uma vez por sessão, na thread de UI) e só chamar `SetStateAsync` se vier `Allowed`; em algumas regiões/configurações a mudança de rádio pede consentimento do usuário. — [Radio.SetStateAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.setstateasync?view=winrt-26100); [Radio.RequestAccessAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.requestaccessasync?view=winrt-26100)
- Em app Win32/desktop, `GetRadiosAsync` só devolve rádios quando o app é compilado nativamente para a arquitetura do sistema; processo x86 em x64/ARM64 recebe lista vazia (relato de comunidade sobre a mesma regra). — [Radio.GetRadiosAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.GetRadiosAsync); [Microsoft Q&A — not able to turn on/off Bluetooth radio](https://learn.microsoft.com/en-us/answers/questions/631845/not-able-to-turn-on-off-bluetooth-radio-setting-us)
- Capabilities `radios`/`cellularDeviceControl` aparecem como requisito, mas isso vale para app empacotado; em Q&A da Microsoft, a resposta diz que app de desktop não precisa de capability. — [Radio.SetStateAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.radios.radio.setstateasync?view=winrt-26100); [Microsoft Q&A — enable/disable Bluetooth from C# WPF](https://learn.microsoft.com/en-us/answers/questions/2146771/i-want-to-enable-disable-(i-e-lock-unlock)-the-blu)
- Amostra oficial "RadioManager" (UWP) mostra listagem e troca de estado. — [RadioManager sample](https://learn.microsoft.com/samples/microsoft/windows-universal-samples/radiomanager)
- URI para mandar o usuário à página de permissão de rádios: `ms-settings:privacy-radios`; Bluetooth: `ms-settings:bluetooth`. — [Launch Windows Settings](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings)

### Inferences
- Em .NET 8 sem pacote, basta `TargetFramework` `net8.0-windows10.0.19041.0` (ou superior) para ter as projeções WinRT; publicar como `win-x64` (não AnyCPU com "Prefer 32-bit").
- Não achei relato de que desligar exija admin; o próprio botão das Configurações rápidas funciona como usuário comum, e a API é a mesma família. Ainda assim, testar o retorno `DeniedBySystem` em conta padrão.
- Win32 `BluetoothEnableDiscovery`/`BluetoothEnableIncomingConnections` só mudam visibilidade/conexões entrantes; não desligam o rádio. Alternativas como desativar o adaptador no Gerenciador de Dispositivos (Disable-PnpDevice) exigem admin e não são equivalentes ao botão (inferência, não verificado nesta rodada).

### Gaps
- Não encontrei fonte que confirme o comportamento de `RequestAccessAsync` em app sem pacote no 24H2/25H2 (se aparece prompt). Testar.

## 2. Listar dispositivos pareados (nome, tipo/ícone, bateria, conectado) e acompanhar mudanças

### Takeaway
Caminho recomendado: `DeviceInformation.CreateWatcher` com o seletor `BluetoothDevice.GetDeviceSelectorFromPairingState(true)` (Clássico) e `BluetoothLEDevice.GetDeviceSelectorFromPairingState(true)` (LE), pedindo `System.Devices.Aep.IsConnected`, `System.Devices.Aep.DeviceAddress` e afins; eventos `Added/Updated/Removed` dão as mudanças ao vivo (**oficial**). Bateria: propriedade `{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2` (**não documentada**, mas usada por vários projetos), que em fones Clássicos costuma estar só no nó PnP do serviço HFP, não no endpoint AEP.

### Cited Findings
- Padrão oficial: `DeviceInformation.CreateWatcher(selector, requestedProperties, DeviceInformationKind.AssociationEndpoint)` com `requestedProperties` incluindo `System.Devices.Aep.DeviceAddress` e `System.Devices.Aep.IsConnected`; dispositivos chegam no evento `Added`. — [GATT client (Microsoft Learn)](https://learn.microsoft.com/en-us/windows/apps/develop/devices-sensors/gatt-client)
- `GetDeviceSelectorFromPairingState(true)` retorna AQS para pareados; `false` faz varredura de não pareados. Disponível desde Windows 10 1511 (10586). — [BluetoothLEDevice.GetDeviceSelectorFromPairingState](https://learn.microsoft.com/en-us/uwp/api/windows.devices.bluetooth.bluetoothledevice.getdeviceselectorfrompairingstate); [BluetoothDevice class](https://learn.microsoft.com/en-us/uwp/api/windows.devices.bluetooth.bluetoothdevice)
- Existe também `BluetoothDevice.GetDeviceSelectorFromConnectionStatus` (filtra por conectado/desconectado). — [BluetoothDevice.GetDeviceSelectorFromConnectionStatus](https://docs.microsoft.com/en-us/uwp/api/windows.devices.bluetooth.bluetoothdevice.getdeviceselectorfromconnectionstatus)
- Exemplo Q&A (C#) listando pareados com `DeviceInformation.FindAllAsync(BluetoothDevice.GetDeviceSelectorFromPairingState(true))`. — [Microsoft Q&A — connect to a paired Bluetooth device from C#](https://learn.microsoft.com/en-gb/answers/questions/718643/connect-to-a-paired-bluetooth-device-from-c)
- Bateria: a chave `{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2` (nome canônico `System.Devices.BatteryLife`, valor byte em %) é a que o plugin de TrafficMonitor lê; só mostra o que o Windows já tem em cache; o valor pode atualizar com atraso. — [trafficmonitor-bluetooth-battery-plugin](https://github.com/pzh200707/trafficmonitor-bluetooth-battery-plugin)
- Em fone Jabra Clássico, a bateria só aparecia no nó PnP do serviço Hands-Free (HFP, UUID 0x111E, classe `System`), não no nó pai `BTHENUM\DEV_<MAC>` nem no property bag AEP do `DeviceInformation`. A correção: procurar nós irmãos pelo MAC ou `ContainerId` e ler a mesma chave com `PnpObject.CreateFromIdAsync` ou `CM_Get_DevNode_Property`; corrigido no v1.3.6. — [PeripheralBatteryMonitor issue #8](https://github.com/o0Zz/PeripheralBatteryMonitor/issues/8)
- Outros projetos que usam a mesma chave (referência de código): [BlueGauge](https://github.com/HackenLeung/BlueGauge), [BluetoothLEBatteryMonitor (descontinuado)](https://github.com/muedsa/BluetoothLEBatteryMonitor), [DeviceBatteryTray](https://github.com/ToolBoyxyp/DeviceBatteryTray), [win-battery-bar](https://github.com/giuri947/win-battery-bar), [XboxBatteryMonitor](https://github.com/fleetimee/XboxBatteryMonitor), [BudsDesk](https://github.com/zihangliao-cyber/BudsDesk). — busca por GUID

### Inferences
- Ícone/tipo: usar a classe de dispositivo (`BluetoothDevice.ClassOfDevice` → `MajorClass/MinorClass`, ex. Audio/Video → fone) ou `BluetoothLEDevice.Appearance` (LE); alternativa é `DeviceInformation.GetGlyphThumbnailAsync()`. São APIs oficiais, mas não as conferi nesta rodada.
- Para LE com GATT Battery Service (0x180F) dá para ler direto, mas isso abre conexão GATT (gasta energia); preferir a propriedade em cache, como o painel do Windows parece fazer.
- Para atualização ao vivo de bateria, `DeviceWatcher` sobre `DeviceInformationKind.Device` pedindo a chave `{104EA319-...} 2` provavelmente dispara `Updated` (não verificado); fallback é sondar a cada ~60 s como o plugin do TrafficMonitor.
- Agrupar por `System.Devices.Aep.ContainerId` para juntar Clássico + LE do mesmo fone (fones modernos aparecem duas vezes).

### Gaps
- Não achei doc oficial da Microsoft para a chave `{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2` nem para "DEVPKEY_Bluetooth_Battery"; só projetos de terceiros.

## 3. Conectar/desconectar fones e caixas (A2DP/HFP) sem a UI nativa

### Takeaway
Não há API WinRT pública para "Conectar" um fone Clássico. O caminho que funciona e é usado por ferramentas é Core Audio: `IMMDeviceEnumerator` → endpoint → `IDeviceTopology` → filtro KS → `IKsControl::KsProperty` com `KSPROPSETID_BtAudio` + `KSPROPERTY_ONESHOT_RECONNECT` / `KSPROPERTY_ONESHOT_DISCONNECT`. As propriedades são **oficiais** (documentadas para drivers), mas o uso por app é **não documentado/frágil** (heurística para achar o filtro). Não há relato de precisar de admin.

### Cited Findings
- `KSPROPERTY_ONESHOT_RECONNECT`: Get-only, alvo = filtro, sem valor; sucesso significa só que o driver tentou conectar, não que conectou; checar depois via `KSPROPERTY_JACK_DESCRIPTION`. Disponível desde Windows 7, header `Ksmedia.h`. — [KSPROPERTY_ONESHOT_RECONNECT](https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/ksproperty-oneshot-reconnect)
- Conjunto `KSPROPSETID_BtAudio` e `KSPROPERTY_ONESHOT_DISCONNECT` (mesma forma). — [KSPROPSETID_BtAudio](https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/kspropsetid-btaudio); [KSPROPERTY_ONESHOT_DISCONNECT (MSDN)](https://msdn.microsoft.com/en-us/library/windows/hardware/hh706181(v=vs.85).aspx)
- No driver, o pedido vira um IOCTL para o driver HFP, que conecta de forma assíncrona; quando o driver suporta, o Painel de Som mostra "Conectar/Desconectar". — [HFP device connection](https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/hfp-device-connection); [IOCTL_BTHHFP_DEVICE_REQUEST_CONNECT](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/bthhfpddi/ni-bthhfpddi-ioctl_bthhfp_device_request_connect)
- `IKsControl` é obtido com `IMMDevice::Activate(IID_IKsControl)`; a Microsoft diz que é voltado a painéis de fabricantes. — [Using the IKsControl Interface to Access Audio Properties](https://learn.microsoft.com/en-ie/Windows/Win32/coreaudio/using-the-ikscontrol-interface-to-access-audio-properties)
- **ToothTray** (BSD-2-Clause): enumera endpoints com `EnumAudioEndpoints`, sobe pela topologia até o filtro KS conectado ao endpoint e envia `KSPROPERTY_ONESHOT_RECONNECT/DISCONNECT`; agrupa por `PKEY_Device_ContainerId` e usa `DeviceInformation::FindAllAsync`. O autor diz que não há API pública simples, que identificar endpoints Bluetooth é heurístico e que seria mais robusto partir dos dispositivos Bluetooth e mapear contêineres para endpoints. Experimentos descartados: `BluetoothDeviceWatcher` (só vê durante varredura), `BluetoothRadio` (lento, descoberta ≥1,28 s), sockets SDP (gasto de energia). — [m2jean/ToothTray](https://github.com/m2jean/ToothTray)
- **BluetoothDevicePairing** (PolarGoose, MIT, Windows 10 1809+): CLI com `discover`, `pair-by-mac/name`, `unpair-by-mac/name`, `disconnect-bluetooth-audio-device-by-mac/name`; não tem "connect" explícito: parear (ou "parear" de novo um fone já pareado) conecta; cita ToothTray como referência para áudio; falha se dois dispositivos têm o mesmo nome. — [PolarGoose/BluetoothDevicePairing](https://github.com/PolarGoose/BluetoothDevicePairing)
- O autor do BluetoothDevicePairing perguntou à Microsoft; nenhuma resposta aceita; `Disable-PnpDevice/Enable-PnpDevice` não funcionou; um contorno com os nós " Avrcp transport" funcionou parcialmente (detalhes no SO). — [Microsoft Q&A 718643](https://learn.microsoft.com/en-gb/answers/questions/718643/connect-to-a-paired-bluetooth-device-from-c); [Stack Overflow answer 71539568](https://stackoverflow.com/a/71539568/7585517)
- `AudioPlaybackConnection` serve para o PC ser *receptor* de áudio (sink) e tem relatos de desconexão em apps não UWP — não serve para conectar fones. — [Microsoft Q&A 188292](https://docs.microsoft.com/en-us/answers/questions/188292/why-does-audioplaybackconnection-keep-disconnectin)
- `BluetoothSetServiceState` habilita/desabilita serviços de um dispositivo; a doc pesquisada não confirma exigência de admin. Função irmã `BluetoothSetLocalServiceInfo` documenta `STATUS_PRIVILEGE_NOT_HELD` (precisa de contexto admin/sistema). — [BluetoothSetServiceState](https://learn.microsoft.com/en-us/windows/win32/api/bluetoothapis/nf-bluetoothapis-bluetoothsetservicestate); [BluetoothSetLocalServiceInfo](https://learn.microsoft.com/windows/win32/api/bluetoothapis/nf-bluetoothapis-bluetoothsetlocalserviceinfo)

### Inferences
- Para o Mose (C#): portar a lógica do ToothTray via COM interop (`IMMDeviceEnumerator`, `IDeviceTopology`, `IConnector`, `IPart`, `IKsControl`). Pode-se reaproveitar as interfaces COM de bibliotecas como NAudio/AudioSwitcher, mas `IKsControl` e a navegação de topologia provavelmente terão de ser declaradas à mão. Não achei amostra C# pronta.
- Mapeamento recomendado: dispositivo Bluetooth (watcher) → `ContainerId` → endpoints de áudio com o mesmo `PKEY_Device_ContainerId` → filtro KS. Um fone tem 2 endpoints (estéreo A2DP e Hands-Free); enviar o comando a um deles costuma bastar (inferência a testar).
- `BluetoothSetServiceState` (desligar/ligar o serviço de áudio) reinstala drivers do perfil; na prática costuma exigir admin e é lento — evitar (inferência, não verificada).
- Dispositivos não-áudio (mouse, teclado LE) não têm "conectar" equivalente; eles reconectam sozinhos. Para eles, o painel pode mostrar só estado.

### Gaps
- Nenhuma fonte confirmou explicitamente funcionamento no 24H2/25H2; ToothTray e BluetoothDevicePairing não listam versões testadas além do mínimo. Testar na máquina.
- Não verifiquei EarTrumpet, AudioSwitcher, PowerToys ou mods do Windhawk quanto a conectar Bluetooth; nada achado nas buscas.

## 4. Parear dispositivos novos e remover pareamento

### Takeaway
Duas rotas: (a) **oficial e simples** — abrir as Configurações (`ms-settings:bluetooth`) e deixar o Windows cuidar do "Adicionar dispositivo" e do Swift Pair; (b) **oficial, mais trabalho** — parear dentro do app com `DeviceInformation.Pairing.Custom.PairAsync(DevicePairingKinds...)` + evento `PairingRequested` (o BluetoothDevicePairing prova que funciona em app de desktop). Remover: `DeviceInformation.Pairing.UnpairAsync()`; exigência de admin para remover é controversa.

### Cited Findings
- `DeviceInformationCustomPairing.PairAsync(DevicePairingKinds)` (com sobrecargas de nível de proteção e settings); `PairingRequested` deve ser tratado (ex.: `args.Accept()` para `ConfirmOnly`). Desde 10586. — [DeviceInformationCustomPairing.PairAsync](https://learn.microsoft.com/en-us/uwp/api/windows.devices.enumeration.deviceinformationcustompairing.pairasync?view=winrt-26100); [DeviceInformationCustomPairing](https://learn.microsoft.com/en-us/uwp/api/windows.devices.enumeration.deviceinformationcustompairing)
- Ferramenta de desktop (não UWP) que pareia/despareia com Windows.Devices.Enumeration, inclusive com PIN: — [PolarGoose/BluetoothDevicePairing](https://github.com/PolarGoose/BluetoothDevicePairing)
- URIs oficiais: `ms-settings:bluetooth`, `ms-settings:connecteddevices`. — [Launch Windows Settings](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings)
- Moderador da Microsoft Q&A afirma que usuários padrão "tipicamente" não conseguem remover dispositivos Bluetooth sem admin, sugerindo um valor `AllowUserToRemoveDevice` em HKLM (não documentado). Sem fonte oficial. — [Microsoft Q&A 1807182](https://learn.microsoft.com/en-ca/answers/questions/1807182/how-can-standard-users-on-a-windows-10-device-remo)

### Inferences
- Para o Mose, começar com "Adicionar dispositivo" abrindo `ms-settings:bluetooth` (zero risco); pareamento interno é etapa posterior.
- A afirmação sobre remoção exigir admin conflita com a experiência comum (em PC pessoal o usuário costuma ser admin do próprio computador, com UAC); testar `UnpairAsync` na conta do João.

### Gaps
- Não achei URI oficial para abrir direto o diálogo "Adicionar um dispositivo" (`ms-settings-connectabledevices:devicediscovery` não aparece na lista oficial). Não confirmado.
- Swift Pair é iniciado pelo Windows (notificação); não achei API para o app participar.

## 5. Compartilhamento por proximidade (Nearby Sharing)

### Takeaway
Não existe API pública para ler ou alternar. Estado fica no registro do usuário (`HKCU\Software\Microsoft\Windows\CurrentVersion\CDP`, valor `NearShareChannelUserAuthzPolicy`: 0 desligado, 1 só meus dispositivos, 2 todos por perto) — **não documentado**. Ler é seguro; escrever não tem garantia de efeito imediato (fontes divergem). Recomendado: mostrar o estado lido e, ao clicar, abrir `ms-settings:crossdevice` (Experiências compartilhadas, onde fica a opção).

### Cited Findings
- Valores `NearShareChannelUserAuthzPolicy` e `CdpSessionUserAuthzPolicy` (DWORD) em `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\CDP`: 0 = desligado, 1 = meus dispositivos, 2 = todos; aplicar a GPO "Share across devices" também desliga. Página de terceiros, Windows 10 21H2, atualizada em fev/2021. — [r-pufky docs — Shared Experiences](https://r-pufky.github.io/docs/docs/operating-systems/windows/10/21H2/settings/system/shared-experiences.html)
- Guia Windows 11 lista os mesmos dois valores sob CDP. — [ElevenForum — Turn On or Off Nearby Sharing](https://www.elevenforum.com/t/turn-on-or-off-nearby-sharing-in-windows-11.2644/post-54990)
- Outro guia usa `RomeSdkChannelUserAuthzPolicy` sob `CDP\SettingsPage` e diz que só vale após sair e entrar de novo na conta; guia da NinjaOne diz que a mudança pela interface vale na hora. Fontes conflitantes. — [Kapil Arya](https://www.kapilarya.com/configure-windows-11-to-share-content-across-your-devices); [NinjaOne](https://ninjaone.com/blog/manage-share-across-devices-for-apps)
- **Verificado nesta máquina (25H2, build 26200), só leitura:** em `HKCU\...\CDP` existem `NearShareChannelUserAuthzPolicy = 0`, `RomeSdkChannelUserAuthzPolicy = 1`, `EnableRemoteLaunchToast = 1`, `CdpUserSettingsVersion = RS4`; **não existe** `CdpSessionUserAuthzPolicy` nem a subchave `CDP\SettingsPage`. Logo, no 25H2 o valor que manda no Compartilhamento por proximidade é `NearShareChannelUserAuthzPolicy`, e `RomeSdkChannelUserAuthzPolicy` é o "Compartilhar entre dispositivos" (não confundir).
- URI oficial: `ms-settings:crossdevice` = "Shared experiences". `ms-settings:nearbysharing` não consta da lista oficial. — [Launch Windows Settings](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings)
- O tile das Configurações rápidas é um botão liga/desliga. — [ElevenForum](https://www.elevenforum.com/t/turn-on-or-off-nearby-sharing-in-windows-11.2644/latest)

### Inferences
- O tile provavelmente fala com o serviço CDP (CDPUserSvc) por interface interna; escrever no registro pode só refletir na próxima leitura do serviço. Para "ao vivo", seria preciso testar: gravar o valor e ver se o tile/Configurações mudam sem sair da conta.
- Para observar mudanças feitas por fora (pelo tile do Windows), usar `RegNotifyChangeKeyValue` na chave CDP (oficial e barato).
- O tile alterna entre desligado e o último modo ativo (1 ou 2); o Mose pode imitar lembrando o último valor ≠ 0.

### Gaps
- Nenhuma fonte oficial sobre esses valores; nenhum teste de escrita foi feito (decisão do João: alterar configuração real).
- Não achei projeto aberto (Windhawk, PowerToys) que alterne o Compartilhamento por proximidade.
