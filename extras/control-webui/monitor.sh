#!/system/bin/sh
# Estatísticas ao vivo para o Monitor da WebUI (delimitado por '|').
MODDIR="${0%/*}"
. "$MODDIR/funcs.sh"

N=$(list_policies_sorted | grep -c .)
idx=0
list_policies_sorted | while IFS=' ' read -r mf p; do
  [ -n "$p" ] || continue
  tier=$(tier_for "$idx" "$N")
  cur=$(cat "$p/scaling_cur_freq" 2>/dev/null)
  gov=$(cat "$p/scaling_governor" 2>/dev/null)
  echo "CUR|$tier|$cur|$gov"
  idx=$((idx+1))
done

if [ -d "$GPUDEV" ]; then
  echo "GCUR|$(cat $GPUDEV/cur_freq 2>/dev/null)|$(cat $GPU/gpu_busy_percentage 2>/dev/null)"
fi

# temperaturas: zonas com nome cpu/gpu/batt
for z in /sys/class/thermal/thermal_zone*; do
  t=$(cat "$z/type" 2>/dev/null); v=$(cat "$z/temp" 2>/dev/null)
  case "$t" in
    *cpu*|*gpu*|*batt*|*skin*|*quiet*) echo "TEMP|$t|$v";;
  esac
done

B=/sys/class/power_supply/battery
echo "BATT|$(cat $B/capacity 2>/dev/null)|$(cat $B/temp 2>/dev/null)|$(cat $B/current_now 2>/dev/null)|$(cat $B/status 2>/dev/null)"
