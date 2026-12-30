import { connectToBridge } from './connection.js';
import { Grabber } from './grab.js';
import { HandModel } from './hand-model.js';
import { createStage } from './stage.js';

const HANDS_TIMEOUT_MS = 300;

const HINTS = {
  offline: 'Sem ligação aos dados das mãos. Arranca o DJ Leap no terminal com npm start.',
  connecting: 'A ligar ao sensor…',
  'no-service': 'O serviço da Ultraleap não responde. Abre o Ultraleap Control Panel.',
  'no-device': 'Não encontro o sensor. Verifica o cabo USB.',
};

const hint = document.querySelector('#hint');
const deviceLine = document.querySelector('#device');

let status = { state: 'connecting' };
let frame = null;
let frameTime = 0;

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function describe(hands, holding) {
  if (HINTS[status.state]) return HINTS[status.state];
  if (hands.length === 0) return 'Põe as mãos uns 20 cm acima do sensor.';
  if (holding) return 'Mexe e roda a mão. Abre os dedos para largar.';
  return 'Junta o polegar e o indicador num objeto para o agarrar.';
}

function start() {
  const stage = createStage(document.querySelector('#stage'));
  const grabber = new Grabber(stage.objects);
  const models = { left: new HandModel('#ff6b2c'), right: new HandModel('#3a35e0') };
  stage.scene.add(models.left, models.right);

  document.querySelector('#reset').addEventListener('click', () => {
    grabber.releaseAll();
    for (const object of stage.objects) object.userData.home();
  });

  connectToBridge({
    onStatus: (next) => (status = next),
    onFrame: (next) => {
      frame = next;
      frameTime = performance.now();
    },
  });

  stage.renderer.setAnimationLoop(() => {
    const live = status.state === 'ready' && frame && performance.now() - frameTime < HANDS_TIMEOUT_MS;
    const hands = live ? frame.hands : [];

    grabber.update(hands);
    models.left.visible = false;
    models.right.visible = false;
    for (const hand of hands) models[hand.side].show(hand, grabber.isHolding(hand.id));
    stage.render();

    setText(hint, describe(hands, hands.some((hand) => grabber.isHolding(hand.id))));
    setText(deviceLine, status.device ? `${status.device}${live ? `, ${Math.round(frame.fps)} leituras por segundo` : ''}` : '');
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  setText(hint, 'Este browser não conseguiu abrir gráficos 3D. Ativa a aceleração por hardware.');
}
