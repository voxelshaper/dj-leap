#!/usr/bin/env bash
# Installs Ultraleap's hand tracking for Linux inside WSL. Run once. Asks for your sudo password,
# and Ultraleap's installer shows its licence for you to accept.
set -euo pipefail

version=6.2.0
name="tracking-software-linux-x64-$version.deb"
url="https://s3.eu-west-1.amazonaws.com/downloads.ultraleap.com/software/tracking-software/$version/$name"
folder=/var/tmp/dj-leap # outside the home folder, so that apt can read it

if ! dpkg-query -W -f='${Status}' ultraleap-hand-tracking-service 2>/dev/null | grep -q 'ok installed'; then
  echo "A descarregar o software da Ultraleap $version (cerca de 920 MB)…"
  mkdir -p "$folder"
  curl --fail --location --continue-at - --output "$folder/$name" "$url"
  sudo apt-get update
  sudo apt-get install -y "$folder/$name"
  rm -r "$folder"
fi

# Ultraleap's own rule is split over several lines, so udev does not apply it.
echo "A dar ao serviço acesso ao sensor…"
sudo tee /etc/udev/rules.d/99-dj-leap.rules >/dev/null <<'RULES'
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="f182", ATTR{idProduct}=="0003", GROUP="plugdev", MODE="0660"
SUBSYSTEM=="video4linux", ATTRS{idVendor}=="f182", ATTRS{idProduct}=="0003", GROUP="plugdev", MODE="0660"
RULES
printf 'vhci-hcd\nuvcvideo\n' | sudo tee /etc/modules-load.d/dj-leap.conf >/dev/null
sudo modprobe -a vhci-hcd uvcvideo
sudo udevadm control --reload
sudo udevadm trigger
sudo systemctl enable ultraleap-hand-tracking-service
sudo systemctl restart ultraleap-hand-tracking-service

echo "Pronto. Agora corre: npm run dev"
