# NCL-03 — Performance e homologação real

Data: 2026-09-28. Windows local, Node 24.18. Nenhum conteúdo de arquivo foi aberto e nenhum arquivo foi alterado.

## Overhead sintético

`npm run benchmark:analyzer` processou 100.100 itens. O resultado abaixo usa a mediana de três execuções por modo, após aquecimento:

| Modo | Duração | Throughput |
|---|---:|---:|
| Scanner sem classificação | 227,0 ms | 441.035 itens/s |
| Scanner com classificação | 340,5 ms | 294.013 itens/s |

Overhead mediano: **50,01%**. O delta RSS observado variou entre execuções aquecidas; os picos incrementais foram 6,8 MiB sem classificação e 18,1 MiB com classificação. A classificação sintética fica disponível no primeiro milissegundo mensurável.

No repositório real, a execução NCL-03 levou 13.722 ms e aproximadamente 68,3 MiB de RSS incremental para 26.749 itens, contra 10.241 ms e 39,5 MiB no probe NCL-02 anterior. A comparação indicativa representa cerca de 34% de tempo adicional, sujeita a cache de filesystem e pequenas mudanças no dataset. Primeiro resultado analítico: 10 ms; primeira publicação progressiva: 156 ms.

## Pasta mista real — Downloads

Target: `C:\Users\giova\Downloads`.

- 1.044 arquivos, 31 pastas e 17.626.806.631 bytes;
- duração 662 ms; primeiro resultado analítico 14 ms;
- Archives: 7.985.030.518 bytes, 74 arquivos, 45,30%;
- Executables: 6.061.036.986 bytes, 77 arquivos, 34,39%;
- Other: 1.898.947.436 bytes, 404 arquivos, 10,77%;
- Documents: 894.618.015 bytes, 334 arquivos, 5,08%;
- Videos: 481.189.888 bytes, 22 arquivos, 2,73%;
- Images: 150.846.436 bytes, 117 arquivos, 0,86%;
- Installers: 114.184.192 bytes; Audio: 40.743.515 bytes.

Amostras manuais coerentes: `.zip` → Archives, `.pdf` → Documents, `.mp4` → Videos, `.jpg/.png` → Images, `.msi` → Installers e `.dxf/.dav/.dwg` → Other. O maior arquivo foi `OneDrive_2026-03-11.zip`, 3.533.581.709 bytes. Top extension por bytes: `.zip`, 7.791.604.926 bytes; por quantidade: `.pdf`, 257 arquivos.

## Projeto de desenvolvimento real

Target: `C:\Users\giova\OneDrive\Documentos\NEXACT`.

- 29.636 arquivos, 2.902 pastas, 707.772.438 bytes;
- duração 22.687 ms; primeiro resultado analítico 40 ms;
- Development: 707.333.228 bytes, 29.602 arquivos, 99,94%;
- contexto `node_modules`: 707.316.292 bytes;
- Other: 432.796 bytes;
- Documents: README, 3.885 bytes; Images: quatro SVGs, 2.529 bytes;
- Large File: `next-swc.win32-x64-msvc.node`, 136.818.688 bytes.

O hotspot `node_modules` foi identificado com 99,94% do target. A análise de conteúdo já estava anexada à agregação usada no drill-down, sem nova leitura.

## Amostra controlada e parcialidade

Os testes em memória cobrem todas as categorias, extensão sem case, ausência de extensão, contexto, percentuais, Top Extensions e threshold customizado. Cancelamento real do worker preserva análise parcial, omite percentuais e não converte classificação em ação.

No pacote Windows, o scan de `Downloads` terminou em 819 ms e a UI validou alternância Localização/Conteúdo, categorias, arquivos grandes, threshold de 500 MiB, rankings por bytes/quantidade e retorno à localização. Em outro smoke, `C:\` foi cancelado em 1,7 s com 1.425 arquivos e 21,7 MiB confirmados; a análise parcial mostrou categorias e extensões sem qualquer percentual.
