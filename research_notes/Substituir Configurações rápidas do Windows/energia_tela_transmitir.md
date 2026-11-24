# Energia, tela e transmitir: como um app desktop não empacotado (C# .NET 8, WinForms + WebView2, usuário padrão) pode reproduzir os blocos de Energia e Tela das Configurações rápidas do Windows 11 24H2/25H2

Pesquisa feita em 24/11/2026. Legenda de nível: **oficial** (documentado pela Microsoft), **não documentado** (funciona, mas sem contrato), **frágil** (formato interno que já quebrou entre builds). Nada aqui foi testado nesta máquina: tudo que diz "funciona como usuário padrão" sem fonte está em Inferências e precisa de prova de conceito.

Nota de método: páginas da Microsoft abertas nesta sessão: Energy Saver (hardware guidance), resultados de busca de PowerManager/EnergySaverStatus, SetDisplayConfig, WmiSetBrightness, Windows.Media.Casting. READMEs abertos: AaronKelley/PowerMode, nathanbabcock/nightlight-cli (+ issue #11), emoacht/Monitorian, xanderfrangos/twinkle-tray, docs do crate sem-reg (night_light.rs), thread do Microsoft Q&A sobre Night Light API. Links de API listados como "referência" sem terem sido abertos estão marcados em Gaps.

## 1. Economia de energia (Energy saver) — ler e alternar

### Takeaway
Ler o estado é oficial e simples (`PowerManager.EnergySaverStatus` + evento, ou `SYSTEM_POWER_STATUS.SystemStatusFlag` + `GUID_POWER_SAVING_STATUS`). **Não existe API pública documentada para ligar/desligar** a Economia de energia como o bloco das Configurações rápidas faz; o caminho mais usado pela comunidade é o limiar `ESBATTTHRESHOLD` via `powercfg` (100 = sempre ligado), que é um ajuste de esquema de energia, não um "toggle" instantâneo, e cujo comportamento como usuário padrão e efeito imediato não foram confirmados.

### Cited Findings
- Energy saver substitui o battery saver e existe no Windows 11 24H2 e posteriores; o usuário pode ligá-lo pelo Quick Settings a qualquer momento, configurá-lo para ligar num percentual de bateria, ou para ficar sempre ligado quando conectado na tomada — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)
- Com energy saver ligado: o usuário **não pode mudar o modo de energia** em Configurações; o brilho cai 30% (configurável; valor OEM no setting `ESBRIGHTNESS` de `SUB_ENERGYSAVER` do powercfg); efeitos de transparência são desativados — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)
- Em bateria baixa e desconectado: apps em segundo plano bloqueados, downloads não críticos do Windows Update bloqueados, tarefas agendadas adiadas etc. — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)
- A Microsoft aponta `SYSTEM_POWER_STATUS` como forma de o app acessar o status do energy saver — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver); estrutura: [SYSTEM_POWER_STATUS](https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-system_power_status). A doc da estrutura diz que mudanças podem ser notificadas registrando `GUID_POWER_SAVING_STATUS` (via `RegisterPowerSettingNotification`) — conforme resumo de busca sobre a mesma página.
- `Windows.System.Power.PowerManager.EnergySaverStatus` é propriedade estática **somente leitura** (desde 10.0.10240), com enum `EnergySaverStatus` = `Disabled` (desligado permanentemente ou na tomada), `Off` (desligado agora, pode ligar sozinho), `On`; há o evento `EnergySaverStatusChanged`. A documentação ainda usa o termo "battery saver" — [PowerManager.EnergySaverStatus](https://learn.microsoft.com/en-us/uwp/api/Windows.System.Power.PowerManager.EnergySaverStatus); [EnergySaverStatus enum](https://learn.microsoft.com/en-us/uwp/api/windows.system.power.energysaverstatus); [PowerManager](https://learn.microsoft.com/en-us/uwp/api/windows.system.power.powermanager)
- Windows App SDK tem `Microsoft.Windows.System.Power.PowerManager` com `EnergySaverStatus` e eventos (alternativa para desktop) — [Microsoft.Windows.System.Power](https://learn.microsoft.com/en-us/windows/windows-app-sdk/api/winrt/microsoft.windows.system.power); [Power management with the app lifecycle API](https://learn.microsoft.com/windows/apps/windows-app-sdk/applifecycle/applifecycle-power)
- Comando difundido em guias: `powercfg /setdcvalueindex SCHEME_CURRENT SUB_ENERGYSAVER ESBATTTHRESHOLD 100` (100 = "sempre"); um dos guias abre o terminal como administrador — [Geek Rewind, Energy Saver](https://geekrewind.com/how-to-save-battery-life-using-energy-saver-in-windows/); [The Windows Club](https://www.thewindowsclub.com/how-to-enable-or-disable-battery-saver-in-windows-10); [Guiding Tech](https://www.guidingtech.com/how-to-enable-disable-battery-saver-in-windows-11/)
- Controles de battery/energy saver só aparecem em dispositivos com bateria (segundo guias) — [Geek Rewind, Battery Saver](https://geekrewind.com/how-to-turn-on-or-off-battery-saver-in-windows-11/)
- Relato de fórum: no 24H2, com o plano Alto desempenho ativo, a Economia de energia aparece ligada em Configurações (tratado como possível bug) — [Windows Forum](https://windowsforum.com/threads/windows-11-performance-mode.351924/)

### Inferences
- Caminho recomendado para o Mose: **ler** via `PowerManager.EnergySaverStatus` + `EnergySaverStatusChanged` (WinRT funciona em app .NET 8 não empacotado com TFM `net8.0-windows10.0.19041.0` ou superior) ou via `GetSystemPowerStatus` + `RegisterPowerSettingNotification(GUID_POWER_SAVING_STATUS)` (puro Win32, mais robusto). Nível: oficial.
- **Alternar**: (a) fallback seguro = abrir `ms-settings:batterysaver` (oficial); (b) experimental = ajustar `ESBATTTHRESHOLD` para 100/valor original no esquema atual + reaplicar esquema (`PowerWriteDCValueIndex`/`PowerSetActiveScheme` em powrprof, equivalente ao powercfg). Isso muda a política, não aciona o mesmo "override" do bloco; pode não ter efeito na tomada (há opção separada de "sempre ligado quando conectado" cuja chave não foi identificada). Usuário padrão costuma conseguir alterar valores do próprio esquema ativo, mas isso depende de política e não foi verificado.
- O bloco das Configurações rápidas provavelmente usa uma interface interna (não pública) do serviço de energia; não encontrei engenharia reversa publicada dele.
- `PowerSetActiveOverlayScheme` **não** é o mecanismo do energy saver (é o do modo de energia); ver seção 2.

### Gaps
- Não achei fonte que diga o que o bloco do Quick Settings chama internamente, nem API não documentada pública para "ligar agora" a Economia de energia.
- Não confirmado: se `ESBATTTHRESHOLD=100` liga imediatamente sem reaplicar o esquema; se funciona sem admin; nome da opção "sempre ligado quando na tomada" (24H2) no powercfg.
- Não abri a página de `SYSTEM_POWER_STATUS` nesta sessão para confirmar o significado exato de `SystemStatusFlag` no 24H2 (energy saver vs battery saver).

## 2. Modo de energia (Melhor eficiência / Equilibrado / Melhor desempenho)

### Takeaway
O padrão de fato é a API **não documentada** `PowerSetActiveOverlayScheme` / `PowerGetEffectiveOverlayScheme` / `PowerGetActualOverlayScheme` em `powrprof.dll`, usada por PowerMode (AaronKelley) e G-Helper. Funciona há anos (desde 1709), mas sem contrato; e com a Economia de energia ligada o próprio Windows bloqueia a troca de modo.

### Cited Findings
- AaronKelley/PowerMode declara `[DllImport("powrprof.dll", EntryPoint="PowerSetActiveOverlayScheme")] uint PowerSetActiveOverlayScheme(Guid OverlaySchemeGuid)`, `uint PowerGetActualOverlayScheme(out Guid)`, `uint PowerGetEffectiveOverlayScheme(out Guid)`; o autor chama de "undocumented Windows API"; retornam 0 em sucesso; `PowerGetOverlaySchemes` existe mas não está documentado/implementado; requisito Windows 10 1709+ — [AaronKelley/PowerMode](https://github.com/AaronKelley/PowerMode)
- Para descobrir os GUIDs do sistema: observar `ActiveOverlayAcPowerScheme` e `ActiveOverlayDcPowerScheme` em `HKLM\SYSTEM\CurrentControlSet\Control\Power\User\PowerSchemes` enquanto mexe no controle — [AaronKelley/PowerMode](https://github.com/AaronKelley/PowerMode)
- G-Helper usa: equilibrado = `00000000-0000-0000-0000-000000000000`, turbo/desempenho = `ded574b5-45a0-4f42-8737-46345c09c238`, silencioso/eficiência = `961cc777-2547-4f9d-8174-7d86181b8a7a`; a issue relata que o tratamento de esquemas é instável — [issue do G-Helper espelhada no Lightrun](https://lightrun.com/answers/seerge-g-helper-power-scheme-issue)
- Linha de comando para ler: `powercfg /getactiveoverlay` (citado em Q&A) — [Microsoft Q&A, Changing Overlay power Mode with script](https://learn.microsoft.com/en-us/answers/questions/3919778/changing-overlay-power-mode-with-script)
- Com energy saver ligado o usuário não pode mudar o modo de energia em Configurações — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)
- Discussão sobre modo de energia via linha de comando no Windows 11 — [ElevenForum](https://www.elevenforum.com/t/power-mode-via-command-line.33958/) (não aberto)

### Inferences
- O GUID `3af9b8d9-7c97-431d-ad78-34a8bfea439f` citado no pedido é amplamente associado a "Better performance" do Windows 10 (slider de 4 posições); no Windows 11 a UI mostra 3 opções. Não verificado nesta sessão: tratar como "mapear lendo o registro na máquina-alvo".
- O modo só vale com o plano **Equilibrado** ativo; com outros planos (ou planos de OEM) a UI some ou o overlay é ignorado (conhecimento geral, não verificado aqui).
- Usuário padrão: PowerMode é distribuído como .exe sem manifesto de admin e as Configurações trocam o modo sem UAC, o que sugere que a chamada funciona sem elevação — inferência, testar.
- Notificação: `RegisterPowerSettingNotification` com `GUID_POWER_SCHEME_PERSONALITY` cobre plano, não overlay; para overlay há o GUID `GUID_ACTIVE_POWERSCHEME`… nenhum confirmado; caminho seguro = polling leve de `PowerGetEffectiveOverlayScheme` quando o painel abre.

### Gaps
- Nenhuma fonte oficial para as funções overlay; nenhuma confirmação de comportamento no 25H2.
- GUID de notificação de mudança de overlay (ex.: "GUID_POWER_SCHEME_OVERLAY"/effective power mode) não confirmado. Existe a API oficial `PowerRegisterForEffectivePowerModeNotifications` (Windows 10 1809+) que informa o "effective power mode" (inclui estado de energy saver) — conhecimento prévio, página não aberta nesta sessão: https://learn.microsoft.com/windows/win32/api/powersetting/nf-powersetting-powerregisterforeffectivepowermodenotifications

## 3. Bateria: percentual, carregando, tempo restante

### Takeaway
Totalmente oficial e sem admin: `GetSystemPowerStatus` (ou `SystemInformation.PowerStatus` do WinForms, que o embrulha) para o básico, e `Windows.Devices.Power.Battery.AggregateBattery.GetReport()` + `ReportUpdated` para capacidade em mWh; `PowerManager` dá eventos de percentual, status e fonte.

### Cited Findings
- `SYSTEM_POWER_STATUS` traz estado AC, flags de bateria, percentual, tempo restante e o flag de economia — [SYSTEM_POWER_STATUS](https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-system_power_status)
- `Windows.System.Power.PowerManager` expõe status e eventos de mudança (`EnergySaverStatusChanged` e similares) — [PowerManager](https://learn.microsoft.com/en-us/uwp/api/windows.system.power.powermanager); namespace [Windows.System.Power](https://learn.microsoft.com/en-us/uwp/api/Windows.System.Power)
- Projeto de referência em C#: [nuc134r/BatteryMonitor](https://github.com/nuc134r/BatteryMonitor) (não aberto)

### Inferences
- Recomendação: `PowerManager.RemainingChargePercent`, `BatteryStatus`, `PowerSupplyStatus`, `RemainingDischargeTime` + eventos `*Changed` para a UI ao vivo; `GetSystemPowerStatus` como fallback síncrono. `RemainingDischargeTime`/`BatteryLifeTime` vêm "desconhecido" (-1/0xFFFFFFFF) na tomada ou logo após desconectar — tratar.
- Atalhos oficiais: `ms-settings:batterysaver` e `ms-settings:powersleep` (lista oficial de URIs: [Launch the Windows Settings app](https://learn.microsoft.com/windows/apps/develop/launch/launch-settings-app)).
- Mostrar o bloco de bateria só se houver bateria (`BatteryFlag` 128 = sem bateria).

### Gaps
- Não abri as páginas de `Windows.Devices.Power.Battery` / `PowerManager.RemainingChargePercent` nesta sessão; nomes acima são de conhecimento prévio.

## 4. Brilho (tela do notebook e monitores externos)

### Takeaway
Tela interna: WMI `root\WMI` `WmiMonitorBrightness` (ler) e `WmiMonitorBrightnessMethods.WmiSetBrightness` (definir), oficial; evento `WmiMonitorBrightnessEvent`. Externos: DDC/CI via `dxva2` (`GetPhysicalMonitorsFromHMONITOR`, `GetVCPFeatureAndVCPFeatureReply`/`SetVCPFeature` código 0x10), oficial mas depende do monitor. Monitorian e Twinkle Tray fazem exatamente isso, ambos MIT.

### Cited Findings
- `WmiSetBrightness` "sets the display brightness of a computer monitor", namespace `root\wmi`, classe `WmiMonitorBrightnessMethods` — [WmiSetBrightness](https://learn.microsoft.com/en-us/windows/win32/wmicoreprov/wmisetbrightness-method-in-class-wmimonitorbrightnessmethods); [WmiMonitorBrightnessMethods](https://learn.microsoft.com/en-us/windows/win32/wmicoreprov/wmimonitorbrightnessmethods); [WmiMonitorBrightness](https://learn.microsoft.com/en-us/windows/win32/wmicoreprov/wmimonitorbrightness)
- Em multi-monitor/desktop, chamadas retornam "Not supported" (o método só serve para painel com controle pelo driver) — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/1190063/trying-to-change-brightness-on-my-desktop-screens)
- Twinkle Tray: "uses DDC/CI and WMI"; DDC/CI pode vir desligado no OSD; incompatibilidades com VGA/DVI, docks USB/Thunderbolt, "Custom Colors" do AMD; Electron + node-ddcci + win32-displayconfig; MIT — [twinkle-tray](https://github.com/xanderfrangos/twinkle-tray)
- Monitorian: externos precisam de DDC/CI habilitado; conversores podem quebrar DDC/CI; até 4 monitores; IDs mudam ao trocar de porta; v4.13 ajusta brilho de conteúdo SDR (em HDR); WPF .NET Framework 4.8; MIT — [emoacht/Monitorian](https://github.com/emoacht/Monitorian)
- Energy saver reduz brilho em 30% (`ESBRIGHTNESS`) — [Microsoft Learn, Energy Saver](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/energy-saver)

### Inferences
- Usuário padrão: Monitorian e Twinkle Tray rodam sem elevação e são distribuídos pela Microsoft Store (Monitorian), o que indica que `root\WMI` brightness e DDC/CI funcionam sem admin — inferência forte, não há frase explícita nas fontes; testar. A busca não achou relato de "access denied" específico para `WmiSetBrightness` como usuário padrão.
- Notebook com HDR ligado: o slider do Windows controla "SDR content brightness", não o backlight do mesmo jeito; Monitorian tem caminho dedicado (v4.13). Brilho adaptativo de conteúdo (CABC) e sensor de luz alteram o valor efetivo; o Mose deve ler de volta após escrever.
- O Quick Settings mostra o slider quando há painel com controle de brilho pelo driver (o mesmo que expõe `WmiMonitorBrightness`); em desktops só com monitores externos ele não aparece. Inferência — sem fonte.
- Fonte de código C# mais próxima do Mose: Monitorian (mesma linguagem, MIT), arquivos de DDC/CI e WMI no repositório.

### Gaps
- Não abri a doc de `WmiMonitorBrightnessEvent` nem de `SetVCPFeature` (dxva2: https://learn.microsoft.com/windows/win32/api/lowlevelmonitorconfigurationapi/nf-lowlevelmonitorconfigurationapi-setvcpfeature) nesta sessão.
- Critério oficial do Quick Settings para exibir o slider: não encontrado.

## 5. Luz noturna (Night light)

### Takeaway
**Não há API pública.** O único caminho programático é escrever os blobs binários do CloudStore no HKCU (estado e configurações). É **frágil**: o nightlight-cli foi descontinuado em maio/2026 após relato de corrupção do registro que impediu abrir as Configurações de Vídeo. Para o Mose: ler o estado é razoável, alternar é arriscado; fallback seguro = `ms-settings:nightlight`.

### Cited Findings
- Thread de out/2025 no Microsoft Q&A pedindo API para WPF: nenhuma API apontada; única sugestão (comunidade) é alterar o registro como scripts AutoHotkey; o autor relata "values are different all the time"; sem resposta oficial — [Microsoft Q&A, Night Light API](https://learn.microsoft.com/en-us/answers/questions/5599912/night-light-api-im-building-wpf-application-and-wa)
- Chave do estado: `HKCU\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\...`, valor binário — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/5775208); guias de reparo citam caminhos diferentes (`Cache`, `Cloud`, `Current`) — [Technipages](https://www.technipages.com/how-to-fix-night-light-not-working-in-windows-11/), [ElevenForum](https://www.elevenforum.com/t/turn-on-or-off-schedule-night-light-in-windows-11.2304/)
- nightlight-cli (TypeScript): formato "reverse engineered" do `NightLight.cs` do projeto tiny-screen (Maclay74); força 0–100% = 6500K a 1200K; testado no Windows 11 22H2; agendamento usa outra chave (bluelightreduction **settings**) — [nathanbabcock/nightlight-cli](https://github.com/nathanbabcock/nightlight-cli)
- Issue #11 (28/04/2026): ferramenta corrompeu o registro, Configurações de Vídeo não abriam até apagar as chaves e reiniciar; em 03/05/2026 o mantenedor adicionou aviso e **deprecou o pacote npm** — [nightlight-cli issue #11](https://github.com/nathanbabcock/nightlight-cli/issues/11)
- Crate Rust sem-reg (Enyium): modela estado (`active`, `transition_cause`, `modified_filetime` FILETIME) e configurações (`schedule_active`, `schedule_type`, `night_color_temp`, `night_preview_active` etc.); escrever "immediately applies it"; escrever **settings antes de state**; não escrever os dois em sucessão rápida (dar intervalo); após logon, mudar temperatura não surte efeito até ativar o preview uma vez (o crate liga/desliga preview no `init`); API declarada instável — [sem-reg night_light.rs](https://docs.rs/sem-reg/0.1.1/src/sem_reg/cloud_store/night_light.rs.html); [enyium/sem-reg-rs](https://github.com/enyium/sem-reg-rs)
- Outros projetos (não abertos): [nishanc/Night-Light](https://github.com/nishanc/Night-Light), [DogukanErmis/NightLight](https://www.github.com/DogukanErmis/NightLight), [nasso/autolight](https://github.com/nasso/autolight); post de 2017 descrevendo o blob como difícil de manipular — [fleexlab](https://fleexlab.blogspot.com/2017/05/configuring-blue-light-reduction.html)
- Luz noturna exige o serviço Connected Devices Platform ativo e driver gráfico atual (guia de reparo) — [Technipages](https://www.technipages.com/how-to-fix-night-light-not-working-in-windows-11/)

### Inferences
- Implementação proposta, por risco crescente: (1) só abrir `ms-settings:nightlight`; (2) **ler** o blob de estado para mostrar ligado/desligado (somente leitura, sem risco) e monitorar com `RegNotifyChangeKeyValue`; (3) escrever, portando o formato do sem-reg (mais recente e cuidadoso que o nightlight-cli), sempre com backup do valor original, validação de cabeçalho e verificação de que o Windows aceitou (reler após ~1s).
- O formato é um "CloudStore blob" (cabeçalho + timestamp + campos serializados); qualquer erro de tamanho/varint gera o sintoma do issue #11.
- Alternativa gamma ramp (`SetDeviceGammaRamp`): não toca o Night Light real, conflita com ele e com perfis ICC/HDR, é limitada pelo driver e é resetada por mudanças de modo — não recomendado (conhecimento geral, não verificado nesta sessão).

### Gaps
- Não consegui ver o `NightLight.cs` do tiny-screen nem o layout byte a byte do sem-reg (submódulos `state`/`settings` não incluídos na página aberta).
- Não há confirmação de que o formato do sem-reg funciona no 24H2/25H2; o caso nightlight-cli sugere mudanças em 2026.

## 6. Projetar (Somente tela do PC / Duplicar / Estender / Somente segunda tela)

### Takeaway
Oficial e sem admin: `SetDisplayConfig(0, NULL, 0, NULL, SDC_APPLY | SDC_TOPOLOGY_INTERNAL|CLONE|EXTEND|EXTERNAL)`; ler o modo atual com `QueryDisplayConfig(QDC_DATABASE_CURRENT, ..., &topologyId)`. `DisplaySwitch.exe /internal|/clone|/extend|/external` é o atalho que o Win+P usa, mas os parâmetros não têm doc oficial.

### Cited Findings
- `SDC_TOPOLOGY_EXTEND`/`SDC_TOPOLOGY_INTERNAL` pedem a última configuração correspondente salva no banco de persistência; sem entradas no banco, a prioridade em notebooks é clone, extend, internal, external; em desktops, extend e clone — [SetDisplayConfig](https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-setdisplayconfig)
- Padrão de chamada: `SetDisplayConfig(0,NULL,0,NULL,SDC_TOPOLOGY_EXTEND|SDC_APPLY)`; há wrapper C# com arrays vazios e `IntPtr.Zero` — [CodeGuru](https://forums.codeguru.com/showthread.php?p=2023315); [Stack Overflow (arquivo)](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/69083184/change-between-duplicate-mirror-and-extend-display-modes-in-c)
- Relato: com dois monitores DisplayLink duplicados, estender por código falha embora funcione pela UI — [DisplayLink forum](https://www.displaylink.org/forum/archive/index.php/t-66618.html)

### Inferences
- `QueryDisplayConfig` com `QDC_DATABASE_CURRENT` retorna `DISPLAYCONFIG_TOPOLOGY_ID` (INTERNAL=1, CLONE=2, EXTEND=4, EXTERNAL=8) — conhecimento prévio, página não aberta: https://learn.microsoft.com/windows/win32/api/winuser/nf-winuser-querydisplayconfig
- Notificação: `WM_DISPLAYCHANGE` na janela do Mose (ou `SystemEvents.DisplaySettingsChanged` no .NET) e reconsultar.
- Mostrar o bloco só com 2+ telas conectadas (`QDC_ALL_PATHS` ou `Screen.AllScreens`).
- `DisplaySwitch.exe` serve como fallback quando o driver rejeita `SetDisplayConfig`; para abrir a UI nativa, simular Win+P.

### Gaps
- Sem fonte oficial dos argumentos do `DisplaySwitch.exe` no Windows 11 (antigos `/internal /clone /extend /external` são de conhecimento comum; builds recentes trocaram por argumentos numéricos segundo relatos não verificados aqui).

## 7. Transmitir (Cast / Miracast)

### Takeaway
Não há API pública para um app espelhar **a tela inteira** num receptor Miracast como o bloco "Transmitir" faz. `Windows.Media.Casting` (`CastingDevicePicker`) transmite **mídia do app**, e `ProjectionManager` projeta uma **view do app**; ambos são orientados a UWP. Para o Mose, o caminho realista é abrir o painel nativo (Win+K) ou a página de Configurações.

### Cited Findings
- `Windows.Media.Casting` cobre Miracast, DLNA e Bluetooth; em app desktop, antes de mostrar UI do picker, é preciso associar o objeto à janela dona (HWND, `IInitializeWithWindow`) — [Windows.Media.Casting](https://learn.microsoft.com/en-us/uwp/api/windows.media.casting); [CastingDevicePicker](https://learn.microsoft.com/en-us/uwp/api/windows.media.casting.castingdevicepicker?view=winrt-22621); [Media casting](https://learn.microsoft.com/en-us/windows/uwp/audio-video-camera/media-casting)
- `ProjectionManager` é usado no sample para mandar vídeo/view a uma segunda tela (monitor com fio ou Miracast) — [Advanced casting sample](https://learn.microsoft.com/en-us/samples/microsoft/windows-universal-samples/advancedcasting)
- `Windows.Media.Miracast` é do lado receptor (sink), não serve para enviar — [Windows.Media.Miracast](https://learn.microsoft.com/en-us/uwp/api/windows.media.miracast?view=winrt-26100)
- Q&A antigo relata tipos WinRT de casting inacessíveis a apps desktop; desenvolvedor partiu para Media Foundation — [Microsoft Q&A](https://learn.microsoft.com/answers/questions/487780/clarifications-on-advanced-windowsmediacasting-sce.html)
- Visão geral da projeção sem fio (Miracast) do Windows — [Understanding Windows 10 Wireless Projection](https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/wireless-projection-understanding) (não aberto)
- Win+K abre a conexão; se o dispositivo não suportar Miracast, o painel informa — [Microsoft Support](https://support.microsoft.com/af-za/help/4012820)
- `ms-settings-connectabledevices:devicediscovery` abre "Conectar a um vídeo sem fio" — [Winaero](https://winaero.com/windows-11-ms-settings-commands-settings-uri-shortcuts); [WOS Hub](https://woshub.com/ms-settings-uri-commands-windows-11/); `ms-actioncenter:controlcenter` abre as Configurações rápidas (comunidade, não oficial) — [ElevenForum](https://www.elevenforum.com/t/open-quick-settings-in-windows-11.243)
- O flyout de Transmitir ganhou "Can't find a device?" (builds 22621/22631.2262) e configuração inline do recurso opcional Wireless Display — [MSPowerUser](https://mspoweruser.com/screen-cast-on-windows-11)

### Inferences
- Recomendação: botão "Transmitir" no Mose = enviar Win+K (`SendInput`) — abre o flyout nativo idêntico ao do Windows; fallback `ms-settings-connectabledevices:devicediscovery`. Nível: não documentado (atalho de teclado), mas estável há várias versões.
- Listar receptores Miracast sem conectar é possível via `DeviceInformation.FindAllAsync` com seletor de `ProjectionManager.GetDeviceSelector()` ou AEP Miracast, mas conectar a tela inteira não tem API pública — inferência, não testada.
- Estado "transmitindo": não há evento público; dá para inferir via topologia de vídeo (receptor Miracast aparece como caminho de display) — inferência.

### Gaps
- Sem fonte confirmando se `ProjectionManager`/`CastingDevicePicker` funcionam em .NET 8 não empacotado no 24H2.
- Nenhum projeto open source encontrado que conecte Miracast de tela inteira a partir de app desktop.

## 8. Notificações de mudança de estado (resumo)

### Takeaway
Quase tudo tem evento oficial; Luz noturna e modo de energia exigem vigiar registro ou polling.

### Cited Findings
- Energy saver: `PowerManager.EnergySaverStatusChanged` — [PowerManager](https://learn.microsoft.com/en-us/uwp/api/windows.system.power.powermanager); ou `GUID_POWER_SAVING_STATUS` — [SYSTEM_POWER_STATUS](https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-system_power_status)
- Night light: o estado fica num valor de registro sob HKCU (ver seção 5) — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/a/5775208)

### Inferences
- Bateria: eventos `PowerManager.*Changed` ou `WM_POWERBROADCAST`/`PBT_APMPOWERSTATUSCHANGE`.
- Brilho: `WmiMonitorBrightnessEvent` (WMI `ManagementEventWatcher` em `root\WMI`); DDC/CI não notifica (polling ao abrir o painel).
- Modo de energia: `PowerRegisterForEffectivePowerModeNotifications` (oficial, informa modo efetivo) ou polling de `PowerGetEffectiveOverlayScheme`.
- Projetar: `WM_DISPLAYCHANGE` / `SystemEvents.DisplaySettingsChanged`.
- Luz noturna: `RegNotifyChangeKeyValue` na chave do estado.

### Gaps
- Nenhuma dessas inferências foi testada; as páginas de `PowerRegisterForEffectivePowerModeNotifications` e `WmiMonitorBrightnessEvent` não foram abertas nesta sessão.
