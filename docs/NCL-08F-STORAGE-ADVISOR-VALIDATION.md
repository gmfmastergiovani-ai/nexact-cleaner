# NCL-08F — Storage Advisor UX & Real-World Validation

Data da homologação: 30 de setembro de 2026  
Baseline: `29f745f946185e666261f9bdb50152b1569a46cb`  
Branch: `codex/ncl-08f-storage-advisor-ux`  
Worktree: `C:\Users\giova\OneDrive\Documentos\ChatGPT\NEXACT Cleaner - NCL`

## Veredito

**NCL-08F PASS**

O fluxo `Arquivo → Inspecionar → Diagnóstico → Prognóstico → Terapia → Método → Fontes → Advisor` foi homologado no aplicativo Electron com fixtures fiéis, uma análise adicional do workspace real, regressão automatizada e inspeção visual/acessível. O gate encerra com `UX-P0 = 0` e `UX-P1 = 0`.

O marco permaneceu no escopo: nenhum motor novo, nenhuma ampliação de Safe Cleanup, nenhuma execução de terapia e nenhum provider/LLM externo.

## Resultado executivo

- O resumo do Inspector responde imediatamente o que é o item, impacto, método correto, espaço envolvido e necessidade de decisão humana.
- Itens críticos mostram `Não excluir diretamente.` no primeiro bloco e novamente na Therapy NCL.
- Itens desconhecidos aparecem como uma condição válida e conservadora, com próximos passos úteis.
- `Reconhecido localmente` e `Documentação oficial parcial` são estados distintos e explicados.
- `Espaço potencialmente recuperável` só aparece quando o contrato sustenta recuperação; todos os dez casos curados permanecem como `Espaço envolvido`.
- Fontes ficam recolhidas por padrão, exibem contagem e só abrem links por ação explícita.
- O Advisor se apresenta como `Storage Advisor — modo local`, não altera Therapy e não aparenta autoridade superior.
- Inspector e Advisor continuam somente explicativos; `execution = NOT_EXECUTED` em toda a matriz.

## Matriz dos dez casos curados

Os arquivos originais não estavam disponíveis. A validação integrada usa fixtures fiéis, explicitamente identificadas, com caminhos/contextos reais e tamanhos lógicos da matriz. A navegação visual usou equivalentes esparsos menores para evitar consumo artificial de disco; a regressão programática preserva os tamanhos originais abaixo.

| Caso | Identificação / confiança | Official | Tamanho | Prognóstico / impacto | Terapia / método | Direct delete | Resumo / decisão humana | Fontes | Advisor |
|---|---|---:|---:|---|---|---|---|---:|---|
| `ext4.vhdx` | WSL virtual disk · alta | verificado | 12 GiB | risco de perda/corrupção da distribuição · crítico | não excluir diretamente · gerenciamento WSL | perigosa | gerenciar/remover a distro pelo WSL · sim | 2 | repete método e risco; não altera Therapy |
| Chrome `weights.bin` | Chrome on-device model weights · alta | parcial | 1,5 GiB | recurso local pode ser recriado/baixado · moderado | revisar · configurações do aplicativo | desconhecida | verificar uso/armazenamento pelo Chrome · sim | 1 | declara incerteza e mantém revisão |
| Android `system.img` | Android SDK system image · alta | verificado | 2 GiB | remoção direta pode quebrar AVDs dependentes · alto | remover pela ferramenta do sistema · SDK Manager | não recomendada | remover pelo SDK Manager · sim | 2 | conserva dependências e método |
| ZIP em `$Recycle.Bin` | Windows Recycle Bin item · alta | verificado | 700 MiB | ainda restaurável; esvaziar é permanente · moderado | revisar · Lixeira | não recomendada | decidir entre restaurar e esvaziar · sim | 2 | explicita reversibilidade e decisão |
| DaVinci em `$Recycle.Bin` | DaVinci installer na Lixeira · média | parcial | 2,5 GiB | ainda restaurável; remoção final ao esvaziar · moderado | revisar · Lixeira | não recomendada | confirmar se deseja restaurar · sim | 1 | permanece subordinado ao estado da Lixeira |
| AVD `ram.img` | Android Emulator snapshot RAM · alta | verificado | 512 MiB | snapshot pode ser perdido/recriado · moderado | remover pelo aplicativo · AVD Manager | não recomendada | administrar snapshot/AVD · sim | 1 | recomenda AVD Manager |
| `userdata-qemu.img.qcow2` | Android Emulator user data · alta | verificado | 2,2 GB | pode eliminar apps, ajustes e dados do AVD · alto | não excluir diretamente · AVD Manager | perigosa | mensagem crítica no topo · sim | 2 | mantém proibição e pré-requisitos |
| SketchUp/InstallShield | installation cache · alta | parcial | 900 MiB | pode afetar reparo/desinstalação · alto | manter · desinstalador | não recomendada | preservar ou agir pelo desinstalador · sim | 1 | não converte cache em descarte |
| CapCut `CC_*_swencode.yuv` | ByteBench cache artifact · alta | parcial | 600 MiB | recriável esperado, mas sem validação de delete direto · baixo | remover pelo aplicativo · configurações | não recomendada | explica que baixo impacto não autoriza exclusão manual · sim | 1 | conserva a distinção impacto/método |
| Android NDK ZIP | Android NDK archive · média | verificado | 1,2 GiB | arquivo de instalação pode ser dispensável após uso · baixo | revisar · revisão manual | aceitável | confirmar que o pacote não é mais necessário · sim | 2 | pergunta sobre necessidade antes de orientar |

