#!/bin/sh
# Double-click (macOS) to play locally. Serves the build over HTTP because ES modules
# do not work from file:// (CORS), then opens the browser.
cd "$(dirname "$0")/public" || exit 1
(sleep 1; open "http://127.0.0.1:8099") &
exec python3 -m http.server 8099
