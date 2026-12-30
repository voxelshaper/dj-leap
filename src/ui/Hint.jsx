import { useSelector } from 'react-redux';

const PROBLEMS = {
  offline: 'O servidor parou. Arranca-o no terminal com npm run dev.',
  connecting: 'A ligar ao sensor…',
  'no-service': 'O serviço da Ultraleap não está a correr. O terminal diz como o arrancar.',
  'no-device': 'Não encontro o sensor. O terminal diz o que verificar.',
};

export function Hint() {
  const { state, handCount } = useSelector((store) => store.sensor);
  const holding = useSelector((store) => store.objects.held.length > 0);

  let text = PROBLEMS[state];
  if (!text && handCount === 0) text = 'Põe as mãos uns 20 cm acima do sensor.';
  if (!text && holding) text = 'Mexe e roda a mão. Abre os dedos para largar.';
  text ??= 'Junta o polegar e o indicador num objeto para o agarrar.';

  return (
    <p className="hint" role="status">
      {text}
    </p>
  );
}