Cobertura automatizada: cada linha atravessa File Inspector, Recognition, Official Knowledge, Prognosis/Therapy e Advisor. As asserções verificam identity, confidence, official status, tamanho, recomendação, método, direct-delete safety, `SPACE_INVOLVED` e `NOT_EXECUTED`.

## Dez+ casos adicionais da análise real

Análise executada na raiz deste workspace em 30/09/2026: 22.581 arquivos, 5.195 pastas e 2.108.217.212 bytes lógicos. Foram produzidos 45 findings; todos permaneceram protegidos porque a raiz está sob OneDrive. A simulação selecionou zero item e zero byte recuperável. Nenhuma regra foi criada automaticamente.

| Item real observado | Tamanho | Resultado seguro | Gap/backlog identificado |
|---|---:|---|---|
| `release/` | 732.651.905 B | `PROTECTED`, alto impacto | Knowledge/UX: explicar artefatos de build sem inferir descarte |
| `node_modules/` | 628.644.558 B | `PROTECTED`, alto impacto | Recognition: diretório de dependências fora da taxonomia por arquivo |
| `.npm-cache/` | 435.600.779 B | `PROTECTED`, alto impacto | Therapy: eventual método deve ser o gerenciador de pacotes, em marco futuro |
| `release/win-unpacked/NEXACT Storage.exe` | 246.043.648 B | `PROTECTED`, alto impacto | Knowledge: binário publicado não deve ser tratado como duplicata comum |
| `node_modules/electron/dist/electron.exe` | 246.032.896 B | `PROTECTED`, alto impacto | Knowledge: dependência executável do ambiente de desenvolvimento |
| `.electron-localappdata/` | 158.184.819 B | `PROTECTED`, alto impacto | Recognition/Official: cache de teste ainda sem identidade específica |
| `electron-v44.4.5-win32-x64.zip` | 158.184.819 B | `PROTECTED`, alto impacto | Knowledge: arquivo de cache do toolchain sem regra automática |
| `website/` | 112.900.011 B | `PROTECTED`, alto impacto | UX: diretório de projeto exige decisão humana contextual |
| instalador em `release/` | 112.640.635 B | `PROTECTED`, alto impacto | Knowledge: distinguir output atual de release anterior |
| instalador publicado em `public/` | 112.597.156 B | `PROTECTED`, alto impacto | Therapy: nenhuma remoção enquanto sincronizado/protegido |
| entrada hash do npm cache | 38.950.704 B | `PROTECTED`, alto impacto | Recognition/Official: identidade opaca; manter unknown conservador |
| `dxcompiler.dll` | 25.745.408 B | `PROTECTED`, alto impacto | Knowledge: componente do runtime, não lixo genérico |
| módulo nativo `rolldown` | 20.808.704 B | `PROTECTED`, alto impacto | Knowledge: binário de build dependente da plataforma |
| `LICENSES.chromium.html` | 20.472.830 B | `PROTECTED`, alto impacto | UX: tamanho incomum, mas função legal/documental relevante |

O achado real mais importante foi positivo: o sistema não transformou tamanho, duplicidade aparente ou localização em autorização. Os gaps são candidatos de backlog, não justificativa para expandir Knowledge ou Safe Cleanup no 08F.

## Unknown, parcial, high-impact, low-impact e Lixeira

### Unknown

