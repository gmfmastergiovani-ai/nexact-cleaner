# NCL-06 — Real Storage Validation & Safety Hardening

Data: 2026-09-28  
Baseline aprovado: `265d9fa7bfb4eecca4c7ffa11b4bb43cc867ec68`  
Branch: `codex/ncl-06-real-storage-validation`  
Ambiente: Windows 11, NTFS, Node 24, Electron 44

## Veredito

**NCL-06 PASS — READY_FOR_EARLY_ACCESS.**

O pipeline Scanner → Critical Point Finder → Storage Analyzer → Recommendation Engine → Simulation → Safe Cleanup foi validado com armazenamento real, fixtures controlados, mutação concorrente, caminhos longos, Unicode, links, cancelamento, crash/restart e escala sintética de aproximadamente 1 milhão de itens.

O marco não adiciona novas regras destrutivas. A allowlist de execução continua limitada a arquivos individuais sob `cleanup.known-user-temp@1` e `cleanup.known-package-cache@1`.

## Hardening aplicado

A validação real revelou que caches dentro de uma pasta sincronizada podiam receber recomendação `LOW`, embora o executor já bloqueasse a operação. Isso não permitiria exclusão, mas tornava a recomendação mais otimista que a elegibilidade real.

Correção:

- ruleset elevado para `2026.09.2`;
- nova regra prioritária `protect.synced-path@1`;
- OneDrive, `OneDrive - <organização>`, Dropbox, `Dropbox (<organização>)` e Google Drive passam a ser `PROTECTED/HIGH` antes das regras de cache/temp;
- o executor mantém a mesma proteção como segunda barreira e passou a reconhecer também os nomes corporativos;
- quatro regressões de recomendação e duas variantes adicionais de execução foram acrescentadas.

Depois da correção, a análise real do próprio repositório em OneDrive produziu 45 recomendações, 0 bytes `LOW`, 0 itens selecionáveis e 1.635.239.597 bytes protegidos.

## Matriz executada

| Cenário | Target / método | Resultado |
|---|---|---|
| A — pequeno e controlado | fixture em `%LOCALAPPDATA%\NCL-06-Controlled\<UUID>` | 2.018 arquivos, 24 pastas, 314.668.859 bytes; sem erro; 1 link ignorado de forma explícita |
| B — intermediário | Downloads real | 1.044 arquivos, 31 pastas, 17.626.806.631 bytes; completo; zero erro |
| C — grande | Temp real | 38.881 arquivos, 2.007 pastas, 4.617.576.902 bytes; completo; zero erro |
| D — usuário/subsets | Downloads, Temp, workspace e OneDrive | subsets reais aprovados; raiz do perfil bloqueada pelo sandbox com `EPERM`, sem bypass |
| E — Downloads | varredura + recomendações | todos os 44 findings permaneceram `REVIEW`; 0 bytes `LOW`; reclaimable desconhecido |
| F — desenvolvimento | workspace com `node_modules`, caches, build e pacote | 22.194 arquivos, 5.113 pastas, 1.650.107.449 bytes; completo; zero erro |
| G — temporários | `%TEMP%` real + fixture controlado | classificação consistente; limpeza restrita ao único item explicitamente selecionado |
| H — volume C: | varredura progressiva de 2 s | cancelado em 2.001 ms; 2.388 itens observados; parcial preservado; 5 `EPERM` e 2 links reportados |

Os totais do Temp mudam continuamente. Uma enumeração independente realizada depois do scan encontrou 38.915 arquivos, 2.012 pastas e 4.572.652.877 bytes; a diferença temporal foi tratada como concorrência real, não como igualdade esperada.

## Comparação independente

O produto não foi usado como sua própria fonte de verdade:

- volume C: `WindowsVolumeProvider` versus `fs.statfs`: capacidade 501.526.556.672 bytes e espaço livre 5.962.252.288 bytes, deltas iguais a zero;
- Downloads: scanner versus enumeração independente do PowerShell: 1.044 arquivos, 31 pastas e 17.626.806.631 bytes, deltas iguais a zero;
- fixture com mutação concorrente: walker independente encontrou um arquivo e três bytes a mais, exatamente o arquivo criado durante a varredura; pastas iguais;
- o resultado do produto não foi comparado apenas à UI ou a outro agregado interno.

## Cadeia diagnóstica real

No workspace, o primeiro insight foi emitido em 28 ms e observado em 159 ms. A cadeia principal navegou sem rescan por quatro níveis:

1. workspace → `node_modules` (38,1%);
2. `node_modules` → Electron (61,9%);
3. Electron → distribuição (99%);
4. distribuição → maior executável (63,86%).

Foram evitados quatro rescans. A análise completa levou 11.249 ms na coleta inicial, reteve 1.000 agregações limitadas e teve pico aproximado de 72,1 MiB sobre o RSS inicial.

## Classificação e Large Files

O fixture cobriu documentos, imagens, vídeo, áudio, arquivos compactados, instaladores, bancos, desenvolvimento, cache, temporários, item sem extensão, Unicode, CAD/BIM e imagens de disco.

- extensões reconhecidas foram classificadas com evidência `EXTENSION_MATCH/HIGH`;
- `node_modules` e `.npm-cache` usaram evidência contextual;
- `.dwg` e `.rvt` permaneceram em `OTHER/UNKNOWN_EXTENSION/LOW`, sem inferência agressiva;
- arquivo de 100 MiB menos 1 byte não entrou em Large Files;
- arquivos de exatamente 100 MiB e 100 MiB mais 1 byte entraram;
- tamanho grande nunca foi convertido em prova de descarte.

Um caminho Unicode de 314 caracteres foi criado, lido e contabilizado com sucesso.

## Recomendações, estimativa e elegibilidade

