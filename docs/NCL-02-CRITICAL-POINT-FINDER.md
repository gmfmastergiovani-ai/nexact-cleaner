# NCL-02 — Critical Point Finder

Status: implementado e validado em 2026-09-28. Baseline: `130fe65122ea6336a930bd72936b24f327ef7ddf`.

## Modelo

O diagnóstico segue `Storage Target → Hotspots → Drill-down → Critical Point`. `StorageHotspot` mantém caminho, tipo, bytes lógicos, bytes ocupados quando conhecidos, participação relativa, contagens, profundidade, evidência, completude, estado do scan, resumo dos filhos e contexto de sistema.

Tamanho e criticidade são conceitos separados. O produto não infere lixo, desperdício, segurança de exclusão ou bytes recuperáveis. NCL-02 é estritamente read-only.

## Criticidade auditável

Não há score opaco nem precisão artificial. Em uma agregação completa:

| Categoria | Critério |
|---|---|
| Dominante | participação maior ou igual a 50% |
| Alto consumo | participação maior ou igual a 25% |
| Relevante | participação maior ou igual a 10%; ou pelo menos 5% e 10 GiB |
| Normal | demais casos |
| Análise parcial | universo incompleto; criticidade indeterminada |

O limiar absoluto apenas complementa o relativo dentro de uma participação mínima. Assim, um item pequeno pode ser dominante em um target pequeno, enquanto 40 GiB podem permanecer normais em um target de 1 TiB quando representam apenas 4%.

Cada hotspot recebe evidência determinística. Para arquivos no topo, a explicação informa que é o maior consumidor do nível. Para os demais, informa a participação no espaço lógico analisado.

## Estratégia progressiva e cache

O scanner publica um snapshot parcial dos filhos diretos à medida que eles terminam. O snapshot nunca calcula percentual enquanto o universo do nível ainda é desconhecido. A UI permanece cancelável e mostra o tempo medido até o primeiro insight.

Agregações completas retidas pelo NCL-01 são indexadas em memória por caminho durante a sessão. Entrar, voltar, usar o breadcrumb ou retornar ao target inicial reutiliza a agregação quando presente. Um scan do subtarget só é iniciado quando a agregação pedida não está no cache. SQLite continua adiado: não há requisito de histórico, retomada entre sessões ou drill-down persistente.

## Parcialidade

Cancelamento, access denied, item desaparecido, reparse point, duplicidade ou item não suportado tornam a agregação afetada parcial. Hotspots parciais carregam `PARTIAL`, usam `UNDETERMINED` e omitem percentual. A UI exibe **Análise parcial** e **Resultado parcial e incompleto**.

## Pastas de sistema

`Windows`, `Program Files`, `Program Files (x86)` e `ProgramData` recebem contexto `SYSTEM_FOLDER`. `System Volume Information`, `$Recycle.Bin` e `Recovery` recebem `PROTECTED_FOLDER`. Isso é apenas contexto: a leitura não é bloqueada e nenhuma ação é oferecida.

## Limites conhecidos

- A primeira contribuição confiável de uma pasta exige concluir a leitura de metadados daquela subárvore; árvores como `Windows` podem manter latência alta.
- Bytes ocupados continuam `unknown` quando a plataforma Node não os fornece com segurança.
- Estado cloud-only continua `UNKNOWN` quando não é detectável sem abrir/hidratar conteúdo.
- O cache é limitado à sessão e ao orçamento de agregações do scanner (1.000 por padrão).

