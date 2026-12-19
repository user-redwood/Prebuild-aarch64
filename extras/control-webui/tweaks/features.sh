#!/system/bin/sh
# Camada generica de features do kernel: le/escreve nos sysfs por caminho.
# A UI (webroot/tweaks.json) e a fonte da verdade; este script nao tem tabela.
# Persiste "path=valor" em features.conf e reaplica no boot (apply_saved).
MODDIR="${0%/*}/.."
. "$MODDIR/funcs.sh"
DATA=/data/adb/prebuild_control
CONF_F="$DATA/features.conf"
mkdir -p "$DATA" 2>/dev/null

# so permite caminhos de kernel (nao e para escrever em qualquer lugar)
ok_path(){ case "$1" in /sys/*|/proc/*) return 0;; *) return 1;; esac }

get(){ # $1 path -> avail=0/1 e val=
  if ok_path "$1" && [ -e "$1" ]; then
    printf 'avail=1\nval=%s\n' "$(cat "$1" 2>/dev/null)"
  else
    echo 'avail=0'
  fi
}

set_feat(){ # $1 path  $2 value
  ok_path "$1" || { echo "error: path"; return 1; }
  w "$1" "$2"
  tmp="$CONF_F.tmp"; : > "$tmp"
  if [ -f "$CONF_F" ]; then
    while IFS= read -r line; do
      case "$line" in "$1="*) ;; *) [ -n "$line" ] && echo "$line" >> "$tmp";; esac
    done < "$CONF_F"
  fi
  echo "$1=$2" >> "$tmp"; mv "$tmp" "$CONF_F" 2>/dev/null
  echo ok
}

apply_saved(){
  [ -f "$CONF_F" ] || return 0
  while IFS='=' read -r path val; do
    [ -z "$path" ] && continue
    ok_path "$path" && w "$path" "$val"
  done < "$CONF_F"
}

case "$1" in
  get) get "$2";;
  set) set_feat "$2" "$3";;
  apply_saved) is_prebuild_kernel && apply_saved;;
  *) echo "usage: $0 {get path|set path value|apply_saved}";;
esac
