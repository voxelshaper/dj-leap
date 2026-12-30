#!/usr/bin/env bash
# Prepares everything the sensor needs, from WSL. Safe to run again: it skips what is already done.
#  1. Windows: installs usbipd-win, the only thing needed there, and shares the sensor with WSL.
#  2. WSL: installs Ultraleap's hand tracking and gives it the sensor.
# Windows asks for permission in its own window, sudo asks for your password, and Ultraleap's
# installer shows its licence.
set -euo pipefail

sensor=f182:0003 # the original Leap Motion Controller
usbipd='/mnt/c/Program Files/usbipd-win/usbipd.exe'
powershell=/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe
version=6.2.0
package="tracking-software-linux-x64-$version.deb"
url="https://s3.eu-west-1.amazonaws.com/downloads.ultraleap.com/software/tracking-software/$version/$package"
downloads=/var/tmp/dj-leap # outside the home folder, so that apt can read it

stop() {
  echo "$1 Depois corre outra vez: npm run setup"
  exit 1
}

[ -x "$powershell" ] || { echo "Não encontro o PowerShell do Windows. Corre isto dentro da WSL."; exit 1; }
cd /mnt/c # Windows programs complain about starting in a WSL folder

echo "1/2 Sensor no Windows"
if [ ! -e "$usbipd" ]; then
  echo "A instalar o usbipd-win. Aceita o pedido do Windows e segue a janela do instalador…"
  # --interactive, because a silent install may restart the computer without asking.
  "$powershell" -NoProfile -Command "winget install --interactive --exact --source winget dorssel.usbipd-win" || true
  [ -e "$usbipd" ] || stop "O usbipd-win não ficou instalado."
fi

line=$("$usbipd" list | tr -d '\r' | sed '/^Persisted:/,$d' | grep -i "$sensor" || true)
case "$line" in
  '') stop "O Windows não vê o sensor. Confirma o cabo." ;;
  *'Not shared'*)
    echo "A partilhar o sensor com a WSL. Aceita o pedido do Windows…"
    share="try { \$p = Start-Process -FilePath 'C:\\Program Files\\usbipd-win\\usbipd.exe' -ArgumentList 'bind --hardware-id $sensor' -Verb RunAs -Wait -PassThru -ErrorAction Stop } catch { exit 1 }; exit \$p.ExitCode"
    "$powershell" -NoProfile -Command "$share" || stop "O Windows não partilhou o sensor. Confirma que aceitaste o pedido."
    ;;
  *Attached*)
    # Takes the sensor back while the drivers change. This also frees a service that is stuck on it.
    timeout 20 "$usbipd" detach --hardware-id "$sensor" || stop "O sensor não respondeu. Desliga o cabo e volta a ligá-lo."
    sleep 2
    ;;
esac
echo "Sensor partilhado."

echo "2/2 Software da Ultraleap na WSL"
if ! dpkg-query -W -f='${Status}' ultraleap-hand-tracking-service 2>/dev/null | grep -q 'ok installed'; then
  echo "A descarregar a versão $version (cerca de 920 MB)…"
  mkdir -p "$downloads"
  curl --fail --location --continue-at - --output "$downloads/$package" "$url"
  sudo apt-get update
  sudo apt-get install -y "$downloads/$package"
  rm -r "$downloads"
fi

# Ultraleap's own rule is split over several lines, so udev does not apply it.
sudo tee /etc/udev/rules.d/99-dj-leap.rules >/dev/null <<'RULES'
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="f182", ATTR{idProduct}=="0003", GROUP="plugdev", MODE="0660"
RULES
# Linux's camera driver would open the sensor at the same time as Ultraleap's service, which talks to it directly.
echo 'blacklist uvcvideo' | sudo tee /etc/modprobe.d/dj-leap.conf >/dev/null
echo 'vhci-hcd' | sudo tee /etc/modules-load.d/dj-leap.conf >/dev/null
if grep -q '^uvcvideo ' /proc/modules; then
  sudo timeout 20 modprobe -r uvcvideo || stop "O driver de câmaras do Linux está ocupado. Desliga o cabo do sensor e volta a ligá-lo."
fi
sudo modprobe vhci-hcd
sudo udevadm control --reload
sudo systemctl enable --quiet ultraleap-hand-tracking-service
sudo timeout 30 systemctl restart ultraleap-hand-tracking-service || stop "O serviço da Ultraleap não reiniciou. Desliga o cabo do sensor e volta a ligá-lo."

echo "Pronto. Agora corre: npm run dev"
