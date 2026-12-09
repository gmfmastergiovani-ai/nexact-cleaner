# NCL-09A — Arquitetura de recuperação

## Limite do marco

O Recovery é um módulo local de planejamento, verificação de evidências e simulação de estado. Nenhuma entrada de Electron, IPC, preload, CLI ou renderer importa o módulo. Os modelos não acessam disco, Windows Shell, banco ou rede. O Safe Cleanup da 0.2.0 continua sendo o único executor da sua allowlist homologada.

## Componentes

| Componente | Fundação no NCL-09A | Fronteira futura |
| --- | --- | --- |
| Storage Core, Scanner, Analyzer e Optimization | Fluxo `Finding → Recommendation → Action` existente | Evidência de volume, arquivo e regra flui para a fronteira local |
| File Inspector e Storage Advisor | Fluxo `Inspection → Recognition → Prognosis → Therapy` existente | Therapy determinística limita métodos. Advisor e web fornecem orientação |
| Recovery Policy e Planner | `recovery-policy.ts`, catálogo, avaliação de elegibilidade e planejamento `PREVIEW_ONLY` | Evidência de identidade, política, guardrails e autorização capturada pela fronteira local |
| Recycle Bin Adapter | `recycle-bin-contract.ts`, capacidade por item e recibo local | Windows Shell em isolamento com prova de reciclagem |
| Quarantine Engine e Integrity Verification | Modelo `QuarantineItem` e classificação pura de evidência | Handle Win32, staging, digest, publicação verificada |
| Operation Journal e startup | Modelo de eventos, revisão otimista e reconciliação somente de leitura | SQLite local, travas e recuperação após interrupção |
| Restore, Undo e Retention | Prévia de conflito, resumo auditável por item e revisão de prazo | Restauração sem sobrescrita, confirmação e execução por item |
| Recovery Center | Modelo de leitura e wireframe neste documento | UI local com decisões vinculadas à revisão do journal |

A lista de regras do Safe Cleanup foi isolada em um módulo de dados compartilhado. Os mesmos dois registros, versões, risco e escopo de arquivo permanecem como teto da prévia. O método operacional `DELETE` da allowlist atual continua restrito ao executor original. Ele não concede autorização para nenhum método Recovery.

## Quarentena e ciclo de vida

Cada item sintetiza ID próprio, referência à operação, paths locais, volumes por identidade estável, identidade do arquivo, bytes lógicos e ocupados, fingerprint, metadados, regra/versionamento, horários, retenção, estado, evidência e elegibilidade de restore. O journal vincula a cada transição um horário, a revisão anterior, resultado ou motivo de erro. IDs opacos substituem nomes de arquivos na área de objetos.

```text
PLANNED → AUTHORIZED → REVALIDATING → TRANSFERRING → TRANSFERRED → VERIFYING → VERIFIED
  mesmo volume: VERIFIED → QUARANTINED
  outro volume: VERIFIED → SOURCE_REMOVAL_PENDING → QUARANTINED
QUARANTINED → RESTORING → RESTORED
QUARANTINED ou RESTORED → PURGE_PENDING → PURGED
```

`FAILED` e `CANCELLED` encerram uma tentativa antes da janela de mutação. Interrupções depois desse ponto podem registrar `RECOVERY_REQUIRED` e bloquear replay. `VERIFIED` qualifica a transferência. `QUARANTINED`, `RESTORED` e `PURGED` exigem verificação separada da sua pós-condição. O contrato da Lixeira tem recibos próprios. Exclusão direta não cria um item recuperável.

- **Mesmo volume.** Reservar nome opaco, persistir intenção, conferir filesystem, raiz, origem e destino por handles, aplicar rename sem substituir, conferir mesmo ID/volume, ausência do nome original e preservação dos atributos exigidos. Um rename local no NTFS é candidato a mudança atômica de namespace e tende a preservar a identidade. A persistência após queda de energia, a herança de ACL, arquivos em uso, filtros e a sincronização com SQLite exigem prova própria.
- **Outro volume.** `Copy → Verify → Commit Journal → Revalidate Source → Remove Source → Verify`. Usar staging exclusivo, flush conforme a plataforma, SHA-256 obtido separadamente nos dois lados, prova de metadados, identidade e restaurabilidade. Publicar o objeto sem substituir e atestar sua durabilidade antes de persistir o checkpoint. Revalidar ambos os lados imediatamente antes da remoção, sob os handles adequados. Antes da remoção, qualquer falha conserva a origem. Depois dela, preservar o destino verificado e reconciliar a pós-condição. Nunca repetir remoção a partir do journal.

[Microsoft Learn — FILE_RENAME_INFO](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info) · [Microsoft Learn — MoveFileExW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)

## Journal e durabilidade

SQLite embutido em volume local fixo, com WAL, `synchronous=FULL` e chaves estrangeiras habilitadas. O banco futuro deve gravar o evento e a projeção do item juntos, checando a revisão e com unicidade por item/revisão. A aprovação de cada fase de mutação depende do commit confirmado da intenção e de evidência do filesystem. O checkpoint usa transações curtas, com um escritor, identificação do processo e reconciliação por item. Migrações, banco corrompido, checkpoint e backup devem incluir a semântica do WAL. Uma falha ambígua de commit pausa a operação. O modelo em memória valida a sequência, sem simular garantias de hardware.

O journal local guarda somente dados necessários à recuperação, com ACL restritiva. Logs diagnósticos recebem IDs e códigos de erro, sem conteúdo, paths, metadados ou fingerprints. Nenhum desses dados é enviado ao Advisor, web ou telemetria. A classificação de startup e procedimentos ficam em [Crash Consistency](NCL-09A-CRASH-CONSISTENCY.md).

## Central de Recuperação

```text
Central de Recuperação

Arquivos preservados: 247
Espaço em quarentena: 8,4 GB
Espaço efetivamente recuperado na origem: não demonstrado

Limpeza de temporários · operação 1042
240 restauráveis · 5 conflitos · 2 indisponíveis · 0 removidos definitivamente

Detalhes  |  Restaurar  |  Excluir definitivamente
```

Wireframe conceitual. A leitura discrimina o estado do payload e a possibilidade de restauração. Undo agrupa a prévia por operação e informa os conflitos e indisponibilidades por item. Uma restauração validada pode inicialmente conservar o payload em quarentena, cujo descarte tem seu próprio fluxo.

## ADRs

- [0007 — Quarentena](adr/0007-recovery-quarantine.md)
- [0008 — Journal SQLite](adr/0008-recovery-journal-sqlite.md)
- [0009 — Integridade](adr/0009-recovery-integrity.md)
- [0010 — Lixeira](adr/0010-recovery-recycle-bin.md)
- [0011 — Restauração e Undo](adr/0011-recovery-restore.md)
- [0012 — Retenção e Purge](adr/0012-recovery-retention.md)
- [0013 — Contabilidade](adr/0013-recovery-space-accounting.md)
