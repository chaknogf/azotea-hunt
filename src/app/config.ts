// Cambia 'azotea-hunt' por el nombre de tu app en Fly.io
const host = location.hostname;
export const WS_URL = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.')
  ? `ws://${host}:8080`
  : 'wss://azotea-hunt.fly.dev';
