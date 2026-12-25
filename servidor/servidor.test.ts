import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearServidor } from './servidor.ts';
import type { Opciones } from './servidor.ts';

const PAGINA = 'https://juego.test';
let servidor: Server;
let base = '';

async function prender(opciones: Partial<Opciones> = {}) {
  servidor = crearServidor({ origenes: [PAGINA], ...opciones });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
}
afterEach(() => {
  servidor.closeAllConnections();
  servidor.close();
});

const mandar = (ruta: string, cuerpo: object = {}, origen = PAGINA) =>
  fetch(base + ruta, { method: 'POST', headers: { Origin: origen }, body: JSON.stringify(cuerpo) });
const crear = async () =>
  (await (await mandar('/salas')).json()) as { codigo: string; clave: string; iceServers: unknown };

/** Lee eventos hasta juntar `n`. */
async function escuchar(codigo: string, clave: string, n: number, ultimo = 0): Promise<unknown[]> {
  const r = await fetch(`${base}/salas/${codigo}/eventos?clave=${clave}`, {
    headers: { Origin: PAGINA, 'Last-Event-ID': String(ultimo) },
  });
  const lector = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let texto = '';
  const datos = () =>
    [...texto.matchAll(/^data: (.*)\n\n/gm)].map((m) => JSON.parse(m[1]!) as unknown);
  while (datos().length < n) {
    const { value, done } = await lector.read();
    if (done) break;
    texto += value;
  }
  void lector.cancel();
  return datos();
}

describe('servidor de salas', () => {
  it('dos entran a la misma sala y se pasan mensajes', async () => {
    await prender();
    const uno = await crear();
    expect(uno.codigo).toMatch(/^[B-Y346789]{5}$/);
    const dos = (await (await mandar(`/salas/${uno.codigo}/entrar`)).json()) as { clave: string };
    await mandar(`/salas/${uno.codigo}/mensajes`, { clave: uno.clave, datos: { hola: 1 } });
    await mandar(`/salas/${uno.codigo}/mensajes`, { clave: dos.clave, datos: 'chau' });
    expect(await escuchar(uno.codigo, uno.clave, 2)).toEqual([
      { tipo: 'entro' },
      { tipo: 'mensaje', datos: 'chau' },
    ]);
    expect(await escuchar(uno.codigo, dos.clave, 1)).toEqual([
      { tipo: 'mensaje', datos: { hola: 1 } },
    ]);
    // Al reconectarse recibe solo lo que se perdió.
    expect(await escuchar(uno.codigo, uno.clave, 1, 1)).toEqual([
      { tipo: 'mensaje', datos: 'chau' },
    ]);
  });

  it('no entra un tercero, ni nadie a una sala que no existe o ya se cerró', async () => {
    await prender();
    const { codigo, clave } = await crear();
    expect((await mandar('/salas/XXXXX/entrar')).status).toBe(404);
    expect((await mandar(`/salas/${codigo}/entrar`)).status).toBe(200);
    expect((await mandar(`/salas/${codigo}/entrar`)).status).toBe(409);
    expect((await mandar(`/salas/${codigo}/salir`, { clave })).status).toBe(204);
    expect((await mandar(`/salas/${codigo}/entrar`)).status).toBe(404);
  });

  it('sin la clave no se puede leer, escribir ni cerrar', async () => {
    await prender();
    const { codigo } = await crear();
    for (const que of ['mensajes', 'salir'])
      expect((await mandar(`/salas/${codigo}/${que}`, { clave: 'otra' })).status).toBe(403);
    const r = await fetch(`${base}/salas/${codigo}/eventos`, { headers: { Origin: PAGINA } });
    expect(r.status).toBe(403);
  });

  it('solo lo usan las páginas permitidas, con mensajes de tamaño razonable y sin insistir', async () => {
    await prender({ porMinuto: 3 });
    expect((await mandar('/salas', {}, 'https://otra.test')).status).toBe(403);
    const { codigo, clave } = await crear();
    const largo = { clave, datos: 'x'.repeat(70_000) };
    expect((await mandar(`/salas/${codigo}/mensajes`, largo)).status).toBe(413);
    await crear();
    await crear();
    expect((await mandar('/salas')).status).toBe(429);
  });

  it('con la clave de Cloudflare reparte sus servidores; si falla, siguen los comunes', async () => {
    const iceServers = [{ urls: ['turn:turn.test'], username: 'u', credential: 'c' }];
    const pedir = vi.fn(async () => new Response(JSON.stringify({ iceServers }), { status: 201 }));
    await prender({ turn: { id: 'ID', token: 'TOKEN' }, pedir });
    expect((await crear()).iceServers).toEqual(iceServers);
    const [url, opciones] = pedir.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/turn/keys/ID/credentials/generate-ice-servers');
    expect(opciones.headers).toMatchObject({ Authorization: 'Bearer TOKEN' });
    const callado = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    pedir.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    expect(JSON.stringify((await crear()).iceServers)).toContain('stun:');
    callado.mockRestore();
  });
});
