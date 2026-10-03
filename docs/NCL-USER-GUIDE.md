# Guia do usuário — NEXACT Storage 0.2.0 Early Access

## Visão geral

A tela inicial mostra os volumes detectados pelo Windows, com capacidade, espaço usado e espaço livre. Esses números descrevem o volume; dados analisados dentro de uma pasta são apresentados separadamente.

## Analisar armazenamento

Selecione **Analisar armazenamento** em um volume ou **Analisar uma pasta**. O NEXACT Storage lê metadados como nome, caminho, tamanho e datas; ele não abre o conteúdo dos arquivos.

Você pode cancelar uma análise. O resultado cancelado é marcado como parcial e não é apresentado como completo.

## Pontos de maior consumo

Após a análise, a visão **Localização** ordena os principais consumidores. Use **Explorar** e o breadcrumb para avançar de um hotspot para seus sub-hotspots sem repetir scans já disponíveis na sessão.

Percentuais só aparecem quando o nível analisado está completo. Tamanho alto significa consumo de espaço, não que o item seja lixo.

## Conteúdo

Em **Categorias**, consulte documentos, imagens, vídeos, áudio, compactados, instaladores, executáveis, desenvolvimento, temporários, cache, imagens de disco, bancos de dados e outros.

**Top Extensions** mostra quais extensões dominam por tamanho e quantidade. Contextos como `node_modules` ajudam a explicar projetos de desenvolvimento, mas não autorizam limpeza por si mesmos.

## Arquivos grandes

Em **Arquivos grandes**, escolha o limite desejado e revise nome, caminho, tamanho e categoria. Um arquivo grande nunca é classificado automaticamente como descartável.

## File Inspector

Use **Inspecionar** em um arquivo para ver quatro camadas separadas: **Diagnóstico → Prognóstico → Terapia → Método**. O Inspector explica o que o item provavelmente é, o que pode acontecer se você mexer nele, qual conduta é apropriada e quais evidências sustentam a conclusão.

O reconhecimento é conservador. Fontes oficiais podem aparecer como evidência parcial; quando não há informação suficiente, a classificação permanece `UNKNOWN`. Isso não transforma um arquivo em limpeza segura.

## Storage Advisor

O **Storage Advisor** responde, por processamento local, a perguntas sobre o item inspecionado e organiza a resposta pelas mesmas quatro camadas. Ele não é um serviço generativo externo, não envia caminhos ou conteúdo de arquivos e não executa ações. Toda exclusão continua dependente dos gates do Optimization Center e do fluxo de confirmação.

## Otimização e níveis de risco

O **Optimization Center** explica por que cada item foi destacado:

- **Baixo risco:** pode ser selecionado somente quando uma regra de limpeza também estiver na allowlist de execução;
- **Requer revisão:** depende da sua decisão e não pode ser limpo automaticamente;
- **Alto risco:** conteúdo protegido ou sensível;
- **Não determinado:** evidência insuficiente; permanece bloqueado.

Downloads, documentos pessoais, arquivos grandes, pastas sincronizadas e conteúdo desconhecido não se tornam limpeza segura apenas por nome, idade ou tamanho.

## Simulation

Selecione somente recomendações habilitadas e escolha **Revisar limpeza**. A Simulation calcula uma estimativa e lista itens protegidos ou ignorados sem alterar o computador.

## Limpeza

Antes de executar, o NEXACT Storage revalida cada item. Se caminho, tamanho, data, regra ou versão tiver mudado, o item é ignorado. A confirmação final informa que:

- a exclusão é permanente;
- a Lixeira não é usada;
- não existe rollback para um `DELETE` concluído.

Digite a confirmação solicitada somente depois de revisar o plano. Nenhum item `REVIEW`, `HIGH` ou `UNKNOWN` é executável.

## Cancelamento e relatório

Durante a execução, você pode cancelar os itens ainda não iniciados. O relatório final separa:

- espaço estimado;
- bytes lógicos realmente removidos;
- variação observada do espaço livre;
- itens concluídos, ignorados e com falha.

A variação física pode diferir do tamanho lógico por alocação do filesystem e atividade concorrente. A auditoria fica armazenada localmente na área de dados do aplicativo.
