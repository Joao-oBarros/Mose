# Integração do Mose com o botão de som da barra de tarefas

Etapas 1 a 3 (investigação, alternativas, recomendação). Feito em 24/11/2026 nesta máquina:
Windows 11 25H2, build 26200.9974. Status: **pesquisa feita, nada implementado ainda.**

Legenda: **[visto]** = conferido nesta máquina ou no código-fonte; **[fonte]** = lido em fonte externa;
**[inferência]** = conclusão minha ainda não testada.

---

## Etapa 1 — Como o Windows faz

### O botão
- [visto] A barra de tarefas (`Shell_TrayWnd`) pertence ao **explorer.exe**. Dentro dela há uma única
  janela XAML (`Windows.UI.Input.InputSite.WindowClass`). Os ícones de rede, volume e bateria **não têm
  janela própria** (hwnd=0): são elementos XAML desenhados nessa superfície.
- [visto] A acessibilidade (UI Automation) os mostra como três botões separados, mas da mesma família:

  | Elemento | AutomationId | Classe | Padrões |
  |---|---|---|---|
  | Rede | `SystemTrayIcon` | `SystemTray.AccentButton` | Invoke |
  | **Volume** ("Volume Alto-falantes (...): 100%") | `SystemTrayIcon` | `SystemTray.OmniButtonCenter` | Invoke |
  | Bateria | `SystemTrayIcon` | `SystemTray.AccentButton` | Invoke |
  | Relógio | `SystemTrayIcon` | `SystemTray.OmniButton` | Invoke |

  Para o usuário, o trio funciona como um bloco só (o "omni button"): clicar em qualquer um abre o mesmo
  painel de Configurações rápidas. O nome do botão de volume muda com o volume e o aparelho, por isso
  ele não serve como chave fixa. A chave estável é a classe `OmniButtonCenter`.
- [visto] O código desses ícones fica em `SystemTray.dll` (versão 2609.11000) e `Taskbar.View.dll`
  (2609.12001), dentro do pacote `MicrosoftWindows.Client.Core`. Esse pacote se atualiza pelo
  Windows Update **todo mês**, separado da versão do Windows.
- [fonte] O clique no ícone de volume passa pela função
  `winrt::SystemTray::implementation::VolumeSystemTrayIconDataModel::OnIconClicked`. É ela que o mod
  *Taskbar Volume Control* do Windhawk intercepta (linhas 1860–1920 do arquivo). O mesmo código registra
  que, a partir do `Taskbar.View.dll` 2604, essas funções **mudaram de DLL** e foram para `SystemTray.dll`.
  Isso prova que o ponto de entrada muda entre atualizações.

### O painel
- [visto] Estão rodando `ShellExperienceHost.exe` e `ShellHost.exe`. O `ShellHost.exe` mantém uma
  janela XAML escondida (`Windows.UI.Core.CoreWindow`, título `DesktopWindowXamlSource`).
- [visto, 24/11 13:52] Abri o painel pelo comando de acessibilidade do próprio botão (Invoke no
  `OmniButtonCenter`), com o ok do João, registrei e fechei. Quem mostra o painel é o **ShellHost.exe**,
  numa janela de classe `ControlCenterWindow` com o nome "Configurações rápidas". Ela vira a janela em
  primeiro plano, colada na borda direita e com a altura toda da área útil (1536,0 · 384×1032 numa tela
  de 1920×1080). O conteúdo fica embaixo. Em versões anteriores ao 24H2, o painel era do
  `ShellExperienceHost.exe` [fonte geral].
- [visto] O leitor de acessibilidade do .NET (o usado pelo PowerShell) **não enxerga nada dentro do
  painel** (0 elementos). O leitor COM nativo (`CUIAutomation8`, o mesmo pacote que o Mose já usa em
  `Obstruction.cs`) enxerga tudo. Árvore completa salva em `painel-nativo-25H2.txt` nesta pasta.

