#!/system/bin/sh
# ZRAM backend: tamanho, algoritmo, on/off. Aplica assíncrono (swapoff/reset).
MODDIR="${0%/*}/.."
. "$MODDIR/funcs.sh"
DATA=/data/adb/prebuild_control
CONF_Z="$DATA/zram.conf"
ST="$DATA/.zram_status"
mkdir -p "$DATA" 2>/dev/null

zdev(){ [ -e /dev/block/zram0 ] && echo /dev/block/zram0 || { [ -e /dev/zram0 ] && echo /dev/zram0; }; }

get_current(){
  local ds algo avail en
  ds=$(cat /sys/block/zram0/disksize 2>/dev/null || echo 0)
  algo=$(cat /sys/block/zram0/comp_algorithm 2>/dev/null | grep -o '\[.*\]' | tr -d '[]')
  [ -z "$algo" ] && algo=$(cat /sys/block/zram0/comp_algorithm 2>/dev/null | awk '{print $1}')
  avail=$(cat /sys/block/zram0/comp_algorithm 2>/dev/null | tr ' ' '\n' | tr -d '[]' | grep -v '^$' | tr '\n' ',')
  en=0; grep -q zram /proc/swaps 2>/dev/null && en=1
  echo "disksize=$ds"; echo "algorithm=$algo"; echo "available=$avail"; echo "enabled=$en"
}

save(){ mkdir -p "$DATA"; : > "$CONF_Z"
  for a in "$@"; do case "$a" in disksize=*|algorithm=*|enabled=*) echo "$a" >> "$CONF_Z";; esac; done
  echo saved; }

_apply(){ # $1 disksize $2 algo $3 enabled
  local dev; dev=$(zdev) || { echo "error: sem zram"; return 1; }
  # libera memoria para caber o swapoff (descompressao volta pra RAM)
  sync; echo 3 > /proc/sys/vm/drop_caches 2>/dev/null
  echo 1 > /proc/sys/vm/compact_memory 2>/dev/null
  # desliga o swap do zram (varias tentativas)
  local n=0
  while grep -q zram0 /proc/swaps 2>/dev/null; do
    swapoff "$dev" 2>/dev/null
    grep -q zram0 /proc/swaps 2>/dev/null || break
    sync; echo 3 > /proc/sys/vm/drop_caches 2>/dev/null; echo 1 > /proc/sys/vm/compact_memory 2>/dev/null
    n=$((n+1)); [ $n -ge 15 ] && break; sleep 1
  done
  if grep -q zram0 /proc/swaps 2>/dev/null; then
    echo "error: swapoff falhou (RAM em uso) - reinicie o aparelho para aplicar o novo tamanho"
    return 2
  fi
  # reset e reconfigura
  echo 1 > /sys/block/zram0/reset 2>/dev/null; sleep 1
  [ "$3" = "0" ] && { echo "ZRAM desligado"; return 0; }
  [ -n "$2" ] && echo "$2" > /sys/block/zram0/comp_algorithm 2>/dev/null
  if [ -n "$1" ] && [ "$1" != "0" ]; then echo "$1" > /sys/block/zram0/disksize 2>/dev/null; fi
  local got; got=$(cat /sys/block/zram0/disksize 2>/dev/null)
  mkswap "$dev" >/dev/null 2>&1
  swapon "$dev" 2>/dev/null || { echo "error: swapon falhou"; return 1; }
  if [ -n "$1" ] && [ "$1" != "0" ] && [ "$got" != "$1" ]; then
    echo "warn: kernel limitou o tamanho a $got (pedido $1)"; return 0
  fi
  echo "OK: disksize=$got"
}

apply_async(){
  echo running > "$ST"
  ( if _apply "$1" "$2" "$3" >"$DATA/.zram_log" 2>&1; then echo ok > "$ST"; else echo error > "$ST"; fi ) &
  echo started
}
status(){ cat "$ST" 2>/dev/null || echo idle; }

apply_saved(){
  [ -f "$CONF_Z" ] || return 0
  local ds al en
  ds=$(grep '^disksize=' "$CONF_Z" | cut -d= -f2)
  al=$(grep '^algorithm=' "$CONF_Z" | cut -d= -f2)
  en=$(grep '^enabled=' "$CONF_Z" | cut -d= -f2)
  [ -n "$ds" ] || [ -n "$al" ] || [ "$en" = "0" ] || return 0
  _apply "$ds" "$al" "$en"
}

case "$1" in
  get_current) get_current;;
  save) shift; save "$@";;
  apply_async) apply_async "$2" "$3" "$4";;
  status) status;;
  apply_saved) is_prebuild_kernel && apply_saved;;
  *) echo "usage: $0 {get_current|save|apply_async|status|apply_saved}";;
esac
