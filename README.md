# NEXACT Storage

Gerenciador de armazenamento desktop local-first. `NEXACT Storage` é o branding provisório adotado no NCL-05 até a definição comercial definitiva.

O NCL-02 identifica concentrações de consumo com diagnóstico progressivo, drill-down, breadcrumbs, explicações auditáveis e sinalização explícita de resultados parciais. Ele não classifica itens como lixo e não oferece ações destrutivas.

O NCL-03 acrescenta compreensão do conteúdo com classificação determinística, categorias, Top Extensions, Large Files e reconhecimento conservador de contextos de desenvolvimento/cache, preservando a política read-only.

O NCL-04A transforma evidências em recomendações versionadas e auditáveis, separa limpeza, otimização, recriação e proteção, e gera apenas planos de simulação `PREVIEW_ONLY`. Nenhuma ação é executada.

O NCL-04B habilita execução sequencial somente para temporários e caches explicitamente allowlisted, com revalidação dupla, confirmação única, kill switch, cancelamento, pós-verificação e audit log local.

O NCL-05 reúne volumes, análise, Explorer, conteúdo, otimizações, simulação e execução segura em uma experiência desktop progressiva e acessível. Cloud e histórico persistente continuam fora deste marco.

## Desenvolvimento

```powershell
npm install
npm run dev
```

## Verificação

```powershell
npm run verify
npm run package:dir
npm run benchmark:scanner
npm run probe:scanner -- C:\caminho\para\pasta
npm run probe:hotspots -- C:\caminho\para\pasta
npm run probe:recommendations -- C:\caminho\para\pasta
npm run probe:safe-cleanup
npm run benchmark:analyzer
```

Consulte [produto](docs/NCL-00-PRODUCT.md), [arquitetura](docs/NCL-00-ARCHITECTURE.md), [segurança](docs/NCL-00-SECURITY.md), [Critical Point Finder](docs/NCL-02-CRITICAL-POINT-FINDER.md), [Storage Analyzer](docs/NCL-03-STORAGE-ANALYZER.md), [Recommendation Engine](docs/NCL-04A-RECOMMENDATION-ENGINE.md), [Safe Cleanup](docs/NCL-04B-SAFE-CLEANUP.md), [Desktop UI](docs/NCL-05-DESKTOP-UI.md), [homologação NCL-05](docs/NCL-05-HOMOLOGATION.md) e [roadmap](docs/NCL-ROADMAP.md).
