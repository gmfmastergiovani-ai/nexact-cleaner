# ADR 0001: Electron como shell desktop

- Status: Accepted
- Data: 2026-09-28

## Contexto

O produto é Windows desktop-first, deve preservar TypeScript/React e requer seletor nativo e execução fora da UI. Tauri reduziria o runtime, mas exigiria Rust indisponível no ambiente atual e adicionaria uma segunda linguagem ao primeiro marco.

## Decisão

Usar Electron com renderer isolado e API mínima por preload. Avaliar Tauri novamente após métricas de pacote e memória em hardware-alvo.

## Consequências

Entrega e integração Node simples; pacote e baseline de memória maiores exigem medição contínua.
