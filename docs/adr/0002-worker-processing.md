# ADR 0002: Scanner em worker dedicado

- Status: Accepted
- Data: 2026-09-28

## Contexto

Enumerar de 10 mil a 1 milhão+ de arquivos não pode bloquear renderer nem Electron main.

## Decisão

Executar um scanner por vez em `worker_threads`, comunicar progresso e resultado por mensagens e cancelar cooperativamente. O algoritmo guarda agregados, paths pendentes e visitados, não a árvore inteira.

## Consequências

UI responsiva e fronteira clara. Serialização de eventos tem custo; progresso é amostrado. NCL-01 deve experimentar `opendir`, batching e limites de memória com 1 milhão+ de entradas.