No fixture misto foram produzidas recomendações `LOW`, `REVIEW`, `HIGH` e `UNKNOWN`. Não houve recomendação `LOW` para conteúdo pessoal ou desconhecido.

Na operação controlada:

- estimativa da simulação: 12.003 bytes;
- elegível após revalidação: 12.003 bytes;
- item selecionado: exatamente `.npm-cache\eligible.cache`;
- resultado: `COMPLETED`, 1 concluído, 0 ignorados, 0 falhas;
- tamanho lógico removido: 12.003 bytes;
- variação observada no espaço livre: 8.192 bytes;
- trilha de auditoria: 6 eventos;
- ausência pós-operação confirmada.

Os dois primeiros ensaios do harness falharam fechados antes de qualquer `unlink`: o scan misto continha um link ignorado, portanto era parcial e a política respondeu `POLICY_MISMATCH`. O harness foi corrigido para reanalisar isoladamente a subárvore selecionada. Isso validou que parcialidade não se transforma em elegibilidade por acidente.

## Concorrência, links, OneDrive e permissões

- durante uma varredura real do fixture, um arquivo foi renomeado e outro criado; não houve crash nem estado impossível;
- junction real foi detectada e ignorada, sem dupla contagem nem travessia;
- a raiz C: devolveu `EPERM` para áreas protegidas; os erros foram registrados e o cancelamento permaneceu responsivo;
- o OneDrive real foi varrido progressivamente por 5 s: 4.979 arquivos, 915 pastas e 66.742.710.752 bytes lógicos observados, zero erro e dois links ignorados;
- o adaptador usa somente `lstat`, não abre conteúdo e não solicita hidratação;
- como Node não expõe de modo portável todos os atributos Files On-Demand, disponibilidade física permanece `UNKNOWN` quando não pode ser comprovada. `cloudOnlyFiles: 0` significa “não identificado”, não “todo conteúdo é local”.

Essa última limitação é conservadora e compatível com o escopo local do Early Access; Cloud Storage Management continua fora da V1.

## Performance e escala

| Carga sintética | Duração | Throughput | Pico RSS aproximado |
|---|---:|---:|---:|
| 10.100 itens | 73 ms | 137.698 itens/s | 7,0 MiB |
| 100.100 itens | 448 ms | 223.383 itens/s | 9,3 MiB |
| 1.000.100 itens | 12.360 ms | 80.912 itens/s | 10,1 MiB |

Com classificação habilitada em 100.100 itens, a mediana foi 498,15 ms, 200.944 itens/s, primeiro resultado analítico em 0 ms e overhead mediano de 77,32% sobre o scanner sintético puro. O custo absoluto e a memória permaneceram controlados; não houve justificativa para introduzir SQLite ou outra persistência neste marco.

## Cancelamento e crash/restart

- cancelamento da raiz C: solicitado em 2.000 ms e concluído em 2.001 ms;
- resultado marcado `CANCELLED`, `complete: false`, com métricas e diagnósticos parciais preservados;
- a build empacotada iniciou uma análise de C: e o processo principal foi encerrado à força;
- a aplicação reiniciou com o mesmo perfil e concluiu Downloads em 437 ms, com 1.044 arquivos, 31 pastas, 17.626.806.631 bytes e zero erro;
- nenhuma limpeza estava ativa durante o crash; operações concluídas continuam auditáveis e não há promessa de rollback para DELETE.

## Gate técnico

- `npm run lint`: aprovado;
- `npm run typecheck`: aprovado;
- `npm test`: 156 testes aprovados em 10 arquivos após o NCL-06A; os 152 testes anteriores ao incidente e os 148 testes do NCL-05 foram preservados;
- `npm run build`: aprovado;
- `npm run package:dir`: aprovado;
- pacote: `release/win-unpacked/NEXACT Storage.exe`;
- automação nativa: nenhuma janela Electron targetável foi publicada pelo provider; não houve automação cega por coordenadas;
- fallback: endpoint de diagnóstico da própria build empacotada, com API preload real e ciclo crash/restart.

## Riscos residuais e limites de Early Access

- tamanho ocupado fisicamente por arquivo e estado cloud-only continuam `unknown` quando o runtime não oferece evidência segura;
- varreduras de volumes inteiros podem encontrar `EPERM`, conteúdo mutável e links; a UI deve continuar apresentando parcialidade;
- o produto não limpa OneDrive/Dropbox/Google Drive, Downloads, arquivos pessoais, diretórios, `node_modules`, builds ambíguos ou sistema;
- o Early Access não inclui duplicatas, histórico, NAS, cloud management, migração ou sincronização.

## Conclusão

Não foi encontrado caso em que conteúdo pessoal, desconhecido, sincronizado ou de sistema se tornasse elegível para exclusão. O único gap de recomendação observado foi corrigido e coberto por regressões. Scanner, análise, recomendações, simulação, revalidação, execução allowlisted, auditoria, cancelamento e recuperação após restart estão coerentes para distribuição controlada.

### Incidente Wi-Fi NCL-06A

A perda de associação do Realtek 8821CE observada após este marco foi investigada em `docs/NCL-06A-WIFI-INCIDENT-INVESTIGATION.md`. Código, comandos e logs não mostraram mecanismo pelo qual o NCL pudesse alterar a NIC. O mesmo evento de desconexão pelo driver já ocorrera 17 vezes na semana anterior ao incidente, inclusive duas vezes antes da criação da branch NCL-06 no mesmo dia. Classificação: `NO_CAUSAL_LINK_FOUND`; gate: `NCL-06 MAY RESUME`. Guardrails automatizados agora impedem a introdução inadvertida de comandos administrativos de networking.

**NCL-06 HOMOLOGADO — READY_FOR_EARLY_ACCESS**  
**NCL-07 PUBLICATION LIBERADO**
