# NCL-04A — Optimization & Cleanup Recommendation Engine

Status: implementado e validado em 2026-09-28. Baseline: `2290f928732d096f32b536f57a67dac386c813cc`.

## Separação do domínio

O fluxo permanece explícito: `OptimizationFinding` descreve o item observado; `OptimizationRecommendation` aplica uma regra versionada e explica evidência, confiança, risco, consequência, ação sugerida e reversibilidade; `SimulationPlan` é apenas uma prévia determinística. Nenhuma dessas estruturas executa uma ação.

O motor consome `StorageAnalysis` e `DirectoryAggregation` já produzidos pelo scanner. Ele não percorre o filesystem, não importa APIs de arquivo e não abre conteúdo.

## Registry auditável

O ruleset `2026.09.1` contém dez regras ordenadas. A primeira correspondência vence:

1. protege a Lixeira;
2. protege caminhos de sistema e aplicativos compartilhados;
3. reconhece `AppData\Local\Temp` e `Users\<perfil>\Temp`;
4. reconhece caches explícitos de npm, pnpm, Yarn, Next e `node_modules\.cache`;
5. identifica `node_modules` como recriável, mas exige revisão;
6. mantém `dist`, `build`, `bin`, `obj` e `target` como evidência insuficiente;
7. mantém Downloads em revisão/organização;
8. protege documentos, imagens, áudio, vídeo, compactados, instaladores, executáveis, discos virtuais e bancos;
9. sugere mover arquivo grande sem declarar bytes recuperáveis;
10. usa evidência insuficiente como fallback seguro.

As recomendações possíveis são `REVIEW`, `CLEAN_CANDIDATE`, `OPTIMIZATION_CANDIDATE`, `RECREATABLE_CANDIDATE`, `PROTECTED` e `INSUFFICIENT_EVIDENCE`. Os riscos são `LOW`, `REVIEW`, `HIGH` e `UNKNOWN`; “safe” não faz parte do vocabulário.

## Política de espaço recuperável

Somente contexto explícito e análise completa permitem estimativa numérica: temp do usuário, cache de ferramenta conhecido e dependências em `node_modules`. A estimativa não é confirmação de descarte e sempre exige revalidação futura.

Downloads, tamanho, idade, extensão, categoria ou nome genérico como `cache`, `.cache`, `dist` e `build` nunca bastam. Nesses casos, `reclaimableBytes` é `unknown`. A interface separa limpeza, recriação, otimização/organização e proteção.

Os resumos e planos removem sobreposição: se uma pasta aceita cobre um arquivo também encontrado, somente a pasta participa dos totais. Isso evita somar `node_modules` e seus filhos.

## Simulação

O usuário seleciona somente recomendações elegíveis e aciona **Gerar simulação**. O plano:

- tem modo fixo `PREVIEW_ONLY`;
- usa ID determinístico derivado das recomendações;
- registra caminho normalizado, tamanho esperado, data conhecida, regra e versão;
- inclui avisos de risco e revalidação contra dados obsoletos;
- exclui itens protegidos e itens com evidência insuficiente;
- não oferece excluir, limpar agora, mover ou executar.

## Falsos positivos corrigidos

- `.zip`, `.exe`, `.vhdx`, `.db`, `.pdf`, `.dwg` e backups não são recuperáveis por extensão.
- Downloads permanece revisão mesmo quando contém instaladores ou compactados grandes.
- `cache` e `.cache` genéricos não ativam limpeza.
- `dist`, `build`, `bin`, `obj` e `target` não são tratados como reproduzíveis sem outra prova.
- `$Recycle.Bin`, Windows, Program Files e ProgramData são protegidos antes de qualquer outra regra.
- scan parcial rebaixa qualquer estimativa numérica para `unknown`.

## Limites desta etapa

NCL-04A não remove, move, arquiva, envia para Lixeira, encerra aplicativos nem revalida o filesystem. A execução segura, rollback, bloqueios, confirmação final e diário operacional pertencem ao NCL-04B.

