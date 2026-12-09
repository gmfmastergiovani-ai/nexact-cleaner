# NCL Storage Manager — Roadmap

## V1

1. **NCL-00 Product Foundation & Architecture — PASS** — shell, contratos, probe e decisões.
2. **NCL-00R Storage Manager Realignment** — domínio central de armazenamento e ações generalizadas.
3. **NCL-01 Disk/Storage Scanner — PASS** — volumes, streaming com `opendir`, metadados Windows, cancelamento e validação real.
4. **NCL-02 Critical Point Finder — PASS** — hotspots auditáveis, insight progressivo, drill-down e cache de agregações.
5. **NCL-03 Storage Analyzer — PASS** — classificação determinística, categorias, extensões, Large Files e análise por hotspot.
6. **NCL-04A Optimization & Cleanup Recommendation Engine — PASS** — recomendações versionadas, riscos, evidência e simulação read-only.
7. **NCL-04B Safe Cleanup Execution — PASS** — allowlist, revalidação, confirmação, cancelamento, verificação e auditoria local.
8. **NCL-05 Desktop Storage UI — PASS** — experiência desktop integrada, progressiva, acessível e homologada visualmente.
9. **NCL-06 Real Storage Validation — PASS** — cenários reais, comparação independente, safety hardening, crash/restart e escala de 1 milhão de itens.
10. **NCL-07 Early Access — LIBERADO** — distribuição controlada e feedback.

## NCL-09 — Recuperação de arquivos

O desenvolvimento continua a partir da versão **NEXACT Storage 0.2.0 Early Access** publicada no NCL-10.

1. **NCL-09A Recovery Architecture & Safety Policy** — [contratos, simulações e política](NCL-09A-RECOVERY-ARCHITECTURE.md).
2. **NCL-09B Quarantine Engine** — implementação e validação isolada de quarentena, condicionada à homologação de NCL-09A.
3. **NCL-09C Restore & Undo Engine** — restauração e Undo auditáveis por item.
4. **NCL-09D Persistent History & Recovery Center** — histórico e interface local de recuperação.
5. **NCL-09E Real-World Validation & Safety Hardening** — validação no Windows com falhas e fixtures controladas.
6. **NCL-09R NEXACT Storage 0.3.0 Early Access Release** — publicação após homologação.

## Backlog pós-V1

- Large/forgotten files.
- Duplicate Detection.
- Advanced caches.
- Development artifacts.
- Storage organization.
- Move/archive assistance.
- Storage monitoring/history.
- Removable storage.
- NAS/network storage.
- Cloud Storage Management.
- OneDrive e Google Drive.
- Cross-cloud analysis.
- Migration e synchronization.

Itens do backlog não estão implementados nem implicitamente aprovados pelos marcos da V1.
