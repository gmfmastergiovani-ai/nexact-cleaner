# NCL-09A — Threat model do Recovery

## Ativos e fronteiras

Ativos incluem origem, objeto em quarentena, identidade/ACL/metadados, caminhos, estado do journal e decisão do usuário. Hardware, Windows Shell, filesystem, processos concorrentes e provedores Cloud podem alterar disponibilidade ou evidência. Renderer, Advisor, web, nomes de arquivo e dados vindos de scans anteriores ficam fora da fronteira de autorização. Localmente, o mesmo usuário com acesso suficiente, administradores e malware podem comprometer dados e journal.

Gravidade **crítica** cobre perda irreversível ou sobrescrita. Gravidade **alta** cobre recuperação indisponível, adulteração ou exposição significativa. Gravidade **média** cobre atraso ou métricas enganosas com dados preservados. Controles de plataforma são requisitos de validação dos próximos marcos.

| Ameaça | Gravidade | Mitigação | Risco residual a validar |
| --- | --- | --- | --- |
| Perda da origem durante cópia ou remoção | Crítica | Staging exclusivo, identidade, cópia restaurável, commit durável e revalidação antes de remover | Falha comum do volume ou controlador |
| Corrupção de cópia ou arquivo alterado durante leitura | Crítica | SHA-256 independente, metadados e perfil validados, handle estável, leitura abortada se houver alteração | Drivers, filtros ou hardware fora das garantias verificadas |
| Adulteração de quarentena ou conteúdo por manipulação externa | Alta | Raiz por identidade, ACL, IDs opacos, revalidar prova ao ler e antes de purge/restore, bloquear execução pelo NCL | Processo privilegiado ou sob o mesmo usuário |
| Adulteração, perda ou corrupção do journal | Crítica | ACL, SQLite local, unicidade, integridade, versão, verificação contra o disco, backup consistente, revisão manual de órfãos | Um atacante com acesso a ambos pode adulterar evidências. Checksum do banco não autentica origem |
| Restauração em alvo incorreto, traversal e aliases | Crítica | Destino explícito e canônico, verificação dos pais e handles, confirmação do alvo | Casos NTFS de nomes equivalentes e pontos de montagem |
| Sobrescrita de arquivo importante | Crítica | Publicação sem substituir, inclusive na última etapa, conflito por item | Implementações Shell que não provem a mesma semântica ficam indisponíveis |
| Propagação de exclusão Cloud | Crítica | Bloquear sincronizado, parcial, cloud-only e desconhecido, mesmo hidratado. Validar raiz e origem | Detectores incompletos e provedores não reconhecidos |
| Troca de reparse point ou TOCTOU | Crítica | Conferência por handle, IDs de volume e arquivo, cadeia de pais e revalidação na fronteira de cada mutação | Primitive nativa e concorrência ainda precisam de ensaio |
| Disco cheio durante staging ou journal | Alta | Reserva para pico e margem, interrupção sem remoção da origem, manter staging para reconciliação | Espaço pode variar após medição |
| Disco desconectado ou volume reassociado | Alta | Volumes fixos inicialmente, identidade estável, falha de acesso tratada como indisponível | Falha de energia, remoção física e substituição de hardware |
| Queda de energia | Crítica | Flush do payload, WAL FULL, checkpoints e reconciliação na inicialização | Durabilidade depende do armazenamento; não há transação entre recursos |
| Concorrência, repetição e arquivos em uso | Alta | Revisão CAS, escritor único, trava por item, compartilhamento restrito, confirmar sem replay | Outros processos podem impedir a abertura ou estabilidade |
| Purge acidental ou disparado por prazo | Crítica | Purge separado, explícito, com aviso, confirmação e revalidação por item | Erro humano continua possível após confirmação |
| Undo parcial e recuperação incompleta | Alta | Classificar por item, preservar payload e mostrar conflito/indisponibilidade | Lixeira esvaziada, destino perdido ou evidência insuficiente |
| Exposição de caminhos ou conteúdo | Alta | Journal local restrito, sem conteúdo, logs com IDs/códigos, nenhuma transmissão ao Advisor/web | Disco e sessão local comprometidos |
| Confundir bytes lógicos com ganho físico | Média | Contabilizar volumes separadamente e exigir atribuição isolada | Atividade paralela pode impedir medição confiável |
