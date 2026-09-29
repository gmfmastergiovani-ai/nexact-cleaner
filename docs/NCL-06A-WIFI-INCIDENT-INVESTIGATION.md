# NCL-06A — Wi-Fi Incident Investigation

Data da investigação: 2026-09-28  
Incidente: Realtek 8821CE perdeu associação com `STM_HELOISA` e `STM_HELOISA_5G`  
Classificação: **NO_CAUSAL_LINK_FOUND**  
Gate: **NCL-06 MAY RESUME**

## Resumo executivo

Não foi encontrada ação no NCL, nos scripts do NCL-06, nos testes, no tooling usado pela homologação ou nos comandos executados capaz de alterar adaptador WLAN, NDIS, PnP, energia, serviços de rede, Registry de rede, Winsock, TCP/IP, DHCP, DNS, firewall ou VPN.

O primeiro evento do incidente foi produzido pelo próprio driver às 22:48:00. O mesmo tipo de desconexão já havia ocorrido repetidamente antes do NCL-06: 17 eventos 8003 “rede desconectada pelo driver” e uma falha 8002 “driver desconectado durante a associação” entre 21/09 e 22:30 de 28/09. No próprio dia houve ocorrências às 18:55:12 e 19:20:08, antes da criação da branch NCL-06 às 22:30:35.

A reinicialização do Windows às 23:00 restaurou a conexão às 23:01, mas a mesma falha reapareceu às 23:14. O ciclo manual de desabilitar/habilitar o adaptador removeu o rádio do barramento às 23:49:01 e a conexão 5 GHz voltou às 23:50:21. Esse padrão é compatível com estado transitório do driver/dispositivo; não identifica a causa-raiz do driver, mas não apresenta mecanismo causal ligado ao NCL.

## Timeline reconstruída

| Horário local | Evidência |
|---|---|
| 18:55:12 | WLAN 8003: rede desconectada pelo driver, antes do NCL-06 |
| 19:20:08 | WLAN 8003: nova desconexão pelo driver, antes do NCL-06 |
| 22:25:33 | commit aprovado do NCL-05 |
| 22:30:35 | checkout/criação da branch `codex/ncl-06-real-storage-validation` |
| 22:30–22:46 | inspeção, testes, scans de armazenamento, benchmarks, fixture controlado, package e documentação |
| 22:46:09 | commit NCL-06 `229ccd3415b4b1079541fc7bdb454a6ca39fdffa` |
| 22:48:00.020 | WLAN 8003: `STM_HELOISA`, “A rede está desconectada pelo driver” |
| 22:48:13 em diante | falhas 8002 alternadas nos dois SSIDs: “Driver desconectado durante a associação” |
| 22:59:57 | Explorer solicitou reinicialização manual do computador |
| 23:00:18–23:01:03 | WLAN AutoConfig parou e voltou durante o reboot |
| 23:01:08 | conexão WLAN 8001 bem-sucedida em `STM_HELOISA` |
| 23:14:00 | a falha 8003 reapareceu depois do reboot |
| 23:38:48 | WLAN Report criado como ação diagnóstica posterior ao incidente |
| 23:49:01 | PnP 1010: rádio da interface `{8AB08AC5-A5BE-4C7C-AEAB-CFE8F62DBB72}` removido do barramento, compatível com desabilitar o adaptador |
| 23:50:19 | segurança WLAN concluída |
| 23:50:21 | conexão WLAN 8001 bem-sucedida em `STM_HELOISA_5G` |

## Ações do NCL-06 no período

Foram reconstruídas pelos registros desta execução, reflog Git, timestamps de arquivos e scripts versionados:

- leitura da especificação, código e documentação;
- `git switch`, `git status`, `git diff`, `git add` e `git commit`;
- `rg`, `Get-Content`, `Get-ChildItem`, `Test-Path`, `Get-Process` e `netstat` para inspeção;
- `npm run lint`, `typecheck`, `test`, `build`, `package:dir` e benchmarks;
- scans read-only de workspace, Downloads, Temp, OneDrive e C:;
- comparação de capacidade via `fs.statfs` e `[System.IO.DriveInfo]::GetDrives()`;
- fixture isolado em `%LOCALAPPDATA%\NCL-06-Controlled\<UUID>`;
- um DELETE allowlisted de arquivo do fixture e remoção da raiz descartável;
- Electron empacotado iniciado com porta de debug somente em loopback;
- encerramento forçado apenas dos PIDs principais do Electron no teste de crash/restart;
- automação CUA apenas para inventariar superfícies disponíveis.

