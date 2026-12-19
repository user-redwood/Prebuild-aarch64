#!/system/bin/sh
# Estatisticas ao vivo para o Monitor da WebUI (delimitado por '|').
# 'init' descobre uma vez os caminhos (politicas + zonas termicas relevantes)
# e grava em cache; o poll (sem argumento) so le esse cache -> bem mais leve.
MODDIR="${0%/*}"
. "$MODDIR/funcs.sh"
DATA=/data/adb/prebuild_control
mkdir -p "$DATA" 2>/dev/null
CACHE="$DATA/.mon_cache"

build_cache(){
  N=$(list_policies_sorted | grep -c .)
  idx=0
  : > "$CACHE.tmp"
  list_policies_sorted | while IFS=' ' read -r mf p; do
    [ -n "$p" ] || continue
    tier=$(tier_for "$idx" "$N")
    echo "POL|$tier|$p" >> "$CACHE.tmp"
    idx=$((idx+1))
  done
  for z in /sys/class/thermal/thermal_zone*; do
    ty=$(cat "$z/type" 2>/dev/null)
    case "$ty" in
      *cpu*|*gpu*|*batt*|*skin*|*quiet*) echo "TZ|$ty|$z" >> "$CACHE.tmp";;
    esac
  done
  mv "$CACHE.tmp" "$CACHE" 2>/dev/null
}

poll(){
  [ -f "$CACHE" ] || build_cache
  while IFS='|' read -r kind a b; do
    case "$kind" in
      POL) echo "CUR|$a|$(cat "$b/scaling_cur_freq" 2>/dev/null)|$(cat "$b/scaling_governor" 2>/dev/null)";;
      TZ)  echo "TEMP|$a|$(cat "$b/temp" 2>/dev/null)";;
    esac
  done < "$CACHE"
  [ -d "$GPUDEV" ] && echo "GCUR|$(cat $GPUDEV/cur_freq 2>/dev/null)|$(cat $GPU/gpu_busy_percentage 2>/dev/null)"
  B=/sys/class/power_supply/battery
  echo "BATT|$(cat $B/capacity 2>/dev/null)|$(cat $B/temp 2>/dev/null)|$(cat $B/current_now 2>/dev/null)|$(cat $B/status 2>/dev/null)"
}

case "$1" in
  init) build_cache; echo ok;;
  *) poll;;
esac
