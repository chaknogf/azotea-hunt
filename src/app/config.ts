// Cambia 'azotea-hunt' por el nombre de tu app en Fly.io
export const WS_URL = location.hostname === 'localhost' || location.hostname.startsWith('192.168.')
  ? `ws://${location.hostname}:8080`
  : 'wss://azotea-hunt.fly.dev';
