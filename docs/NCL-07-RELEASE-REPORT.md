# NCL-07 — Relatório de release e publicação

Data: 2026-09-29  
Baseline homologado: `c68f408dbd5ba06413b789590a3f1e4e31f10757`  
Produto: NEXACT Storage  
Versão: `0.1.0`  
Canal: Early Access  
Plataforma: Windows x64

## Resultado

Todos os gates de release, instalação e pós-publicação foram aprovados. O artefato público foi baixado novamente, reconstruído a partir das partes servidas pela rota pública, validado byte a byte por tamanho e SHA-256, instalado e submetido ao smoke final.

- estado: `NCL_V0_1_0_RELEASED_EARLY_ACCESS`;
- V1: 100%;
- P0: 0;
- P1: 0;
- fase seguinte: `EARLY ACCESS — MAINTENANCE & CONTINUOUS IMPROVEMENT`.

## Artefato homologado

- nome: `NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`;
- tamanho: `112597156` bytes;
- SHA-256: `D691472D01056EC20FCC9AF0D71D3549704D23F8CC25BBDEBDA5C245FDA1A93C`;
- assinatura Authenticode: `NotSigned` — `UNSIGNED EARLY ACCESS`;
- executável instalado: `NEXACT Storage.exe`;
- tag: `nexact-storage-v0.1.0-early-access`;
- commit da release: alvo imutável da tag acima.

Não havia certificado de code signing institucional disponível em `CurrentUser/My` ou `LocalMachine/My`. Nenhum publisher foi simulado.

## Build e regressão

- clean install de dependências: aprovado, 535 packages e 0 vulnerabilidades;
- lint: aprovado;
- typecheck: aprovado;
- testes: 160 aprovados em 11 arquivos;
- build: aprovado;
- package Windows x64: aprovado;
- instalador NSIS por usuário: aprovado;
- safety gates: kill switch, allowlist, protected paths, stale-data, reparse, traversal, confirmation, Simulation, audit e guardrails de rede NCL-06A aprovados.

O instalador usa `requestedExecutionLevel: asInvoker`, não instala serviços, não inicia monitoramento permanente e limita alterações de Registry às chaves necessárias à própria instalação/desinstalação.

## Instalação e desinstalação

A instalação limpa criou a aplicação em `%LOCALAPPDATA%\Programs\NEXACT Storage`, atalhos e entrada de desinstalação `0.1.0`. O smoke instalado aprovou volumes, scan, hotspot, drill-down, análise, recomendações, Simulation e kill switch. A reabertura foi aprovada e a desinstalação removeu aplicação, atalhos, entrada e dados de teste.

O processo foi repetido com o arquivo obtido pela rota pública; o resultado foi idêntico. Nenhum cleanup real foi iniciado.

## Publicação

- página: `https://nexact-storage.giovani-mf.chatgpt.site`;
- download/release: `https://nexact-storage.giovani-mf.chatgpt.site/#download`;
- deployment: `appgdep_6abb3798bce48191ac0de91fddb52bdb`;
- versão Sites: `appgprj_6abb2f0309c88191af2c3b0815f481ec~appgver_9247b5d92ab48191a60f68c4660e9eb7`;
- commit da fonte do site: `96aedbda0519070be3700669da6cbe2a4a3e7055`;
- acesso: público.

Para respeitar o limite por objeto da hospedagem, o Download Center entrega 11 partes estáticas e as reúne no navegador. Antes de oferecer o `.exe`, a página confirma `112597156` bytes e o SHA-256 esperado com Web Crypto. O instalador resultante é exatamente o artefato homologado; as partes também possuem manifesto individual em `PARTS.json`.

## Identidade e comunicação

- branding público: NEXACT Storage;
- posicionamento: Storage Manager local-first;
- mensagem: Analyze · Understand · Optimize · Clean;
- Cloud e histórico persistente: identificados somente como futuros;
- privacidade: sem telemetria confirmada por revisão do código;
- ícone: identidade geométrica NEXACT em azul-marinho, azul e menta, legível em tamanhos pequenos e sem metáforas de vassoura ou boost.

## Limitações conhecidas

- Windows x64 inicialmente;
- bytes físicos/alocados podem permanecer desconhecidos;
- estado cloud-only pode permanecer desconhecido quando não determinável com segurança;
- Cloud ainda não implementado;
- histórico persistente ainda não implementado;
- limpeza deliberadamente limitada às regras LOW autorizadas;
- build Early Access sem assinatura institucional.

## Guardrails NCL-06A

`NCL-06A-WIFI-INCIDENT-INVESTIGATION.md` permanece como evidência complementar. Os guardrails que proíbem gerenciamento de adaptadores, alterações de rede, reinício de serviços de rede, power state de NIC e comandos administrativos de networking foram preservados integralmente. O módulo Disk continua sem dependência de rede.
