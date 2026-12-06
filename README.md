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

## Despliegue

### Frontend (Vercel)
Conectado al repo de GitHub: cada push a `main` compila y publica en
https://azotea-hunt.vercel.app. `vercel.json` define build con pnpm, carpeta de
salida (`dist/app/browser`) y rewrites.

### Backend (Fly.io)
GitHub Actions despliega automáticamente cuando cambia algo en `server/`
(`.github/workflows/deploy-server.yml`) usando el secret `FLY_API_TOKEN`.
También puede desplegarse a mano:
```bash
cd server
fly deploy --remote-only --ha=false
```

La app ya existe como `azotea-hunt` en la región `dfw`, con **una sola máquina**
(el estado del juego vive en memoria; `--ha=false` evita crear una segunda).
El backend queda en `wss://azotea-hunt.fly.dev`, configurado en `src/app/config.ts`.
Si cambias de nombre de app, actualiza `server/fly.toml`, `src/app/config.ts` y
el token de Fly en GitHub. Si necesitas crearla desde cero:
```bash
cd server
fly launch --no-deploy --copy-config   # elige un nombre único si "azotea-hunt" está tomado
fly deploy --remote-only --ha=false
```

### CI
`.github/workflows/ci.yml` instala con pnpm y compila en cada push a `main` y
en cada pull request.

## Cómo se juega en la app
Cada equipo entra con el código de sala y su nombre. Los equipos envían foto (+10) y respuesta bonus (+5); el juez las aprueba o rechaza y recién ahí suman. Máximo 170.

- **Pistas numeradas:** cada pista muestra su número en la lista y en la ficha, para ubicarlas rápido.
- **Pista 8 (El volcán gigante):** incluye un cronómetro del recorrido en bicicleta. Hay que pulsar **Inicio** al salir y **Fin** al llegar; el tiempo queda guardado en el celular y se envía al juez. Si el juez lo aprueba, otorga **+5 de bonus extra**.
- **Pistas realizadas:** toda pista con foto o respuesta enviada queda marcada como realizada, aunque el juez no la apruebe o la respuesta no sea correcta.
- **Resumen final:** el botón **“Finalizar y ver resumen”** genera un collage con las fotos del equipo, las fotos de las pistas y los puntos obtenidos. Se puede descargar o compartir.
