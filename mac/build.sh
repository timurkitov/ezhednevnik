#!/bin/bash
# Сборка приложения «Ежедневник» для macOS из папки site/.
#   bash mac/build.sh            — собрать в mac/build/
#   bash mac/build.sh --install  — собрать, положить в «Программы» и запустить
set -euo pipefail
cd "$(dirname "$0")"

if ! xcrun --find swiftc >/dev/null 2>&1; then
  echo "Нужны инструменты разработчика Apple (Command Line Tools)."
  echo "Сейчас откроется окно установки — нажмите «Установить», дождитесь окончания"
  echo "и снова выполните: bash mac/build.sh --install"
  xcode-select --install 2>/dev/null || true
  exit 1
fi

APP="build/Ежедневник.app"
BIN="$APP/Contents/MacOS/Ezhednevnik"
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

echo "Компилирую…"
build_arch() {
  xcrun swiftc -O -swift-version 5 -parse-as-library \
    -target "$1-apple-macos11.0" -o "build/Ezhednevnik-$1" Sources/App.swift
}
# Универсальная сборка (Apple Silicon + Intel); если не вышло — только для этого Mac.
if build_arch arm64 2>build/arm64.log && build_arch x86_64 2>build/x86_64.log; then
  lipo -create -output "$BIN" build/Ezhednevnik-arm64 build/Ezhednevnik-x86_64
else
  ARCH=$(uname -m)
  build_arch "$ARCH"
  mv "build/Ezhednevnik-$ARCH" "$BIN"
fi
rm -f build/Ezhednevnik-* build/*.log

cp Resources/Info.plist "$APP/Contents/Info.plist"
cp Resources/AppIcon.icns "$APP/Contents/Resources/"
# Сам ежедневник — те же файлы, что и на сайте (сервис-воркер в приложении не нужен).
ditto ../site "$APP/Contents/Resources"
rm -f "$APP/Contents/Resources/sw.js"
xattr -cr "$APP" 2>/dev/null || true
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || echo "(подпись пропущена)"
echo "Готово: mac/$APP"

if [[ "${1:-}" == "--install" ]]; then
  pkill -x Ezhednevnik 2>/dev/null || true
  rm -rf "/Applications/Ежедневник.app"
  ditto "$APP" "/Applications/Ежедневник.app"
  echo "Установлено в «Программы». Запускаю…"
  open "/Applications/Ежедневник.app"
fi
