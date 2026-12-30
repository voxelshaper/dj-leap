import { Scene } from './scene/Scene.jsx';
import { Controls } from './ui/Controls.jsx';
import { Hint } from './ui/Hint.jsx';

export function App() {
  return (
    <div className="app">
      <main className="stage">
        <Scene />
        <Hint />
      </main>
      <Controls />
    </div>
  );
}
