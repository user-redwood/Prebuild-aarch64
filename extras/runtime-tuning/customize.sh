#!/system/bin/sh
# Executado pelo instalador do Magisk/KSU no momento da instalacao.
SKIPUNZIP=0

ui_print "- Prebuild Runtime Tuning v2"
ui_print "- VM/zram + schedutil POR CLUSTER (auto-detectado)"
ui_print "- Log em /data/adb/prebuild_tuning.log apos o boot"
ui_print "- Edite service.sh p/ ligar/desligar cada parte"

set_perm_recursive "$MODPATH" 0 0 0755 0644
set_perm "$MODPATH/service.sh" 0 0 0755
