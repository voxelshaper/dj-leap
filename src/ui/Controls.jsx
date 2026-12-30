import { useDispatch, useSelector } from 'react-redux';
import { Button, ColorPicker, SegmentedControl, Slider } from 'rsuite';
import { OBJECTS, objectChanged, objectSelected, objectsReset } from '../store/objects.js';
import { pinchToGrabChanged } from '../store/settings.js';

const CHOICES = OBJECTS.map(({ id, name }) => ({ value: id, label: name }));
const COLOR_LABELS = {
  placeholder: 'Escolher cor',
  dialogTitle: 'Escolher cor',
  hue: 'Matiz',
  saturation: 'Saturação',
  brightness: 'Brilho',
  format: 'Formato',
  value: 'Código da cor',
  invalidColor: 'Escreve uma cor válida em HEX, RGB ou HSL.',
  done: 'Concluído',
};
const percent = (value) => `${Math.round(value * 100)}%`;

function LabelledSlider({ id, label, valueText, ...slider }) {
  return (
    <div className="field">
      <div className="field-label">
        <span id={id}>{label}</span>
        <output>{valueText}</output>
      </div>
      <Slider aria-labelledby={id} aria-valuetext={valueText} progress tooltip={false} {...slider} />
    </div>
  );
}

export function Controls() {
  const dispatch = useDispatch();
  const sensor = useSelector((store) => store.sensor);
  const pinchToGrab = useSelector((store) => store.settings.pinchToGrab);
  const selected = useSelector((store) => store.objects.selected);
  const { color, size, spin } = useSelector((store) => store.objects.items[selected]);
  const change = (changes) => dispatch(objectChanged({ id: selected, ...changes }));

  return (
    <aside className="controls">
      <section>
        <h2>Objeto</h2>
        <SegmentedControl
          block
          aria-label="Objeto a editar"
          data={CHOICES}
          value={selected}
          onChange={(id) => dispatch(objectSelected(id))}
        />
        <LabelledSlider
          id="size"
          label="Tamanho"
          valueText={percent(size)}
          min={0.5}
          max={1.6}
          step={0.05}
          value={size}
          onChange={(value) => change({ size: value })}
        />
        <LabelledSlider
          id="spin"
          label="Rotação"
          valueText={spin === 0 ? 'Parado' : `${Math.round(spin * 60)} rpm`}
          min={0}
          max={1.5}
          step={0.05}
          value={spin}
          onChange={(value) => change({ spin: value })}
        />
        <div className="field">
          <span className="field-label">Cor</span>
          <ColorPicker
            block
            disableAlpha
            cleanable={false}
            locale={COLOR_LABELS}
            aria-label="Cor do objeto"
            value={color}
            onChange={(value) => change({ color: value })}
          />
        </div>
        <Button block onClick={() => dispatch(objectsReset())}>
          Repor objetos
        </Button>
      </section>

      <section>
        <h2>Mãos</h2>
        <LabelledSlider
          id="pinch"
          label="Força para agarrar"
          valueText={percent(pinchToGrab)}
          min={0.5}
          max={0.95}
          step={0.05}
          value={pinchToGrab}
          onChange={(value) => dispatch(pinchToGrabChanged(value))}
        />
        <dl>
          <dt>Sensor</dt>
          <dd>{sensor.device ?? 'Nenhum'}</dd>
          <dt>Mãos visíveis</dt>
          <dd>{sensor.handCount}</dd>
          <dt>Leituras por segundo</dt>
          <dd>{sensor.readingsPerSecond}</dd>
        </dl>
      </section>
    </aside>
  );
}
