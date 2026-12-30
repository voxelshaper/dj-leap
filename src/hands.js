// Receives the hands from the server. The scene reads the latest ones on every animation
// frame with currentHands(); Redux only hears about what the 2D interface shows.
import { readingsMeasured, statusReceived } from './store/sensor.js';

const RETRY_MS = 1000;
const STALE_MS = 300;
const MEASURE_MS = 250;

let latest = null;
let latestTime = 0;

export function currentHands() {
  return latest && performance.now() - latestTime < STALE_MS ? latest.hands : [];
}

/** Keeps a connection to the server open, coming back by itself if it restarts. */
export function connectHands(store) {
  let socket;
  let retry;

  const connect = () => {
    socket = new WebSocket(`ws://${location.host}/hands`);
    socket.onmessage = ({ data }) => {
      const { type, ...message } = JSON.parse(data);
      if (type === 'frame') {
        latest = message;
        latestTime = performance.now();
      } else {
        store.dispatch(statusReceived(message));
      }
    };
    socket.onclose = () => {
      store.dispatch(statusReceived({ state: 'offline' }));
      retry = setTimeout(connect, RETRY_MS);
    };
  };
  connect();

  const measure = setInterval(() => {
    const handCount = currentHands().length;
    const live = latest && performance.now() - latestTime < STALE_MS;
    const readingsPerSecond = live ? Math.round(latest.fps) : 0;
    const shown = store.getState().sensor;
    if (shown.handCount !== handCount || shown.readingsPerSecond !== readingsPerSecond) {
      store.dispatch(readingsMeasured({ handCount, readingsPerSecond }));
    }
  }, MEASURE_MS);

  return () => {
    clearTimeout(retry);
    clearInterval(measure);
    socket.onclose = null;
    socket.close();
  };
}
