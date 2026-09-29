# NEXACT Storage 0.1.0 Early Access — Release Notes

Data da release: 2026-09-29  
Canal: Early Access  
Plataforma: Windows x64

## O que é

NEXACT Storage é um gerenciador de armazenamento local-first. Ele ajuda você a descobrir onde o espaço está sendo usado, entender o tipo de conteúdo encontrado e revisar ações conservadoras antes de qualquer limpeza.

## Principais recursos

- visão de capacidade, uso e espaço livre dos volumes;
- Storage Scanner progressivo e cancelável;
- Critical Point Finder com hotspots, breadcrumbs e drill-down;
- Storage Analyzer com categorias, Large Files e Top Extensions;
- reconhecimento de projetos, caches e contextos de desenvolvimento;
- Optimization Center com recomendações explicáveis e níveis de risco;
- Simulation sem alteração de arquivos;
- Safe Cleanup restrito às regras `LOW` autorizadas;
- revalidação imediatamente antes da ação;
- relatório e auditoria local da operação.

## Segurança

- a análise ocorre localmente;
- nenhuma limpeza é automática;
- ações destrutivas exigem seleção, simulação e confirmação explícitas;
- arquivos removidos ou modificados desde a análise são ignorados;
- somente regras presentes na allowlist podem executar limpeza;
- caminhos de sistema, pessoais ambíguos, sincronizados e outras áreas protegidas não são elegíveis;
- `DELETE` é permanente e não envia o arquivo à Lixeira;
- o produto não limpa Registry, não otimiza RAM, não altera rede e não gerencia drivers.

Essas barreiras reduzem risco, mas não constituem promessa de segurança absoluta. Revise sempre o plano antes de confirmar.

## Limitações conhecidas

- distribuição inicial somente para Windows x64;
- tamanho físico/alocado por arquivo pode permanecer desconhecido;
- estado cloud-only pode permanecer desconhecido quando o Windows não oferece evidência segura;
- Cloud ainda não foi implementado;
- histórico persistente ainda não foi implementado;
- limpeza deliberadamente limitada a temporários e caches conhecidos de baixo risco;
- algumas áreas podem retornar erros de permissão durante a análise;
- esta build Early Access não possui assinatura de código institucional.

## Early Access

Esta versão passou por validação real de armazenamento, stress sintético de aproximadamente um milhão de itens e gates destrutivos. Ainda assim, permanece em validação e evolução. Relate resultados inesperados preservando o relatório local e evitando compartilhar caminhos ou nomes pessoais desnecessários.