Nenhuma dessas ações tem API para mudar estado de NIC. O crash/restart encerrou somente processos `NEXACT Storage`; não houve `Stop-Process` sobre processo ou serviço de rede.

## Busca no código e comandos

Busca case-insensitive em `src`, `scripts`, `tests`, `package.json` e documentação não encontrou execução de:

- `netsh`;
- `Get/Disable/Enable/Restart/Set-NetAdapter`;
- `Disable/Enable-PnpDevice`, `pnputil` ou Device Manager;
- `powercfg` ou APIs de power state de NIC;
- `Start/Stop/Restart/Set-Service` para WLAN/DHCP/DNS/NLA;
- reset de rede, Winsock ou TCP/IP;
- alteração de DHCP, DNS, firewall ou VPN;
- `reg add/delete` ou `Set-ItemProperty` em chaves de rede/NDIS/WLAN.

O único uso de `node:child_process` em produção está em `src/storage/volumes/windows-volume-provider.ts`. Ele executa PowerShell não interativo com `[System.IO.DriveInfo]::GetDrives()` e `ConvertTo-Json`, somente para inventariar capacidade de volumes fixos/removíveis. Não enumera nem modifica adaptadores de rede.

O scanner usa `opendir`, `realpath` e `lstat`. `lstat` lê metadados; não abre conteúdo, não hidrata arquivo cloud-only e não chama subprocesso, HTTP, socket ou API de rede.

## Logs e limitações forenses

- WLAN-AutoConfig forneceu a sequência completa do incidente e das recuperações;
- System não registrou evento NDIS, Kernel-PnP, serviço ou energia no instante inicial de 22:48;
- não houve instalação/configuração do Realtek registrada no período consultado;
- o histórico PSReadLine disponível teve última gravação em 26/09 e não cobre a execução;
- o log PowerShell Operational não continha script de networking na janela;
- auditoria Security 4688 não continha eventos de criação de processo disponíveis para a janela;
- o ambiente restrito não enumerou o dispositivo via `Get-PnpDevice`/CIM, portanto a versão `2024.10.145.0` informada no incidente não foi revalidada por essa fonte;
- ausência de process auditing, isoladamente, não provaria ausência. A conclusão combina código versionado, comandos registrados, timestamps, logs WLAN/System e recorrência anterior ao NCL-06.

## Avaliação causal

### Hipótese de ação direta do NCL

Rejeitada. Não existe caminho de código ou comando executado que gerencie WLAN, PnP, serviços, energia ou configuração de rede.

### Hipótese de efeito indireto por I/O, CPU, build ou Electron

Não sustentada pelos logs. Carga de disco/CPU e sockets loopback não alteram power state da NIC nem comandam desconexão do driver. Não houve evento de pressão/energia/NDIS correlato. O mesmo padrão ocorreu antes da branch e voltou após reboot quando os processos NCL já haviam terminado.

### Coincidência temporal

Existe proximidade: o evento inicial ocorreu 1 minuto e 51 segundos após o commit NCL-06. Proximidade não fornece mecanismo causal, especialmente diante de recorrências anteriores e repetição após reboot.

## Classificação e severidade

**NO_CAUSAL_LINK_FOUND**

Não há P0 ou P1 atribuível ao NCL. O incidente permanece relevante como observação de estabilidade do adaptador/driver, fora do escopo de controle do módulo Disk.

## Guardrails adicionados

`tests/network-isolation.test.ts` garante que:

- produção e scripts não contenham comandos de administração de adaptador, WLAN, PnP, energia, drivers, serviços de rede, Winsock ou Registry de rede;
- o único subprocesso permitido em `src` continue isolado no provedor read-only de volumes;
- Scanner e filesystem adapter permaneçam metadata-only e sem subprocesso/API de rede.

`tests/windows-volume-provider.test.ts` agora prova que o PowerShell executado contém apenas o inventário `DriveInfo` e rejeita tokens de administração de rede.

O módulo Disk continua sem dependência de rede.

## Testes executados

- teste direcionado: 7 testes aprovados em `network-isolation.test.ts` e `windows-volume-provider.test.ts`;
- gate completo `npm run verify`: lint aprovado, typecheck aprovado, **156 testes aprovados em 10 arquivos** e build aprovado;
- os 152 testes anteriores ao NCL-06A foram preservados.

## Decisão

**NCL-06 MAY RESUME**
