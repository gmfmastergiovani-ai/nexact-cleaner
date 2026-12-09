# NCL-09A — Política de segurança da recuperação

A reversibilidade adiciona contenção a uma decisão previamente segura. A prévia exige recommendation `LOW` e completa, ação `CLEAN`, regra e versão na Execution Allowlist e arquivo regular. `UNKNOWN`, `REVIEW`, `HIGH`, pastas, objetos especiais e Therapy ausente, bloqueada ou incompatível produzem `SKIP`. A política recebe evidência interna de Therapy no simulador. A implementação futura deverá derivá-la de Therapy determinística no processo principal, vinculada à regra, identidade, método e revisão do plano, sem aceitar alegação do UI, da web ou do Advisor. A política não concede risco, regra, método de execução ou privilégio adicional.

## Seleção de método

| Método | Reversibilidade | Pré-requisitos e riscos | Confirmação e impacto físico |
| --- | --- | --- | --- |
| `QUARANTINE_SAME_VOLUME` | Condicional, verificada pelo NCL | NTFS local homologado, mesmo ID de volume, rename sem sobrescrita, destino controlado, journal e restauração disponíveis. Falha do disco pode atingir origem e quarentena | Específica. Movimentação interna libera zero bytes atribuíveis |
| `RECYCLE_BIN` | Condicional, dependente do Windows | Capacidade comprovada para item e volume, recibo rastreável e garantia de ausência de fallback. Quota, configuração, esvaziamento e volume podem impedir restauração | Específica. Liberação física não presumida |
| `QUARANTINE_OTHER_VOLUME` | Condicional, verificada pelo NCL | Volumes locais fixos distintos, reserva de espaço, journal durável, SHA-256 nos dois lados e cópia verificadamente restaurável. Queda ou desconexão interrompe e exige reconciliação | Específica. Variações da origem e do destino registradas separadamente |
| `PERMANENT_DELETE` | Irreversível para o NCL | Opt-in com elegibilidade explícita, Therapy compatível, justificativa, aviso, confirmação dedicada, revalidação e auditoria. Fora da seleção automática | Específica de irreversibilidade. Liberação efetiva precisa de atribuição independente |
| `SKIP` | Não aplicável | Solicitação de ignorar, evidência incompleta, impedimento ou método específico indisponível | Sem confirmação ou impacto |

Sem método explícito, a prévia futura prefere quarentena no mesmo volume, Lixeira qualificada e, por fim, quarentena em outro volume, entre métodos autorizados pela Therapy. Uma escolha explícita indisponível gera `SKIP` com motivo. Nenhum caminho de erro escolhe exclusão permanente. Toda decisão atual é `PREVIEW_ONLY`.

## Evidências obrigatórias

- Confirmar arquivo e volume locais fixos, identidades, integridade, permissões e atualidade. Caminhos protegidos, aliases, traversal, destinos ambíguos, reparse points, junctions, symlinks e a própria quarentena são excluídos. A avaliação futura deve conferir componentes por handle e depurar aliases, nomes de dispositivos, streams e substituições concorrentes.
- Exigir evidência explícita de origem local fora da sincronização. `LOCAL` no scanner descreve disponibilidade e pode coexistir com sincronização. OneDrive, Dropbox, Google Drive e outros provedores independem do nome da pasta. Conteúdo sincronizado, cloud-only, parcialmente hidratado ou incerto fica bloqueado. Mover um item sincronizado pode propagar a remoção.
- Manter kill switch, stale-data protection, escopo, confirmação explícita, auditoria, proteções pré-existentes e Therapy como autoridade determinística de método. Para decisões futuras, vincular confirmação a IDs, método, revisão, identidade e validade, consumida uma vez. Sem prova atual ou sem auditoria, interromper.
- Validar raiz e arquivos de quarentena localmente, impedir execução pelo NCL, acesso pelo Advisor e seleção para limpeza comum. Reconhecer todas as raízes registradas, inclusive via aliases, por identidade e caminho final. Raiz desconhecida ou adulterada pausa o Recovery.
- Guardrails NCL-06A continuam excluindo ações sobre rede, adaptadores, drivers, PnP, energia, serviços de rede, Winsock e Registry de rede.

## Restore, Undo e Purge

Restore exige conteúdo e metadados verificados, volume presente, diretório existente e destino seguro com permissão. Conflito preserva os dois lados. O usuário pode escolher destino alternativo ou nome distinto, verificados de novo, com publicação atômica sem substituir. Diretório original ausente ou volume desconectado requer nova escolha explícita. Undo usa a mesma política por item e registra resultados parciais.

Retenção perpétua, 7, 15, 30 dias ou personalizada define revisão a partir de `QUARANTINED`. Prazo expirado só sinaliza revisão. Purge requer fluxo próprio com seleção explícita, aviso irreversível, confirmação por item, revalidação da identidade/escopo, checkpoint de intenção e verificação de ausência. Em caso de dúvida, manter o payload.

## Transição operacional

A 0.2.0 conserva o fluxo Safe Cleanup publicado. NCL-09B deve homologar a quarentena de forma isolada com fixtures, feature flag fechada e provas de integridade e crash. NCL-09C/09D devem demonstrar restore e histórico antes de oferecer reversibilidade ao usuário. NCL-09E valida compatibilidade e segurança em Windows real. Uma migração futura deve apresentar métodos, limitações e mudanças de comportamento antes de habilitá-los. A liberação para a versão 0.3.0 pertence ao NCL-09R.
