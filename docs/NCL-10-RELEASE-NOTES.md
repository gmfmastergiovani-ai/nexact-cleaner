# NEXACT Storage 0.2.0 Early Access

Data de publicação: 2026-10-02

## O que há nesta versão

O NEXACT Storage 0.2.0 consolida o fluxo **Analyze · Understand · Optimize · Clean** e acrescenta compreensão contextual sem ampliar a superfície destrutiva:

- File Inspector com **Diagnóstico → Prognóstico → Terapia → Método**;
- reconhecimento conservador de arquivos e contextos;
- Official Knowledge local e offline-first, com fontes e estado parcial explícito;
- Storage Advisor contextual com processamento local e sem execução de ações;
- Simulation read-only e Safe Cleanup limitado a regras `LOW` allowlisted;
- revalidação, confirmação, cancelamento e auditoria local.

## Segurança e privacidade

Não existe limpeza automática. Itens `REVIEW`, `HIGH` e `UNKNOWN` permanecem bloqueados para execução. O produto não possui Registry Cleaner, otimizador de RAM, gerenciamento de rede ou alteração de drivers; não altera rede. Scanner, Inspector, reconhecimento, terapia e Advisor são locais e não enviam caminhos ou conteúdo de arquivos.

Pesquisa oficial externa, quando disponível, exige ação explícita e consentimento e usa somente termos técnicos genéricos e sanitizados. A cobertura oficial é parcial.

## Limitações conhecidas

- Windows x64 inicialmente;
- build **UNSIGNED EARLY ACCESS**;
- bytes físicos e estado cloud-only podem permanecer desconhecidos;
- Cloud ainda não foi implementado;
- histórico persistente ainda não foi implementado;
- pesquisa oficial e reconhecimento podem retornar estado parcial ou `UNKNOWN`;
- Storage Advisor é local, contextual e não executa ações;
- limpeza restrita a temporários e caches conhecidos de baixo risco.
