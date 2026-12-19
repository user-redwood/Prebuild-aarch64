#!/system/bin/sh
# Reaplica o perfil salvo no boot (late_start), somente no kernel Prebuild.
MODDIR=${0%/*}
. "$MODDIR/funcs.sh"
is_prebuild_kernel || { log "service: kernel nao-Prebuild, nada aplicado"; exit 0; }
# espera o boot assentar
sleep 40
# núcleo: CPU/GPU/tuning/extras
sh "$MODDIR/apply.sh" >/dev/null 2>&1
# backends modulares
for b in zram charging features; do
  [ -f "$MODDIR/tweaks/$b.sh" ] && sh "$MODDIR/tweaks/$b.sh" apply_saved >/dev/null 2>&1
done
