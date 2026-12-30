// WSL has no USB of its own. usbipd-win, on Windows, lends it the sensor.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { release } from 'node:os';
import path from 'node:path';

const SENSOR = 'f182:0003'; // the original Leap Motion Controller
const USBIPD = '/mnt/c/Program Files/usbipd-win/usbipd.exe';

export const insideWsl = process.platform === 'linux' && /microsoft/i.test(release());

export function sensorIsHere(devices = '/sys/bus/usb/devices') {
  if (!existsSync(devices)) return false;
  const read = (device, file) => {
    try {
      return readFileSync(path.join(devices, device, file), 'utf8').trim();
    } catch {
      return '';
    }
  };
  return readdirSync(devices).some((device) => `${read(device, 'idVendor')}:${read(device, 'idProduct')}` === SENSOR);
}

/** Asks Windows for the sensor, unless WSL already has it. Never throws: the page can start without it. */
export async function attachSensor() {
  if (sensorIsHere()) return;
  if (!existsSync(USBIPD)) {
    console.error('Falta o usbipd-win no Windows, que passa o sensor à WSL. Vê os passos no README.');
    return;
  }
  console.log('A pedir o sensor ao Windows…');
  const code = await new Promise((resolve) => {
    spawn(USBIPD, ['attach', '--wsl', '--hardware-id', SENSOR], { cwd: '/mnt/c', stdio: ['ignore', 'inherit', 'inherit'] })
      .on('error', () => resolve(1))
      .on('exit', resolve);
  });
  if (code !== 0) {
    console.error(
      'O Windows não entregou o sensor. Confirma que está ligado e, só na primeira vez,\n' +
        `corre num PowerShell de administrador: usbipd bind --hardware-id ${SENSOR}`,
    );
  }
}
