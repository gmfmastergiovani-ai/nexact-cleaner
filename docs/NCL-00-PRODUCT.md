# NCL-00 — Product Foundation

## Propósito

O NEXACT Cleaner (NCL) é um aplicativo desktop local-first para explicar o uso de armazenamento e, em marcos futuros, recomendar limpezas revisáveis. A primeira versão responde: **o que ocupa meu disco?** e **o que pode ser limpo com segurança?**

O NCL-00 entrega a fundação e um probe do módulo Disk. O módulo Cloud é somente um placeholder visual e arquitetural.

## Princípios

- Fluxo: Scan → Critical Point → Analyze → Recommend → Review → Clean.
- Ação explícita: nenhum scan de disco inicia ao abrir o aplicativo.
- Analysis-first: Findings não executam ações; Recommendations não executam ações.
- Sem promessa absoluta de segurança: riscos são LOW, REVIEW, HIGH ou UNKNOWN.
- `logicalBytes`, `occupiedBytes` e `reclaimableBytes` são conceitos diferentes.
- Se não existir evidência, bytes ocupados ou recuperáveis são `unknown`.

## Escopo do protótipo

O usuário escolhe uma pasta no seletor nativo. O scanner enumera arquivos e pastas, soma tamanho lógico, registra erros toleráveis e apresenta os maiores filhos imediatos. A interface oferece cancelamento cooperativo. Nenhum arquivo é modificado.

Categorias preparadas: Documents, Images, Videos, Audio, Archives, Installers, Temporary, Cache, Development e Other.

## Privacidade

Todo o processamento ocorre localmente. O produto não envia nomes, caminhos, conteúdo ou telemetria do armazenamento à NEXACT. Uma eventual telemetria futura deverá ser opt-in, agregada e passar por nova decisão arquitetural e análise de privacidade.

## Não objetivos do NCL-00

Cloud, APIs de provedores, duplicatas, hash massivo, migração, sincronização, backup, limpeza real, registro, drivers, startup, monitoramento, IA, desinstalação, navegadores e “otimização de RAM”.
