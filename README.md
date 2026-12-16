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
| Versão | Linux 5.4.304 (QGKI) |
| Config | `vendor/xiaomi-qgki_defconfig` + `vendor/redwood.config` |

Inclui KernelSU-Next, SUSFS e MemKernel (conforme o commit de origem).

Personalizações sobre a origem:

- Nome do kernel (`CONFIG_LOCALVERSION`): `-prebuild-aarch64-v1` → `5.4.304-prebuild-aarch64-v1`
- `EXTRAVERSION` do `kernel/Makefile`: removido o `-openela`
- Texto do compilador em `/proc/version`: `Prebuild Clang` (variável `KBUILD_COMPILER_STRING`, padrão no `build.sh`)

## Build

Requisitos: `clang`/LLVM (com `ld.lld`), `make`, `bc`, `bison`, `flex`, `perl`, `python3`, `git`, `cpio`; opcionais: `ccache`, `zip`.

```bash
# Build simples (código do kernel em ./kernel, defconfig *redwood* autodetectado)
./build.sh

# Build limpo com toolchain próprio, ThinLTO, KernelSU e zip AnyKernel3
./build.sh -k ~/kernel_xiaomi_sm7325 -t ~/clang --clean --lto thin --ksu --zip
```

Os artefatos (`Image.gz`, `dtb`, `dtbo.img`, `config`, `build-info.txt`, `SHA256SUMS` e o zip) vão para `prebuilt/redwood-<data>/`. Veja todas as opções com `./build.sh --help`.

## GitHub Actions

O workflow [`build-kernel.yml`](.github/workflows/build-kernel.yml) compila o kernel no GitHub:

- **Manual:** aba *Actions* → *Build kernel* → *Run workflow* (opções: LTO, zip, build limpo, URL de toolchain).
- **Release:** ao enviar uma tag `v*` (ex.: `git tag v1 && git push origin v1`), compila e publica o zip numa release.

Os artefatos ficam disponíveis por 30 dias na página da execução. Usa o clang do Ubuntu 24.04 (18.x) por padrão, com ccache entre execuções.

## Licença

Distribuído sob a **GNU General Public License v2.0** (GPL-2.0), a mesma licença do kernel Linux. Veja o arquivo [LICENSE](LICENSE).

## Aviso

Repositório privado. Use por sua conta e risco: flashear um kernel incompatível pode causar bootloop ou perda de dados. Faça backup antes de instalar.
