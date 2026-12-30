#!/usr/bin/env bash
# Lets WSL borrow the sensor from Windows. Run once, from WSL. Installs usbipd-win, the only thing
# this project needs on Windows, and shares the sensor. Windows asks for permission in its own window.
set -euo pipefail

sensor=f182:0003 # the original Leap Motion Controller
usbipd='/mnt/c/Program Files/usbipd-win/usbipd.exe'
powershell=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe

[ -x "$powershell" ] || { echo "Não encontro o PowerShell do Windows. Corre isto dentro da WSL."; exit 1; }
cd /mnt/c # Windows programs complain about starting in a WSL folder

if [ ! -e "$usbipd" ]; then
  echo "A instalar o usbipd-win. Aceita o pedido do Windows e segue a janela do instalador…"
  # --interactive, because a silent install may restart the computer without asking.
  "$powershell" -NoProfile -Command "winget install --interactive --exact --source winget dorssel.usbipd-win" || true
  [ -e "$usbipd" ] || { echo "O usbipd-win não ficou instalado. Corre outra vez: npm run setup:usb"; exit 1; }
fi

echo "A partilhar o sensor com a WSL. Aceita o pedido do Windows…"
share="try { \$p = Start-Process -FilePath 'C:\\Program Files\\usbipd-win\\usbipd.exe' -ArgumentList 'bind --hardware-id $sensor' -Verb RunAs -Wait -PassThru -ErrorAction Stop } catch { exit 1 }; exit \$p.ExitCode"
"$powershell" -NoProfile -Command "$share" || {
  echo "O Windows não partilhou o sensor. Confirma que está ligado e que aceitaste o pedido, e corre outra vez: npm run setup:usb"
  exit 1
}

echo "Pronto. Se ainda não o fizeste, corre agora: npm run setup:wsl"
