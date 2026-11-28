#!/bin/sh
# Create the private GitHub repo (once gh is logged in) and push the port.
set -e
cd "$(dirname "$0")/.."
GH=./tools/gh
REPO=${1:-castaway2-html5-port}

if ! "$GH" auth status >/dev/null 2>&1; then
  echo "Not logged in. Run: tools/gh auth login --web"
  exit 1
fi

USER=$("$GH" api user --jq .login)
"$GH" repo create "$USER/$REPO" --private --source=. --remote=origin --push
echo "Pushed to https://github.com/$USER/$REPO"
