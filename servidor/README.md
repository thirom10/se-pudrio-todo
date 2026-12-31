# Servidor de salas

Presenta a los jugadores para que sus navegadores se conecten directo: de a dos, o en grupos de hasta ocho
con el que armó la sala. Es un solo archivo
([`servidor.ts`](servidor.ts)), sin dependencias ni base de datos: las salas viven en memoria y se borran
solas. La pelea no pasa por acá. Cómo encaja con el juego está en [docs/ONLINE.md](../docs/ONLINE.md).

## Probarlo en tu compu

```bash
node servidor/servidor.ts   # Node 22.18 o más nuevo
npm run dev                 # en otra terminal: ya apunta a http://localhost:8787
```

Abrí el juego en dos ventanas, una al lado de la otra. En pestañas de la misma ventana no sirve: el
navegador frena la que no se ve.

## Instalarlo en el VPS

1. **Subdominio.** Creá uno que apunte al VPS, por ejemplo `salas.tudominio.com`. Hace falta porque el
   juego está en https y el navegador no lo deja hablar con algo que no lo esté.
2. **Copiá esta carpeta** al VPS y prendelo:

   ```bash
   cd servidor
   docker compose up -d --build
   curl http://127.0.0.1:8787/salud   # {"salas":0}
   ```

   Sin Docker: `ORIGENES=https://thirom10.github.io node servidor.ts`, con systemd o pm2 para que arranque
   solo.

3. **Proxy con https.** Según lo que tengas:

   ```nginx
   # nginx (el certificado, con certbot --nginx -d salas.tudominio.com)
   server {
     server_name salas.tudominio.com;
     location / {
       proxy_pass http://127.0.0.1:8787;
       proxy_http_version 1.1;
       proxy_set_header Connection "";
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_buffering off;
       proxy_read_timeout 1h;
     }
   }
   ```

   ```
   # Caddy (saca el certificado solo)
   salas.tudominio.com {
     reverse_proxy 127.0.0.1:8787
   }
   ```

4. **Comprobá** desde tu compu que `https://salas.tudominio.com/salud` responda.
5. **Avisale al juego:** poné la dirección en `EN_EL_VPS`, en
   [`src/online/config.ts`](../src/online/config.ts), y mergealo. Recién ahí aparece "Crear una sala".

## Que se conecten todos (TURN)

Con lo de arriba se conecta la mayoría. En algunas redes (4G, oficinas) no se puede ir directo y hace falta
un intermediario. Cloudflare tiene uno gratis hasta 1.000 GB por mes, y una hora de pelea usa unos 60 MB:

1. En el panel de Cloudflare, **Realtime → TURN**, creá una clave.
2. Al lado de `docker-compose.yml`, un archivo `.env`:

   ```
   TURN_ID=el id de la clave
   TURN_TOKEN=el token
   ```

3. `docker compose up -d`. En `docker compose logs` tiene que decir `TURN sí`.

El token queda en el VPS: a los navegadores les llegan credenciales que vencen a las seis horas.

Los mini juegos no lo necesitan: al celular o a la compu que no puede ir directo, lo suyo le pasa por este servidor.

## Mantenerlo

- Casi no se toca: solo cuando cambia `servidor.ts`. Los cambios del juego no lo afectan.
- Los grupos se sumaron después. Las salas de dos funcionan igual con el servidor viejo y con el nuevo, así
  que no importa si se actualiza antes o después que el juego: hasta entonces, las salas de más de dos
  avisan que falta actualizarlo.
- Para actualizarlo: copiar la carpeta de nuevo y `docker compose up -d --build`. Al reiniciar se pierden
  las salas que esperan a alguien; las peleas en curso siguen, porque van directo.
- Si algo falla: `docker compose logs --tail 50`.

| Variable | Para qué | Si falta |
|---|---|---|
| `PUERTO` | dónde escucha | `8787` |
| `ORIGENES` | páginas que lo pueden usar, separadas por coma | la de GitHub Pages y localhost |
| `TURN_ID`, `TURN_TOKEN` | clave de TURN de Cloudflare | solo conexión directa |
