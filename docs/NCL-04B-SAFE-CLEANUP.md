# NCL-04B — Safe Cleanup Execution

Status: implementado e validado em 2026-09-28. Baseline: `df949bf7be10332c56866fe5a3a0b59332265060`.

## Fluxo obrigatório

O primeiro executor operacional preserva o fluxo:

`Analyze → Recommend → Select → Simulate → Revalidate → Confirm → Execute → Verify → Report`

O renderer nunca envia um comando de exclusão por path. Ele envia o `SimulationPlan` ao processo principal, que revalida e guarda uma confirmação efêmera. A confirmação possui UUID único, expira em cinco minutos e é consumida uma única vez. Somente então o main cria um `CleanupExecutionPlan` profundamente congelado e com estado `EXPLICITLY_CONFIRMED`.

## Allowlist

Somente duas regras e versões podem executar:

| Regra | Versão | Risco | Método | Escopo |
|---|---:|---|---|---|
| `cleanup.known-user-temp` | 1 | LOW | DELETE | arquivo regular individual |
| `cleanup.known-package-cache` | 1 | LOW | DELETE | arquivo regular individual |

Uma Recommendation isolada não autoriza execução. A regra precisa existir no Recommendation Registry e na Execution Allowlist, manter tipo `CLEAN_CANDIDATE`, risco LOW, ação CLEAN, análise completa e estimativa numérica após nova avaliação.

`node_modules`, Downloads, arquivos grandes, ZIP, EXE, documentos, mídia, backups, bancos, CAD/BIM, discos virtuais e outputs de build não estão na allowlist.

## Estratégia de remoção

NCL-04B usa `DELETE` permanente somente para arquivos regulares das duas regras allowlisted. A consequência aparece na confirmação como exclusão permanente. `TRASH` está modelado, mas não foi habilitado porque esta etapa é restrita a temporários e caches controlados. Não existe force delete.

Diretórios nunca são removidos recursivamente. Um finding de pasta é `SKIPPED / FILE_ONLY`; itens novos ou não selecionados dentro dela permanecem intactos. Diretórios vazios também permanecem nesta versão.

## Revalidação e proteção

Há duas revalidações: antes da confirmação e imediatamente antes de cada exclusão. São comparados:

- target e containment lexical/canônico;
- tipo de arquivo;
- tamanho lógico;
- modified time;
- identidade `path + size + mtime + dev + inode`;
- regra e versão;
- recomendação recalculada;
- risco, ação, completude e recuperabilidade;
- symlink/reparse e escape de canonicalização.

Mudança ou desaparecimento resulta em `STALE`; não ocorre recálculo silencioso. Paths de Windows, Program Files, ProgramData, boot/recovery, áreas sincronizadas, diretório da aplicação, `process.cwd()` e roots configurados por `NCL_PROTECTED_ROOTS` são protegidos.

O executor não mata processos, altera ACL/ownership, agenda remoção no boot, hidrata cloud placeholder, atravessa links ou tenta contornar bloqueios.

## Kill switch

`DESTRUCTIVE_ACTIONS_ENABLED` deriva de `NCL_DESTRUCTIVE_ACTIONS_ENABLED === "1"`. O default é desligado. Com o switch fechado, análise, recomendações, seleção, simulação e revalidação continuam disponíveis; executar falha antes de qualquer mutação.

## Cancelamento e falha parcial

O processamento é sequencial. Cancelar impede que novos itens iniciem, não desfaz itens concluídos e produz relatório `CANCELLED`. `EBUSY` é ignorado sem agressividade; access denied e demais falhas ficam registradas por item, enquanto itens seguintes continuam quando seguro.

## Verificação e bytes

Após `unlink`, o executor verifica que o path original não existe. Somente então soma `actualLogicalBytesRemoved`. O relatório mantém separadamente:

- `estimatedReclaimableBytes`;
- `actualLogicalBytesRemoved`;
- espaço livre antes/depois via `statfs`;
- variação observada.

A variação do volume é informativa e pode divergir do tamanho lógico por alocação, auditoria concorrente, antivírus e outras atividades do filesystem.

## Audit log

Cada operação grava JSONL local em `userData/cleanup-audit`. O log registra operação, plano confirmado, `REVALIDATING`, `READY`, `EXECUTING`, resultado, erro, bytes, regra/versão e método. Falha ao registrar antes da exclusão interrompe a operação sem tocar no item. Não há telemetria externa.

## Limitações

- A mitigação TOCTOU compara identidade imediatamente antes de `unlink`, mas APIs de path do Node/Windows não oferecem neste desenho uma exclusão atômica vinculada ao handle já validado.
- Nenhum diretório é removido, mesmo vazio.
- Cloud/sync é bloqueado por paths conhecidos; uma política completa por provider permanece futura.
- `TRASH`, rollback, retry, limpeza no boot, elevação e técnicas contra arquivos bloqueados não foram habilitados.

