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
CLANG_DIR="${CLANG_DIR:-}"                   # vazio = usar TOOLCHAIN
TOOLCHAIN="${TOOLCHAIN:-neutron}"            # neutron | system
NEUTRON_TAG="${NEUTRON_TAG:-06092026}"       # release do Neutron Clang (fixa = builds reproduzíveis)
NEUTRON_URL="${NEUTRON_URL:-https://github.com/Neutron-Toolchains/clang-build-catalogue/releases/download}"
TOOLCHAINS_DIR="${TOOLCHAINS_DIR:-$HOME/toolchains}"
KBUILD_BUILD_USER="${KBUILD_BUILD_USER:-whyGOTAO}"
KBUILD_BUILD_HOST="${KBUILD_BUILD_HOST:-aarch64}"
KBUILD_COMPILER_STRING="${KBUILD_COMPILER_STRING:-}"  # vazio = nome real do compilador em /proc/version
KERNEL_STRING="${KERNEL_STRING:-KernelSU-Next + SUSFS  |  POCO X5 Pro 5G (redwood)}"
ANYKERNEL_REPO="${ANYKERNEL_REPO:-https://github.com/osm0sis/AnyKernel3}"
ANYKERNEL_BRANCH="${ANYKERNEL_BRANCH:-master}"
KSU_SETUP_URL="${KSU_SETUP_URL:-https://raw.githubusercontent.com/tiann/KernelSU/main/kernel/setup.sh}"
DIST_DIR="${DIST_DIR:-$SCRIPT_DIR/prebuilt}"
BUILD_NUMBER_FILE="${BUILD_NUMBER_FILE:-$SCRIPT_DIR/BUILD_NUMBER}"  # último vX gerado
BUILD_NUM="${BUILD_NUM:-}"                    # força o número (ex.: 7 → v7)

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
  -t, --toolchain DIR     Diretório de um Clang próprio (contendo bin/clang)
      --neutron-tag TAG   Release do Neutron Clang (padrão: $NEUTRON_TAG; "latest" = mais nova)
      --system-clang      Usa o clang instalado no sistema em vez do Neutron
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
CONFIG_FRAGMENTS, JOBS, CLANG_DIR, TOOLCHAIN, NEUTRON_TAG, TOOLCHAINS_DIR, DIST_DIR, KBUILD_BUILD_USER, KBUILD_BUILD_HOST,
KBUILD_COMPILER_STRING, BUILD_NUM (força o vX), BUILD_NUMBER_FILE.

Nome do zip: prebuild-aarch64-<aparelho>-<versão do kernel>-vX.zip; o X sobe a cada
build e fica salvo em BUILD_NUMBER.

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
        --neutron-tag)     NEUTRON_TAG="$2"; shift 2 ;;
        --system-clang)    TOOLCHAIN=system; shift ;;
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
# Baixa (uma vez) o Neutron Clang para $TOOLCHAINS_DIR e define CLANG_DIR
fetch_neutron() {
    if [[ "$NEUTRON_TAG" == latest ]]; then
        NEUTRON_TAG="$(curl -fsSL https://raw.githubusercontent.com/Neutron-Toolchains/clang-build-catalogue/main/latest.txt \
            | grep -oE '^[0-9]{8}$' | head -n1)" || true
        [[ -n "$NEUTRON_TAG" ]] || die "Não consegui descobrir a release mais nova do Neutron Clang"
    fi
    local dir="$TOOLCHAINS_DIR/neutron-clang-$NEUTRON_TAG"
    if [[ ! -x "$dir/bin/clang" ]]; then
        command -v curl >/dev/null 2>&1 || die "Dependência ausente: curl"
        command -v zstd >/dev/null 2>&1 || die "Dependência ausente: zstd"
        info "Baixando Neutron Clang $NEUTRON_TAG..."
        local tmp="$dir.tmp"
        rm -rf "$tmp" && mkdir -p "$tmp"
        curl -fSL --retry 3 -o "$tmp/clang.tar.zst" \
            "$NEUTRON_URL/$NEUTRON_TAG/neutron-clang-$NEUTRON_TAG.tar.zst"
        tar --zstd -xf "$tmp/clang.tar.zst" -C "$tmp"
        rm -f "$tmp/clang.tar.zst"
        [[ -x "$tmp/bin/clang" ]] || die "Pacote do Neutron Clang sem bin/clang"
        rm -rf "$dir" && mv "$tmp" "$dir"
    fi
    CLANG_DIR="$dir"
}

