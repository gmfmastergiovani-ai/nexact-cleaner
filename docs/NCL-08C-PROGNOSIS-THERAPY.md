# NCL-08C — Prognosis & Therapy Engine

## Baseline e separação de responsabilidades

- Baseline aprovada: `f039886d2b0a05a69241f2539c47381abd2e0f34`
- Branch: `codex/ncl-08c-prognosis-therapy`
- Fluxo: `Inspection → Recognition → Prognosis → Therapy`
- Execução: `NOT_EXECUTED` em todos os resultados.

Recognition não autoriza Therapy. O Therapy Registry é independente do Knowledge Registry e da allowlist do Safe Cleanup. O módulo não importa nem chama `SafeCleanupExecutor`, APIs de ação, filesystem, subprocesso, rede, web ou IA.

## Modelos

`Prognosis` contém status, impacto, confiança, consequências, aspectos de recuperabilidade, dependências, avisos, evidências e unknowns. Impacto descreve gravidade potencial, não probabilidade.

`Therapy` contém recomendação, método preferencial, alternativas, pré-requisitos, avisos, benefício esperado, reversibilidade, confiança, elegibilidade de automação, segurança de exclusão direta, intenção humana e evidência auditável da regra/versão/contexto.

O benefício é apresentado como `SPACE_INVOLVED`; tamanho envolvido não é tratado como espaço recuperável confirmado.

## Therapy Registry v1

| Knowledge ID | Prognóstico/impacto | Terapia principal | Método | Exclusão direta |
| --- | --- | --- | --- | --- |
| `WSL_EXT4_VHDX` | Perda do filesystem/ambiente; CRITICAL | `DO_NOT_DELETE_DIRECTLY` | `WSL_MANAGEMENT` | DANGEROUS |
| `CHROME_ON_DEVICE_MODEL_WEIGHTS` | Recuperação dependente do Chrome; MODERATE | `REVIEW` | `APPLICATION_SETTINGS` | UNKNOWN |
| `ANDROID_SYSTEM_IMAGE` | AVDs podem deixar de iniciar; HIGH | `REMOVE_VIA_SYSTEM_TOOL` | `SDK_MANAGER` | NOT_RECOMMENDED |
| `WINDOWS_RECYCLE_BIN_ITEM` | Perda da restauração normal; MODERATE | `REVIEW` | `RECYCLE_BIN` | NOT_RECOMMENDED |
| `ANDROID_AVD_SNAPSHOT_RAM` | Snapshot/Quick Boot pode invalidar; MODERATE | `REMOVE_VIA_APPLICATION` | `AVD_MANAGER` | NOT_RECOMMENDED |
| `ANDROID_AVD_USERDATA` | Perda de apps/configurações/dados; HIGH | `DO_NOT_DELETE_DIRECTLY` | `AVD_MANAGER` | DANGEROUS |
| `INSTALLSHIELD_INSTALLATION_CACHE` | Repair/modify/uninstall podem falhar; HIGH | `KEEP` | `UNINSTALLER` se remover o software | NOT_RECOMMENDED |
| `CAPCUT_BYTEBENCH_CACHE` | Cache potencialmente recriável; LOW | `REMOVE_VIA_APPLICATION` | `APPLICATION_SETTINGS` | NOT_RECOMMENDED |
| `ANDROID_NDK_ARCHIVE` | ZIP pode exigir novo download; LOW | `REVIEW` | `MANUAL_REVIEW` | ACCEPTABLE somente em Downloads reconhecido |
| `DAVINCI_RESOLVE_INSTALLER` | Instalador pode ser necessário novamente; LOW/MODERATE | `REVIEW` | manual ou `RECYCLE_BIN` | UNKNOWN/NOT_RECOMMENDED |

Todas as regras são versionadas, exigem confiança mínima, número mínimo de evidências e constraints de contexto. Nenhuma usa `DELETE_FILE` ou `ALREADY_ALLOWLISTED`.

## Context overrides

- `DAVINCI_RESOLVE_INSTALLER + RECYCLE_BIN`: método muda de revisão manual para Lixeira, recuperabilidade inclui restauração pela Lixeira e exclusão direta passa a não recomendada.
- `ANDROID_NDK_ARCHIVE + DOWNLOADS`: mantém `REVIEW`, acrescenta alternativas `CLEAN`, `ARCHIVE` e `MOVE`; exclusão direta é aceitável somente após decisão humana. Em backup/outro contexto permanece unknown.
- Contexto protegido aplica guard global: qualquer terapia destrutiva ou direct-delete aceitável é substituída por `DO_NOT_DELETE_DIRECTLY`, automação desabilitada e evidência `PROTECTED_CONTEXT_GUARD` registrada.

