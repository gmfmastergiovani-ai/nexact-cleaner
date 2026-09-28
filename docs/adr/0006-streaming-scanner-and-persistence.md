# ADR 0006: Scanner por opendir e persistência adiada

- Status: Accepted
- Data: 2026-09-28

## Contexto

O NCL-01 precisa suportar diretórios largos e futuros scans de 1 milhão+ sem carregar a árvore inteira. Também precisa permitir exploração parcial sem introduzir prematuramente um banco contendo caminhos locais.

## Decisão

Usar DFS assíncrona sobre `opendir`, Top-K limitado, realpaths visitados e agregações retidas por profundidade/quantidade. Diagnósticos detalhados também são limitados. Não introduzir SQLite no NCL-01.

SQLite será reconsiderado quando houver requisito de histórico/retomada, drill-down persistente, repetição cara de scans de 1 milhão+ ou violação de orçamento de memória medido no NCL-06.

## Consequências

O scanner tem memória controlada e entrega exploração dos níveis retidos sem rescan. Exploração além do limite pode exigir novo scan. Não existe histórico. A privacidade é favorecida porque caminhos não são persistidos após encerrar o processo.
