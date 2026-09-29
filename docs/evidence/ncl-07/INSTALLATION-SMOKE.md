# NCL-07 — Installed Smoke Evidence

Data: 2026-09-29  
Artefato: `NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`  
Bytes: `112597156`  
SHA-256: `D691472D01056EC20FCC9AF0D71D3549704D23F8CC25BBDEBDA5C245FDA1A93C`

## Instalação

- instalação silenciosa por usuário: exit code `0`;
- entrada de uninstall: `NEXACT Storage 0.1.0 Early Access`, versão `0.1.0`;
- instalação em `%LOCALAPPDATA%\Programs\NEXACT Storage`;
- atalho da Área de Trabalho: presente;
- atalho do Menu Iniciar: presente;
- serviços NEXACT instalados: zero;
- assinatura Authenticode: `NotSigned` (`UNSIGNED EARLY ACCESS`).

## Smoke instalado

- título e branding `NEXACT Storage`: aprovado;
- versão `0.1.0 · Early Access`: visível;
- declaração `Sem telemetria`: visível;
- enumeração de volume: aprovada;
- scan de fixture isolado: `COMPLETED`, 2 arquivos, 1 pasta, 2.105.344 bytes, zero erro;
- hotspot `.npm-cache`: localizado e aberto por drill-down;
- Categorias, Large Files e Extensões: aprovados;
- Optimization Center e Simulation: aprovados;
- kill switch Early Access: fechado; confirmação mostrou execução desabilitada;
- ação destrutiva iniciada: não;
- reabertura com o mesmo perfil: aprovada.

Os primeiros ensaios do harness atingiram timeout por aguardar texto com capitalização diferente e por não ceder o event loop entre transições React. O app já havia concluído o scan; o harness foi corrigido, reexecutado e aprovado. Nenhum cleanup foi iniciado nesses ensaios.

## Desinstalação

- desinstalador: exit code `0`;
- diretório de instalação removido;
- atalhos removidos;
- entrada de uninstall removida;
- fixtures controladas removidas após validação do path.

## Smoke pós-publicação

- página pública: `https://nexact-storage.giovani-mf.chatgpt.site` (`HTTP 200`);
- release notes públicas: `HTTP 200`;
- 11 partes públicas baixadas e reconstruídas localmente;
- artefato reconstruído: `112597156` bytes;
- SHA-256 reconstruído: `D691472D01056EC20FCC9AF0D71D3549704D23F8CC25BBDEBDA5C245FDA1A93C`;
- instalação do arquivo efetivamente baixado: exit code `0`;
- identidade, versão `0.1.0 · Early Access`, privacidade e enumeração de volume: aprovadas;
- scan da fixture, hotspot, drill-down, Categorias, Large Files, Extensões, Optimization e Simulation: aprovados;
- kill switch fechado e nenhuma ação destrutiva iniciada;
- fechamento e reabertura com o mesmo perfil: aprovados;
- segunda desinstalação: exit code `0`, sem diretório, atalhos, entrada de uninstall ou fixtures residuais.

O smoke pós-publicação usou apenas `C:\Users\giova\AppData\Local\NCL-07-Public-Smoke` e seu perfil isolado. Nenhum documento pessoal foi incluído e nenhuma configuração de rede, adaptador, PnP, energia, serviço de rede, Winsock ou Registry de rede foi alterada.

## Capturas

- `01-installed-analysis.png`;
- `02-installed-simulation-kill-switch.png`;
- `03-installed-reopen.png`;
- `04-site-preview.png`.
