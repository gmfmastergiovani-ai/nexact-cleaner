# NCL-01 — Benchmarks e homologação

Data: 2026-09-28. Ambiente Windows local, Node 24.18, execução sem leitura de conteúdo. Os números são probes, não metas de produto.

## Sintético reproduzível

Comando: `npm run benchmark:scanner`.

| Caso | Itens | Duração | Throughput | Pico RSS incremental aproximado | Agregações |
|---|---:|---:|---:|---:|---:|
| 10k | 10.100 | 84 ms | 119.577 itens/s | 6,7 MiB | 101 |
| 100k | 100.100 | 340 ms | 294.111 itens/s | 3,0 MiB | 101 |

O segundo delta menor é efeito de runtime já aquecido e GC; RSS incremental é aproximação, não heap isolado. Ambos concluíram com status `COMPLETED`, Top-10 e limite de agregações.

## Targets reais

As métricas foram comparadas com `Get-ChildItem -Recurse -Force` + `Measure-Object`. Arquivos, pastas e bytes coincidiram exatamente nos três alvos.

| Target | Arquivos | Pastas | Bytes lógicos | Duração | Throughput | Pico RSS incremental aproximado |
|---|---:|---:|---:|---:|---:|---:|
| `docs` | 9 | 1 | 14.363 | 90 ms | 111 itens/s | 0,9 MiB |
| `node_modules` | 19.135 | 2.100 | 628.643.530 | 15.506 ms | 1.369 itens/s | 34,2 MiB |
| repositório completo | 21.567 | 4.804 | 1.625.345.369 | 8.786 ms | 3.001 itens/s | 44,8 MiB |

A diferença de throughput entre execuções confirma efeitos de cache do sistema e armazenamento sincronizado; não deve ser interpretada como regressão linear.

## Cancelamento real do worker

`scripts/worker-cancel-smoke.mjs` iniciou o worker no repositório e cancelou após o primeiro progresso usando o flag atômico compartilhado. Resultado final: `CANCELLED`, `complete: false`, 160 arquivos, 93 pastas e 167.045.578 bytes parciais em 99 ms.

No pacote Electron, o smoke clicou em **Analisar** para `C:\`, confirmou a presença do botão **Cancelar análise** enquanto a UI permanecia responsiva e cancelou pela própria interface. O resultado visível foi `Análise cancelada`/`Resultado parcial e incompleto`, com 3.471 arquivos, 301 pastas, 672,3 MB parciais, 2 ignorados e 4 erros em 711 ms.

## Gargalo observado

Um probe em `C:\Windows` permaneceu ativo por mais de cinco minutos e foi encerrado de forma controlada. O gargalo é latência de metadata (`lstat`) e árvore de sistema, não retenção da árvore em memória. Otimizações futuras devem preservar correção, política de reparse points e não hidratação.
