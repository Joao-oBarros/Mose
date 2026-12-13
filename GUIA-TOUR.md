# Como o tour do Mose é montado (e como pedir a uma IA para fazer o mesmo)

Modelo: o tour de novidades do Volum, adaptado no Mose 0.6.

## 1. As 5 peças

| Peça | Onde (Mose) | O que faz |
|---|---|---|
| Versão do tour | `Island.TourVersion` (C#) e `TOUR.version` (shared.js) | Texto como "0.6". Muda só quando há novidade para mostrar. |
| Memória | `Settings.TourSeen` | Guarda a última versão que a pessoa já viu. Se for igual, o tour não aparece. |
| Maestro (C#) | `Island.WantTour`, `EndTour`, `ReplayTour` | Decide **quando** começar: espera 6 s depois de abrir e só roda num momento calmo (sem aviso, sem tela cheia, sem digitação). Abre a ilha, impede que ela feche sozinha e manda `tourStart`. |
| Roteiro (JS) | `TOUR` em `shared.js` | Lista de passos **declarativa**: `{ page, feat, toggle, needs, text }`. Para mudar o tour, só se edita essa lista e os textos (pt/en/es). |
| Barrinha (HTML/CSS/JS) | `#tourBar` em island.html, `.tour-bar` em island.css, `tourStart/tourShow/tourEnd` em island.js | Ocupa o lugar das bolinhas e ferramentas: selo "Novo", texto, contador n/N, botão Ligar/Desligar, Próximo/Pronto e X. |

## 2. Regras do roteiro
- `page`: página da ilha que aparece no passo.
- `feat`: recurso que o passo pode ligar (`taskbar`, `ai`, `sys`). Se estiver **desligado**, a página aparece só como prévia, com o botão **Ligar**.
- `toggle: true`: o botão aparece sempre e alterna **Ligar/Desligar** (usado no passo do som da barra de tarefas).
- `needs`: o passo só entra se aquele recurso já estiver ligado.

## 3. Fluxo completo
1. Abre o app → C# manda `ready` → `WantTour()` confere versão e espera o momento calmo.
2. C# manda `tourStart` e abre a ilha (`_touring` bloqueia o fechamento automático).
3. JS filtra os passos, mostra a página e a barrinha.
4. Botão Ligar/Desligar → `tourEnable {f, on}` → C# grava a opção e aplica na hora.
5. Fim (Pronto, X ou 90 s parado) → `tourDone {at}` → C# grava `TourSeen`, libera a ilha.
6. Em Configurações, "Rever o tour das novidades" manda `replayTour` e ignora a versão já vista.

## 4. Armadilhas que já tratei
- Clique duplo não pode pular passo (trava de 400 ms).
- O tour não pode rodar com tela cheia, aviso na tela ou enquanto a pessoa digita.
- A ilha não pode fechar sozinha durante o tour.
- Página desligada não pode "vazar" depois do passo (a prévia some ao sair).
- Passo sem dados (ex.: Sistema desligado) não pode encolher a ilha.
- Texto e botões nunca podem se sobrepor: conferir cada passo (o texto pode ter 2 linhas).

## 5. Prompt pronto para outro projeto (copie e cole)

> Quero um **tour de novidades** neste app, no estilo do Mose (veja `GUIA-TOUR.md` e os arquivos `Island.cs`, `island.js`, `shared.js`).
> Requisitos:
> 1. Uma constante de **versão do tour** e um campo salvo nas configurações com a última versão vista. Só mostra se forem diferentes.
> 2. O código nativo decide o momento: espera alguns segundos, só roda se não houver tela cheia, aviso nem digitação, e tenta de novo a cada 3 s.
> 3. O roteiro é uma **lista declarativa** de passos (`page, feat, toggle, needs, text`) num único arquivo, com textos em todos os idiomas do app.
> 4. Uma barra de tour com selo "Novo", texto curto (máx. ~45 caracteres), contador n/N, botão Ligar/Desligar quando o passo mexe numa opção, Próximo/Pronto e X.
> 5. Recursos desligados aparecem como **prévia** só durante o passo, com botão para ligar na hora.
> 6. Fim por Pronto, X ou 90 s parado; ao terminar, grava a versão vista.
> 7. Botão "Rever o tour" nas configurações.
> 8. Trava anti clique duplo (400 ms) e bloqueio de fechamento automático durante o tour.
> Entrega: compile sem erros, **abra uma prévia e confira cada passo** (sem texto sobreposto, em todas as posições da janela), e só então me mostre. Faça commit local, sem push.

## 6. Como conferir que ficou bom (peça isto à IA)
- Mudar a versão do tour → o tour aparece uma vez e não volta ao reabrir.
- Com o recurso desligado → prévia + botão Ligar funciona e a página some depois.
- "Rever o tour" → roda de novo.
- Fechar no X e esperar 90 s → ambos gravam a versão vista.

## 7. Passeio das configurações (primeiro contato)
Em app novo, o primeiro ambiente que a pessoa vê são as **configurações**; por isso o Mose tem um segundo passeio, dentro dessa janela:
- Primeira execução instalada (`Program.cs`): marca `TourSeen` (a pessoa nova não precisa do tour de "novidades") e abre as configurações sozinha.
- `Settings.SettingsTourSeen` + `settingsTour` na mensagem de configurações: o JS inicia o passeio na primeira abertura.
- Passos em `TOUR.settings` (shared.js): `{ page, sel?, nav?, text }` — `sel` destaca um controle, `nav` destaca o botão do menu. Um anel destaca o item e um cartão (canto inferior direito, sobe para o topo se cobrir o item) traz o texto, n/N, Pular e Próximo.
- Ao terminar: `settingsTourDone` grava a marca. O botão "Rever o tour" roda este passeio e depois o tour da ilha.

### Atualização: passeio interativo (32 passos)
Cada passo de `TOUR.settings` tem `{ id, page, sel?, mode }` e o texto vem de `st_<id>` = "Título|Texto" (pt/en/es).
- `mode: 'nav'` destaca o botão do menu; clicar nele leva ao próximo passo.
- `mode: 'ctl'` destaca um controle; **usar o controle** (clicar, ligar a chave, escolher) leva ao próximo passo. Chave usa o evento `change`, o resto `click`.
- `mode: 'manual'` é campo de digitação: só o botão Próximo avança.
- `mode: 'none'` é só leitura (boas-vindas e fim).
O anel não bloqueia o clique (`pointer-events: none`). Ao trocar de página o scroll volta ao topo e o item destacado é centralizado. Teste feito em janela 860x560: nenhum anel fora da tela nem sob o cartão.
