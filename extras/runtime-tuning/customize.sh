#!/system/bin/sh
# Executado pelo instalador do Magisk/KSU no momento da instalacao.
SKIPUNZIP=0

ui_print "- Prebuild Runtime Tuning v1"
ui_print "- Ajustes conservadores de VM/zram/schedutil"
ui_print "- Log em /data/adb/prebuild_tuning.log apos o boot"
ui_print "- Edite service.sh p/ ligar/desligar cada parte"

set_perm_recursive "$MODPATH" 0 0 0755 0644
set_perm "$MODPATH/service.sh" 0 0 0755
