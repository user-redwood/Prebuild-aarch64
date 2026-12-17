# Prebuild-aarch64

Kernel custom para o **POCO X5 Pro 5G** (`redwood`).

## Alvo

| Item | Valor |
|---|---|
| Dispositivo | POCO X5 Pro 5G |
| Codinome | `redwood` |
| SoC | Qualcomm Snapdragon 778G (SM7325) |
| Arquitetura | aarch64 (arm64) |
| ROM | LineageOS 24 |
| Android | 17 |

## Status

Versão atual: **v9**, testada no aparelho (LineageOS 24 / Android 17): boot normal, root (KernelSU-Next "Em execução", modo de hook Manual), SUSFS v2.4.0, módulos carregando no boot, touch em 480 Hz, **dados móveis ok**, **NoMount** detectado e **zram em zstd**. Recursos recentes: TTL/hop-limit fixo in-kernel (só TCP/UDP), zram zstd, subsistema NoMount (redirecionamento VFS sem mount), banner Arch e instalador personalizado.

## Código-fonte

O código do kernel fica em [`kernel/`](kernel), importado sem histórico de:

| Item | Valor |
|---|---|
| Origem | https://github.com/joao-lisa/kernel-redwood |
| Branch | `17.0` |
| Commit | `efb394d8974fb00d3bfa6a03c52ce142c537da68` |
| Versão | Linux 5.4.305 (QGKI) — atualizado da origem (5.4.304) com o [OpenELA kernel-lts](https://github.com/openela/kernel-lts) `v5.4.305-openela` |
| Config | `vendor/xiaomi-qgki_defconfig` + `vendor/redwood.config` |

Inclui KernelSU-Next e SUSFS. O driver MemKernel, que vinha do commit de origem, foi removido por segurança (acesso irrestrito à memória de processos).

| Componente | Versão |
|---|---|
| KernelSU-Next | `33766` / `v3.4.2` — base legacy + UAPI 7 portada do `dev` (`27f6c02a`) |
| SUSFS | `v2.4.0` — sincronizado com o susfs4ksu de 13/12/2026 (`cfa08c38`) |
| Gerenciador compatível | KernelSU-Next `v3.4.2-411-g27f6c02a` (33766) ou mais novo com UAPI 7 |
| Módulo SUSFS | [BRENE](https://github.com/rrr333nnn333/BRENE) v0.0.78 (aceita SUSFS 2.2.0–2.5.0) |

Personalizações sobre a origem:

- Nome do kernel (`CONFIG_LOCALVERSION`): `-prebuild-aarch64` → `5.4.305-prebuild-aarch64`
- `EXTRAVERSION` do `kernel/Makefile`: removido o `-openela`
- KernelSU-Next em **modo de hook manual** (`CONFIG_KSU_MANUAL_HOOK=y`), com chamadas em `fs/exec.c`, `fs/open.c`, `fs/stat.c` (`vfs_statx` e `newfstat`/`fstat64`, necessário para o `init` ler o rc do KernelSU e os módulos carregarem no boot), `fs/read_write.c`, `drivers/input/input.c`, `kernel/reboot.c` e `security/selinux/avc.c` (este só ativo com `CONFIG_AUDIT`)
- Texto do compilador em `/proc/version`: nome real do compilador (ex.: `Neutron clang version 24.0.0git, Neutron LLD 24.0.0`); pode ser trocado com a variável `KBUILD_COMPILER_STRING`

## Desempenho e ajustes

| Área | Mudança |
|---|---|
| Compilação | `-O3`, **ThinLTO** (`CONFIG_LTO_CLANG`/`CONFIG_THINLTO`), instruções do Cortex-A55 com agendamento para Cortex-A78 (`-mcpu=cortex-a55 -mtune=cortex-a78`) |
| CPU | Governor padrão `schedutil` (antes `performance`) |
| Depuração | Desligados `DEBUG_PREEMPT`, `DEBUG_LIST`, `BUG_ON_DATA_CORRUPTION` e `DEBUG_BUGVERBOSE` |
| Rede | Fila **CAKE** como padrão em todas as interfaces (`CONFIG_DEFAULT_CAKE`); TCP BBR |
| Rede (TTL) | **TTL/hop-limit fixo** (`nf_ttl_fix`): hook netfilter in-kernel que força TTL=65 (IPv4) e hop-limit=65 (IPv6) na saída, para mascarar tethering. Controle em `/sys/module/nf_ttl_fix/parameters/ttl_value` (0 = desliga) |
| zram | LZ4 por padrão; aceita dicionário LZ4 via `algorithm_params` (`dict=`), com log ao carregar |
| Touch | Goodix GT9916R (`goodix_berlin_driver`) fixo em **480 Hz**, reaplicado após inicialização, resume e reset; `switch_report_rate` com `0` volta a 240 Hz até reiniciar |
| KernelSU-Next | Log `handle_setresuid` (a cada app aberto) só com `CONFIG_KSU_DEBUG` |
| SUSFS | Log desligado (`CONFIG_KSU_SUSFS_ENABLE_LOG` off) |

Correções na árvore de origem:

- `mm/slub.c`, `drivers/usb/dwc3/debugfs.c` e `include/linux/compiler-clang.h`: erros que só apareciam com opções de depuração (`SLUB_DEBUG`, `DEBUG_FS`, `KASAN`)
- `goodix_berlin_driver`: trava `cmd_lock` inicializada antes da thread que já envia comandos ao chip

### Conferir no aparelho (Termux com `su`)

```sh
cat $(find /sys -name switch_report_rate | head -1)          # touch report rate: 480HZ
cat /sys/devices/system/cpu/cpufreq/policy*/scaling_governor  # schedutil
cat /proc/sys/net/core/default_qdisc                          # cake
dmesg | grep -E "stat init.rc|append done|on_boot_completed"  # rc do KernelSU aplicado no boot
```

## Histórico

### Série atual (contagem reiniciada em v1)

| Versão | Mudanças |
|---|---|
| v1 | Build do zero com a contagem reiniciada; **TTL/hop-limit fixo** in-kernel; banner Arch ao lado das infos; KernelSU-Next + SUSFS |
| v2 | Instalador oculta os caminhos `/dev/block/by-name/*` e mostra rótulos por partição |
| v3 / v4 | Ajuste do texto do instalador (`» Prebuild: flash boot/dtbo/vendor boot`) |
| v5 / v6 | Ajustes de identidade; nome do instalador e `CONFIG_LOCALVERSION` mantidos como `prebuild-aarch64` |
| v7 | zram passa a usar **zstd** por padrão (mais RAM efetiva) |
| v8 | **Corrige dados móveis**: TTL fixo só em TCP/UDP, sem tocar em ICMP/ICMPv6/NDP |
| v9 | Integra o **NoMount** (subsistema de redirecionamento VFS sem mount) |

### Série inicial (`prebuild-aarch64`)

| Versão | Mudanças |
|---|---|
| v1 / v2 | Nome `prebuild-aarch64-redwood-<versão>-vX`; v2 é o primeiro build pelo GitHub Actions |
| v3 | Hook `newfstat` (módulos no boot normal), ThinLTO, depuração desligada, `schedutil`, log do SUSFS desligado |
| v4 | Touch Goodix em 480 Hz |
| v5 | `-mtune=cortex-a78`, log `handle_setresuid` silenciado, cache do ThinLTO |
| v6 / v7 | Mesmo código do v5, compilados pelo GitHub Actions (teste do cache); MemKernel removido |

## Build

Requisitos: `make`, `bc`, `bison`, `flex`, `perl`, `python3`, `git`, `cpio`, `curl`, `zstd`; opcionais: `ccache`, `zip`.

Compilador padrão: **Neutron Clang 24** (release `06092026`), baixado automaticamente para `~/toolchains/` na primeira execução. Use `--neutron-tag latest` para a release mais nova, `-t DIR` para outro Clang ou `--system-clang` para o do sistema.

```bash
# Build simples (código do kernel em ./kernel, defconfig *redwood* autodetectado)
./build.sh

# Build limpo com toolchain próprio, ThinLTO, KernelSU e zip AnyKernel3
./build.sh -k ~/kernel_xiaomi_sm7325 -t ~/clang --clean --lto thin --ksu --zip
```

Os artefatos (`Image.gz`, `dtb`, `dtbo.img`, `config`, `build-info.txt`, `SHA256SUMS` e o zip) vão para `prebuilt/prebuild-aarch64-redwood-<versão>-vX/` (ex.: `prebuild-aarch64-redwood-5.4.305-v5.zip`). O número `vX` sobe a cada build e fica salvo no arquivo `BUILD_NUMBER`. Veja todas as opções com `./build.sh --help`.

## GitHub Actions

O workflow [`build-kernel.yml`](.github/workflows/build-kernel.yml) compila o kernel no GitHub:

- **Manual:** aba *Actions* → *Build kernel* → *Run workflow* (opções: LTO, zip, build limpo, URL de toolchain).
- **Release:** ao enviar uma tag `v*` (ex.: `git tag v1 && git push origin v1`), compila e publica o zip numa release.

Os artefatos ficam disponíveis por 30 dias na página da execução. Usa o Neutron Clang por padrão (em cache entre execuções), com opção de usar o clang do Ubuntu.

Cache de compilação: o **ccache** e o **cache do ThinLTO** (`KBUILD_THINLTO_CACHE`) são salvos entre execuções. Build sem cache: ~31 min; com cache e pouco código alterado: ~1,5 min (job inteiro ~5 min). Marque *Build limpo* para ignorar o cache.

Cada execução faz commit do novo `BUILD_NUMBER` no branch (`build: vX [skip ci]`), então o número da versão segue em sequência.

## Licença

Distribuído sob a **GNU General Public License v2.0** (GPL-2.0), a mesma licença do kernel Linux. Veja o arquivo [LICENSE](LICENSE).

## Aviso

Projeto pessoal, de uso próprio. Use por sua conta e risco: flashear um kernel incompatível pode causar bootloop ou perda de dados. Faça backup antes de instalar.
