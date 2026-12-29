/**
 * Para probar los celulares en casa, en los mini juegos o de joystick en los demás, sin publicar nada: prende el
 * servidor de salas y el juego en la red de casa, así los celulares que estén en el mismo wifi pueden entrar. Es `npm run celulares`.
 *
 * Los que usan el movimiento o la cámara piden https: `npm run celulares:https`, con un certificado inventado.
 */
import { networkInterfaces } from 'node:os';
import { createServer } from 'vite';
import { inventarCertificado } from './certificado.ts';
import { crearServidor } from './servidor.ts';

const PUERTO_SALAS = 8787;
/** Con https va fijo: las salas pasan por acá mismo, y el juego tiene que saberlo antes de prender. */
const PUERTO_HTTPS = 5443;
const conHttps = process.argv.includes('--https');

/** La dirección de esta compu en el wifi. Las placas virtuales (WSL, Docker, VPN) van al final. */
const direcciones = Object.entries(networkInterfaces())
  .flatMap(([placa, lista]) =>
    (lista ?? [])
      .filter((d) => d.family === 'IPv4' && !d.internal)
      .map((d) => ({
        ip: d.address,
        rara: /vethernet|wsl|docker|virtual|vmware|vpn|tailscale|br-|tun/i.test(placa) ? 1 : 0,
        lejos: d.address.startsWith('192.168.') ? 0 : d.address.startsWith('10.') ? 1 : 2,
      })),
  )
  .sort((a, b) => a.rara - b.rara || a.lejos - b.lejos);
const ip = process.argv.slice(2).find((x) => /^\d+(\.\d+){3}$/.test(x)) ?? direcciones[0]?.ip;
if (!ip) {
  console.error('Esta compu no está conectada a ninguna red.');
  process.exit(1);
}

// El juego lee de acá dónde están las salas (`src/online/config.ts`).
const segura = `https://${ip}:${PUERTO_HTTPS}`;
process.env.VITE_SERVIDOR_ONLINE = conHttps ? segura : `http://${ip}:${PUERTO_SALAS}`;
const juego = await createServer({
  server: conHttps
    ? {
        host: true,
        port: PUERTO_HTTPS,
        strictPort: true,
        https: inventarCertificado(ip),
        // Desde una página con https no se puede hablar con un servidor sin https: las salas van por el mismo lado.
        proxy: {
          '/salas': {
            target: `http://127.0.0.1:${PUERTO_SALAS}`,
            headers: { origin: segura },
            xfwd: true,
          },
        },
      }
    : { host: true },
});
await juego.listen();
const { port } = juego.httpServer!.address() as { port: number };
const pagina = conHttps ? segura : `http://${ip}:${port}`;

crearServidor({ origenes: [pagina, `http://localhost:${port}`] })
  .on('error', () => {
    console.error(`El puerto ${PUERTO_SALAS} está ocupado: cerrá el otro servidor de salas.`);
    process.exit(1);
  })
  .listen(PUERTO_SALAS, () => {
    console.log(`\n  Abrí esto en la compu:  ${pagina}/se-pudrio-todo/?juego=minis`);
    console.log('  Y escaneá el QR con celulares que estén en el mismo wifi.');
    if (conHttps) {
      console.log(
        '  La primera vez, la compu y cada celular avisan que la conexión no es privada:',
      );
      console.log('  es esta compu. Tocá Avanzado (o Mostrar detalles) y seguí igual.');
    } else console.log('  Para los que usan el movimiento o la cámara: npm run celulares:https');
    console.log(
      `  Para usarlos en los demás juegos: ${pagina}/se-pudrio-todo/ y «Conectar un celular».`,
    );
    console.log('  Si Windows pregunta por el firewall, permitilo en redes privadas.');
    const otras = direcciones.map((d) => d.ip).filter((d) => d !== ip);
    if (otras.length)
      console.log(
        `  ¿No entran? Probá con otra dirección: npm run celulares${conHttps ? ':https' : ''} -- ${otras[0]}`,
      );
    console.log('');
  });
