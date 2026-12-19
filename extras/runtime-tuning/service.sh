#!/system/bin/sh
# Prebuild Runtime Tuning v2 - service.sh
# Roda em late_start (sistema de pe, sysfs pronto).
# Ajustes conservadores, reversiveis. schedutil POR CLUSTER (detectado por freq).
# Toggles abaixo (1=liga, 0=desliga). Log: /data/adb/prebuild_tuning.log

# ---------- toggles ----------
APPLY_ZRAM=1      # page-cluster=0: sem readahead no swap zram (menos latencia)
APPLY_VM=1        # dirty ratios / vfs_cache_pressure / stat_interval
APPLY_SCHEDUTIL=1 # rate limits do schedutil, diferentes por cluster
# -----------------------------

# rate limits por tier (us): subir=resposta, descer=estabilidade/bateria
# pequeno (A55): eficiente -> sobe moderado, desce logo
LITTLE_UP=2000;  LITTLE_DOWN=10000
# grande (A78): equilibrio
BIG_UP=1000;     BIG_DOWN=20000
# prime (A78 @2.4): resposta -> sobe rapido, desce devagar
PRIME_UP=500;    PRIME_DOWN=20000

LOG=/data/adb/prebuild_tuning.log
: > "$LOG"
log() { echo "$(date '+%H:%M:%S') $1" >> "$LOG"; }
setval() {
  [ -f "$1" ] || { log "skip (nao existe): $1"; return; }
  old=$(cat "$1" 2>/dev/null)
  echo "$2" > "$1" 2>/dev/null
  new=$(cat "$1" 2>/dev/null)
  log "$1 : $old -> $new (alvo $2)"
}

# espera cpufreq aparecer (ate ~30s)
i=0
while [ $i -lt 30 ]; do
  [ -d /sys/devices/system/cpu/cpufreq/policy0 ] && break
  sleep 1; i=$((i+1))
done
log "=== Prebuild Runtime Tuning v2 iniciado ==="

# 1) zram
[ "$APPLY_ZRAM" = "1" ] && setval /proc/sys/vm/page-cluster 0

# 2) VM
if [ "$APPLY_VM" = "1" ]; then
  setval /proc/sys/vm/dirty_background_ratio 5
  setval /proc/sys/vm/dirty_ratio 20
  setval /proc/sys/vm/dirty_expire_centisecs 1000
  setval /proc/sys/vm/dirty_writeback_centisecs 1000
  setval /proc/sys/vm/vfs_cache_pressure 80
  setval /proc/sys/vm/stat_interval 10
  # vm.swappiness e read-only neste kernel (fixado em 130 na compilacao)
fi

# 3) schedutil por cluster
if [ "$APPLY_SCHEDUTIL" = "1" ]; then
  # lista "maxfreq policypath" ordenada por frequencia crescente
  LIST=""
  for p in /sys/devices/system/cpu/cpufreq/policy*; do
    [ -d "$p" ] || continue
    mf=$(cat "$p/cpuinfo_max_freq" 2>/dev/null)
    [ -n "$mf" ] && LIST="$LIST$mf $p
"
  done
  SORTED=$(printf '%s' "$LIST" | sort -n)
  N=$(printf '%s\n' "$SORTED" | grep -c .)
  log "clusters detectados: $N"

  idx=0
  printf '%s\n' "$SORTED" | while IFS=' ' read -r mf p; do
    [ -n "$p" ] || continue
    gov=$(cat "$p/scaling_governor" 2>/dev/null)
    if [ "$gov" != "schedutil" ]; then
      log "skip $p (governor=$gov, maxfreq=$mf)"
      idx=$((idx+1)); continue
    fi
    # idx 0 = menor freq (pequeno); ultimo = maior (prime); meio = grande
    last=$((N-1))
    if [ "$idx" = "0" ]; then
      up=$LITTLE_UP; down=$LITTLE_DOWN; tier="PEQUENO(A55)"
    elif [ "$idx" = "$last" ]; then
      up=$PRIME_UP; down=$PRIME_DOWN; tier="PRIME(A78+)"
    else
      up=$BIG_UP; down=$BIG_DOWN; tier="GRANDE(A78)"
    fi
    log "$p -> $tier (maxfreq=$mf)"
    setval "$p/schedutil/up_rate_limit_us" "$up"
    setval "$p/schedutil/down_rate_limit_us" "$down"
    idx=$((idx+1))
  done
fi

log "=== concluido ==="
