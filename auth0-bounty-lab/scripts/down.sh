#!/usr/bin/env bash
# Stops only the processes up.sh started.
cd "$(dirname "$0")/.."; for f in run/pids/*; do [ -f "$f" ] || continue; p=$(cat "$f"); [ -d "/proc/$p" ] && kill -- "-$(ps -o pgid= -p "$p" | tr -d ' ')" 2>/dev/null; rm -f "$f"; done; echo stopped
