# NCL-00/NCL-00R — Product Foundation

## Propósito

O NCL é um gerenciador de armazenamento desktop local-first. Ele descobre, explica e ajuda a melhorar o uso de armazenamento persistente. Limpeza é uma capacidade do produto, não seu domínio central.

O nome comercial definitivo permanece em aberto. `NEXACT Cleaner` pode continuar temporariamente no executável e na UI, e o código `NCL` permanece como identificador de trabalho.

O NCL-00 entregou a fundação e um probe de armazenamento local. O NCL-00R realinha essa fundação antes do NCL-01 sem reimplementar scanner, worker, IPC, Critical Point Finder ou UI. Cloud continua somente como placeholder visual e arquitetural.

## Perguntas do produto

O NCL deve responder progressivamente:

1. Quanto armazenamento possuo?
2. Onde ele está sendo consumido?
3. Quais são os pontos críticos?
4. Por que estão consumindo espaço?
5. O que pode ser otimizado?
6. O que pode ser limpo?
7. O que pode ser reorganizado ou movido?
8. Como o armazenamento evolui ao longo do tempo?

## Princípios

- Fluxo de produto: Discover → Analyze → Understand → Optimize → Organize → Clean → Monitor.
- Recorte operacional V1: Discover → Analyze → Critical Point → Optimize → Clean.
- Ação explícita: nenhum scan de disco inicia ao abrir o aplicativo.
- Analysis-first: Findings não executam ações; Recommendations não executam ações.
- Finding → Recommendation → Action permanece a fronteira obrigatória.
- Uma recomendação pode sugerir otimizar, limpar, mover, arquivar, reorganizar, ignorar ou proteger; nenhuma dessas ações está implementada neste marco.
- Sem promessa absoluta de segurança: riscos são LOW, REVIEW, HIGH ou UNKNOWN.
- Capacity, used, free, analyzed, `occupiedBytes` e `reclaimableBytes` são conceitos distintos.
- Se não existir evidência, bytes ocupados ou recuperáveis são `unknown`.

## Escopo do protótipo

O usuário escolhe uma pasta no seletor nativo. O scanner enumera arquivos e pastas, soma tamanho lógico, registra erros toleráveis e apresenta os maiores filhos imediatos. A interface oferece cancelamento cooperativo. Nenhum arquivo é modificado.

O modelo de alvos comporta futuramente volumes/partições, SSD, HDD, removíveis, pastas selecionadas, armazenamento sincronizado localmente, rede/NAS e Cloud. O NCL-00R não adiciona descoberta ou suporte operacional para esses alvos.

Categorias preparadas: Documents, Images, Videos, Audio, Archives, Installers, Temporary, Cache, Development e Other.

## Privacidade

Todo o processamento ocorre localmente. O produto não envia nomes, caminhos, conteúdo ou telemetria do armazenamento à NEXACT. Uma eventual telemetria futura deverá ser opt-in, agregada e passar por nova decisão arquitetural e análise de privacidade.

## Não objetivos do NCL-00

Organize, Monitor, Cloud, APIs de provedores, armazenamento removível/rede, duplicatas, hash massivo, migração, sincronização, backup, limpeza real, registro, drivers, startup, IA, desinstalação, navegadores e “otimização de RAM”.
