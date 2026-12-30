const RETRY_MS = 1000;

/** Keeps a connection to the bridge open, coming back by itself if it restarts. */
export function connectToBridge({ onStatus, onFrame }) {
  const socket = new WebSocket(`ws://${location.host}/hands`);
  socket.onmessage = ({ data }) => {
    const { type, ...message } = JSON.parse(data);
    if (type === 'frame') onFrame(message);
    else onStatus(message);
  };
  socket.onclose = () => {
    onStatus({ state: 'offline' });
    setTimeout(() => connectToBridge({ onStatus, onFrame }), RETRY_MS);
  };
}
