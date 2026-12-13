<div align="center">

# Mose

**Uma ilha no canto da tela para o Windows: volume de cada app, música, foco, água e o uso das suas IAs, sempre à mão.**

![Windows 10 e 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4) ![.NET 8](https://img.shields.io/badge/.NET-8-512bd4) ![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

![Ilha aberta tocando música](docs/img/ilha-aberta.png)

</div>

## Baixar e usar

1. Abra a página de [**Releases**](../../releases) e baixe o **`Mose-Setup-0.6.0.exe`**.
2. Dê dois cliques, siga o instalador (não pede administrador) e deixe marcado "Executar o Mose".
3. A ilha aparece no topo da tela e um passeio guiado mostra tudo.

Prefere sem instalar? Baixe o `Mose-para-amigos.zip`, extraia onde quiser e abra o `Mose.exe`.

> **O Windows avisou "protegeu o computador"?** O app não tem assinatura digital paga. Clique em **Mais informações** → **Executar assim mesmo**.

Não precisa instalar nada: o .NET já vai junto. Funciona no Windows 10 (atualizado) e no Windows 11.

## O que ele faz

| | |
|---|---|
| **Mixer por app** | Volume e mudo separados para cada programa, mais volume geral e microfone. Abre com `Ctrl + Alt + V`, até no meio de um jogo. |
| **Ilha** | Uma pílula grudada na borda que abre ao passar o mouse: música, avisos, agenda e clima. Fica em qualquer borda e em qualquer monitor. |
| **Painel na barra de tarefas** | Clicar em som, Wi-Fi ou bateria abre o painel do Mose (mídia, brilho, volume, Wi-Fi, Bluetooth, atalhos). Opcional, com `Shift + clique` para o painel original. |
| **Uso das IAs** | Anéis com quanto já foi usado do Claude e do Codex, e quando o limite volta. |
| **Rotina** | Pomodoro, lembrete de água e lembrete para levantar. |
| **Temas** | Visuais prontos e um kit para criar o seu com qualquer IA. Português, inglês e espanhol. |

<table>
<tr>
<td><img src="docs/img/ilha-fechada.png" alt="Ilha fechada"><br><sub>Ilha fechada: música, bateria, IAs e hora</sub></td>
<td><img src="docs/img/ilha-ia.png" alt="Uso das IAs"><br><sub>Uso do Claude e do Codex</sub></td>
</tr>
<tr>
<td><img src="docs/img/ilha-agua.png" alt="Água"><br><sub>Meta de água do dia</sub></td>
<td><img src="docs/img/lateral.png" alt="Ilha na lateral"><br><sub>Também fica em pé, nas laterais</sub></td>
</tr>
</table>

### Mixer

<img src="docs/img/mixer.png" width="360" alt="Mixer por app">

### Temas

<table>
<tr>
<td><img src="docs/img/tema-sunset.png" alt="Tema Pôr do sol"></td>
<td><img src="docs/img/tema-miami.png" alt="Tema Miami"></td>
</tr>
<tr>
<td><img src="docs/img/tema-glass.png" alt="Tema Vidro"></td>
<td><img src="docs/img/tema-candy.png" alt="Tema Doce"></td>
</tr>
</table>

### Configurações

<img src="docs/img/config-ilha.png" width="640" alt="Configurações da ilha">

Na primeira vez, as Configurações abrem sozinhas com um passeio de 32 passos, item por item. Dá para rever em **Geral → Rever o tour das novidades**.

## Como usar

- **Abrir a ilha:** passe o mouse em cima dela.
- **Mudar de lugar:** com ela aberta, segure a barrinha no alto e leve até qualquer borda.
- **Mixer:** `Ctrl + Alt + V` ou o ícone perto do relógio.
- **Configurações:** engrenagem na ilha ou botão direito no ícone da bandeja.

## Uso das IAs: de onde vêm os números

O Mose lê o login que o **Claude Code** e o **Codex** já guardam neste PC e pergunta o uso à própria Anthropic e à OpenAI, no máximo a cada 5 minutos. A chave nunca é salva, copiada nem enviada para outro lugar. Os endereços usados não são uma API pública oficial e podem mudar sem aviso. Se o login vencer, o anel fica apagado até você usar a IA de novo.

## Desinstalar

Pelo instalador: **Configurações do Windows → Aplicativos → Mose → Desinstalar**. Pelo zip: feche o Mose (ícone da bandeja → Sair) e apague a pasta. As configurações ficam em `%APPDATA%\Mose`.

## Para quem quer mexer no código

A lógica é em C# (.NET 8, WinForms + WebView2) e a interface é HTML, CSS e JavaScript.

| Arquivo | Papel |
|---|---|
| `Mose/Island.cs` | A ilha: tamanho, borda, arrastar, avisos |
| `Mose/AudioService.cs` | Áudio de cada app (NAudio) |
| `Mose/AiUsage.cs` | Leitura do uso do Claude e do Codex |
| `Mose/SettingsForm.cs` | Janela de configurações |
| `Mose/wwwroot/` | Visual da ilha, do mixer e das configurações; temas em `skins/` |
| `install-mose.ps1` | Compila e instala neste PC (precisa do .NET 8 SDK) |
| `make-zip.ps1` | Gera o `Mose-para-amigos.zip` |
| `make-installer.ps1` / `installer.iss` | Geram o instalador `Mose-Setup` (Inno Setup 6) |
| `GUIA-TOUR.md` | Como o passeio guiado é montado |

Teste sem instalar: `Mose/preview.cmd`.

## Créditos

Mose é um projeto pessoal de **João**.

Ele parte do **[Volum](https://github.com/esdrasstm/Volum)**, de Esdras Tomé, e o medidor de IAs se inspira no **[Codenotch](https://github.com/vinzdg/codenotch)**, de Vinz. Os dois são código aberto com licença MIT. Obrigado!

## Licença

[MIT](LICENSE). Os avisos do Volum e do Codenotch estão no mesmo arquivo.
