#!/system/bin/sh
SKIPUNZIP=0

ui_print "- Prebuild Engine Py (redwood)"

# Trava: so instala no kernel Prebuild
# Preferencial: no de assinatura; fallback: LOCALVERSION + nf_ttl_fix.
KV="$(uname -r)"
OK=0
if [ -r /sys/kernel/prebuild/signature ]; then
  grep -q "PREBUILD-REDWOOD" /sys/kernel/prebuild/signature && OK=1
elif echo "$KV" | grep -q "prebuild-aarch64" && [ -e /sys/module/nf_ttl_fix/parameters/ttl_value ]; then
  OK=1
fi
if [ "$OK" != "1" ]; then
  ui_print "*********************************************"
  ui_print " ABORTADO: este modulo so roda no kernel"
  ui_print " Prebuild (redwood)."
  ui_print " Kernel atual: $KV"
  ui_print "*********************************************"
  abort "- kernel incompativel"
fi

ui_print "- Kernel Prebuild detectado: $KV"
ui_print "- Abra pelo app do KernelSU-Next (icone WebUI)"

set_perm_recursive "$MODPATH" 0 0 0755 0644
for s in apply.sh info.sh service.sh funcs.sh monitor.sh \
         tweaks/zram.sh tweaks/charging.sh tweaks/features.sh; do
  [ -f "$MODPATH/$s" ] && set_perm "$MODPATH/$s" 0 0 0755
done
