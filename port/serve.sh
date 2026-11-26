#!/bin/sh
# Serve the port on http://127.0.0.1:8099
cd "$(dirname "$0")/public" && exec python3 -m http.server 8099
