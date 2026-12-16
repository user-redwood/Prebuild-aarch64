#!/usr/bin/env bash
#
# build.sh - Script de build do kernel para POCO X5 Pro 5G (redwood)
# Alvo: LineageOS 24 / Android 17 - aarch64 (SM7325)
#
# SPDX-License-Identifier: GPL-2.0
#
set -Eeuo pipefail

# ---------------------------------------------------------------------------
# Configuração padrão (pode ser sobrescrita por variáveis de ambiente ou flags)
# ---------------------------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

DEVICE="${DEVICE:-redwood}"
KERNEL_DIR="${KERNEL_DIR:-$SCRIPT_DIR/kernel}"
OUT_DIR="${OUT_DIR:-}"                       # padrão: $KERNEL_DIR/out
DEFCONFIG="${DEFCONFIG:-}"                   # vazio = autodetectar
CONFIG_FRAGMENTS="${CONFIG_FRAGMENTS:-}"     # ex.: "vendor/debugfs.config vendor/redwood.config"
JOBS="${JOBS:-$(nproc --all)}"
CLANG_DIR="${CLANG_DIR:-}"                   # vazio = usar clang do sistema
KBUILD_BUILD_USER="${KBUILD_BUILD_USER:-redwood}"
KBUILD_BUILD_HOST="${KBUILD_BUILD_HOST:-prebuild}"
KBUILD_COMPILER_STRING="${KBUILD_COMPILER_STRING:-Prebuild Clang}"  # texto do compilador em /proc/version
ANYKERNEL_REPO="${ANYKERNEL_REPO:-https://github.com/osm0sis/AnyKernel3}"
ANYKERNEL_BRANCH="${ANYKERNEL_BRANCH:-master}"
KSU_SETUP_URL="${KSU_SETUP_URL:-https://raw.githubusercontent.com/tiann/KernelSU/main/kernel/setup.sh}"
DIST_DIR="${DIST_DIR:-$SCRIPT_DIR/prebuilt}"

CLEAN=0
USE_CCACHE=1
LTO=""            # none | thin | full (vazio = manter defconfig)
WITH_KSU=0
MAKE_ZIP=0
MENUCONFIG=0
SAVE_DEFCONFIG=0
VERBOSE=0

# ---------------------------------------------------------------------------
# Saída
# ---------------------------------------------------------------------------
if [[ -t 1 ]]; then
    C_RED=$'\e[31m'; C_GRN=$'\e[32m'; C_YLW=$'\e[33m'; C_BLU=$'\e[34m'; C_RST=$'\e[0m'
else
    C_RED=""; C_GRN=""; C_YLW=""; C_BLU=""; C_RST=""
fi
info() { printf '%s==>%s %s\n' "$C_BLU" "$C_RST" "$*"; }
ok()   { printf '%s[OK]%s %s\n' "$C_GRN" "$C_RST" "$*"; }
warn() { printf '%s[AVISO]%s %s\n' "$C_YLW" "$C_RST" "$*" >&2; }
die()  { printf '%s[ERRO]%s %s\n' "$C_RED" "$C_RST" "$*" >&2; exit 1; }

trap 'die "Falha na linha $LINENO: $BASH_COMMAND"' ERR

usage() {
    cat <<EOF
Uso: $(basename "$0") [opções]

Opções:
  -k, --kernel-dir DIR    Diretório do código-fonte do kernel (padrão: ./kernel)
  -o, --out-dir DIR       Diretório de saída do build (padrão: KERNEL_DIR/out)
  -d, --defconfig NOME    Defconfig a usar (padrão: autodetectar *${DEVICE}*)
  -f, --fragment ARQ      Fragmento de config extra (pode repetir)
  -j, --jobs N            Jobs paralelos (padrão: $JOBS)
  -t, --toolchain DIR     Diretório do Clang (contendo bin/clang)
  -c, --clean             Apaga o diretório de saída antes de compilar
      --lto MODO          Força LTO: none | thin | full
      --ksu               Integra KernelSU antes de compilar
      --zip               Gera zip flashável com AnyKernel3
      --menuconfig        Abre o menuconfig antes de compilar
      --savedefconfig     Salva o defconfig resultante em out/defconfig
      --no-ccache         Desativa o ccache
  -v, --verbose           Saída detalhada do make (V=1)
  -h, --help              Mostra esta ajuda

Variáveis de ambiente equivalentes: KERNEL_DIR, OUT_DIR, DEFCONFIG,
CONFIG_FRAGMENTS, JOBS, CLANG_DIR, DIST_DIR, KBUILD_BUILD_USER, KBUILD_BUILD_HOST,
KBUILD_COMPILER_STRING.

Exemplos:
  $(basename "$0") -k ~/kernel_xiaomi_sm7325 --clean --zip
  $(basename "$0") -t ~/clang -d vendor/redwood_defconfig --lto thin --ksu --zip
EOF
}

