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

## Build

Requisitos: `clang`/LLVM (com `ld.lld`), `make`, `bc`, `bison`, `flex`, `perl`, `python3`, `git`, `cpio`; opcionais: `ccache`, `zip`.

```bash
# Build simples (código do kernel em ./kernel, defconfig *redwood* autodetectado)
./build.sh

# Build limpo com toolchain próprio, ThinLTO, KernelSU e zip AnyKernel3
./build.sh -k ~/kernel_xiaomi_sm7325 -t ~/clang --clean --lto thin --ksu --zip
```

Os artefatos (`Image.gz`, `dtb`, `dtbo.img`, `config`, `build-info.txt`, `SHA256SUMS` e o zip) vão para `prebuilt/redwood-<data>/`. Veja todas as opções com `./build.sh --help`.

## Licença

Distribuído sob a **GNU General Public License v2.0** (GPL-2.0), a mesma licença do kernel Linux. Veja o arquivo [LICENSE](LICENSE).

## Aviso

Repositório privado. Use por sua conta e risco: flashear um kernel incompatível pode causar bootloop ou perda de dados. Faça backup antes de instalar.
