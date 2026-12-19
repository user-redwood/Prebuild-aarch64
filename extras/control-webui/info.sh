#!/system/bin/sh
# Emite o estado atual em formato delimitado por '|' para a WebUI.
MODDIR=${0%/*}
. "$MODDIR/funcs.sh"

echo "KVER|$(uname -r 2>/dev/null)"
if is_prebuild_kernel; then echo "GATE|ok"; else echo "GATE|bad"; fi

# ---- dados da aba Inicio ----
dev="$(cat "$PBK_DEV" 2>/dev/null)"
model="$(getprop ro.product.marketname 2>/dev/null)"
[ -z "$model" ] && model="$(getprop ro.product.model 2>/dev/null)"
[ -z "$model" ] && model="$dev"
[ -n "$dev" ] && [ "$model" != "$dev" ] && model="$model ($dev)"
variant="desconhecida"
[ -d /data/adb/ksu ] && variant="KernelSU-Next"
[ -d /data/adb/ap ] && variant="APatch"
[ -d /data/adb/magisk ] && [ "$variant" = "desconhecida" ] && variant="Magisk"
susfs="$(cat /sys/kernel/susfs_version 2>/dev/null)"
[ -z "$susfs" ] && command -v susfs >/dev/null 2>&1 && susfs="$(susfs version 2>/dev/null)"
up="$(cut -d. -f1 /proc/uptime 2>/dev/null)"
echo "HOME|device|$model"
echo "HOME|linux|$(uname -r 2>/dev/null | cut -d- -f1)"
echo "HOME|kernel|$(uname -r 2>/dev/null)"
echo "HOME|arch|$(uname -m 2>/dev/null)"
echo "HOME|variant|$variant"
echo "HOME|sig|$(cat "$PBK_VER" 2>/dev/null)"
[ -n "$susfs" ] && echo "HOME|susfs|$susfs"
echo "HOME|uptime|$up"

N=$(list_policies_sorted | grep -c .)
idx=0
list_policies_sorted | while IFS=' ' read -r mf p; do
  [ -n "$p" ] || continue
  tier=$(tier_for "$idx" "$N")
  gov=$(cat "$p/scaling_governor" 2>/dev/null)
  cmax=$(cat "$p/scaling_max_freq" 2>/dev/null)
  cmin=$(cat "$p/scaling_min_freq" 2>/dev/null)
  cur=$(cat "$p/scaling_cur_freq" 2>/dev/null)
  afreq=$(cat "$p/scaling_available_frequencies" 2>/dev/null)
  agov=$(cat "$p/scaling_available_governors" 2>/dev/null)
  echo "CLUSTER|$tier|$p|$gov|$cmax|$cmin|$cur|$afreq|$agov"
  idx=$((idx+1))
done

# GPU
if [ -d "$GPUDEV" ]; then
  ggov=$(cat "$GPUDEV/governor" 2>/dev/null)
  gmax=$(cat "$GPUDEV/max_freq" 2>/dev/null)
  gmin=$(cat "$GPUDEV/min_freq" 2>/dev/null)
  gcur=$(cat "$GPUDEV/cur_freq" 2>/dev/null)
  gaf=$(cat "$GPUDEV/available_frequencies" 2>/dev/null)
  gag=$(cat "$GPUDEV/available_governors" 2>/dev/null)
  echo "GPU|$ggov|$gmax|$gmin|$gcur|$gaf|$gag"
fi

# Extras: taxa de toque e estado termico
tn=$(touch_node)
[ -n "$tn" ] && echo "TOUCH|$(cat "$tn" 2>/dev/null)"
tz=$(cat /sys/class/thermal/thermal_zone0/mode 2>/dev/null)
echo "THERMAL|$tz"

# conf salvo (chave|valor)
if [ -f "$CONF" ]; then
  while IFS='=' read -r k v; do
    case "$k" in ''|\#*) continue;; esac
    echo "CONF|$k|$v"
  done < "$CONF"
fi
