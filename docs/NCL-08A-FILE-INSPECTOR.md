# NCL-08A — File Inspector Foundation

## Baseline e escopo

- Baseline homologada: `NEXACT Storage 0.1.0 Early Access`
- Commit baseline: `08acbbaf62ea41e4d8f2e6e23341e777eb82845f`
- Branch: `codex/ncl-08a-file-inspector`
- Estado do produto: `EARLY ACCESS — MAINTENANCE & CONTINUOUS IMPROVEMENT`
- Processamento: exclusivamente local, sob demanda e somente leitura.

Este marco não contém pesquisa web, IA, prognóstico, terapia ou recomendação de exclusão.

## Modelo

`FileInspection` separa:

- `identity`: nome, path completo e extensão;
- `context`: contexto primário, localizações reconhecidas, pais e contexto conhecido;
- `application`: id, nome, publicador, evidências e confiança, ou `unknown`;
- `metadata`: tamanhos, datas, atributos, categoria/classificação do scan, target, estado local/cloud, versão, produto, descrição, publicador e assinatura;
- `evidence`: evidências tipadas e detalhadas;
- `confidence`: `HIGH`, `MEDIUM`, `LOW` ou `UNKNOWN`;
- `protection`: estado read-only e motivos;
- `unknowns`: campos que permaneceram explicitamente desconhecidos;
- `performance`: tempos de contexto, metadata, assinatura e total;
- `recommendation`: sempre `NOT_PROVIDED` neste marco.

O painel mede também o tempo entre o clique e a primeira renderização local.

## Fontes locais de evidência

- dados já produzidos pelo Storage Scanner/Analyzer;
- `fs.stat` local, somente após solicitação explícita;
- path e registro central de localizações/aplicativos;
- extensão e padrões de nome conservadores;
- recursos de versão expostos pelo Windows;
- `Get-AuthenticodeSignature` quando o módulo do Windows está disponível;
- fallback de presença de certificado quando o cmdlet de assinatura não pode ser carregado.

Nenhum arquivo é executado ou aberto. O coletor chama `powershell.exe` com script fixo, `-NoProfile`, `-NonInteractive`, `-LiteralPath`, timeout de 15 segundos e path transmitido por variável de ambiente, sem `shell`.

## Contextos implementados

Recycle Bin, Windows, System32, Program Files, Program Files (x86), ProgramData, perfil do usuário, Desktop, Documents, Downloads, AppData Local, AppData Roaming, Temp do usuário, dados de navegador/aplicativo, Android SDK, Android AVD, WSL, `node_modules`, caches de pacotes e localizações de desenvolvimento.

Aplicativos iniciais: Google Chrome, Microsoft Edge, Mozilla Firefox, Android SDK/Emulator, WSL, CapCut, DaVinci Resolve e SketchUp.

## Casos reais obrigatórios

Todos os dez casos possuem homologação determinística em testes. Em 29/09/2026, uma busca limitada às localizações padrão, sem leitura de conteúdo, encontrou dois ainda presentes:

| Arquivo | Resultado local | Confiança | Evidências principais | Tempo total |
| --- | --- | --- | --- | ---: |
| `userdata-qemu.img.qcow2` | Android AVD / Android SDK & Emulator; 2.347.499.520 bytes | HIGH | `LOCATION_ANDROID_AVD`, `ANDROID_IMAGE_PATTERN`, `KNOWN_APPLICATION_PATH`, metadata local | 523 ms |
| `CC_win_2_swencode.yuv` | Dados do CapCut; metadata objetiva inacessível ao processo Node (`EPERM`), mantida como `unknown` | HIGH para contexto/aplicativo | `LOCATION_APPLICATION_DATA`, `CAPCUT_SWENCODE_PATTERN`, `KNOWN_APPLICATION_PATH` | 2 ms |

Também foi validado um executável real da dependência Electron: produto `Electron`, versão `44.4.5`, recursos de versão recuperados, certificado detectado e estado de confiança da assinatura mantido como `UNKNOWN` porque o módulo `Microsoft.PowerShell.Security` não pôde ser carregado neste host. Tempos: 1.452 ms total, 132 ms metadata, 901 ms assinatura, 2 ms contexto.

Os demais casos não foram encontrados nas localizações padrão consultadas e foram homologados com paths/nomes representativos:

- `ext4.vhdx`: WSL + padrão de disco ext4, `HIGH` quando path WSL está presente;
- `weights.bin`: padrão genérico de pesos, `LOW`; não inventa aplicativo;
- `system.img` e `ram.img`: `HIGH` somente com path Android SDK/AVD;
- ZIP na Lixeira: contexto `RECYCLE_BIN`, `LOW` para identificação;
- instalador DaVinci na Lixeira: aplicação `DaVinci Resolve`, `MEDIUM`;
- instalador/cache SketchUp: aplicação `SketchUp`, `MEDIUM`;
- `android-ndk-r27b-windows.zip`: pacote Android NDK pelo padrão, `LOW` sem path adicional.

## Segurança, privacidade e desempenho

- IPC único `ncl:inspect-file`, acionado apenas por `Inspecionar`;
- scan principal não executa metadata de versão nem verificação de assinatura;
- `CLOUD_ONLY` reutiliza dados do scan, não chama `stat`, PowerShell ou qualquer provider e não hidrata o arquivo;
- painel não oferece abrir, mover, renomear, excluir, alterar ACL ou qualquer outra mutação;
- nenhuma rede, telemetria, hash, conteúdo, filename ou path é enviado para servidor;
- tempos são apresentados no rodapé do painel para observação por arquivo.

## Limitações conhecidas

- espaço físico ocupado permanece `unknown` quando o scan não o forneceu;
- associação registrada por extensão/instalação ainda não é consultada: `associatedApplication` usa somente evidência de path ou recurso de versão, sem alegar causalidade;
- status Authenticode pode permanecer `UNKNOWN` quando o módulo de segurança do Windows não estiver carregável; o fallback detecta presença de certificado, mas não promove confiança para válida;
- arquivos que desaparecem, ficam bloqueados ou retornam `EPERM` durante a inspeção mantêm metadata desconhecida;
- a lista de aplicativos é inicial e extensível; reconhecimento ampliado pertence ao NCL-08B.

## Verificação e package

- lint: PASS;
- typecheck: PASS;
- testes: 195/195 PASS (160 da release preservados, 35 adicionais);
- build Vite + Electron: PASS;
- package NSIS x64: PASS;
- teste de packaging: 3/3 PASS;
- instalador: `release/NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`;
- tamanho: 112.606.367 bytes;
- SHA-256: `F640D40AE9EFAD3E88FAF32B6763075AB9F72E7A250287DA3F31735D5BEBE5FC`.
