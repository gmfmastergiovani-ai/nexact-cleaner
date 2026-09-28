# ADR 0003: Adiar SQLite, preservar contratos para índice futuro

- Status: Accepted
- Data: 2026-09-28

## Contexto

Scans de 10 mil itens cabem em memória; 100 mil exigem cuidado; 1 milhão+ se beneficiará de índice, retomada e consultas agregadas. Um banco no probe criaria migrações e retenção de caminhos antes de requisitos de produto claros.

## Decisão

Não persistir scans no NCL-00. Manter IDs e contratos desacoplados para permitir repositório SQLite no futuro. Antes da adoção, medir throughput, tamanho, retenção, criptografia e política de descarte nos três patamares.

## Consequências

Menos complexidade e nenhum rastro persistente de caminhos agora. Não há histórico nem retomada. SQLite é a opção preferencial a validar no NCL-01/NCL-02, não uma dependência decidida antecipadamente.
