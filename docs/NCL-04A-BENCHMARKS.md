# NCL-04A — Performance e homologação real

Data: 2026-09-28. Windows local, Node 24.18. Todos os probes foram read-only.

## Motor sobre pasta do projeto

Target: `C:\Users\giova\OneDrive\Documentos\ChatGPT\NEXACT Cleaner - NCL`.

- scanner: 21.855 arquivos, 4.957 pastas e 1.634.642.153 bytes em 15.563 ms;
- motor: 40 findings/recomendações em 11,01 ms e cerca de 0,1 MiB de RSS incremental;
- `.npm-cache`: 435.600.779 bytes, `CLEAN_CANDIDATE`, risco LOW, estimativa explícita;
- `node_modules`: 628.643.784 bytes, `RECREATABLE_CANDIDATE`, risco REVIEW;
- `release`, perfis de smoke e arquivos sem evidência: desconhecidos ou protegidos;
- plano não sobreposto: três itens; um candidato apenas organizacional manteve o total potencial como `unknown`.

## Temporários reais

Target: `C:\Users\giova\AppData\Local\Temp`.

- 38.597 arquivos, 1.968 pastas e 4.592.315.514 bytes em 26.693 ms;
- motor: 30 recomendações em 10,31 ms e cerca de 1 MiB de RSS incremental;
- 4.042.484.441 bytes estimados em itens de primeiro nível não sobrepostos;
- todos derivados do contexto explícito `AppData\Local\Temp`;
- plano `PREVIEW_ONLY`, 15 itens e revalidação obrigatória; nada foi removido.

## Downloads real e arquivos grandes

Target: `C:\Users\giova\Downloads`.

- 1.044 arquivos, 31 pastas e 17.626.806.631 bytes em 213 ms;
- motor: 205 findings/recomendações em 32,27 ms e cerca de 1,3 MiB de RSS incremental;
- 14.359.551.382 bytes apareceram no bucket exclusivo de revisão manual;
- 0 bytes foram classificados como limpeza ou recriação;
- `OneDrive_2026-03-11.zip` (3.533.581.709 bytes), executáveis, instaladores, PDFs, vídeos e desenhos ficaram `REVIEW`, risco REVIEW e recuperável `unknown`.

## Projeto de desenvolvimento real

Target: `C:\Users\giova\OneDrive\Documentos\NEXACT`.

- 29.636 arquivos, 2.902 pastas e 707.772.438 bytes em 23.728 ms;
- motor sobre as agregações retidas: 5.074 recomendações em 413,36 ms e cerca de 11,9 MiB de RSS incremental;
- resumo não sobreposto: `node_modules` com 707.316.292 bytes, recriável e revisão obrigatória;
- simulação final condensou filhos no pai: um item e 707.316.292 bytes, sem dupla contagem.

Na interface e no probe padrão atual, apenas a agregação do nível exibido é convertida em recomendações; a medição de 5.074 itens acima é um stress test intencional sobre todas as agregações retidas.

## Gates

- 111 testes aprovados (70 herdados + 41 adicionais nesta entrega);
- lint, typecheck, testes e build aprovados;
- pacote Windows `release\win-unpacked\NEXACT Cleaner.exe` gerado;
- smoke do pacote: aba Otimização, explicação, evidência, consequência, risco, seleção e `PREVIEW_ONLY` validados;
- não havia superfície nativa exposta ao Computer Use (`apps: []`); o renderer real foi validado pelo DevTools do executável empacotado;
- o smoke confirmou ausência de botão “excluir”, “remover” ou “limpar agora”.
