# NCL-01 — Storage Scanner

## Escopo entregue

O NCL-01 enumera volumes locais Windows, analisa volumes ou pastas explicitamente escolhidos e produz métricas parciais/finais, rankings e agregações navegáveis. Continua integralmente read-only: não existe delete, trash, move, archive, clean ou mutação de filesystem.

## Volumes Windows

`WindowsVolumeProvider` consulta `[System.IO.DriveInfo]::GetDrives()` em PowerShell não interativo. Apenas volumes prontos dos tipos Fixed e Removable são retornados. A fonte fornece mount point, label quando existente, filesystem, capacity e free; used é `capacity - free`. Se a consulta falhar, `statfs` do volume do sistema fornece capacity/used/free e filesystem permanece `unknown`.

DriveInfo não distingue SSD de HDD de forma confiável, portanto `medium` permanece `UNKNOWN`. Um volume removível não é automaticamente rotulado como flash.

## Estratégia de enumeração

- DFS assíncrona e sequencial.
- `fs.opendir`/async iterator: uma entrada por vez, sem `readdir` integral.
- Um `lstat` por arquivo; nenhum conteúdo é aberto ou lido.
- Conjunto de realpaths visitados para impedir duplicação/loops.
- Top-K limitado por diretório; padrão de 10 consumidores.
- Agregações navegáveis limitadas por profundidade (2) e quantidade (1.000), priorizando níveis mais próximos do target.
- Erros e skips são contados integralmente, mas detalhes retidos têm limite padrão de 1.000.
- Progresso é incremental, porém `progressPercent` fica `unknown`: não existe denominador confiável antes da enumeração completa.

O custo de memória depende da profundidade, do conjunto de diretórios canônicos visitados e dos limites de agregação/diagnóstico, não do número total de arquivos.

## Cancelamento

AbortSignal e um flag atômico em `SharedArrayBuffer` são verificados antes de cada diretório e entrada. O main altera o flag diretamente, sem depender de a fila de mensagens do worker processar um evento de cancelamento. O iterador fecha o diretório ao sair. O resultado preserva contagens e bytes já observados com:

```text
status = CANCELLED
complete = false
```

Uma análise cancelada nunca é apresentada como concluída.

## Reparse points

Política: **não seguir**.

- symbolic links: ignorados e registrados como `SYMBOLIC_LINK`;
- junctions: o Node os expõe como symbolic link e são ignorados;
- mount points/outros reparse points detectáveis: ignorados como `REPARSE_POINT`;
- realpath duplicado: ignorado como `DUPLICATE_PATH`;
- nenhum link pode sair silenciosamente do target ou atravessar volume.

O Node não expõe todas as reparse tags do Windows. A dupla proteção é não seguir links conhecidos e deduplicar diretórios por realpath.

## OneDrive e Files On-Demand

O scanner chama apenas `lstat`, que lê metadados; nunca abre o conteúdo do arquivo e não solicita hidratação deliberada. O contrato comporta `LOCAL`, `CLOUD_ONLY`, `PARTIAL` e `UNKNOWN`. O adapter Node atual usa `UNKNOWN` quando o estado Windows não pode ser determinado de forma confiável e barata. Testes com adapter controlado comprovam que cloud-only é contado por metadados sem operação de conteúdo.

Não há integração com OneDrive API.

## Tamanho lógico e físico

`logicalBytes`/`analyzedBytes` vêm do tamanho lógico do arquivo. `occupiedBytes` permanece `unknown` no Windows porque obter alocação física por item com confiabilidade e custo aceitável exigiria API nativa adicional.

O tamanho físico pode divergir por arquivos esparsos, compressão NTFS, deduplicação, placeholders cloud, hard links e unidades de alocação. A UI não apresenta bytes lógicos como espaço físico real.

Percentuais do ranking usam exclusivamente a soma de bytes lógicos analisados com sucesso no diretório exibido. Não significam espaço recuperável nem percentual da capacidade do volume.

## Persistência

SQLite continua adiado. Os scans atuais são single-session; Top-K e agregações limitadas mantiveram memória controlada nos probes. Gatilhos para adoção:

- histórico/Monitor ou retomada de scan;
- drill-down além das agregações retidas sem rescan;
- scans repetidos de 1 milhão+ com custo real relevante;
- memória do índice de realpaths/agregações acima do orçamento definido no NCL-06.

Quando algum gatilho ocorrer, o índice deverá ter retenção explícita, descarte e proteção de caminhos locais.

## Limitações

- Uma chamada `lstat` por arquivo domina árvores lentas; `C:\Windows` ultrapassou cinco minutos no ambiente de homologação e o probe foi interrompido.
- Mudanças concorrentes produzem snapshot não transacional.
- Diagnósticos detalhados são truncados pelo limite, mas contadores permanecem completos.
- A detecção real de estado cloud e bytes alocados aguarda API Windows confiável/batcheada.