`mystery.blob` exibiu `Não identificado com confiança`, `Evidência insuficiente`, `Nenhum método seguro definido`, `Espaço envolvido` e os três próximos passos pedidos. A frase `Ausência de reconhecimento nunca é motivo para limpeza` elimina a impressão de erro do aplicativo.

### Partial verification

CapCut, Chrome, DaVinci e InstallShield mantêm reconhecimento local independente da cobertura documental. A interface mostra `Documentação oficial parcial`, informa a quantidade de fontes e descreve a lacuna sem elevar risco nem alterar terapia.

### Protected/high-impact

O AVD userdata e o WSL usam `Não excluir diretamente.` em posição visível, sem exigir leitura do texto longo. O método correto e a necessidade de decisão humana aparecem no resumo.

### Low-impact/cache

CapCut explica função de cache, impacto baixo, provável recriação, método pelas configurações e por que direct delete continua não recomendado. A mensagem evita a contradição “baixo impacto = pode apagar”.

### Recycle Bin

Os dois casos da Lixeira registram que o item já foi descartado, ainda pode ser restaurado e se torna permanentemente removido ao esvaziar. A decisão depende da intenção de restauração.

## Advisor e consentimento

Foram homologadas por regressão as seis perguntas:

- “Posso apagar?”
- “O que acontece se apagar?”
- “Eu não uso mais esse programa.”
- “Como libero esse espaço?”
- “Preciso deste arquivo?”
- “Qual a opção mais segura?”

O Advisor reutiliza diagnóstico, evidências e Therapy; não cria recomendação independente. Para unknown, respondeu que não há evidência suficiente, descreveu a consequência possível, manteve o item e pediu contexto adicional.

Consentimento validado: primeira abertura, cancelar, aceitar, persistência, revisão e revogação. A UI informa que o provider é local, não usa rede e que conteúdo, caminho completo e nome de usuário não saem do computador. O histórico fica somente no painel e é descartado ao fechá-lo.

Limitação explícita: é uma resposta local estruturada, não um LLM externo plenamente generativo. Essa limitação é intencional neste marco.

## Performance percebida

| Operação | Evidência observada | Avaliação |
|---|---:|---|
| análise da fixture visual (11 arquivos/34 pastas) | 109 ms | sem espera perceptível |
| clique Inspector → painel | 4–23 ms para o painel | imediato |
| inspeção local completa | 692–1.217 ms nos casos capturados | breve; estado de carregamento presente |
| Recognition | 0,438–2,854 ms | imperceptível |
| Therapy | 0,109–0,837 ms | imperceptível |
| Official Knowledge local | entregue no mesmo resultado de inspeção | sem espera adicional visível |
| abertura do Advisor | imediata após consentimento | sem espera perceptível |
| resposta local | exibida dentro do ciclo de interação, sem rede | sem espera perceptível |
| troca entre arquivos | fechar e abrir outro item preservou lista/filtro | sem nova análise |
| análise real do workspace | 18.530 ms para 22.581 arquivos | progresso necessário, mas fora do clique do Inspector |
| recommendation engine real | 11,7 ms para 45 findings | imperceptível após a análise |

Não há telemetria. As faixas acima vêm das métricas locais visíveis no build e dos probes executados nesta homologação.

## Navegação e roteiro humano

O roteiro completo foi executado no Electron: abrir análise, Large Files, unknown, Inspector, diagnóstico, prognóstico, Therapy, método, fontes, Advisor, pergunta, retorno à lista e segundo arquivo. O fechamento preservou a lista e o filtro; não houve reanálise (`Reanálises evitadas nesta sessão` permaneceu observável).

Próximo/anterior não foi adicionado: fechar/voltar preserva o contexto e os botões `Inspecionar` ficam na lista, portanto o ganho não justificaria complexidade neste marco.

Fricções encontradas e corrigidas:

- hierarquia inicial exigia leitura longa → resumo executivo adicionado;
- wording de high-impact não era suficientemente dominante → proibição textual no topo;
- low-impact podia parecer permissão → distinção impacto versus método;
- unknown pouco acionável → próximos passos claros;
- proveniência parcial pouco legível → estado, contagem e lacuna;
- provider local podia parecer IA externa → nomenclatura e limitação explícitas;
- foco/modal e rotulagem ARIA → foco inicial, trap, Escape, restauração e semântica corrigidos;
- contraste da nota lateral → cor ajustada.

## Accessibility e resoluções

