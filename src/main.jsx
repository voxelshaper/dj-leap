import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import 'rsuite/dist/rsuite-no-reset.min.css';
import './style.css';
import { App } from './App.jsx';
import { connectHands } from './hands.js';
import { store } from './store/index.js';

const disconnect = connectHands(store);
import.meta.hot?.dispose(disconnect);

createRoot(document.querySelector('#root')).render(
  <Provider store={store}>
    <App />
  </Provider>,
);
