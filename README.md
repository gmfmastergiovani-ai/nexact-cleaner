# NEXACT Storage

**NEXACT Storage ajuda você a entender, analisar, otimizar e limpar seu armazenamento com segurança.**

O NEXACT Storage é um gerenciador de armazenamento desktop local-first para Windows x64. Ele apresenta volumes, encontra pontos de maior consumo, classifica conteúdo, destaca arquivos grandes e extensões dominantes e transforma evidências em recomendações explicáveis.

## Early Access 0.2.0

Esta versão inclui:

- Storage Scanner e Critical Point Finder com drill-down;
- Storage Analyzer com categorias, Large Files, Top Extensions e Development Awareness;
- File Inspector com reconhecimento conservador, impacto, fontes e método;
- Storage Advisor local, contextual e sem execução de ações;
- Optimization Center com recomendações explicáveis e níveis de risco;
- Simulation read-only;
- Safe Cleanup restrito a regras `LOW` explicitamente allowlisted;
- revalidação, confirmação, cancelamento e auditoria local.

Não há limpeza automática. Arquivos alterados depois da análise são ignorados e áreas protegidas não são elegíveis. A exclusão autorizada é permanente e não utiliza a Lixeira.

O produto não possui Registry Cleaner, otimizador de RAM, gerenciamento de rede ou alteração de drivers. Cloud e histórico persistente ainda não foram implementados.

## Documentação

- [Guia do usuário](docs/NCL-USER-GUIDE.md)
- [Release notes 0.2.0 Early Access](docs/NCL-10-RELEASE-NOTES.md)
- [Privacidade](docs/NCL-PRIVACY.md)
- [Segurança](docs/NCL-00-SECURITY.md)
- [Homologação real](docs/NCL-06-REAL-STORAGE-VALIDATION.md)

## Desenvolvimento e verificação

```powershell
npm ci
npm run verify
npm run package:dir
npm run package:installer
```

O instalador Early Access é distribuído sem assinatura de código enquanto não houver certificado institucional autorizado. Sempre confira o SHA-256 publicado antes da instalação.
