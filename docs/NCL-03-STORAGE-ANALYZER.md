# NCL-03 — Storage Analyzer

Status: implementado e validado em 2026-09-28. Baseline: `72af709c005c6501fbcc02c05189f104a60a3fcd`.

## Taxonomia e evidência

Cada arquivo recebe exatamente uma categoria primária: Documents, Images, Videos, Audio, Archives, Installers, Executables, Development, Temporary, Cache, Disk Images / Virtual Disks, Databases ou Other. O contrato já reserva `secondaryTags`, mas elas permanecem vazias e não participam da contabilidade.

Toda classificação registra categoria, evidência, confiança, origem e contexto opcional. As evidências são `EXTENSION_MATCH`, `KNOWN_DEVELOPMENT_PATH`, `KNOWN_CACHE_PATH`, `KNOWN_TEMPORARY_PATH`, `NO_EXTENSION` ou `UNKNOWN_EXTENSION`. Não há IA nem inspeção de conteúdo.

O registry central cobre um conjunto finito e testável de formatos comuns. A extensão é normalizada sem diferenciar maiúsculas e minúsculas. Arquivos sem extensão e extensões desconhecidas permanecem em Other.

## Regras de contexto

Contexto tem precedência sobre extensão:

- `.cache`, `cache`, `.npm`, `.npm-cache`, `.yarn` e `.pnpm-store`: Cache;
- `temp`, `tmp`, `temporary`: Temporary;
- `node_modules`, `.next`, `dist`, `build`, `target`: Development;
- `bin`/`obj`: Development somente para extensões reconhecíveis de artefatos de build.

Dentro de `node_modules`, o contexto Development prevalece sobre nomes internos genéricos como `tmp` ou `cache`; apenas `.cache` explícito é separado como Cache. Isso evita classificar o código-fonte de pacotes chamados `tmp` como armazenamento temporário.

Isso descreve conteúdo; não afirma que seja descartável, seguro para remoção ou recuperável.

## Agregação streaming

O scanner classifica o arquivo no mesmo fluxo de `lstat`. Cada diretório mantém somente:

- totais por categoria;
- mapas de extensões limitados a 10.000 chaves;
- Top-5 por categoria;
- Top-100 arquivos a partir de 100 MiB;
- contextos de desenvolvimento agregados.

Resumos de filhos são mesclados nos pais e anexados às `DirectoryAggregation` já retidas pelo Critical Point Finder. Alternar entre **Localização** e **Conteúdo** ou entrar em um hotspot conhecido não exige rescan.

Percentuais existem apenas em análise completa. Cancelamento, access denied, reparse point ou outro universo incompleto produz `PARTIAL` e percentuais `unknown`.

## Large Files e datas

A UI oferece limites de 100 MiB, 500 MiB, 1 GiB, 5 GiB e valor personalizado a partir de 100 MiB. O ranking é informativo e mantém categoria, contexto, evidência, `modifiedAt` e `createdAt` quando fornecidos pelo mesmo `lstat`. `accessedAt` não é capturado nem usado para inferir desuso.

## Segurança

NCL-03 é read-only. Não há delete, trash, move, archive operacional, clean, hidratação deliberada, recomendação automática ou cálculo de `reclaimableBytes`. Finding, Recommendation e Action continuam separados.

## SQLite

SQLite permanece adiado. O fluxo atual produz análise e drill-down sem rescan e com memória limitada por Top-N, extensões e orçamento de agregações. Reavaliar antes de datasets próximos de um milhão de arquivos, histórico/retomada entre sessões, análise persistente ou se o orçamento medido de memória for excedido.

## Limitações

- Classificação por extensão/contexto não inspeciona conteúdo e pode deixar formatos de domínio em Other.
- Registry é deliberadamente finito; Other é telemetria local útil para evolução futura.
- Extensões distintas são limitadas a 10.000 por agregador; excedentes convergem em um bucket.
- Datas herdadas de arquivos empacotados podem refletir timestamps artificiais do pacote.
- Bytes ocupados e cloud-only continuam desconhecidos quando não detectáveis com segurança.