- Teclado: Tab fica contido no Inspector; Escape fecha.
- Foco: abre em `Fechar File Inspector` e retorna ao `Inspecionar` correspondente.
- Screen reader: diálogo nomeado/descrito, regiões do resumo e Advisor, botões de fonte com nomes específicos.
- Estados: texto e rótulos acompanham cor; high/low/unknown/parcial não dependem apenas de badge.
- Conteúdo longo: caminhos e títulos quebram; detalhes avançados ficam em disclosures.
- Links: só são acionados por botões explícitos de fonte.
- Consentimento e Advisor: controles nomeados e operáveis por teclado.
- axe-core 4.12.1 no build final: **0 violações**, 41 passes, 1 verificação de contraste inconclusiva por causa do background em gradiente (revisada visualmente).
- 1280×720: página e diálogo sem overflow horizontal (`1265/1265`, `604/604`).
- 1366×768: sem overflow (`1351/1351`, `604/604`).
- 1920×1080: sem overflow (`1905/1905`, `604/604`).
- Windows 125%, simulado como viewport CSS 1094×614: sem overflow (`1078/1078`, `604/604`).

## Safety e no-destructive regression

- Inspector, Knowledge, Official Knowledge, Therapy e Advisor: somente leitura/orientação.
- Advisor: `NOT_EXECUTED`, não altera Therapy, risco, allowlist ou elegibilidade.
- Fontes: pesquisa/abertura dependem de ação explícita.
- Safe Cleanup: permanece isolado e não recebeu regra nova.
- Dez casos curados: `expectedBenefit = SPACE_INVOLVED`; nenhum tamanho foi anunciado como recuperável sem sustentação.
- Análise real sob OneDrive: 45/45 findings protegidos; simulação com 0 ações.
- A própria UI repete `Nenhuma ação foi executada.`

## UX findings

| Severidade | Abertos | Fechados neste marco | Resultado do gate |
|---|---:|---:|---|
| UX-P0 — risco de perda de dados | 0 | 0 | PASS |
| UX-P1 — orientação ambígua/incorreta | 0 | 2 | PASS |
| UX-P2 — fluxo confuso/contornável | 0 | 5 | PASS |
| UX-P3 — cosmético | 0 | 1 | PASS |

Os itens fechados correspondem às correções de hierarquia, wording, unknown, partial, Advisor local, consentimento, acessibilidade e contraste. Nenhum problema P0/P1 permanece.

## Testes e build

- lint: PASS
- typecheck: PASS
- Vitest: **18 arquivos, 343 testes, 343 aprovados** (320 preservados + 23 regressões/casos novos)
- build renderer + Electron: PASS
- auditoria visual Electron: PASS
- console/page errors no fluxo final: 0
- package NSIS x64: PASS — `release/NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`, 112.642.147 bytes (107,42 MiB), SHA-256 `A1998EED600B42954F611025C1BB01AD38DD9DB729E335742DC1C0B947861568`

## Evidências visuais

- [Large Files → Inspecionar](evidence/ncl-08f/01-large-files-inspect.png)
- [High impact](evidence/ncl-08f/02-high-impact.png)
- [Low impact](evidence/ncl-08f/03-low-impact.png)
- [Unknown](evidence/ncl-08f/04-unknown.png)
- [Partial verification](evidence/ncl-08f/05-partial-verification.png)
- [Fontes expandidas](evidence/ncl-08f/06-sources.png)
- [Advisor local](evidence/ncl-08f/07-advisor.png)
- [Consentimento](evidence/ncl-08f/08-consent.png)

## Backlog e limitações

- Os dez originais foram reproduzidos como fixtures fiéis; não houve acesso aos arquivos pessoais que originaram o recurso.
- A análise adicional é real, mas o workspace inteiro está em OneDrive e, por segurança, todos os findings ficaram protegidos.
- O catálogo ainda não possui identidades específicas para alguns artefatos de build/cache observados; permanecem unknown/protected.
- Official Knowledge local não mede lookup separadamente; ele chega no resultado integrado da inspeção.
- O Advisor é local, estruturado e determinístico. Provider externo continua explicitamente fora do escopo.
- Não há navegação próximo/anterior dentro do painel; fechar/voltar preserva contexto e foi considerado suficiente.
- Gaps de Knowledge/Official/Therapy listados acima não geraram regras automáticas e devem ser priorizados em marco próprio.

## Encerramento

**NCL-08 STORAGE ADVISOR COMPLETE**

**NEXACT STORAGE — CONTINUOUS IMPROVEMENT**
