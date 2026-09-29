# NCL-08B — Knowledge & Recognition Engine

## Baseline e escopo

- Baseline aprovada: `79a3a87d4ac6c3c5adc05a12a4669ee75daeb6e9`
- Branch: `codex/ncl-08b-knowledge-recognition`
- Fluxo: `FileInspection → Evidence → Recognition → Knowledge Entry`
- Execução exclusivamente local, determinística, read-only e sem novo acesso ao filesystem.

Este marco não implementa prognóstico, terapia, recomendação de remoção, web ou IA.

## Modelo de conhecimento

Cada `KnowledgeEntry` declara `id`, `version`, fonte, identidade canônica, categoria conceitual, tecnologia, vendor, descrição, propósito usual, papel funcional, regras declarativas, evidências obrigatórias/de apoio/conflitantes, política de confiança e unknowns.

Todas as entradas deste marco usam a fonte `NCL_BUILTIN_KNOWLEDGE`. As fontes futuras `OFFICIAL_DOCUMENTATION`, `WEB_RESEARCH` e `AI_ANALYSIS` existem apenas no contrato e não são usadas pelo runtime.

O `RecognitionResult` contém identidade, versão da entrada, descrição, tecnologia, vendor, categoria, papel, propósito, evidências ponderadas, conflitos, confiança, status, contextos independentes, unknowns, tempos e `recommendation: NOT_PROVIDED`.

Status: `RECOGNIZED`, `PROBABLE`, `AMBIGUOUS` e `UNKNOWN`. Em `AMBIGUOUS`, a identidade principal permanece `unknown`; possibilidades ficam somente em `candidateKnowledgeIds`.

## Knowledge Entries v1

1. `WSL_EXT4_VHDX`
2. `CHROME_ON_DEVICE_MODEL_WEIGHTS`
3. `ANDROID_SYSTEM_IMAGE`
4. `WINDOWS_RECYCLE_BIN_ITEM`
5. `ANDROID_AVD_SNAPSHOT_RAM`
6. `ANDROID_AVD_USERDATA`
7. `INSTALLSHIELD_INSTALLATION_CACHE`
8. `CAPCUT_BYTEBENCH_CACHE`
9. `ANDROID_NDK_ARCHIVE`
10. `DAVINCI_RESOLVE_INSTALLER`

O registry é um array de dados versionados. Uma entrada adicional foi homologada em teste sem alteração no motor.

## Hierarquia de evidências

1. assinatura digital e recursos de versão;
2. localização conhecida altamente específica;
3. combinação de path e filename ou padrão altamente específico;
4. aplicativo identificado;
5. extensão e classificação de armazenamento;
6. filename isolado e genérico.

Evidências recebem pesos. `HIGH` exige ausência de requisitos faltantes/conflitos e, quando a política da entrada determina, evidência contextual forte. Conflitos são expostos e subtraem score. Assinatura válida isolada não constitui âncora de identidade.

## Multi-contexto

Identidade técnica, aplicativo, localização e estado permanecem separados no resultado. Assim, um instalador DaVinci dentro de `$Recycle.Bin` conserva simultaneamente:

- identidade: DaVinci Resolve Installer;
- aplicativo: DaVinci Resolve;
- localização: Recycle Bin;
- estado local/cloud herdado do Inspector.

O mesmo ocorre com cache InstallShield associado ao SketchUp: a identidade InstallShield não apaga o contexto do aplicativo SketchUp.

## Casos reais NCL-08A

| Caso | Resultado com evidência suficiente | Status/confiança |
| --- | --- | --- |
| `ext4.vhdx` em WSL | `WSL_EXT4_VHDX` | RECOGNIZED / HIGH |
| Chrome `weights.bin` em `OptGuideOnDeviceModel` | `CHROME_ON_DEVICE_MODEL_WEIGHTS` | RECOGNIZED / HIGH |
| Android SDK `system.img` | `ANDROID_SYSTEM_IMAGE` | RECOGNIZED / HIGH |
| ZIP em `$Recycle.Bin` | `WINDOWS_RECYCLE_BIN_ITEM` | RECOGNIZED / HIGH |
| DaVinci installer na Lixeira | `DAVINCI_RESOLVE_INSTALLER`, localização preservada | PROBABLE / MEDIUM sem metadata forte |
| AVD snapshot `ram.img` | `ANDROID_AVD_SNAPSHOT_RAM` | RECOGNIZED / HIGH |
| AVD `userdata-qemu.img.qcow2` | `ANDROID_AVD_USERDATA` | RECOGNIZED / HIGH |
| SketchUp em cache InstallShield | `INSTALLSHIELD_INSTALLATION_CACHE`, aplicativo preservado | RECOGNIZED / HIGH |
| CapCut `CC_*_swencode.yuv` em bytebench | `CAPCUT_BYTEBENCH_CACHE` | RECOGNIZED / HIGH |
| `android-ndk-r27b-windows.zip` | `ANDROID_NDK_ARCHIVE` | PROBABLE / MEDIUM |

Dois arquivos ainda presentes no host foram reexecutados:

- `userdata-qemu.img.qcow2`: `ANDROID_AVD_USERDATA`, HIGH; matching 8,320 ms a frio, avaliação 0,159 ms, total 8,539 ms;
- `CC_win_2_swencode.yuv`: `CAPCUT_BYTEBENCH_CACHE`, HIGH; matching 0,387 ms, avaliação 0,024 ms, total 0,428 ms.

O overhead aquecido ficou abaixo de 0,5 ms no caso real observado e não houve traversal adicional.

## Proteção contra falso reconhecimento

Testes negativos confirmam:

- `C:\Projetos\ext4.vhdx` não recebe confiança alta de WSL;
- `C:\IA\weights.bin` permanece ambíguo e não vira Chrome;
- `C:\backup\system.img` permanece ambíguo e não vira Android;
- `C:\videos\ram.img` permanece ambíguo e não vira snapshot AVD;
- `C:\Downloads\setup.exe` permanece unknown e sem aplicativo inventado;
- assinatura válida isolada não transforma `setup.exe` em DaVinci;
- aplicativo conflitante aparece em `conflictingEvidence` e reduz confiança.

## Segurança e limitações

- Recognition recebe um `FileInspection` pronto e não usa filesystem, subprocesso, rede, web ou IA;
- nenhuma API de delete, move, execute, open, rename, ACL, download ou hidratação existe no módulo;
- nomes genéricos podem produzir `AMBIGUOUS/LOW`, nunca `HIGH` sem contexto;
- metadata original da Lixeira permanece unknown quando o Inspector não a forneceu; nomes internos `$R...` são identificados como evidência, mas o motor não procura o arquivo companheiro `$I...`;
- NDK por nome específico é `PROBABLE/MEDIUM`, pois o arquivo não prova instalação ativa;
- DaVinci por nome/aplicativo sem metadata de produto ou assinatura específica permanece `PROBABLE/MEDIUM`;
- conhecimento builtin é curado internamente e não finge validação online em runtime.

## Verificação e package

- lint: PASS;
- typecheck: PASS;
- testes: 221/221 PASS (195 preservados, 26 adicionais);
- build Vite + Electron: PASS;
- package NSIS x64: PASS;
- teste de packaging: 3/3 PASS;
- instalador: `release/NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`;
- tamanho: 112.613.799 bytes;
- SHA-256: `ADC5008BF7B892BB29C6E12BEEBC16FF022457E2DBE5B63FEC59702AEB9351F8`.