# ---------------------------------------------------------------------------
# Argumentos
# ---------------------------------------------------------------------------
while [[ $# -gt 0 ]]; do
    case "$1" in
        -k|--kernel-dir)   KERNEL_DIR="$2"; shift 2 ;;
        -o|--out-dir)      OUT_DIR="$2"; shift 2 ;;
        -d|--defconfig)    DEFCONFIG="$2"; shift 2 ;;
        -f|--fragment)     CONFIG_FRAGMENTS="$CONFIG_FRAGMENTS $2"; shift 2 ;;
        -j|--jobs)         JOBS="$2"; shift 2 ;;
        -t|--toolchain)    CLANG_DIR="$2"; shift 2 ;;
        -c|--clean)        CLEAN=1; shift ;;
        --lto)             LTO="$2"; shift 2 ;;
        --ksu)             WITH_KSU=1; shift ;;
        --zip)             MAKE_ZIP=1; shift ;;
        --menuconfig)      MENUCONFIG=1; shift ;;
        --savedefconfig)   SAVE_DEFCONFIG=1; shift ;;
        --no-ccache)       USE_CCACHE=0; shift ;;
        -v|--verbose)      VERBOSE=1; shift ;;
        -h|--help)         usage; exit 0 ;;
        *)                 usage >&2; die "Opção desconhecida: $1" ;;
    esac
done

case "$LTO" in ""|none|thin|full) ;; *) die "--lto deve ser none, thin ou full" ;; esac
[[ "$JOBS" =~ ^[0-9]+$ ]] || die "--jobs deve ser um número"

KERNEL_DIR="$(cd "$KERNEL_DIR" 2>/dev/null && pwd)" \
    || die "Diretório do kernel não encontrado. Use -k/--kernel-dir."
[[ -f "$KERNEL_DIR/Makefile" && -d "$KERNEL_DIR/arch/arm64" ]] \
    || die "$KERNEL_DIR não parece ser um código-fonte de kernel arm64."
OUT_DIR="${OUT_DIR:-$KERNEL_DIR/out}"
mkdir -p "$OUT_DIR"
OUT_DIR="$(cd "$OUT_DIR" && pwd)"

LOG_FILE="$OUT_DIR/build-$(date +%Y%m%d-%H%M%S).log"

