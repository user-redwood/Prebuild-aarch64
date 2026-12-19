#!/system/bin/sh
# Aplica as configuracoes salvas (/data/adb/prebuild_control.conf) ao hardware.
# Chamado pela WebUI ao salvar e pelo service.sh no boot. Idempotente.
MODDIR=${0%/*}
. "$MODDIR/funcs.sh"

: > "$LOG"
log "=== apply iniciado ==="

if ! is_prebuild_kernel; then
  log "BLOQUEADO: kernel nao e Prebuild ($(uname -r))"
  echo "BLOCKED"
  exit 1
fi

# defaults (sobrescritos pelo conf)
PROFILE=balanced
LITTLE_GOV=""; LITTLE_MAX=""; LITTLE_MIN=""
BIG_GOV="";    BIG_MAX="";    BIG_MIN=""
PRIME_GOV="";  PRIME_MAX="";  PRIME_MIN=""
GPU_GOV="";    GPU_MAX="";    GPU_MIN=""
APPLY_ZRAM=1;  APPLY_VM=1;    APPLY_SCHEDUTIL=1
LITTLE_UP=2000; LITTLE_DOWN=10000
BIG_UP=1000;    BIG_DOWN=20000
PRIME_UP=500;   PRIME_DOWN=20000
THERMAL=on; TOUCH_480=1
[ -f "$CONF" ] && . "$CONF"

# espera cpufreq (ate ~30s) - util no boot
i=0
while [ $i -lt 30 ]; do
  [ -d /sys/devices/system/cpu/cpufreq/policy0 ] && break
  sleep 1; i=$((i+1))
done

# ---- CPU por cluster ----
N=$(list_policies_sorted | grep -c .)
idx=0
list_policies_sorted | while IFS=' ' read -r mf p; do
  [ -n "$p" ] || continue
  tier=$(tier_for "$idx" "$N")
  eval gov="\$${tier}_GOV"; eval mx="\$${tier}_MAX"; eval mn="\$${tier}_MIN"
  eval up="\$${tier}_UP"; eval dn="\$${tier}_DOWN"
  log "cluster $tier -> $p (maxhw=$mf)"

  [ -n "$gov" ] && w "$p/scaling_governor" "$gov"
  [ -n "$mx" ]  && w "$p/scaling_max_freq" "$mx"
  [ -n "$mn" ]  && w "$p/scaling_min_freq" "$mn"

  # rate limits do schedutil (so se governor for schedutil)
  cur=$(cat "$p/scaling_governor" 2>/dev/null)
  if [ "$APPLY_SCHEDUTIL" = "1" ] && [ "$cur" = "schedutil" ]; then
    w "$p/schedutil/up_rate_limit_us" "$up"
    w "$p/schedutil/down_rate_limit_us" "$dn"
  fi
  idx=$((idx+1))
done

# ---- GPU (KGSL devfreq) ----
[ -n "$GPU_GOV" ] && w "$GPUDEV/governor" "$GPU_GOV"
[ -n "$GPU_MAX" ] && w "$GPUDEV/max_freq" "$GPU_MAX"
[ -n "$GPU_MIN" ] && w "$GPUDEV/min_freq" "$GPU_MIN"

# ---- tuning VM / zram ----
if [ "$APPLY_ZRAM" = "1" ]; then
  w /proc/sys/vm/page-cluster 0
fi
if [ "$APPLY_VM" = "1" ]; then
  w /proc/sys/vm/dirty_background_ratio 5
  w /proc/sys/vm/dirty_ratio 20
  w /proc/sys/vm/dirty_expire_centisecs 1000
  w /proc/sys/vm/dirty_writeback_centisecs 1000
  w /proc/sys/vm/vfs_cache_pressure 80
  w /proc/sys/vm/stat_interval 10
fi

# ---- Extras ----
# throttling termico
if [ "$THERMAL" = "off" ]; then thermal_set off; else thermal_set on; fi

# taxa de toque (480/240 Hz)
tn=$(touch_node)
if [ -n "$tn" ]; then
  if [ "$TOUCH_480" = "0" ]; then w "$tn" 0; else w "$tn" 1; fi
fi

log "=== apply concluido (perfil=$PROFILE) ==="
echo "OK"
