#!/system/bin/sh
# Funcoes compartilhadas do Prebuild Engine Py.
# Trava de kernel + deteccao de clusters + helpers de escrita.

PBK_SIG="prebuild-aarch64"
CONF=/data/adb/prebuild_control.conf
LOG=/data/adb/prebuild_control.log

# --- trava: so segue no kernel Prebuild ---
# Preferencial: no de assinatura do kernel (/sys/kernel/prebuild/signature).
# Fallback (kernels antigos sem o no): LOCALVERSION + nf_ttl_fix.
PBK_NODE=/sys/kernel/prebuild/signature
PBK_SIGSTR="PREBUILD-REDWOOD"
is_prebuild_kernel() {
  if [ -r "$PBK_NODE" ]; then
    grep -q "$PBK_SIGSTR" "$PBK_NODE" && return 0
    return 1
  fi
  uname -r 2>/dev/null | grep -q "$PBK_SIG" || return 1
  [ -e /sys/module/nf_ttl_fix/parameters/ttl_value ] || return 1
  return 0
}

PBK_DEV=/sys/kernel/prebuild/device
PBK_VER=/sys/kernel/prebuild/version

# info do kernel no estilo FloppyCompanion: "redwood 5.4.305-prebuild-aarch64, sig v1"
kernel_info() {
  kv="$(uname -r 2>/dev/null)"
  dev=""; [ -r "$PBK_DEV" ] && dev="$(cat "$PBK_DEV" 2>/dev/null)"
  ver=""; [ -r "$PBK_VER" ] && ver="$(cat "$PBK_VER" 2>/dev/null)"
  info="$kv"
  [ -n "$dev" ] && info="$dev $kv"
  [ -n "$ver" ] && info="$info, sig v$ver"
  echo "$info"
}

log() { echo "$(date '+%H:%M:%S') $1" >> "$LOG" 2>/dev/null; }

# escreve $2 em $1 se existir; tenta destravar permissao antes
w() {
  [ -e "$1" ] || { log "skip (nao existe): $1"; return 1; }
  chmod 0644 "$1" 2>/dev/null
  echo "$2" > "$1" 2>/dev/null
  return 0
}

# lista "maxfreq policypath" ordenada por frequencia crescente
list_policies_sorted() {
  for p in /sys/devices/system/cpu/cpufreq/policy*; do
    [ -d "$p" ] || continue
    mf=$(cat "$p/cpuinfo_max_freq" 2>/dev/null)
    [ -n "$mf" ] && echo "$mf $p"
  done | sort -n
}

# tier de um indice: 0=LITTLE, ultimo=PRIME, meio=BIG
tier_for() { # $1=idx  $2=total
  if [ "$1" = "0" ]; then echo LITTLE
  elif [ "$1" = "$(( $2 - 1 ))" ]; then echo PRIME
  else echo BIG; fi
}

GPU=/sys/class/kgsl/kgsl-3d0
GPUDEV=/sys/class/kgsl/kgsl-3d0/devfreq

# no do Goodix: taxa de report do toque (480/240 Hz)
touch_node() { find /sys -name switch_report_rate -not -path '*/trace/*' 2>/dev/null | head -1; }

# liga/desliga throttling termico (reversivel)
thermal_set() { # $1 = on|off
  if [ "$1" = "off" ]; then
    for z in /sys/class/thermal/thermal_zone*/mode; do [ -e "$z" ] && w "$z" disabled; done
    stop vendor.thermal-engine 2>/dev/null; stop thermal-engine 2>/dev/null
    log "thermal: DESATIVADO"
  else
    for z in /sys/class/thermal/thermal_zone*/mode; do [ -e "$z" ] && w "$z" enabled; done
    start vendor.thermal-engine 2>/dev/null; start thermal-engine 2>/dev/null
    log "thermal: ATIVADO"
  fi
}
