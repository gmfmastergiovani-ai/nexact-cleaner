# NCL-00/NCL-00R — Architecture

## Direção arquitetural

NCL é um Storage Manager. `Clean` é uma capacidade subordinada, assim como Optimize, Organize e Monitor. Core e Storage não dependem de Clean.

```text
NCL
├── Core
├── Storage
│   ├── Volumes
│   ├── Inventory
│   ├── Scanner
│   ├── Critical Points
│   ├── Analysis
│   └── Classification
├── Optimize
├── Organize
├── Clean
├── Monitor
└── Cloud [futuro]
```

A árvore é conceitual. O probe existente permanece em `src/disk` para evitar uma refatoração cosmética antes do NCL-01.

## Stack

- Electron para shell desktop Windows, diálogo nativo e isolamento de contexto.
- React + Vite para a UI.
- TypeScript estrito em todas as camadas.
- `worker_threads` para o scan fora das threads da UI e do renderer.
- Vitest + Testing Library para domínio, scanner e shell.

## Limites

```text
Renderer (React)
  │ API mínima via contextBridge
Preload
  │ IPC tipado
Electron Main
  │ mensagens
Storage Scanner Worker
  ├── DiskScanner (enumeração incremental)
  └── CriticalPointFinder

Core
  └── Finding → Recommendation → generic Preview-only Action

Cloud
  └── placeholder; nenhuma implementação
```

O renderer não tem acesso a Node. O main enumera volumes, abre o seletor nativo e cria um worker por scan. O worker transmite snapshots de progresso e aceita cancelamento. Desde o NCL-01, a implementação usa DFS assíncrona sobre `opendir`, rankings Top-K e agregações de navegação limitadas — não uma árvore completa de arquivos.

## Modelo de domínio

`StorageTarget` representa limites que poderão ser descobertos ou selecionados: volume, pasta, removível, sincronizado localmente, rede e Cloud. `StorageMedium` comporta SSD, HDD, flash, rede, Cloud ou desconhecido. Esses contratos não implicam suporte operacional no NCL-00R.

`StorageMetrics` separa capacity, used, free, analyzed e reclaimable. `StorageItem` especializa volume, pasta e arquivo. Tamanho lógico é conhecido após `stat`; tamanho ocupado é `unknown` no probe porque Node não oferece uma medida portável e confiável de clusters alocados. Espaço recuperável continua `unknown` até existir evidência de uma política de recomendação.

Finding registra observação e evidência. Recommendation referencia um Finding, um `OptimizationCandidate`, justificativa, risco, revisão obrigatória e ações suportadas. `ActionOperation` é genérica para OPTIMIZE, CLEAN, MOVE, ARCHIVE, REORGANIZE, IGNORE e PROTECT. No NCL-00R todas aceitam apenas `PREVIEW_ONLY`; o executor retorna `NOT_EXECUTED` sem mutação.

```text
Finding (o que foi observado)
  → Recommendation (o que vale revisar e por quê)
    → Action (decisão futura independente: otimizar, limpar, mover, arquivar ou proteger)
```

## Scanner e Critical Point Finder

- Não segue links simbólicos, junctions ou reparse points detectáveis.
- Mantém conjunto de caminhos canônicos para prevenir ciclos/aliases.
- Continua em EACCES e outros erros de item, registrando-os.
- Trata ENOENT durante a leitura como desaparecimento concorrente esperado.
- Verifica AbortSignal entre itens e diretórios.
- Agrega os maiores filhos de diretórios retidos e calcula percentuais sobre bytes lógicos analisados naquele nível.

## Estrutura

```text
src/core       domínio e pipeline seguro
src/disk       probe atual do Storage Scanner e Critical Point Finder
src/main       processo Electron e worker
src/preload    bridge IPC mínima
src/renderer   shell React
src/shared     contratos compartilhados
docs/adr       decisões arquiteturais
tests          scanner, segurança e UI
```

O teste arquitetural impede a reintrodução de contratos `Cleanup*` ou dependências de módulos Clean no Core.
