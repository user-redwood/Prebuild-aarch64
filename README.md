# Prebuild-aarch64

Kernel privado para o **POCO X5 Pro 5G** (`redwood`).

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

Em desenvolvimento.

## Código-fonte

O código do kernel fica em [`kernel/`](kernel), importado sem histórico de:

| Item | Valor |
|---|---|
| Origem | https://github.com/joao-lisa/kernel-redwood |
| Branch | `17.0` |
| Commit | `efb394d8974fb00d3bfa6a03c52ce142c537da68` |
| Versão | Linux 5.4.305 (QGKI) — atualizado da origem (5.4.304) com o [OpenELA kernel-lts](https://github.com/openela/kernel-lts) `v5.4.305-openela` |
| Config | `vendor/xiaomi-qgki_defconfig` + `vendor/redwood.config` |

Inclui KernelSU-Next, SUSFS e MemKernel (conforme o commit de origem).

| Componente | Versão |
|---|---|
| KernelSU-Next | `33766` / `v3.4.2` — base legacy + UAPI 7 portada do `dev` (`27f6c02a`) |
| SUSFS | `v2.4.0` — sincronizado com o susfs4ksu de 13/12/2026 (`cfa08c38`) |
| Gerenciador compatível | KernelSU-Next `v3.4.2-411-g27f6c02a` (33766) ou mais novo com UAPI 7 |
| Módulo SUSFS | [BRENE](https://github.com/rrr333nnn333/BRENE) v0.0.78 (aceita SUSFS 2.2.0–2.5.0) |

Personalizações sobre a origem:

- Nome do kernel (`CONFIG_LOCALVERSION`): `-prebuild-aarch64` → `5.4.304-prebuild-aarch64`
- `EXTRAVERSION` do `kernel/Makefile`: removido o `-openela`
- KernelSU-Next em **modo de hook manual** (`CONFIG_KSU_MANUAL_HOOK=y`), com chamadas em `fs/exec.c`, `fs/open.c`, `fs/stat.c`, `fs/read_write.c`, `drivers/input/input.c`, `kernel/reboot.c` e `security/selinux/avc.c` (este só ativo com `CONFIG_AUDIT`)
- Texto do compilador em `/proc/version`: nome real do compilador (ex.: `Neutron clang version 24.0.0git, Neutron LLD 24.0.0`); pode ser trocado com a variável `KBUILD_COMPILER_STRING`

## Build

Requisitos: `make`, `bc`, `bison`, `flex`, `perl`, `python3`, `git`, `cpio`, `curl`, `zstd`; opcionais: `ccache`, `zip`.

Compilador padrão: **Neutron Clang 24** (release `06092026`), baixado automaticamente para `~/toolchains/` na primeira execução. Use `--neutron-tag latest` para a release mais nova, `-t DIR` para outro Clang ou `--system-clang` para o do sistema.

```bash
# Build simples (código do kernel em ./kernel, defconfig *redwood* autodetectado)
./build.sh

# Build limpo com toolchain próprio, ThinLTO, KernelSU e zip AnyKernel3
./build.sh -k ~/kernel_xiaomi_sm7325 -t ~/clang --clean --lto thin --ksu --zip
```

Os artefatos (`Image.gz`, `dtb`, `dtbo.img`, `config`, `build-info.txt`, `SHA256SUMS` e o zip) vão para `prebuilt/prebuild-aarch64-redwood-<versão>-vX/` (ex.: `prebuild-aarch64-redwood-5.4.305-v1.zip`). O número `vX` sobe a cada build e fica salvo no arquivo `BUILD_NUMBER`. Veja todas as opções com `./build.sh --help`.

## GitHub Actions

O workflow [`build-kernel.yml`](.github/workflows/build-kernel.yml) compila o kernel no GitHub:

- **Manual:** aba *Actions* → *Build kernel* → *Run workflow* (opções: LTO, zip, build limpo, URL de toolchain).
- **Release:** ao enviar uma tag `v*` (ex.: `git tag v1 && git push origin v1`), compila e publica o zip numa release.

Os artefatos ficam disponíveis por 30 dias na página da execução. Usa o Neutron Clang por padrão (em cache entre execuções), com opção de usar o clang do Ubuntu; ccache entre execuções.

## Licença

Distribuído sob a **GNU General Public License v2.0** (GPL-2.0), a mesma licença do kernel Linux. Veja o arquivo [LICENSE](LICENSE).

## Aviso

Repositório privado. Use por sua conta e risco: flashear um kernel incompatível pode causar bootloop ou perda de dados. Faça backup antes de instalar.