#### O que há dentro do painel (25H2)
| Área | Controle | AutomationId | Padrão | Função |
|---|---|---|---|---|
| Mídia (`MediaTransportControls`) | Cartão do app | `MediaTransportControlsButton` | — | abre o app que toca (ex.: Spotify) |
| | Título / artista / app | `TitleText`, `SubtitleText`, `AppNameText` | Texto | o que está tocando |
| | Anterior / tocar / avançar | `PreviousButton`, `PlayPauseButton`, `NextButton` | Invoke | controle de mídia |
| Ações rápidas (`ControlCenterRegion` › `RootGridView`, 2 páginas) | Wi-Fi, Bluetooth, Modo avião, Acessibilidade, Economia de energia, Legendas ao vivo, Luz noturna, Hotspot, Compartilhamento por proximidade, Transmitir, Projetar | `Microsoft.QuickAction.*` | Toggle / Invoke | ligar e desligar recursos; Wi-Fi e Bluetooth têm a seta `SplitL2Button` |
| | Paginador | `QuickActionsPager` | Invoke | troca a página |
| Barras (`RootGridView` de baixo) | **Brilho** | (sem id) `Slider` | RangeValue 0–100 | brilho da tela |
| | **Mudo** | `Microsoft.QuickAction.VolumeNoTimer` | Toggle | liga e desliga o mudo |
| | **Volume ("Saída de som")** | (sem id) `Slider` | RangeValue 0–100 | volume geral |
| | **Escolher saída** | `VolumeL2Button` | Invoke | abre a lista de aparelhos de som (e o mixer, dentro dela) |
| Rodapé (`FooterGrid`) | Bateria | `Microsoft.QuickAction.Battery` | Invoke | abre Energia nas Configurações |
| | App do fabricante | `OEMButton` | Invoke | Lenovo Vantage (varia por PC) |
| | Todas as configurações | `Microsoft.QuickAction.AllSettings` | Invoke | abre Configurações |

Os sliders de brilho e volume não têm AutomationId; para achá-los é preciso usar o nome ("Brilho",
"Saída de som"), que muda com o idioma.

### Mudanças entre versões do Windows 11
| Versão | Bandeja | Painel |
|---|---|---|
| 21H2 | Bandeja Win32 antiga (`TrayNotifyWnd`) | ShellExperienceHost [fonte geral] |
| 22H2 / 23H2 | Bandeja XAML em `Taskbar.View.dll` | ShellExperienceHost |
| 24H2 / 25H2 | XAML; desde o pacote 2604 os tipos ficam em `SystemTray.dll` [fonte] | ShellHost.exe, janela `ControlCenterWindow` [visto no 25H2] |

---

## Etapa 2 — Alternativas

| | Como funciona | Oficial? | Risco ao Windows | Cobre |
|---|---|---|---|---|
| **A. Só UI Automation** | Observa o botão pela acessibilidade | Sim | Nenhum | **Não resolve.** A acessibilidade só avisa depois do clique e não consegue impedir o painel. O máximo seria abrir o Mose e fechar o painel nativo logo depois, com um piscar visível. Reprovada como solução, mas serve para **achar a posição do botão**. |
| **A+. Gancho de mouse + UI Automation** | O Mose registra um gancho global de mouse (`WH_MOUSE_LL`). Se o clique esquerdo cair no retângulo do botão de volume (obtido pela acessibilidade), o Mose "engole" o clique e abre o próprio painel. | Gancho documentado; o uso é heurístico | **Baixo:** nada entra no explorer. Se o Mose travar, o Windows descarta o gancho sozinho (limite `LowLevelHooksTimeout`) e o painel nativo volta. | Clique de mouse no ícone de volume. Não cobre toque, caneta, teclado (Win+A) nem os ícones de rede e bateria, que continuam abrindo o nativo. [inferência: falta testar se engolir o clique impede mesmo o XAML] |
| **B. Mod no explorer (estilo Windhawk)** | Injeta uma DLL no explorer e desvia `VolumeSystemTrayIconDataModel::OnIconClicked`. Pode avisar o Mose e não chamar a função original. | Não oficial | **Médio a alto:** um erro derruba a barra de tarefas. Precisa baixar símbolos da Microsoft e quebra quando o pacote mensal muda (já aconteceu no 2604). | Clique, toque e teclado no ícone de volume, com precisão total |
| **B'. Mod do Windhawk como "modo preciso" opcional** | Igual a B, mas quem injeta e cuida dos símbolos é o Windhawk. O mod só manda um recado ao Mose e, se o Mose não responder, deixa o Windows abrir o painel normal. | Não oficial | Médio, isolado no Windhawk, que pode ser desligado com um clique | Igual a B, mas depende de o usuário instalar o Windhawk |
| **C. Substituir botão ou painel** | Esconder o trio (mod *Taskbar tray system icon tweaks*) e pôr um ícone do Mose no lugar | Não oficial | Médio | Muda a barra; o usuário pediu para não criar outro ícone. Reprovada. |
| **D. Atalho** | Atalho global do Mose (já existe em `Hotkey.cs`) | Sim | Nenhum | Já funciona hoje e é o caminho de reserva em qualquer cenário |

