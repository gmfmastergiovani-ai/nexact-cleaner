# ADR 0013 — Contabilidade lógica e física por volume

- Status: Aceito para NCL-09A

Manter `logicalBytesAffected` e `quarantinedBytes` como contagens distintas. Bytes em quarentena descrevem payload preservado e não são economia. Medir espaço livre antes e depois de cada volume, podendo produzir deltas positivos, negativos ou desconhecidos. `estimatedReclaimableBytes` conserva a distinção de estimativa.

Num arquivo de 10 GB transferido no mesmo SSD, 10 GB podem ser preservados sem recuperação física atribuível. Em outro disco, origem e destino têm variações distintas e atividade de terceiros pode influenciar ambas. `actualReclaimedBytes` só recebe um valor atribuído com evidência isolada da origem, sem exceder a variação positiva observada. A Lixeira não presume ganho. Mesmo volume e `SKIP` contabilizam zero atribuível à ação.

Usar o delta bruto ou o tamanho lógico como ganho confirmado simplificaria o relato, mas incluiria atividade concorrente, dados esparsos e compressão. Ocupação comprovada depende do filesystem e pode permanecer desconhecida. Espaço físico total do sistema exige contabilidade explícita de ambos os volumes, sem alegação de ganho pelo simples deslocamento.
