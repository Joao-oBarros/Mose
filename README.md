# Mose

Uma ilha no canto da tela que junta o que eu uso o dia todo: o volume de cada app, a música tocando, o foco, a água e quanto ainda resta dos limites do Claude e do Codex.

Projeto pessoal do João, para uso próprio e para mostrar aos amigos. Só para Windows 10 e 11.

## O que ele faz
- **Mixer por app:** volume e mudo separados para cada programa que está tocando som, mais volume geral e microfone. Abre por atalho (Ctrl + Alt + V), até no meio de um jogo.
- **Ilha:** uma pílula preta que fica em qualquer borda da tela (cima, baixo, esquerda ou direita) e abre ao passar o mouse. Mostra a música tocando, avisos, agenda e clima.
- **Uso das IAs:** um anel para o Claude e outro para o Codex, sempre à vista, enchendo conforme o limite é usado. Aberta, a ilha mostra a sessão, a semana (ou o mês) e quando cada limite volta.
- **Rotina:** Pomodoro, lembrete de água e lembrete para levantar.
- **Temas:** visuais diferentes para a ilha e o mixer, em português, inglês e espanhol.

## Como usar
- **Abrir a ilha:** passe o mouse em cima dela.
- **Mudar a ilha de lugar:** com ela aberta, clique, puxe para baixo e leve até qualquer ponto de qualquer borda, em qualquer monitor. Na lateral ela fica em pé.
- **Abrir o mixer:** segure o clique na ilha aberta, clique no ícone da bandeja (perto do relógio) ou use Ctrl + Alt + V.
- **Configurações:** botão de engrenagem no mixer, ou botão direito no ícone da bandeja.

## Uso das IAs: de onde vêm os números
O Mose lê o login que o **Claude Code** e o **Codex** já guardam neste PC (`~/.claude/.credentials.json` e `~/.codex/auth.json`) e pergunta o uso à própria Anthropic e à OpenAI, no máximo a cada 5 minutos. A chave nunca é salva, copiada nem enviada para outro lugar.

Os endereços usados não são uma API pública oficial e podem mudar sem aviso. Se o login vencer, o anel fica apagado até você usar a IA de novo.

## Instalar
**Neste PC (com o código):** rode o `install-mose.ps1` (botão direito → "Executar com o PowerShell"). Ele compila, instala em `%LOCALAPPDATA%\Programs\Mose`, cria o atalho no menu Iniciar e liga o início com o Windows. Para atualizar depois de mudar algo, é só rodar de novo. Precisa do .NET 8 SDK.

**Para amigos:** mande o `Mose-para-amigos.zip`. A pessoa extrai a pasta onde quiser (ex.: Documentos), abre o `Mose.exe` e pronto, sem instalar nada. O Windows pode avisar "O Windows protegeu o computador" porque o app não tem assinatura digital: clique em **Mais informações** → **Executar assim mesmo**.

**Desinstalar:** feche o Mose (ícone da bandeja → Sair), apague a pasta dele e o atalho "Mose" do menu Iniciar. As configurações ficam em `%APPDATA%\Mose`.

## Como é feito
A lógica fica em C# (.NET 8, WinForms + WebView2) e a interface é HTML, CSS e JavaScript.

| Arquivo | Papel |
|---|---|
| `Mose/AudioService.cs` | Áudio de cada app (NAudio / Core Audio do Windows) |
| `Mose/MixerForm.cs` | Janela do mixer e ponte C# ⇄ JavaScript |
| `Mose/Island.cs` | A ilha: tamanho, posição em qualquer borda, arrastar, avisos |
| `Mose/AiUsage.cs` | Leitura do uso do Claude e do Codex |
| `Mose/SettingsForm.cs` | Janela de configurações |
| `Mose/wwwroot/` | Visual do mixer, da ilha e das configurações; temas em `skins/` |
| `Mose/make-mose-icon.ps1` | Gera o `Mose.ico` |
| `install-mose.ps1` | Instala ou atualiza o Mose neste PC |

Para testar mudanças sem instalar: `Mose/preview.cmd`.

## Créditos
O Mose parte do **[Volum](https://github.com/esdrasstm/Volum)**, de Esdras Tomé, e o medidor de IAs se inspira no **[Codenotch](https://github.com/vinzdg/codenotch)**, de Vinz. Os dois são código aberto com licença MIT; os avisos estão no arquivo `LICENSE`.