# ---------------------------------------------------------------------------
# Toolchain
# ---------------------------------------------------------------------------
setup_toolchain() {
    if [[ -n "$CLANG_DIR" ]]; then
        [[ -x "$CLANG_DIR/bin/clang" ]] || die "clang não encontrado em $CLANG_DIR/bin"
        export PATH="$CLANG_DIR/bin:$PATH"
    fi

    local deps=(clang ld.lld llvm-ar llvm-nm llvm-objcopy llvm-objdump llvm-strip
                make bc bison flex perl python3 git cpio)
    local missing=()
    for d in "${deps[@]}"; do command -v "$d" >/dev/null 2>&1 || missing+=("$d"); done
    [[ ${#missing[@]} -eq 0 ]] || die "Dependências ausentes: ${missing[*]}"
    if (( MAKE_ZIP )) && ! command -v zip >/dev/null 2>&1; then die "Dependência ausente: zip"; fi

    MAKE_ARGS=(
        -C "$KERNEL_DIR"
        O="$OUT_DIR"
        ARCH=arm64
        LLVM=1
        LLVM_IAS=1
        CC=clang
        CROSS_COMPILE=aarch64-linux-gnu-
        CROSS_COMPILE_ARM32=arm-linux-gnueabi-
        CROSS_COMPILE_COMPAT=arm-linux-gnueabi-
        CLANG_TRIPLE=aarch64-linux-gnu-
        -j"$JOBS"
    )

    if (( USE_CCACHE )) && command -v ccache >/dev/null 2>&1; then
        export CCACHE_DIR="${CCACHE_DIR:-$HOME/.ccache}"
        ccache -M "${CCACHE_SIZE:-20G}" >/dev/null
        MAKE_ARGS+=(CC="ccache clang")
        info "ccache ativado ($CCACHE_DIR)"
    elif (( USE_CCACHE )); then
        warn "ccache não instalado; seguindo sem ele."
    fi

    if (( VERBOSE )); then MAKE_ARGS+=(V=1); fi

    export KBUILD_BUILD_USER KBUILD_BUILD_HOST KBUILD_COMPILER_STRING
    info "Clang: $(clang --version | head -n1)"
}

kmake() { make "${MAKE_ARGS[@]}" "$@"; }

# ---------------------------------------------------------------------------
# Defconfig
# ---------------------------------------------------------------------------
detect_defconfig() {
    [[ -n "$DEFCONFIG" ]] && return
    local cfgdir="$KERNEL_DIR/arch/arm64/configs"
    local found
    mapfile -t found < <(cd "$cfgdir" && find . -name "*${DEVICE}*defconfig" | sed 's|^\./||' | sort)
    case ${#found[@]} in
        0)
            # Árvores Xiaomi QGKI: defconfig base + fragmento do aparelho
            if [[ -f "$cfgdir/vendor/xiaomi-qgki_defconfig" && -f "$cfgdir/vendor/$DEVICE.config" ]]; then
                DEFCONFIG="vendor/xiaomi-qgki_defconfig"
                [[ " $CONFIG_FRAGMENTS " == *" vendor/$DEVICE.config "* ]] \
                    || CONFIG_FRAGMENTS="vendor/$DEVICE.config $CONFIG_FRAGMENTS"
                info "Fragmento do aparelho: vendor/$DEVICE.config"
            else
                die "Nenhum defconfig com '$DEVICE' em $cfgdir. Use -d/--defconfig."
            fi
            ;;
        1) DEFCONFIG="${found[0]}" ;;
        *) die "Vários defconfigs encontrados, escolha com -d: ${found[*]}" ;;
    esac
    info "Defconfig detectado: $DEFCONFIG"
}

configure() {
    detect_defconfig
    # shellcheck disable=SC2086
    kmake "$DEFCONFIG" $CONFIG_FRAGMENTS

    local cfg=("$KERNEL_DIR/scripts/config" --file "$OUT_DIR/.config")
    case "$LTO" in
        none) "${cfg[@]}" -d LTO_CLANG -d LTO_CLANG_THIN -d LTO_CLANG_FULL -e LTO_NONE ;;
        thin) "${cfg[@]}" -e LTO_CLANG -e LTO_CLANG_THIN -d LTO_CLANG_FULL -d LTO_NONE ;;
        full) "${cfg[@]}" -e LTO_CLANG -e LTO_CLANG_FULL -d LTO_CLANG_THIN -d LTO_NONE ;;
    esac
    if [[ -n "$LTO" ]]; then info "LTO: $LTO"; fi

    if (( MENUCONFIG )); then kmake menuconfig; fi
    kmake olddefconfig

    if (( SAVE_DEFCONFIG )); then
        kmake savedefconfig
        ok "defconfig salvo em $OUT_DIR/defconfig"
    fi
}

# ---------------------------------------------------------------------------
# KernelSU
# ---------------------------------------------------------------------------
setup_ksu() {
    (( WITH_KSU )) || return 0
    if [[ -d "$KERNEL_DIR/KernelSU" ]]; then
        info "KernelSU já presente; pulando integração."
    else
        info "Integrando KernelSU..."
        (cd "$KERNEL_DIR" && curl -fsSL "$KSU_SETUP_URL" | bash -)
    fi
    "$KERNEL_DIR/scripts/config" --file "$OUT_DIR/.config" -e KSU 2>/dev/null || true
}

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
build() {
    info "Compilando com $JOBS jobs (log: $LOG_FILE)"
    local start=$SECONDS
    kmake Image.gz dtbs 2>&1 | tee -a "$LOG_FILE"
    # dtbo.img só existe em árvores que definem esse alvo
    if kmake -n dtbo.img >/dev/null 2>&1; then
        kmake dtbo.img 2>&1 | tee -a "$LOG_FILE"
    fi
    if grep -q '^CONFIG_MODULES=y' "$OUT_DIR/.config"; then
        kmake modules 2>&1 | tee -a "$LOG_FILE"
    fi
    local t=$((SECONDS - start))
    ok "Build concluído em $((t / 60))m $((t % 60))s"
}

