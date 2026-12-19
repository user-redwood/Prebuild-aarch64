#!/system/bin/sh
# Controle de carga: pausar carga (input_suspend) e limite de carga (%) por daemon.
MODDIR="${0%/*}/.."
. "$MODDIR/funcs.sh"
DATA=/data/adb/prebuild_control
CONF_C="$DATA/charging.conf"
PIDF="$DATA/.charge_pid"
mkdir -p "$DATA" 2>/dev/null

BATT=/sys/class/power_supply/battery
# nó de pausa (varia por device): usa o primeiro que existir
suspend_node(){
  for n in "$BATT/input_suspend" "$BATT/battery_charging_enabled" "$BATT/charging_enabled"; do
    [ -e "$n" ] && { echo "$n"; return; }
  done
}
# escreve "pausar" respeitando a semântica do nó
set_pause(){ # $1 = 1(pausar) | 0(carregar)
  local n; n=$(suspend_node); [ -z "$n" ] && return 1
  case "$n" in
    *input_suspend) w "$n" "$1";;                 # 1 = suspende
    *_enabled)      w "$n" "$([ "$1" = 1 ] && echo 0 || echo 1)";;  # 0 = desabilita carga
  esac
}

get_current(){
  echo "capacity=$(cat $BATT/capacity 2>/dev/null)"
  echo "status=$(cat $BATT/status 2>/dev/null)"
  echo "temp=$(cat $BATT/temp 2>/dev/null)"
  echo "node=$(suspend_node)"
  [ -f "$CONF_C" ] && cat "$CONF_C"
}

save(){ : > "$CONF_C"
  for a in "$@"; do case "$a" in limit=*|pause=*) echo "$a" >> "$CONF_C";; esac; done
  echo saved; }

stop_daemon(){ [ -f "$PIDF" ] && kill "$(cat "$PIDF")" 2>/dev/null; rm -f "$PIDF"; }

# daemon de limite: pausa em >=limit, retoma em <=limit-4 (histerese)
start_daemon(){ # $1 = limit
  stop_daemon
  [ -z "$1" ] || [ "$1" -ge 100 ] 2>/dev/null && return 0
  ( while :; do
      cap=$(cat "$BATT/capacity" 2>/dev/null); st=$(cat "$BATT/status" 2>/dev/null)
      [ -z "$cap" ] && { sleep 60; continue; }
      if [ "$cap" -ge "$1" ]; then set_pause 1
      elif [ "$cap" -le $(( $1 - 4 )) ]; then set_pause 0; fi
      sleep 60
    done ) &
  echo $! > "$PIDF"
}

apply(){ # pause(0/1) limit
  local pause="$1" limit="$2"
  if [ "$pause" = "1" ]; then stop_daemon; set_pause 1; echo "carga pausada"; return; fi
  if [ -n "$limit" ] && [ "$limit" -lt 100 ] 2>/dev/null; then start_daemon "$limit"; echo "limite $limit%";
  else stop_daemon; set_pause 0; echo "carga normal"; fi
}

apply_saved(){
  [ -f "$CONF_C" ] || return 0
  local p l; p=$(grep '^pause=' "$CONF_C" | cut -d= -f2); l=$(grep '^limit=' "$CONF_C" | cut -d= -f2)
  apply "$p" "$l"
}

case "$1" in
  get_current) get_current;;
  save) shift; save "$@";;
  apply) apply "$2" "$3";;
  apply_saved) is_prebuild_kernel && apply_saved;;
  stop) stop_daemon;;
  *) echo "usage: $0 {get_current|save|apply pause limit|apply_saved|stop}";;
esac
