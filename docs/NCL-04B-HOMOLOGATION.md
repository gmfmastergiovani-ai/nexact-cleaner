# NCL-04B — Homologação de execução segura

Data: 2026-09-28. Todas as exclusões usaram fixtures descartáveis criadas especificamente para esta homologação. Nenhum documento ou dado pessoal foi usado.

## Fase A — Sandbox automatizado

A suíte cria roots únicos em `TEMP` e cobre allowlist, versão, kill switch, confirmação única/expirada, stale por tamanho e mtime, desaparecimento, path traversal, roots protegidos, system/sync, reparse, arquivo bloqueado, access denied, falha parcial, cancelamento, dry run, imutabilidade, arquivo novo e auditoria fail-closed.

O teste integrado prova que apenas arquivos do plano são removidos. Arquivo não selecionado, arquivo criado depois da confirmação e conteúdo aninhado não entram automaticamente.

## Fase B — Temporário real controlado

Target único sob `C:\Users\giova\AppData\Local\Temp`:

- regra: `cleanup.known-user-temp@1`;
- estimado: 3.072 bytes;
- removido e pós-verificado: 3.072 bytes;
- status: COMPLETED;
- variação observada no volume: 0 bytes, coerente com granularidade/atividade concorrente.

## Fase C — Cache LOW controlado

Target: `C:\Users\giova\AppData\Local\NCL-04B-Controlled\d66bf0d8-4310-4553-8a72-6415c116a934\.npm-cache`.

- regra: `cleanup.known-package-cache@1`;
- quatro itens confirmados, 16.390 bytes estimados;
- três concluídos, 12.291 bytes lógicos removidos e verificados;
- um item alterado após confirmação: `STALE_DATA`, preservado;
- zero falhas;
- variação de espaço livre observada: +12.288 bytes;
- arquivo não selecionado, arquivo novo e arquivo aninhado permaneceram intactos até uma segunda operação própria, reanalisada e confirmada, limpar as fixtures restantes.

## Cancelamento

Cinco itens de 1.024 bytes foram confirmados. O cancelamento foi solicitado após o primeiro:

- um concluído, 1.024 bytes;
- quatro `CANCELLED` antes de iniciar;
- latência observada: 1,57 ms;
- variação de espaço livre: -8.192 bytes, demonstrando por que o delta do volume não substitui bytes lógicos verificados (o audit log foi gravado no mesmo volume).

## Performance e audit

- primeira revalidação: 11,33 ms para quatro itens, 353 itens/s;
- execução primária: 13,82 ms, 289 itens/s;
- cancelamento: 1,57 ms até relatório;
- cinco operações auditadas: 37 entradas JSONL e 42.917 bytes.

O processamento permaneceu sequencial.

## Pacote Windows e UI real

`release\win-unpacked\NEXACT Cleaner.exe` foi executado contra uma fixture de 6.144 bytes em TEMP, com o kill switch habilitado apenas para o smoke. A UI percorreu análise, recomendação, seleção, simulação, revalidação, confirmação única, execução e resultado:

- confirmação explicitou DELETE permanente;
- um arquivo concluído, zero skips e zero falhas;
- 6.144 bytes lógicos removidos e verificados;
- variação observada: +4.096 bytes;
- audit local confirmado;
- verificação externa confirmou que o arquivo não existia mais.

Computer Use retornou `apps: []`; conforme a skill, não houve automação cega. O renderer real do executável foi conduzido pelo DevTools remoto.

## Gates

- 142 testes aprovados: 111 herdados + 31 novos;
- lint, typecheck, testes, build e pacote Windows aprovados;
- Simulation/Dry Run não chama `unlink`;
- nenhuma remoção recursiva, force delete, process kill, ACL/ownership ou Registry.

