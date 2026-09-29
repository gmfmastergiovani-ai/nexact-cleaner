# Privacidade — NEXACT Storage

Versão da declaração: 0.1.0 Early Access  
Data: 2026-09-29

## Princípio

**A análise de armazenamento ocorre localmente.**

O NEXACT Storage usa metadados do filesystem — como caminho, nome, tamanho, datas, tipo e disponibilidade quando detectável — para produzir o diagnóstico no próprio computador. O scanner não abre o conteúdo dos arquivos e não provoca hidratação deliberada de placeholders cloud-only.

## Dados que não são enviados

A revisão do código da versão 0.1.0 confirmou que o produto não implementa telemetria, analytics, crash reporting remoto, upload de relatórios ou envio de nomes, caminhos, conteúdo e métricas de armazenamento à NEXACT ou a terceiros.

O módulo Disk não depende de rede. O aplicativo não altera configuração de rede, adaptadores, drivers, serviços de rede, Winsock ou Registry relacionado a rede.

## Dados locais

Scans e resultados ficam na memória durante a sessão. O produto ainda não possui histórico persistente de análises. Quando uma limpeza autorizada é executada, um audit log local registra a operação e os estados de cada item na área de dados do aplicativo.

O desinstalador Early Access está configurado para remover os dados da aplicação. Antes de desinstalar, preserve manualmente qualquer audit log que você precise manter.

## Cloud

Cloud Storage Management não foi implementado. Pastas sincronizadas são tratadas como protegidas; o produto não exclui itens capazes de propagar uma remoção para a nuvem. Quando o estado cloud-only não pode ser determinado com segurança, ele permanece desconhecido.

## Mudanças futuras

Qualquer telemetria futura deverá ser explicitamente documentada, submetida a nova análise de privacidade e não poderá ser introduzida silenciosamente. Esta declaração descreve somente a versão 0.1.0 Early Access.
