# DJ Leap

Controla objetos 3D no browser com as mãos, através de um sensor Leap Motion. Corre todo na WSL.

As tuas duas mãos aparecem em 3D em tempo real, mesmo quando um objeto as tapa. Junta o polegar e o indicador num objeto para o agarrar, mexe e roda a mão para o mover, e abre os dedos para o largar. O painel 2D muda o tamanho, a rotação e a cor do objeto.

## Arrancar sem sensor

Na WSL, com Node.js 22.12 ou mais recente:

```bash
npm install
npm run demo
```

Abre <http://localhost:8080> no browser. As mãos são simuladas.

## Ligar o sensor

### 1. Windows, só na primeira vez

A WSL não tem acesso próprio ao USB. O `usbipd-win` passa-lhe o sensor, e é a única coisa a instalar no Windows. Num PowerShell de administrador:

```powershell
winget install --interactive --exact dorssel.usbipd-win
```

Abre outro PowerShell de administrador e corre:

```powershell
usbipd list
usbipd bind --busid <BUSID>
```

`<BUSID>` é o valor da primeira coluna na linha do Leap Motion Controller (`f182:0003`).

### 2. WSL, só na primeira vez

```bash
npm run setup:wsl
```

Descarrega cerca de 920 MB, instala o Hyperion 6.2.0 da Ultraleap e dá-lhe acesso ao sensor. Pede a tua password e mostra a licença da Ultraleap para aceitares.

### 3. Sempre que quiseres usar

```bash
npm run dev
```

O comando pede o sensor ao Windows e arranca tudo. Enquanto o sensor estiver na WSL, o Windows não o pode usar. Para o devolver, desliga e volta a ligar o cabo.

## Se algo não funcionar

| Mensagem | O que fazer |
| --- | --- |
| LeapC não encontrada | Corre `npm run setup:wsl`. |
| Falta o usbipd-win no Windows | Segue o passo 1. |
| O Windows não entregou o sensor | Confirma o cabo e o `usbipd bind` do passo 1. |
| O serviço da Ultraleap não está a correr | `sudo systemctl restart ultraleap-hand-tracking-service`, e vê o motivo com `journalctl -u ultraleap-hand-tracking-service`. |
| O serviço não vê o sensor | O `lsusb` deve mostrar `f182:0003`. Se mostrar, reinicia o serviço com o comando acima. |
| A porta 8080 já está ocupada | Define outra, por exemplo `PORT=8090 npm run dev`. |

## Como está feito

```
sensor → serviço da Ultraleap → server/ (Express) → WebSocket → src/ (Vite, React)
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Express com o Vite, para desenvolver. A página atualiza-se quando editas. |
| `npm run demo` | O mesmo, com mãos simuladas. |
| `npm run build` e `npm start` | Constrói o front-end e serve a versão final. |
| `npm test` | Testes. |

- `server/leap.js` lê as mãos diretamente da biblioteca LeapC, que vem com o software da Ultraleap. Não há nada para compilar.
- `server/wsl.js` pede o sensor ao Windows.
- `server/server.js` tem o Express e o WebSocket. Só aceita ligações deste computador.
- `src/scene/` é a cena 3D em React Three Fiber. `grab.js` decide quando se agarra, move e larga um objeto.
- `src/ui/` é o painel 2D em RSuite.
- `src/store/` é o estado em Redux: sensor, objetos e definições.
- `src/hands.js` guarda a posição das mãos fora do Redux. Chegam umas 110 vezes por segundo, e passá-las pelo Redux obrigaria o React a redesenhar a interface a esse ritmo.

Cada leitura chega assim, em milímetros a partir do sensor (x para a direita, y para cima, z na tua direção):

```js
{
  type: 'frame', id, timestamp, fps,
  hands: [{
    id, side: 'left' | 'right',
    pinch, grab,                 // de 0 a 1
    palm: { position, normal, direction, orientation, velocity, width },
    arm: { from, to, width },
    fingers: [{ extended, width, joints: [/* 5 pontos, do pulso à ponta */] }]  // do polegar ao mindinho
  }]
}
```
