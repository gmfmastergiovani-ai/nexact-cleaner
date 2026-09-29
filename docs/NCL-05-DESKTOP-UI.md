# NCL-05 — Desktop Storage Manager UI

## Posicionamento e branding

O produto se apresenta provisoriamente como **NEXACT Storage**. A linguagem e a hierarquia visual tratam análise, compreensão, organização e otimização como partes do gerenciamento de armazenamento; limpeza não é o conceito dominante.

Navegação principal:

1. Visão geral;
2. Armazenamento;
3. Otimização;
4. Histórico, como placeholder de sessão;
5. Cloud, explicitamente “Em breve”.

Cloud, sincronização, migração e histórico persistente não foram implementados.

## Fluxo progressivo

- A Visão geral enumera volumes e separa capacidade, uso e espaço livre físicos de qualquer byte lógico analisado.
- Armazenamento mostra progresso, caminho atual, arquivos, pastas, bytes lógicos e tempo sem bloquear a UI.
- Um cancelamento preserva e identifica claramente o resultado parcial.
- O Explorer integra hotspots, breadcrumb, abrir, voltar e cache de agregações.
- Conteúdo é dividido em Categorias, Arquivos grandes e Extensões. Tamanho e categoria nunca são apresentados como prova de descarte.
- Otimização separa “Pode liberar espaço”, “Requer sua revisão”, “Potencialmente recriável”, “Organização” e “Protegido”.
- Cada recomendação explica por que apareceu e o que aconteceria em uma ação.
- Somente `cleanup.known-user-temp@1` e `cleanup.known-package-cache@1`, LOW, são selecionáveis para limpeza.
- Simulação declara que nenhuma alteração ocorreu. A confirmação seguinte explicita DELETE permanente, ausência de Lixeira e descarte seguro de itens modificados.
- Execução mostra concluídos, ignorados e falhas; cancelamento impede novos itens e não promete rollback.
- O resultado distingue estimativa, tamanho lógico removido e variação observada no volume.

## Estado dos volumes

Os thresholds são determinísticos e apenas informativos:

- abaixo de 75%: **Uso confortável**;
- de 75% até menos de 90%: **Atenção ao espaço**;
- a partir de 90%: **Pouco espaço disponível**.

Cor, texto e badge apresentam o estado em conjunto. A interface não usa “crítico” nem promete ganho de desempenho.

## Segurança e erros

O NCL-05 não amplia o motor destrutivo. A interface consome o allowlist, a revalidação, a confirmação única, o kill switch, o cancelamento, a pós-verificação e a auditoria do NCL-04B.

Com o kill switch fechado, análise, recomendações e simulação permanecem disponíveis, enquanto “Excluir arquivos” fica indisponível e acompanhado de explicação. Não existe “Selecionar tudo” nem caminho visual que contorne o allowlist.

Erros técnicos conhecidos são traduzidos para mensagens de arquivo em uso, permissão insuficiente e mudança desde a análise. Stack traces não são renderizadas na experiência comum.

## Design e acessibilidade

- foundation com tokens de cor, superfície, borda, tipografia e espaçamento;
- contraste alto sobre fundo escuro, foco visível de 3 px e áreas interativas mínimas de 42 px;
- navegação semântica, `aria-current`, tabs com `aria-selected`, progressbars e regiões `aria-live`;
- estados nunca dependem somente de cor;
- caminhos longos usam truncamento visual sem remover o conteúdo do `title`;
- `prefers-reduced-motion` reduz animações;
- listas e cards contraem corretamente, sem overflow horizontal nas resoluções homologadas.

## Limites deliberados

- branding ainda provisório;
- Histórico não persiste entre sessões;
- Cloud é somente placeholder;
- não há ícone comercial próprio no pacote;
- DELETE continua sendo o único método executável; TRASH não foi habilitado;
- diretórios não são removidos;
- nenhuma funcionalidade pós-V1 foi antecipada.
