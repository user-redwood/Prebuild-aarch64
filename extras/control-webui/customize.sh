#!/system/bin/sh
SKIPUNZIP=0

ui_print "- Prebuild Control (redwood)"

# Trava: so instala no kernel Prebuild
KV="$(uname -r)"
if ! echo "$KV" | grep -q "prebuild-aarch64" || [ ! -e /sys/module/nf_ttl_fix/parameters/ttl_value ]; then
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
set_perm "$MODPATH/apply.sh"   0 0 0755
set_perm "$MODPATH/info.sh"    0 0 0755
set_perm "$MODPATH/service.sh" 0 0 0755
set_perm "$MODPATH/funcs.sh"   0 0 0755
