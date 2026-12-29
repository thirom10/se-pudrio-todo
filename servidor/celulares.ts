/**
 * Para probar los celulares en casa, en los mini juegos o de joystick en los demás, sin publicar nada: prende el servidor de salas y el juego en la red
 * de casa, así los celulares que estén en el mismo wifi pueden entrar. Es `npm run celulares`.
 */
import { networkInterfaces } from 'node:os';
import { createServer } from 'vite';
import { crearServidor } from './servidor.ts';

const PUERTO_SALAS = 8787;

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
const ip = process.argv[2] ?? direcciones[0]?.ip;
if (!ip) {
  console.error('Esta compu no está conectada a ninguna red.');
  process.exit(1);
}

// El juego lee de acá dónde están las salas (`src/online/config.ts`).
process.env.VITE_SERVIDOR_ONLINE = `http://${ip}:${PUERTO_SALAS}`;
const juego = await createServer({ server: { host: true } });
await juego.listen();
const { port } = juego.httpServer!.address() as { port: number };
const pagina = `http://${ip}:${port}`;

crearServidor({ origenes: [pagina, `http://localhost:${port}`] })
  .on('error', () => {
    console.error(`El puerto ${PUERTO_SALAS} está ocupado: cerrá el otro servidor de salas.`);
    process.exit(1);
  })
  .listen(PUERTO_SALAS, () => {
    console.log(`\n  Abrí esto en la compu:  ${pagina}/se-pudrio-todo/?juego=minis`);
    console.log('  Y escaneá el QR con celulares que estén en el mismo wifi.');
    console.log(
      `  Para usarlos en los demás juegos: ${pagina}/se-pudrio-todo/ y «Conectar un celular».`,
    );
    console.log('  Si Windows pregunta por el firewall, permitilo en redes privadas.');
    const otras = direcciones.map((d) => d.ip).filter((d) => d !== ip);
    if (otras.length)
      console.log(`  ¿No entran? Probá con otra dirección: npm run celulares -- ${otras[0]}`);
    console.log('');
  });
