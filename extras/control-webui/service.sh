#!/system/bin/sh
# Reaplica o perfil salvo no boot (late_start), somente no kernel Prebuild.
MODDIR=${0%/*}
. "$MODDIR/funcs.sh"
is_prebuild_kernel || { log "service: kernel nao-Prebuild, nada aplicado"; exit 0; }
# espera o boot assentar
sleep 40
sh "$MODDIR/apply.sh" >/dev/null 2>&1
