# NCL-05 — Homologação

Data: 2026-09-28  
Baseline: `68f2ba712e4f6033b04f6f9350ff34296c067a46`  
Branch: `codex/ncl-05-desktop-storage-ui`

## Gate técnico

- `npm run lint`: aprovado;
- `npm run typecheck`: aprovado;
- `npm test`: **148 testes aprovados em 9 arquivos**;
- `npm run build`: aprovado;
- `npm run package:dir`: aprovado;
- pacote: `release/win-unpacked/NEXACT Storage.exe`.

Os 142 testes anteriores foram preservados. Os novos testes cobrem branding e navegação, dashboard, múltiplos volumes, thresholds, início e cancelamento de scan, parcialidade, Explorer e cache, breadcrumb, categorias, arquivos grandes, extensões, agrupamento e explicações, seleção LOW, bloqueio REVIEW/HIGH/UNKNOWN, simulação, kill switch, confirmação DELETE, execução, cancelamento, resultado, erros amigáveis e semântica de teclado/foco.

## Roteiro visual real

O renderer do pacote Windows foi exercitado sobre fixtures controlados. O helper nativo de Computer Use não retornou uma janela targetável; conforme o skill, nenhuma automação por coordenadas foi tentada. A validação continuou pelo endpoint de diagnóstico do próprio Electron, com inspeção das imagens resultantes.

Roteiro aprovado:

1. abertura e enumeração de volume;
2. seleção de target controlado;
3. acompanhamento e conclusão da análise;
4. cancelamento real sobre o próprio projeto, produzindo resultado parcial;
5. Explorer e breadcrumb;
6. alternância Localização, Categorias, Arquivos grandes e Extensões;
7. abertura de Otimização e inspeção de LOW;
8. validação automatizada de REVIEW/UNKNOWN bloqueados;
9. simulação read-only;
10. confirmação com DELETE, irreversibilidade, ausência de Lixeira e stale-skip;
11. exclusão exclusivamente do fixture `ui-smoke.tmp`, 6 KiB;
12. relatório final com 6 KiB lógicos removidos, variação observada de 4 KiB, zero ignorados e zero falhas.

O `Test-Path` externo confirmou a ausência do fixture após o relatório. Nenhum dado pessoal foi usado ou removido.

## Resoluções e escala

- 1280×720, 100%: aprovado;
- 1366×768, 100%: aprovado;
- 1920×1080, 100%: aprovado;
- 1366×768 com device scale factor 1,25: aprovado;
- nenhum overflow horizontal nas resoluções-alvo.

Durante a inspeção, um overflow de caminho longo próximo da largura mínima foi encontrado, corrigido e revalidado antes do pacote final.

## Performance percebida

Medições do pacote final no fixture controlado:

| Marco | Medição |
|---|---:|
| navegação inicial / app ready | 251,6 ms |
| início visual do scan | 4,35 ms |
| primeiro resultado e conclusão do fixture | 57,7 ms |
| alternância para Categorias | 4,54 ms |
| alternância para Arquivos grandes | 2,74 ms |
| abertura de Otimização | 5,11 ms |
| geração da Simulation | 7,61 ms |
| revalidação até confirmação | 26,1 ms |
| cancelamento real até resultado parcial | 2.025 ms |
| execução e relatório do fixture | 1.436,7 ms |

Os números são evidência do ambiente de homologação e não promessa de performance em outros volumes.

## Evidências

- `docs/evidence/ncl-05/01-overview-1280x720.png`;
- `docs/evidence/ncl-05/02-overview-1366x768-scale125.png`;
- `docs/evidence/ncl-05/03-overview-1920x1080.png`;
- `docs/evidence/ncl-05/04-storage-location-1366x768.png`;
- `docs/evidence/ncl-05/05-content-categories-1366x768.png`;
- `docs/evidence/ncl-05/06-large-files-1280x720.png`;
- `docs/evidence/ncl-05/07-optimization-1366x768.png`;
- `docs/evidence/ncl-05/08-simulation-1366x768.png`;
- `docs/evidence/ncl-05/09-delete-confirmation-1366x768.png`;
- `docs/evidence/ncl-05/10-cleanup-result-1366x768.png`;
- `docs/evidence/ncl-05/11-partial-cancelled-1280x720.png`.

## Resultado

O conceito dominante é Storage Manager; Scanner, Critical Point Finder, Analyzer, Recommendation Engine, Simulation e Safe Cleanup formam uma jornada compreensível sem expor o vocabulário interno ao usuário comum. O gate NCL-05 foi atendido sem adicionar novas regras ou capacidades destrutivas.
