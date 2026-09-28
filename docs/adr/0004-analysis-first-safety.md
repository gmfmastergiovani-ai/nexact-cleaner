# ADR 0004: Segurança analysis-first

- Status: Accepted
- Data: 2026-09-28

## Contexto

Confundir análise com limpeza pode causar perda de dados. Tamanho ou idade isolados não demonstram recuperabilidade.

## Decisão

Separar Finding, Recommendation e Action em contratos distintos. `reclaimableBytes` permanece `unknown` sem evidência. Não usar nível SAFE. O NCL-00 só possui ação `PREVIEW_ONLY`, sem dependência de mutação de filesystem.

## Consequências

Nenhuma exclusão pode ocorrer neste marco. Marcos futuros precisarão adicionar revisão explícita, trilha de auditoria, ações recuperáveis e novos testes antes de qualquer limpeza.
