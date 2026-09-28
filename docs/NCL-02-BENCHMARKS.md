# NCL-02 — Performance e homologação real

Data: 2026-09-28. Windows local, Node 24.18. Medidas são probes do ambiente e não metas contratuais.

## Diagnóstico controlado no repositório

Comando: `npm run probe:hotspots -- .`.

| Métrica | Resultado |
|---|---:|
| Arquivos | 21.771 |
| Pastas | 4.915 |
| Bytes lógicos | 1.634.317.525 |
| Itens processados | 26.686 |
| Duração total | 10.241 ms |
| Primeiro hotspot internamente disponível | 8 ms |
| Primeiro insight observado no canal de progresso | 116 ms |
| Pico RSS incremental aproximado | 39,5 MiB |
| Agregações retidas | 1.000 |
| Rescans evitados no percurso | 4 |

O percurso real, sem nova leitura entre níveis, foi:

1. raiz do repositório → `node_modules`, 628.643.608 bytes, 38,47%, **Alto consumo**;
2. `node_modules` → `electron`, 389.135.155 bytes, 61,9%, **Dominante**;
3. `electron` → `dist`, 385.243.397 bytes, 99%, **Dominante**;
4. `dist` → `electron.exe`, 246.032.896 bytes, 63,86%, **Dominante**.

Isso demonstra target raiz, hotspot de primeiro nível, dois níveis de drill-down, arquivo responsável, breadcrumb derivável e reutilização de quatro agregações.

## Cancelamento e parcialidade

O smoke do worker e o smoke do pacote exercitam cancelamento cooperativo. O resultado mantém métricas já confirmadas, `CANCELLED`, `complete: false`, percentuais desconhecidos e classificação indeterminada. Erros de acesso recebem a mesma política conservadora sem interromper toda a varredura.

No pacote Windows, um scan de `C:\` foi cancelado pela própria UI em 700 ms. A interface continuou responsiva e apresentou 1.276 arquivos, 36 pastas, 19,8 MiB confirmados, dois erros, **Análise parcial** e nenhum percentual. `$Recycle.Bin` apareceu apenas com contexto de pasta de sistema/protegida e sem sugestão de exclusão.

## Smoke do pacote

`release/win-unpacked/NEXACT Cleaner.exe` foi iniciado com perfil isolado. A UI concluiu o scan controlado em 5,7 s, mostrou `node_modules` com 599,4 MiB e 38,6%, exibiu “Por que aparece”, gerou o insight principal, entrou no hotspot usando a agregação existente, atualizou o breadcrumb e voltou à raiz sem rescan. O texto renderizado não associou tamanho a lixo, desperdício ou exclusão.

## Gargalo

O gargalo registrado no NCL-01 para `C:\Windows` permanece: mais de cinco minutos em uma execução anterior, dominada por latência de metadata. NCL-02 não aumenta indiscriminadamente concorrência/I/O. Entrega feedback progressivo, cancelamento e cache; uma pasta só contribui com tamanho confiável depois de sua subárvore ser contabilizada.