## Casos reais

| Arquivo | Diagnóstico | Prognóstico | Impacto | Terapia | Método | Direct delete | Confiança |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ext4.vhdx` em WSL | WSL Linux filesystem virtual disk | Perda de filesystem/ambiente | CRITICAL | Não excluir diretamente | WSL Management | DANGEROUS | HIGH |
| Chrome `weights.bin` contextual | Chrome on-device model weights | Recuperação depende do Chrome | MODERATE | Revisar | Configurações do aplicativo | UNKNOWN | HIGH |
| Android `system.img` | Android Emulator System Image | AVDs dependentes podem falhar | HIGH | Remover por ferramenta | SDK Manager | NOT_RECOMMENDED | HIGH |
| ZIP na Lixeira | Windows Recycle Bin item | Restauração normal será perdida | MODERATE | Revisar | Lixeira | NOT_RECOMMENDED | HIGH |
| DaVinci na Lixeira | DaVinci Resolve Installer | Instalador deixa de ser restaurável | MODERATE | Revisar | Lixeira | NOT_RECOMMENDED | MEDIUM |
| AVD `ram.img` | Snapshot RAM | Snapshot/Quick Boot pode invalidar | MODERATE | Remover pelo aplicativo | AVD Manager | NOT_RECOMMENDED | HIGH |
| AVD `userdata-qemu.img.qcow2` | User Data Image | Perda de dados persistentes | HIGH | Não excluir diretamente | AVD Manager | DANGEROUS | HIGH |
| SketchUp/InstallShield | InstallShield installation cache | Repair/uninstall podem falhar | HIGH | Manter | Uninstaller | NOT_RECOMMENDED | HIGH |
| CapCut YUV | CapCut Bytebench cache | Cache potencialmente recriável | LOW | Remover pelo aplicativo | Configurações do CapCut | NOT_RECOMMENDED | HIGH |
| Android NDK ZIP | Android NDK package | Pode exigir novo download | LOW | Revisar | Revisão manual | contexto dependente | MEDIUM |

## Validação dos arquivos ainda presentes

- `userdata-qemu.img.qcow2`: `KNOWN`, impacto HIGH, `DO_NOT_DELETE_DIRECTLY`, AVD Manager, direct-delete DANGEROUS, GUIDANCE_ONLY; overhead total 0,145 ms.
- `CC_win_2_swencode.yuv`: `CONDITIONAL`, impacto LOW, `REMOVE_VIA_APPLICATION`, Application Settings, direct-delete NOT_RECOMMENDED, GUIDANCE_ONLY; overhead total 0,032 ms.

## Negative safety tests

- UNKNOWN nunca recebe `CLEAN`;
- AMBIGUOUS nunca recebe direct-delete aceitável;
- LOW recognition produz `INSUFFICIENT_EVIDENCE`;
- arquivo pessoal desconhecido nunca recebe limpeza;
- conflito reduz confiança da terapia;
- contexto protegido bloqueia terapia destrutiva;
- todos os resultados permanecem `NOT_EXECUTED`;
- código terapêutico não contém executor, ação, filesystem, subprocesso, rede, web ou IA;
- validação do registry rejeita `DELETE_FILE` e `ALREADY_ALLOWLISTED`;
- nenhuma regra da allowlist de Safe Cleanup foi adicionada ou alterada.

## Limitações

- Therapy fornece orientação; não abre ferramentas nem executa comandos;
- decisão sobre uso futuro do aplicativo, ambiente ou possibilidade de restauração depende do usuário;
- Chrome permanece conservador por falta de conhecimento oficial verificado neste marco;
- CapCut não recebe automação nem direct-delete aceitável sem validação específica futura;
- espaço recuperável não é prometido; somente tamanho envolvido é mostrado;
- overrides cobrem os contextos iniciais observados, não todas as configurações possíveis de cada aplicação.

## Verificação e package

- lint: PASS;
- typecheck: PASS;
- testes: 242/242 PASS (221 preservados, 21 adicionais);
- build Vite + Electron: PASS;
- package NSIS x64: PASS;
- teste de packaging: 3/3 PASS;
- instalador: `release/NEXACT-Storage-0.1.0-Early-Access-Windows-x64.exe`;
- tamanho: 112.620.786 bytes;
- SHA-256: `DA06852271B186283C7FFF06ADD564945089EF486F62C497B25CCA3ACEDD50BA`.
