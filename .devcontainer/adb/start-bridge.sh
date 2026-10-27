#!/usr/bin/env bash
# Starts the ADB bridge for the Dev Container. Run it on the host, not inside
# the container, and keep the window open while you use the phone.

cd -- "$(dirname -- "${BASH_SOURCE[0]}")" || exit 1

python3 bridge.py "$@"
status=$?

if [ -t 0 ]; then
  read -r -p 'Press Enter to close this window... ' _
fi
exit "$status"
