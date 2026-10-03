# NCL-10 — Release Report

Data: 2026-10-02

## Identidade

- Produto: NEXACT Storage
- Versão: 0.2.0
- Canal: Early Access
- Plataforma: Windows x64
- Branch: `codex/ncl-10-v0-2-0-release`
- Baseline: `2a751df01f402c9b228eed8c8a3e07537807fbc1`
- Tag: `nexact-storage-v0.2.0-early-access`
- Regime: CONTINUOUS IMPROVEMENT

## Artefato homologado

- Arquivo: `NEXACT-Storage-0.2.0-Early-Access-Windows-x64.exe`
- Bytes: `112642004`
- SHA-256: `3218F884BDC42DA200016E1A797E049045F758AA9C0FEB3F8EB7A110BA08D9CF`
- Assinatura Authenticode: `NotSigned`
- Classificação pública: `UNSIGNED EARLY ACCESS`

## Gates

- lint: PASS
- typecheck: PASS
- tests: PASS — 343/343
- build: PASS
- package NSIS x64: PASS
- packaging tests: PASS
- P0/P1: 0/0
- UX-P0/UX-P1: 0/0
- safety gates: PASS

O smoke do instalador real validou identidade 0.2.0, volumes, análise da fixture, Large Files, File Inspector, Diagnóstico, Prognóstico, Terapia, fontes, Storage Advisor local, categorias, extensões, Optimization e Simulation. O kill-switch permaneceu fechado e nenhuma ação destrutiva foi iniciada.

O upgrade in-place `0.1.0 → 0.2.0` foi executado no mesmo diretório por usuário. Os manifests instalados confirmaram primeiro 0.1.0 e depois 0.2.0, sem conflito óbvio.

## Publicação

- Produto e download público: <https://nexact-storage.giovani-mf.chatgpt.site>
- Download Center oficial: <https://www.nexact.com.br/downloads>
- Página oficial: <https://www.nexact.com.br/downloads/nexact-storage>
- Deployment oficial Vercel: `dpl_DT8otiHzAxvmdbDaVi17MW72Nnxi`
- Commit da integração oficial: `338ba2e`
- Branch da integração oficial: `codex/ncl10-storage-integration`
- Commit do site de produto: `a1e28fb74679703e3c6a70b9f08570787e44909b`
- Deployment do site de produto: `appgdep_6ac05a65ce1881918032263e4ebef727`

O Download Center oficial foi validado em produção. A página do produto publica versão, canal, plataforma, tamanho, hash, privacidade, segurança e limitações, seguindo a arquitetura App Router existente.

## Pós-publicação

O CTA público montou o download a partir das 11 partes e exibiu `Download preparado e SHA-256 verificado.`. As mesmas partes foram rebaixadas do endpoint público e remontadas para validação independente:

- bytes recebidos: `112642004` — idênticos;
- SHA-256 recebido: `3218F884BDC42DA200016E1A797E049045F758AA9C0FEB3F8EB7A110BA08D9CF` — idêntico;
- instalação do arquivo rebaixado: PASS;
- smoke read-only pós-download: PASS;
- File Inspector e Storage Advisor local: PASS;
- fechamento e reabertura da instalação pública: PASS;
- execução destrutiva: não iniciada;
- desinstalação: PASS, diretório e processos ausentes ao final.

## Limitações públicas

- Windows x64;
- Early Access sem assinatura Authenticode institucional;
- Cloud e histórico persistente ainda não implementados;
- bytes físicos, estado cloud-only, reconhecimento e Official Knowledge podem permanecer parciais ou `UNKNOWN`;
- Storage Advisor opera em modo local e não executa ações;
- limpeza real deliberadamente restrita a temporários e caches conhecidos de baixo risco.

## Proveniência e repositórios

O repositório NCL não possui remote configurado; por isso o commit e a tag da release permanecem locais. O artefato está preservado no checkout e publicado com hash verificável. A integração do site oficial possui remote e foi enviada para `origin/codex/ncl10-storage-integration`; a produção foi promovida diretamente do commit validado.

O verificador global de Prettier do repositório oficial permanece vermelho por dívida preexistente em 884 arquivos fora desta integração. Todos os arquivos alterados para NCL-10 foram formatados; lint, typecheck, 705/705 testes e build de produção passaram.
