#!/system/bin/sh
# Camada de features do kernel Prebuild: nós sysfs expostos pelo kernel.
# Base para controlar funções do kernel pela WebUI (extensível).
# Tabela: id|rótulo|path|tipo|opções   (tipo: toggle=0/1, keyval=lista)
MODDIR="${0%/*}/.."
. "$MODDIR/funcs.sh"
DATA=/data/adb/prebuild_control
CONF_F="$DATA/features.conf"
mkdir -p "$DATA" 2>/dev/null

feat_table(){
cat <<EOF
ttl|TTL/hop-limit fixo (tethering)|/sys/module/nf_ttl_fix/parameters/ttl_value|keyval|0:desligado,65:ligado
EOF
}

list(){
  feat_table | while IFS='|' read -r id lbl path type opt; do
    [ -z "$id" ] && continue
    cur=""; [ -n "$path" ] && [ -e "$path" ] && cur=$(cat "$path" 2>/dev/null)
    avail=0; [ -n "$path" ] && [ -e "$path" ] && avail=1
    echo "FEAT|$id|$lbl|$type|$avail|$cur|$opt"
  done
}

set_feat(){ # $1 id  $2 value
  feat_table | while IFS='|' read -r id lbl path type opt; do
    [ "$id" = "$1" ] || continue
    [ -n "$path" ] && w "$path" "$2"
  done
  # persiste
  mkdir -p "$DATA"; grep -v "^$1=" "$CONF_F" 2>/dev/null > "$CONF_F.tmp"; mv "$CONF_F.tmp" "$CONF_F" 2>/dev/null
  echo "$1=$2" >> "$CONF_F"
  echo ok
}

apply_saved(){
  [ -f "$CONF_F" ] || return 0
  while IFS='=' read -r k v; do
    [ -z "$k" ] && continue
    feat_table | while IFS='|' read -r id lbl path type opt; do
      [ "$id" = "$k" ] && [ -n "$path" ] && w "$path" "$v"
    done
  done < "$CONF_F"
}

case "$1" in
  list) list;;
  set) set_feat "$2" "$3";;
  apply_saved) is_prebuild_kernel && apply_saved;;
  *) echo "usage: $0 {list|set id value|apply_saved}";;
esac
