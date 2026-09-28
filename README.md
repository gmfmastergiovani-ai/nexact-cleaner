# NCL — Storage Manager Foundation

Fundação local-first de um gerenciador de armazenamento. `NEXACT Cleaner` continua temporariamente como nome do executável e da UI até a definição do branding comercial.

O NCL-02 identifica concentrações de consumo com diagnóstico progressivo, drill-down, breadcrumbs, explicações auditáveis e sinalização explícita de resultados parciais. Ele não classifica itens como lixo e não oferece ações destrutivas.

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
```

Consulte [produto](docs/NCL-00-PRODUCT.md), [arquitetura](docs/NCL-00-ARCHITECTURE.md), [segurança](docs/NCL-00-SECURITY.md), [Critical Point Finder](docs/NCL-02-CRITICAL-POINT-FINDER.md), [benchmarks NCL-02](docs/NCL-02-BENCHMARKS.md) e [roadmap](docs/NCL-ROADMAP.md).
