#!/bin/zsh
cd "${0:A:h}" || exit 1
export ELECTRON_CACHE="$PWD/.local/electron-cache"
if [[ ! -d node_modules/electron ]]; then
  echo 'Сначала установите зависимости по README: npm ci --cache .local/npm-cache'
  exit 1
fi
npm start
