# Estado do Mose

**Versão:** 0.6.0 (ramo `meu-volum`). Última atualização: 13/12/2026.

## Feito
- Ilha grudada na borda, bolha de tokens das IAs, páginas IAs/Sistema, painel que substitui as Configurações rápidas do Windows (0.5.0).
- Tour das novidades na ilha (5 passos) e passeio das Configurações (32 passos, clicar no item destacado avança). Guia: `GUIA-TOUR.md`.
- Instalação nova abre as Configurações sozinha com o passeio.
- Sobre enxuto ("projeto pessoal do João"); créditos ficam no README e no LICENSE.
- Divulgação: README com prints (`docs/img/`, gerados por `video/ferramentas/prints.mjs`), pacote `Mose-para-amigos.zip` (`make-zip.ps1`).
- Instalador `Mose-Setup-0.6.0.exe` (`make-installer.ps1` + `installer.iss`, Inno Setup 6 instalado via winget): instala por usuário, sem administrador; instalação e desinstalação silenciosas testadas.

## Decisões
- Distribuição: zip portátil (.NET incluso, sem instalar). Sem assinatura digital, por isso o aviso do Windows.
- GitHub privado `Joao-oBarros/Mose`; push e tornar público só quando o João pedir.

## Próximo passo
- João decidir: tornar o repositório público e criar a Release com o zip, e/ou fazer um instalador (Inno Setup).
- Teste real dos números das IAs (`PLANO-USO-IAS.md`, passo 6).

- Publicado em 13/12/2026: repositório público https://github.com/Joao-oBarros/Mose, Release v0.6.0 (instalador + zip). E-mail dos commits trocado pelo noreply do GitHub; backup do histórico antigo em %TEMP%\mose-backup.bundle.