# ---------------------------------------------------------------------------
# Artefatos
# ---------------------------------------------------------------------------
collect() {
    local boot="$OUT_DIR/arch/arm64/boot"
    [[ -f "$boot/Image.gz" || -f "$boot/Image" ]] || die "Imagem do kernel não gerada."

    local ver stamp
    ver="$(kmake -s kernelrelease 2>/dev/null || echo unknown)"
    stamp="$(date +%Y%m%d-%H%M)"
    ARTIFACT_DIR="$DIST_DIR/$DEVICE-$stamp"
    mkdir -p "$ARTIFACT_DIR"

    local f
    for f in Image Image.gz dtbo.img; do
        if [[ -f "$boot/$f" ]]; then cp "$boot/$f" "$ARTIFACT_DIR/"; fi
    done

    local dtbs
    mapfile -t dtbs < <(find "$boot/dts" -name '*.dtb' 2>/dev/null | sort)
    if [[ ${#dtbs[@]} -gt 0 ]]; then
        cat "${dtbs[@]}" > "$ARTIFACT_DIR/dtb"
    fi

    if grep -q '^CONFIG_MODULES=y' "$OUT_DIR/.config"; then
        kmake INSTALL_MOD_PATH="$ARTIFACT_DIR/modules" INSTALL_MOD_STRIP=1 modules_install >/dev/null
    fi

    cp "$OUT_DIR/.config" "$ARTIFACT_DIR/config"
    {
        echo "device=$DEVICE"
        echo "kernelrelease=$ver"
        echo "defconfig=$DEFCONFIG"
        echo "lto=${LTO:-defconfig}"
        echo "kernelsu=$WITH_KSU"
        echo "compiler=$(clang --version | head -n1)"
        echo "commit=$(git -C "$KERNEL_DIR" rev-parse --short HEAD 2>/dev/null || echo n/a)"
        echo "date=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    } > "$ARTIFACT_DIR/build-info.txt"
    (cd "$ARTIFACT_DIR" && find . -maxdepth 1 -type f ! -name SHA256SUMS -printf '%P\n' \
        | sort | xargs sha256sum > SHA256SUMS)

    ok "Artefatos em $ARTIFACT_DIR"
}

package_zip() {
    (( MAKE_ZIP )) || return 0
    local ak="$OUT_DIR/AnyKernel3"
    if [[ ! -d "$ak/.git" ]]; then
        info "Clonando AnyKernel3..."
        git clone -q --depth 1 -b "$ANYKERNEL_BRANCH" "$ANYKERNEL_REPO" "$ak"
    fi
    git -C "$ak" clean -fdxq
    git -C "$ak" checkout -q -- .

    sed -i \
        -e "s/^kernel.string=.*/kernel.string=Prebuild kernel for $DEVICE/" \
        -e "s/^do.devicecheck=.*/do.devicecheck=1/" \
        -e "s/^device.name1=.*/device.name1=$DEVICE/" \
        -e 's/^device\.name\([2-5]\)=.*/device.name\1=/' \
        "$ak/anykernel.sh"

    for f in Image.gz Image dtb dtbo.img; do
        if [[ -f "$ARTIFACT_DIR/$f" ]]; then cp "$ARTIFACT_DIR/$f" "$ak/"; fi
    done
    # Usa só uma imagem do kernel (prefere Image.gz)
    if [[ -f "$ak/Image.gz" ]]; then rm -f "$ak/Image"; fi

    local zipname="$DEVICE-$(basename "$ARTIFACT_DIR" | cut -d- -f2-).zip"
    (cd "$ak" && zip -qr9 "$ARTIFACT_DIR/$zipname" . -x '.git*' 'README.md' '*placeholder')
    ok "Zip flashável: $ARTIFACT_DIR/$zipname"
    warn "Revise as variáveis de partição em AnyKernel3/anykernel.sh (BLOCK, IS_SLOT_DEVICE etc.) antes de flashear."
}

# ---------------------------------------------------------------------------
# Execução
# ---------------------------------------------------------------------------
main() {
    info "Dispositivo: $DEVICE | Kernel: $KERNEL_DIR | Saída: $OUT_DIR"
    setup_toolchain

    if (( CLEAN )); then
        info "Limpando $OUT_DIR"
        find "$OUT_DIR" -mindepth 1 -delete
        LOG_FILE="$OUT_DIR/build-$(date +%Y%m%d-%H%M%S).log"
    fi
    : > "$LOG_FILE"

    configure
    setup_ksu
    if (( WITH_KSU )); then kmake olddefconfig; fi
    build
    collect
    package_zip
    ok "Pronto."
}

main