O que as referências fazem de fato:
- **FluentFlyout** [fonte] **não intercepta o clique na barra.** Ele substitui só o aviso de volume
  (OSD): deixa a janela nativa transparente e a joga para fora da tela enquanto o dele aparece, e a
  devolve ao fechar (`HideVolumeOsd` / `ShowVolumeOsd` em `VolumeMixerWindow.xaml.cs`). Abre pelas teclas
  de volume (mensagem `HSHELL_APPCOMMAND`) e por Ctrl+Alt+V. Não há proteção contra queda: se ele
  travar, o aviso nativo pode ficar sumido [inferência].
- **Windhawk** [fonte] intercepta funções de verdade dentro do explorer (injeção + símbolos). Os mods
  lidos só mexem no clique do **meio** (mudo) e na rolagem do mouse. Nenhum troca o clique esquerdo pelo
  painel de outro app. O mod de esconder ícones identifica cada ícone pelo glifo e o esconde, sem separar
  o grupo. Não achei um mod chamado "Separate System Tray Icons" na listagem lida (ela veio cortada).

---

## Etapa 3 — Recomendação

1. **Prova de conceito com A+** (gancho de mouse + posição pela acessibilidade), num executável à parte,
   fora do Mose. Motivo: não toca no explorer, volta ao normal sozinha se falhar e não exige instalar nada.
   Limite honesto: só o clique de mouse no ícone de volume. Rede e bateria seguem abrindo o painel do
   Windows, e esse também é o caminho para chegar ao painel original.
2. Se a prova passar nos testes, ela entra no Mose como opção **desligada por padrão** ("Abrir o Mose no
   ícone de som"), independente da Ilha. Clique direito no ícone e Win+A continuam no Windows.
3. **B' (mod do Windhawk) fica para depois**, como modo preciso opcional e só se o A+ não for bom o
   bastante. Fazer a injeção por conta própria (B) não compensa para um app pessoal: o risco à barra e a
   manutenção mensal são altos.

### O que o Mose já tem para o painel

| Controle nativo | API do Windows | No Mose hoje |
|---|---|---|
| Volume geral | `IAudioEndpointVolume` (NAudio) | **Sim**: `AudioService.SetVolume(MasterId)` |
| Mudo | `IAudioEndpointVolume.Mute` | **Sim**: `SetMute(MasterId)` |
| Dispositivo de saída | `IPolicyConfig` (não documentada) | **Sim**: `SetDefaultOutput` / `DefaultDevice.Set` |
| Mixer de apps | `IAudioSessionManager2` / `ISimpleAudioVolume` | **Sim**: linhas por app em `AudioService` |
| Mídia | `GlobalSystemMediaTransportControlsSessionManager` | **Sim**: `Media.cs` (tocar, pular, voltar, buscar) |
| Configurações de som | abrir `ms-settings:sound` | **Não** (é só um link; fácil de pôr) |
| Microfone | `IAudioEndpointVolume` (captura) | **Sim** |
| Brilho (notebook) | WMI `WmiMonitorBrightnessMethods` | **Não**: o painel nativo tem esse slider neste notebook; fica fora da prioridade, avaliar depois |

Para não haver alterações duplicadas: o painel nativo nem abre, então só o Mose mexe no volume. O áudio
não depende do mixer aberto, porque quem mexe no volume é o próprio Windows.

---

## Próximo passo (precisa do João)
1. Abrir o painel nativo uma vez, com o clique normal no ícone de som, para eu registrar a árvore dele
   (Etapa 1, parte pendente). Eu deixo um leitor esperando e ele captura sozinho.
2. Aprovar a prova de conceito A+ (Etapa 4).

## Fontes
- FluentFlyout: https://github.com/unchihugo/FluentFlyout (`FluentFlyoutWPF/Windows/VolumeMixerWindow.xaml.cs`, `MainWindow.xaml.cs`, `Classes/NativeMethods.cs`)
- Windhawk, Taskbar Volume Control: https://github.com/ramensoftware/windhawk-mods/blob/main/mods/taskbar-volume-control.wh.cpp
- Windhawk, Taskbar tray system icon tweaks: https://github.com/ramensoftware/windhawk-mods/blob/main/mods/taskbar-tray-system-icon-tweaks.wh.cpp
- Lista de mods: https://github.com/ramensoftware/windhawk-mods/tree/main/mods
- Gancho de mouse de baixo nível (Microsoft): https://learn.microsoft.com/windows/win32/winmsg/lowlevelmouseproc
