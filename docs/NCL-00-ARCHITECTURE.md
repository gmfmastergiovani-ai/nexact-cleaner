# NCL-00 — Architecture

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
Scanner Worker
  ├── DiskScanner (enumeração incremental)
  └── CriticalPointFinder

Core
  └── Finding → Recommendation → Preview-only Action

Cloud
  └── placeholder; nenhuma implementação
```

O renderer não tem acesso a Node. O main abre o seletor nativo e cria um worker por scan. O worker transmite snapshots de progresso e aceita cancelamento. A implementação usa pilha de diretórios e mantém apenas entradas do diretório corrente, caminhos pendentes, caminhos canônicos visitados e agregados dos filhos imediatos — não uma árvore completa de arquivos.

## Modelo de domínio

`StorageItem` especializa volume, pasta e arquivo. Tamanho lógico é conhecido após `stat`; tamanho ocupado é `unknown` no probe porque Node não oferece uma medida portável e confiável de clusters alocados. Espaço recuperável continua `unknown` até existir evidência de uma política de recomendação.

Finding registra observação e evidência. Recommendation referencia um Finding e inclui candidato, justificativa, risco e revisão obrigatória. CleanupOperation no NCL-00 aceita apenas `PREVIEW_ONLY`; o executor retorna `NOT_EXECUTED`.

## Scanner e Critical Point Finder

- Não segue links simbólicos/junctions.
- Mantém conjunto de caminhos canônicos para prevenir ciclos/aliases.
- Continua em EACCES e outros erros de item, registrando-os.
- Trata ENOENT durante a leitura como desaparecimento concorrente esperado.
- Verifica AbortSignal entre itens e diretórios.
- Agrega cada descendente no filho imediato da raiz e ordena pelo tamanho lógico.

## Estrutura

```text
src/core       domínio e pipeline seguro
src/disk       scanner e Critical Point Finder
src/main       processo Electron e worker
src/preload    bridge IPC mínima
src/renderer   shell React
src/shared     contratos compartilhados
docs/adr       decisões arquiteturais
tests          scanner, segurança e UI
```
