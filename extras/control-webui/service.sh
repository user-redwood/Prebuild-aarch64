#!/system/bin/sh
# Boot (late_start): reescreve a descricao com status e reaplica o perfil salvo.
MODDIR=${0%/*}
. "$MODDIR/funcs.sh"
PROP="$MODDIR/module.prop"

# espera o boot assentar
sleep 40

# descricao dinamica no estilo FloppyCompanion
BASE="Modulo companheiro do kernel Prebuild."
if is_prebuild_kernel; then
  DESC="$BASE Kernel detectado: $(kernel_info) ✅"
  sed -i "s|^description=.*|description=$DESC|" "$PROP" 2>/dev/null
  # núcleo: CPU/GPU/tuning/extras
  sh "$MODDIR/apply.sh" >/dev/null 2>&1
  # backends modulares
  for b in zram charging features; do
    [ -f "$MODDIR/tweaks/$b.sh" ] && sh "$MODDIR/tweaks/$b.sh" apply_saved >/dev/null 2>&1
  done
else
  DESC="$BASE Kernel detectado: $(uname -r) (incompativel) ❌"
  sed -i "s|^description=.*|description=$DESC|" "$PROP" 2>/dev/null
  log "service: kernel nao-Prebuild, nada aplicado"
fi
