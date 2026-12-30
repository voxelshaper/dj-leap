# DJ Leap

Controla objetos 3D no browser com as mãos, através de um sensor Leap Motion.

O protótipo mostra as tuas duas mãos em tempo real e três objetos. Junta o polegar e o indicador num objeto para o agarrar, mexe e roda a mão para o mover, e abre os dedos para o largar.

## Instalar

Precisas de duas coisas no computador onde o sensor está ligado:

1. **Software da Ultraleap**, na [página de downloads](https://www.ultraleap.com/downloads/leap-controller/). Escolhe a versão para Windows, Mac com Apple Silicon ou Mac com Intel. Depois de instalar, abre o Ultraleap Control Panel e confirma que ele mostra as tuas mãos.
2. **[Node.js](https://nodejs.org)** 20 ou mais recente.

Depois, na pasta do projeto:

```bash
npm install
npm start
```

Abre <http://localhost:8080> no browser e põe as mãos uns 20 cm acima do sensor.

### Ver sem sensor

```bash
npm run demo
```

Abre a mesma página com duas mãos simuladas.

### Projeto dentro da WSL

O sensor pertence ao Windows, por isso a WSL não o vê. Podes manter os ficheiros na WSL: o `npm start` deteta que está na WSL e usa o Node.js do Windows para falar com o sensor. O Node.js tem de estar instalado também no Windows.

Se isso falhar, copia o projeto para uma pasta do Windows e corre os mesmos comandos no PowerShell.

## Se algo não funcionar

| Mensagem | O que fazer |
| --- | --- |
| LeapC não encontrada | Instala o software da Ultraleap. Se está noutra pasta, indica o ficheiro `LeapC.dll` ou `libLeapC.dylib` na variável `LEAPC_PATH`. |
| O serviço da Ultraleap não responde | Abre o Ultraleap Control Panel. |
| Não encontro o sensor | Verifica o cabo USB e se o Control Panel vê o sensor. |
| A porta 8080 já está ocupada | Define outra na variável `PORT`. |

## Como funciona

```
sensor → serviço da Ultraleap → bridge/ (Node.js) → WebSocket → web/ (Three.js)
```

- `bridge/leap.js` lê as mãos diretamente da biblioteca LeapC, que vem com o software da Ultraleap. Não há nada para compilar.
- `bridge/simulator.js` produz mãos falsas no mesmo formato.
- `bridge/server.js` serve a página e envia as mãos por WebSocket. Só aceita ligações deste computador.
- `web/grab.js` decide quando se agarra, move e larga um objeto.
- `web/hand-model.js` desenha as mãos e `web/stage.js` cria a cena e os objetos.

Cada leitura chega à página assim (posições em milímetros, a partir do sensor: x para a direita, y para cima, z na tua direção):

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

Testes: `npm test`
