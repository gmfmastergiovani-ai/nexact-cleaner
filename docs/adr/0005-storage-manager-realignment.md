# ADR 0005: NCL é um Storage Manager; Clean é uma capacidade

- Status: Accepted
- Data: 2026-09-28

## Contexto

O NCL-00 usou o nome comercial temporário NEXACT Cleaner e contratos como `CleanupCandidate` e `CleanupOperation`. Embora o probe fosse corretamente analysis-first, essa terminologia poderia fazer limpeza parecer a raiz do domínio e dificultar ações legítimas como mover, arquivar, reorganizar, otimizar ou proteger.

O produto precisa explicar capacidade, uso, localização, causas, oportunidades e evolução do armazenamento. A V1 permanece deliberadamente pequena e focada em armazenamento local, pontos críticos, otimização e limpeza protegida.

## Decisão

NCL é arquitetado como um **Storage Manager**. Storage é o domínio central. Optimize, Organize, Clean e Monitor são capacidades consumidoras de Findings e Recommendations; Cloud é futuro.

Generalizamos:

- `CleanupCandidate` → `OptimizationCandidate`;
- `CleanupOperation` → `ActionOperation`;
- `CleanupResult` → `ActionResult`;
- Action comporta OPTIMIZE, CLEAN, MOVE, ARCHIVE, REORGANIZE, IGNORE e PROTECT;
- alvos comportam volume, pasta, removível, sincronizado localmente, rede e Cloud;
- métricas separam capacity, used, free, analyzed e reclaimable.

Nenhuma ação operacional nova é implementada. Finding → Recommendation → Action e `PREVIEW_ONLY` permanecem obrigatórios.

## Consequências

Core e Storage não podem depender de Clean. Recomendações não pressupõem exclusão. O nome do executável/UI pode permanecer NEXACT Cleaner até decisão comercial, sem orientar a arquitetura. Organize, Monitor, Cloud e novos alvos permanecem fora do escopo operacional da V1 atual.