setup_toolchain() {
    if [[ -z "$CLANG_DIR" ]]; then
        case "$TOOLCHAIN" in
            neutron) fetch_neutron ;;
            system)  ;;
            *) die "TOOLCHAIN deve ser neutron ou system" ;;
        esac
    fi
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
# Verificação de símbolos (KernelSU-Next / SUSFS)
# ---------------------------------------------------------------------------
verify_symbols() {
    local map="$OUT_DIR/System.map" missing=() sym
    [[ -f "$map" ]] || die "System.map não encontrado"
    local syms=()
    if grep -q '^CONFIG_KSU=y' "$OUT_DIR/.config"; then
        syms+=(ksu_handle_setresuid ksu_handle_faccessat ksu_get_uid_policy_snapshot ksu_is_fastbootd_requested)
    fi
    if grep -q '^CONFIG_KSU_SUSFS=y' "$OUT_DIR/.config"; then
        syms+=(susfs_init susfs_add_sus_path susfs_set_uname susfs_start_sdcard_monitor_fn)
    fi
    for sym in "${syms[@]}"; do
        grep -qE " [A-Za-z] ${sym}(\.llvm\.[0-9]+)?$" "$map" || missing+=("$sym")
    done
    if [[ ${#missing[@]} -gt 0 ]]; then
        # Com LTO o compilador pode embutir (inline) funções pequenas: o código
        # existe, mas o símbolo some do System.map. Nesse caso confere pelo
        # conteúdo do vmlinux em vez de falhar.
        if grep -q '^CONFIG_LTO_CLANG=y' "$OUT_DIR/.config"; then
            warn "Símbolos embutidos pelo LTO (sem entrada própria): ${missing[*]}"
        else
            die "Símbolos ausentes no kernel: ${missing[*]}"
        fi
    fi
    local vmlinux="$OUT_DIR/vmlinux" mark
    if [[ -f "$vmlinux" ]]; then
        local marks=()
        grep -q '^CONFIG_KSU=y' "$OUT_DIR/.config" && marks+=("welcome to KernelSU version")
        for mark in "${marks[@]}"; do
            grep -aq "$mark" "$vmlinux" || die "Marca ausente no vmlinux: $mark"
        done
    fi
    [[ ${#syms[@]} -eq 0 ]] || ok "KernelSU-Next/SUSFS presentes ($(( ${#syms[@]} - ${#missing[@]} )) símbolos + marcas)"
}

# ---------------------------------------------------------------------------
# Artefatos
# ---------------------------------------------------------------------------
collect() {
    local boot="$OUT_DIR/arch/arm64/boot"
    [[ -f "$boot/Image.gz" || -f "$boot/Image" ]] || die "Imagem do kernel não gerada."

    local ver kver last
    ver="$(kmake -s kernelrelease 2>/dev/null || echo unknown)"
    kver="$(kmake -s kernelversion 2>/dev/null || echo unknown)"
    if [[ -z "$BUILD_NUM" ]]; then
        last="$(tr -dc '0-9' < "$BUILD_NUMBER_FILE" 2>/dev/null || true)"
        BUILD_NUM=$(( ${last:-0} + 1 ))
    fi
    BUILD_NAME="prebuild-aarch64-$DEVICE-$kver-v$BUILD_NUM"
    ARTIFACT_DIR="$DIST_DIR/$BUILD_NAME"
    rm -rf "$ARTIFACT_DIR"
    mkdir -p "$ARTIFACT_DIR"

    local f
    for f in Image Image.gz; do
        if [[ -f "$boot/$f" ]]; then cp "$boot/$f" "$ARTIFACT_DIR/"; fi
    done

    # dtb: o dtb base do SoC (yupik = SM7325); senão concatena todos
    local qcom="$boot/dts/vendor/qcom"
    if [[ -f "$qcom/yupik.dtb" ]]; then
        cp "$qcom/yupik.dtb" "$ARTIFACT_DIR/dtb"
    else
        local dtbs
        mapfile -t dtbs < <(find "$boot/dts" -name '*.dtb' 2>/dev/null | sort)
        if [[ ${#dtbs[@]} -gt 0 ]]; then
            warn "yupik.dtb não encontrado; concatenando ${#dtbs[@]} dtb(s)"
            cat "${dtbs[@]}" > "$ARTIFACT_DIR/dtb"
        fi
    fi

    # dtbo.img: gerado pelos dtbs ou criado a partir do overlay do aparelho
    local dtbo=""
    for f in "$boot/dtbo.img" "$qcom/dtbo.img"; do
        if [[ -f "$f" ]]; then dtbo="$f"; break; fi
    done
    if [[ -z "$dtbo" && -f "$qcom/$DEVICE-sm7325-overlay.dtbo" ]]; then
        info "Criando dtbo.img com scripts/mkdtboimg.py"
        python3 "$KERNEL_DIR/scripts/mkdtboimg.py" create "$qcom/dtbo.img" \
            --page_size=4096 "$qcom/$DEVICE-sm7325-overlay.dtbo"
        dtbo="$qcom/dtbo.img"
    fi
    if [[ -n "$dtbo" ]]; then cp "$dtbo" "$ARTIFACT_DIR/dtbo.img"; fi

    if grep -q '^CONFIG_MODULES=y' "$OUT_DIR/.config"; then
        kmake INSTALL_MOD_PATH="$ARTIFACT_DIR/modules" INSTALL_MOD_STRIP=1 modules_install >/dev/null
    fi

    cp "$OUT_DIR/.config" "$ARTIFACT_DIR/config"
    {
        echo "device=$DEVICE"
        echo "kernelrelease=$ver"
        echo "defconfig=$DEFCONFIG"
        echo "lto=${LTO:-defconfig}"
        echo "kernelsu_next=$(sed -n 's/^KSU_VERSION_FALLBACK := //p' "$KERNEL_DIR/drivers/kernelsu/Kbuild" 2>/dev/null) $(sed -n 's/^KSU_VERSION_TAG_FALLBACK := //p' "$KERNEL_DIR/drivers/kernelsu/Kbuild" 2>/dev/null)"
        echo "susfs=$(grep -m1 -oE 'SUSFS_VERSION "[^"]+"' "$KERNEL_DIR/include/linux/susfs.h" 2>/dev/null | cut -d'"' -f2)"
        echo "compiler=$(clang --version | head -n1)"
        echo "commit=$(git -C "$KERNEL_DIR" rev-parse --short HEAD 2>/dev/null || echo n/a)"
        echo "build=v$BUILD_NUM"
        echo "date=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    } > "$ARTIFACT_DIR/build-info.txt"
    (cd "$ARTIFACT_DIR" && find . -maxdepth 1 -type f ! -name SHA256SUMS -printf '%P\n' \
        | sort | xargs sha256sum > SHA256SUMS)

    ok "Artefatos em $ARTIFACT_DIR"
}

write_banner() {
    # Gera o banner do flash com logo Arch detalhado, centralizado e infos
    # dinâmicas (versão do kernel, build vX, data, compilador).
    # BANNER_COLOR=1 adiciona cor ANSI (só renderiza em alguns recoveries).
    local ak="$1"
    command -v python3 >/dev/null 2>&1 || { warn "python3 ausente; mantendo banner do template"; return 0; }
    local kver comp
    kver="$(kmake -s kernelversion 2>/dev/null || echo '?')"
    comp="$(basename "${CLANG_DIR:-}")"
    case "$comp" in
        neutron-clang-*) comp="Neutron ${comp#neutron-clang-}" ;;
        ""|".") comp="Clang" ;;
    esac
    DEVICE="$DEVICE" KVER="$kver" BUILDV="$BUILD_NUM" BDATE="$(date +%Y-%m-%d)" \
    COMPILER="$comp" COLOR="${BANNER_COLOR:-0}" python3 - "$ak/banner" <<'PYEOF'
import os, sys
out = sys.argv[1]
dev  = os.environ.get("DEVICE", "redwood")
kver = os.environ.get("KVER", "?")
bv   = os.environ.get("BUILDV", "?")
bd   = os.environ.get("BDATE", "")
comp = os.environ.get("COMPILER", "Clang")
color = os.environ.get("COLOR", "0") == "1"

W = 56
inner = W - 2
def fr():   return "+" + "=" * inner + "+"
def cen(s):
    s = s[:inner]; pad = inner - len(s); l = pad // 2
    return "|" + " " * l + s + " " * (pad - l) + "|"
def lft(s, m):
    s = (" " * m + s)[:inner]
    return "|" + s + " " * (inner - len(s)) + "|"

logo = [
    "       /\\",
    "      /  \\",
    "     /    \\",
    "    /  /\\  \\",
    "   /  /  \\  \\",
    "  /  / /\\ \\  \\",
    " /  / /  \\ \\  \\",
    "/__/ /____\\ \\__\\",
]
lw = max(len(l) for l in logo)
logo = [l.ljust(lw) for l in logo]
lmargin = max(0, (inner - lw) // 2)

info = [
    "Device : POCO X5 Pro 5G ({})".format(dev),
    "Kernel : Linux {}".format(kver),
    "Root   : KernelSU-Next + SUSFS",
    "Build  : v{}  -  {}".format(bv, bd),
    "Clang  : {}".format(comp),
]
imargin = max(0, (inner - max(len(x) for x in info)) // 2)

rows = [fr(), cen()]
rows += [lft(l, lmargin) for l in logo]
rows += [cen(), cen("PREBUILD  -  aarch64"), cen()]
rows += [lft(i, imargin) for i in info]
rows += [cen(), fr()]

if color:
    rows = ["\033[1;36m" + r + "\033[0m" for r in rows]
with open(out, "w") as f:
    f.write("\n".join(rows) + "\n")
PYEOF
    ok "Banner gerado (kernel $kver, v$BUILD_NUM, $comp${BANNER_COLOR:+, cor})"
}

package_zip() {
    (( MAKE_ZIP )) || return 0
    local ak="$OUT_DIR/AnyKernel3"
    local generic=0
    rm -rf "$ak"
    if [[ -f "$KERNEL_DIR/AnyKernel3/anykernel.sh" ]]; then
        # AnyKernel3 da própria árvore, já configurado para o aparelho
        info "Usando AnyKernel3 da árvore ($KERNEL_DIR/AnyKernel3)"
        cp -a "$KERNEL_DIR/AnyKernel3" "$ak"
        rm -f "$ak"/Image* "$ak"/dtb "$ak"/dtbo.img
    else
        info "Clonando AnyKernel3 genérico..."
        git clone -q --depth 1 -b "$ANYKERNEL_BRANCH" "$ANYKERNEL_REPO" "$ak"
        generic=1
        sed -i \
            -e "s/^do.devicecheck=.*/do.devicecheck=1/" \
            -e "s/^device.name1=.*/device.name1=$DEVICE/" \
            -e 's/^device\.name\([2-5]\)=.*/device.name\1=/' \
            "$ak/anykernel.sh"
    fi
    sed -i "s/^kernel.string=.*/kernel.string=${KERNEL_STRING}/" "$ak/anykernel.sh"

    # Gera o banner dinâmico (versão/vX/data/compilador reais)
    write_banner "$ak"

    # Uma imagem só: Image (como o script da árvore), senão Image.gz
    if [[ -f "$ARTIFACT_DIR/Image" ]]; then
        cp "$ARTIFACT_DIR/Image" "$ak/"
    else
        cp "$ARTIFACT_DIR/Image.gz" "$ak/"
    fi
    for f in dtb dtbo.img; do
        if [[ -f "$ARTIFACT_DIR/$f" ]]; then cp "$ARTIFACT_DIR/$f" "$ak/"; fi
    done
    if grep -q 'flash_generic dtbo' "$ak/anykernel.sh" && [[ ! -f "$ak/dtbo.img" ]]; then
        die "anykernel.sh grava o dtbo, mas dtbo.img não foi gerado; o zip não daria boot."
    fi

    local zipname="$BUILD_NAME.zip"
    (cd "$ak" && zip -qr9 "$ARTIFACT_DIR/$zipname" . -x '.git*' 'README.md' 'LICENSE')
    ok "Zip flashável: $ARTIFACT_DIR/$zipname"
    if (( generic )); then
        warn "AnyKernel3 genérico: revise BLOCK, IS_SLOT_DEVICE etc. em anykernel.sh antes de flashear."
    fi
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
    verify_symbols
    collect
    package_zip
    echo "$BUILD_NUM" > "$BUILD_NUMBER_FILE"
    ok "Build v$BUILD_NUM registrado em $(basename "$BUILD_NUMBER_FILE")"
    ok "Pronto."
}

main
