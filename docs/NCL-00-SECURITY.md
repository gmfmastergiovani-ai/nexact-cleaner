# NCL-00 — Security & Privacy

## Postura do marco

O NCL-00/NCL-00R é estritamente de leitura. Não há API de delete, move, archive, escrita em arquivo, recycle bin, alteração de Registro ou configuração do Windows. O executor genérico aceita exclusivamente `PREVIEW_ONLY` e sempre retorna `NOT_EXECUTED` com zero itens afetados, movidos ou removidos.

## Controles

- Seleção explícita de pasta; nenhum scan automático.
- `contextIsolation: true`, `nodeIntegration: false` e renderer em sandbox.
- Preload expõe apenas selecionar pasta, iniciar scan, cancelar e receber progresso.
- Trabalho de I/O isolado em worker, protegendo a responsividade da UI/main.
- Links simbólicos, junctions e reparse points detectáveis não são percorridos; realpaths repetidos são ignorados.
- Falhas de acesso e desaparecimento de arquivos não interrompem toda a análise.
- Arquivos nunca são abertos para leitura de conteúdo; o adapter usa apenas metadados por `lstat`, evitando hidratação deliberada de placeholders cloud-only.
- Caminhos e nomes permanecem na máquina; não há rede ou telemetria no código do produto.

## Riscos conhecidos

- Reparse tags que o Node não expõe podem permanecer classificadas como desconhecidas; o scanner ainda protege duplicatas por caminho canônico.
- Tamanhos podem mudar durante a análise e o resultado é um snapshot não transacional.
- `occupiedBytes` não é medido; exibir tamanho lógico como tamanho alocado seria enganoso.
- Cancelamento é cooperativo e pode aguardar a operação de filesystem corrente.
- O renderer recebe caminhos para exibição local; logs de produção não devem registrá-los.

## Taxonomia de risco

LOW significa baixa probabilidade estimada, nunca garantia absoluta. REVIEW exige decisão do usuário. HIGH indica risco relevante. UNKNOWN é o padrão quando não existe evidência suficiente.
