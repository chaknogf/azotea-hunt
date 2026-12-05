# Búsqueda de pistas · Finca La Azotea

Angular 19 (mobile-first) + servidor WebSocket (Node) para jugar en tiempo real.
Gestor de paquetes: **pnpm** (frontend y servidor).

- **App:** https://azotea-hunt.vercel.app
- **Backend:** wss://azotea-hunt.fly.dev
- **Repo:** https://github.com/chaknogf/azotea-hunt

## Local
```bash
pnpm install && pnpm server:install
pnpm server     # terminal 1 → ws://localhost:8080
pnpm start      # terminal 2 → http://localhost:4200
```
Para probar con celulares en la misma wifi abre `http://TU_IP:4200` (la app usa `ws://TU_IP:8080`).

## 1) Backend en Fly.io
La app ya está creada como `azotea-hunt` (región `dfw`, una sola máquina).
Para desplegar cambios:
```bash
cd server
fly deploy --remote-only --ha=false
```
Deja **una sola máquina** (el estado vive en memoria). El backend queda en
`wss://azotea-hunt.fly.dev`, que ya está configurado en `src/app/config.ts`.
Si cambias de nombre de app, actualiza `server/fly.toml` y `src/app/config.ts`.
Si necesitas crearla desde cero:
```bash
cd server
fly launch --no-deploy --copy-config   # elige un nombre único si "azotea-hunt" está tomado
fly deploy --remote-only --ha=false
```

## 2) Frontend en Vercel
Sube el repo (raíz) a GitHub → Import en Vercel. `vercel.json` ya trae build con
pnpm, carpeta de salida (`dist/app/browser`) y rewrites. Vercel detecta
`pnpm-lock.yaml` automáticamente.

## Cómo se juega en la app
Cada equipo entra con el código de sala y su nombre. Los equipos envían foto (+10) y respuesta bonus (+5); el juez las aprueba o rechaza y recién ahí suman. Máximo 165.
# azotea-hunt
# azotea-hunt
# azotea-hunt
