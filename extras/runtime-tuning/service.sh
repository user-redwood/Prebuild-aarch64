#!/system/bin/sh
# Prebuild Runtime Tuning - service.sh
# Roda em late_start (sistema ja de pe, sysfs pronto).
# Ajustes conservadores, reversiveis. Edite os toggles abaixo (1=liga, 0=desliga).
# Log: /data/adb/prebuild_tuning.log

# ---------- toggles ----------
APPLY_ZRAM=1      # page-cluster=0: sem readahead no swap zram (menos latencia)
APPLY_VM=1        # dirty ratios / vfs_cache_pressure / stat_interval
APPLY_SCHEDUTIL=1 # rate limits do schedutil (sobe rapido, desce devagar)
# -----------------------------

LOG=/data/adb/prebuild_tuning.log
: > "$LOG"
log() { echo "$(date '+%H:%M:%S') $1" >> "$LOG"; }
# escreve valor $2 em $1 so se o arquivo existir e for gravavel; loga antes/depois
setval() {
  [ -f "$1" ] || { log "skip (nao existe): $1"; return; }
  old=$(cat "$1" 2>/dev/null)
  echo "$2" > "$1" 2>/dev/null
  new=$(cat "$1" 2>/dev/null)
  log "$1 : $old -> $new (alvo $2)"
}

# espera as policies de cpufreq aparecerem (ate ~30s)
i=0
while [ $i -lt 30 ]; do
  [ -d /sys/devices/system/cpu/cpufreq/policy0 ] && break
  sleep 1; i=$((i+1))
done
log "=== Prebuild Runtime Tuning iniciado ==="

# 1) zram: page-cluster=0 (ler 1 pagina por vez do swap comprimido)
if [ "$APPLY_ZRAM" = "1" ]; then
  setval /proc/sys/vm/page-cluster 0
fi

# 2) VM: escrita suave em flash + segurar cache de metadados + menos overhead
if [ "$APPLY_VM" = "1" ]; then
  setval /proc/sys/vm/dirty_background_ratio 5
  setval /proc/sys/vm/dirty_ratio 20
  setval /proc/sys/vm/dirty_expire_centisecs 1000
  setval /proc/sys/vm/dirty_writeback_centisecs 1000
  setval /proc/sys/vm/vfs_cache_pressure 80
  setval /proc/sys/vm/stat_interval 10
  # obs: vm.swappiness e read-only neste kernel (fixado em 130 na compilacao)
fi

# 3) schedutil: subir freq rapido (resposta), descer devagar (evita oscilacao)
if [ "$APPLY_SCHEDUTIL" = "1" ]; then
  for p in /sys/devices/system/cpu/cpufreq/policy*; do
    gov=$(cat "$p/scaling_governor" 2>/dev/null)
    if [ "$gov" = "schedutil" ]; then
      setval "$p/schedutil/up_rate_limit_us" 1000
      setval "$p/schedutil/down_rate_limit_us" 20000
    else
      log "skip schedutil em $p (governor=$gov)"
    fi
  done
fi

log "=== concluido ==="
