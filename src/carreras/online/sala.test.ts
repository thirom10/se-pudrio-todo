/**
 * Varias compus enteras contra el servidor de salas de verdad: cada una con sus propios módulos, su sala y
 * su carrera. Lo único de mentira es el WebRTC, que entrega tarde y pierde paquetes, y el reloj, que
 * corre más rápido.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sortear } from '../motor/azar';
import { manejar } from '../motor/cpu';
import type { Carrera, MemoriaCpu } from '../motor/tipos';
import { aBits } from './volantes';

/** El servidor es de Node y esto se revisa como código de navegador: se declara solo lo que se usa. */
interface Servidor {
  listen: (puerto: number, host: string, listo: () => void) => void;
  address: () => { port: number };
  closeAllConnections: () => void;
  close: () => void;
}
const [traerServidor] = Object.values(
  import.meta.glob<{ crearServidor: (o: { origenes: string[]; porMinuto: number }) => Servidor }>(
    '../../../servidor/servidor.ts',
  ),
);

const PAGINA = 'https://juego.test';
const azar = { azar: 7 };
const dormir = (ms = 0) => new Promise((listo) => setTimeout(listo, ms));

/* ---------- El reloj y los cables ---------- */

let reloj = 0;
let enViaje: { llega: number; orden: number; hacer: () => void }[] = [];
let correlativo = 0;
const despues = (ms: number, hacer: () => void) =>
  void enViaje.push({ llega: reloj + ms, orden: ++correlativo, hacer });

class Canal {
  readyState = 'connecting';
  bufferedAmount = 0;
  binaryType = '';
  otro: Canal | null = null;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  readonly pc: Pc;
  readonly rapido: boolean;
  /** El seguro no pierde ni desordena. */
  private ultimo = 0;
  constructor(pc: Pc, rapido: boolean) {
    this.pc = pc;
    this.rapido = rapido;
  }
  send(datos: string | Uint8Array): void {
    const { ida, variacion, perdida } = this.pc.calidad;
    if (this.rapido && sortear(azar) < perdida) return;
    let demora = Math.max(1, ida + (sortear(azar) * 2 - 1) * variacion);
    if (!this.rapido) {
      this.ultimo = Math.max(this.ultimo + 0.001, reloj + demora);
      demora = this.ultimo - reloj;
    }
    const data = typeof datos === 'string' ? datos : datos.slice().buffer;
    const { otro } = this;
    despues(demora, () => otro?.readyState === 'open' && otro.onmessage?.({ data }));
  }
}

const pcs = new Map<string, Pc>();
let malaSuerte = 0;

class Pc {
  readonly id = `pc${++correlativo}`;
  /** Cada conexión, distinta: de la misma ciudad a otro país. */
  readonly calidad = [
    { ida: 12, variacion: 4, perdida: 0 },
    { ida: 60, variacion: 35, perdida: 0.1 },
    { ida: 140, variacion: 30, perdida: 0.05 },
  ][Math.floor(malaSuerte++ / 2) % 3]!;
  connectionState = 'new';
  localDescription: { type: string; sdp: string; toJSON: () => object } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  onicecandidate: ((e: { candidate: { toJSON: () => object } | null }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  readonly canales: Canal[] = [];
  constructor() {
    pcs.set(this.id, this);
  }
  createDataChannel(_: string, { id }: { id: number }): Canal {
    return (this.canales[id] = new Canal(this, id === 1));
  }
  createOffer = async () => ({ type: 'offer', sdp: this.id });
  createAnswer = async () => ({ type: 'answer', sdp: this.id });
  async setLocalDescription(d: { type: string; sdp: string }): Promise<void> {
    this.localDescription = { ...d, toJSON: () => d };
    this.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: this.id }) } });
    this.conectar();
  }
  async setRemoteDescription(d: { type: string; sdp: string }): Promise<void> {
    this.remoteDescription = d;
    this.conectar();
  }
  addIceCandidate = async () => {};
  restartIce(): void {}
  private conectar(): void {
    const otra = pcs.get(this.remoteDescription?.sdp ?? '');
    if (!otra?.remoteDescription || !otra.localDescription || !this.localDescription) return;
    for (const [a, b] of [
      [this, otra],
      [otra, this],
    ] as const)
      despues(20, () => {
        a.connectionState = 'connected';
        a.canales.forEach((c, i) => {
          c.otro = b.canales[i]!;
          c.readyState = 'open';
          c.onopen?.();
        });
        a.onconnectionstatechange?.();
      });
  }
  close(): void {
    for (const c of this.canales) {
      c.readyState = 'closed';
      const { otro } = c;
      despues(30, () => {
        if (!otro || otro.readyState === 'closed') return;
        otro.readyState = 'closed';
        otro.onclose?.();
      });
    }
  }
}

/** Lo justo de `EventSource`, que Node no trae. */
class Eventos {
  onmessage: ((e: { data: string }) => void) | null = null;
  private readonly corte = new AbortController();
  constructor(url: string) {
    void (async () => {
      const r = await fetch(url, { signal: this.corte.signal });
      let texto = '';
      for await (const parte of r.body!.pipeThrough(new TextDecoderStream())) {
        texto += parte;
        const trozos = texto.split('\n\n');
        texto = trozos.pop()!;
        for (const t of trozos) {
          const data = /^data: (.*)$/m.exec(t)?.[1];
          if (data) this.onmessage?.({ data });
        }
      }
    })().catch(() => {});
  }
  close(): void {
    this.corte.abort();
  }
}

/* ---------- Una compu ---------- */

function conductor(semilla: number) {
  const suyo = { azar: semilla };
  const cpu: MemoriaCpu = { carril: 0, cambio: 0, conPoder: 0, punto: 0.8, trabado: 0, reversa: 0 };
  return (c: Carrera, n: number) => {
    const copia = { ...c, azar: suyo.azar };
    const v = manejar(copia, { ...c.karts[n]!, cpu });
    suyo.azar = copia.azar;
    return aBits(v);
  };
}

async function prenderCompu(semilla: number) {
  vi.resetModules();
  const { useSala, yaCargue, anotarHuellas } = await import('./useSala');
  const { useCarreras } = await import('../estado');
  const maneja = conductor(semilla);
  let carrera: Carrera | null = null;
  let cuadros = 0;
  return {
    sala: useSala.getState,
    carreras: useCarreras.getState,
    /** Lo que hace `useLoop` en cada cuadro. */
    cuadro: (dt: number) => {
      const e = useCarreras.getState();
      if (!e.enLinea || !e.carrera) return;
      if (carrera !== e.carrera) [carrera, cuadros] = [e.carrera, 0];
      if (++cuadros === 3) yaCargue();
      const nuevos = e.enLinea.cuadro(dt, () => maneja(e.carrera!, e.yo));
      anotarHuellas(e.enLinea.sacarHuellas());
      e.publicar(e.enLinea.alfa, nuevos);
      const yo = e.carrera.karts[e.yo]!;
      if (yo.llegada !== null && e.carrera.tick - yo.llegada > 180) e.terminar();
    },
  };
}
type Compu = Awaited<ReturnType<typeof prenderCompu>>;

let compus: Compu[] = [];
let servidor: Servidor;

/** Pasa el tiempo hasta que se cumpla algo. */
async function hasta(que: () => boolean, maximo = 300_000): Promise<void> {
  const tope = reloj + maximo;
  while (!que()) {
    if (reloj > tope) throw new Error(`No pasó en ${maximo} ms: ${String(que)}`);
    for (let i = 0; i < 60; i++) {
      reloj += 1000 / 60;
      const llegan = enViaje
        .filter((v) => v.llega <= reloj)
        .sort((a, b) => a.llega - b.llega || a.orden - b.orden);
      enViaje = enViaje.filter((v) => v.llega > reloj);
      for (const v of llegan) v.hacer();
      for (const c of compus) c.cuadro(1 / 60);
      if (que()) break;
    }
    // Un respiro para lo que pasa por el servidor.
    await dormir(corriendo() ? 0 : 3);
  }
}
const corriendo = () => compus.some((c) => c.carreras().pantalla === 'carrera');

beforeEach(async () => {
  [reloj, enViaje, malaSuerte, compus] = [0, [], 0, []];
  const { crearServidor } = await traerServidor!();
  servidor = crearServidor({ origenes: [PAGINA], porMinuto: 1000 });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = globalThis.fetch;
  vi.stubEnv('VITE_SERVIDOR_ONLINE', base);
  vi.stubGlobal('fetch', (url: string, o: RequestInit = {}) =>
    pedir(url, { ...o, headers: { ...o.headers, Origin: PAGINA } }),
  );
  vi.stubGlobal('RTCPeerConnection', Pc);
  vi.stubGlobal('EventSource', Eventos);
  vi.stubGlobal('navigator', {
    sendBeacon: (url: string, body: string) =>
      void fetch(url, { method: 'POST', body }).catch(() => {}),
  });
});
afterEach(async () => {
  for (const c of compus) c.sala().salir();
  await dormir(20);
  servidor.closeAllConnections();
  servidor.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** `n` compus en la misma sala; la primera la armó. */
async function sala(n: number): Promise<Compu[]> {
  const jefe = await prenderCompu(1);
  compus.push(jefe);
  await jefe.sala().crear();
  expect(jefe.sala()).toMatchObject({ estado: 'adentro', yo: 1 });
  expect(jefe.carreras().pantalla).toBe('sala');
  for (let i = 1; i < n; i++) {
    const c = await prenderCompu(i + 1);
    compus.push(c);
    void c.sala().entrar(`https://x.test/?juego=carreras&sala=${jefe.sala().codigo}`);
    await hasta(() => c.sala().estado === 'adentro' && jefe.sala().gente.length === i + 1);
  }
  await hasta(() => compus.every((c) => c.sala().gente.length === n));
  return compus;
}

const tabla = (c: Compu) => {
  const { firme } = c.carreras().enLinea!.linea;
  return firme.karts
    .filter((k) => k.humano)
    .sort((a, b) => a.llegada! - b.llegada!)
    .map((k) => [k.id, k.llegada]);
};
const llegaron = (c: Compu) =>
  c.carreras().pantalla === 'resultados' &&
  c.carreras().enLinea!.linea.firme.karts.every((k) => !k.humano || k.llegada !== null);

describe('una sala de carreras contra el servidor de verdad', () => {
  it('cuatro entran, eligen, corren hasta el final con la misma tabla y vuelven a correr', async () => {
    const [jefe, b, c, d] = (await sala(4)) as [Compu, Compu, Compu, Compu];
    // Todos querían el mismo corredor: cada uno quedó con uno.
    const elegidos = () => jefe.sala().gente.map((p) => p.corredor);
    expect(new Set(elegidos()).size).toBe(4);
    const deC = c.sala().gente.find((p) => p.lugar === c.sala().yo)!.corredor;
    b.sala().elegir({ corredor: deC });
    c.sala().elegir({ corredor: 'jesus' });
    // Solo el jefe decide la pista y larga.
    d.sala().elegir({ pista: 'barrio', cpu: 'sin' });
    d.sala().largar();
    jefe.sala().elegir({ pista: 'escritorio', cpu: 'dificil' });
    await hasta(() =>
      compus.every(
        (x) =>
          x.sala().pista === 'escritorio' &&
          x.sala().cpu === 'dificil' &&
          x.sala().gente.some((p) => p.corredor === 'jesus'),
      ),
    );
    expect(d.carreras().pantalla).toBe('sala');
    expect(c.carreras().corredor).toBe('jesus');

    jefe.sala().largar(11);
    await hasta(() => compus.every((x) => x.carreras().pantalla === 'carrera'));
    for (const x of compus) {
      const { carrera, yo } = x.carreras();
      expect(carrera!.karts).toHaveLength(7);
      expect(carrera!.karts[yo]).toMatchObject({ humano: true, id: x.carreras().corredor });
    }
    expect(new Set(compus.map((x) => x.carreras().yo)).size).toBe(4);
    await hasta(() => compus.every(llegaron));
    for (const x of compus) expect(tabla(x)).toEqual(tabla(jefe));
    // Y no fue porque no hubiera nada que corregir.
    expect(d.carreras().enLinea!.linea.correcciones.veces).toBeGreaterThan(100);
    // Lo que se ve en pantalla es esa misma tabla.
    for (const x of compus)
      for (const [id, llegada] of tabla(jefe))
        expect(x.carreras().carrera!.karts.find((k) => k.id === id)!.llegada).toBe(llegada);

    const primera = compus.map((x) => x.carreras().numero);
    jefe.sala().largar(12);
    await hasta(() => compus.every((x, i) => x.carreras().numero === primera[i]! + 1));
    await hasta(() => compus.every((x) => x.carreras().carrera!.tick > 600));

    // Uno se va en plena carrera: su kart sigue con la CPU y su lugar queda libre.
    b.sala().salir();
    expect(b.carreras().pantalla).toBe('garage');
    await hasta(() => c.sala().gente.length === 3);
    await hasta(() => c.carreras().enLinea!.autos().filter(Boolean).length === 1);
    // Alguien nuevo puede entrar mientras tanto, y espera en la sala.
    void b.sala().entrar(jefe.sala().codigo);
    await hasta(() => b.sala().estado === 'adentro');
    expect(b.sala().corriendo).toBe(true);
    expect(b.carreras().pantalla).toBe('sala');

    // El jefe corta y vuelven todos a la sala.
    jefe.sala().volverALaSala();
    await hasta(() => compus.every((x) => x.carreras().pantalla === 'sala' && !x.sala().corriendo));
    expect(d.sala().gente).toHaveLength(4);
  }, 60_000);

  it('si se va el que armó la sala, cada uno termina la carrera solo', async () => {
    const [jefe, b, c] = (await sala(3)) as [Compu, Compu, Compu];
    jefe.sala().largar(3);
    await hasta(() =>
      compus.every((x) => x.carreras().carrera && x.carreras().carrera!.tick > 900),
    );
    jefe.sala().salir();
    await hasta(() => b.sala().solo && c.sala().solo);
    expect(b.carreras().pantalla).toBe('carrera');
    const llego = (x: Compu) => x.carreras().pantalla === 'resultados';
    await hasta(() => llego(b) && llego(c));
    b.sala().salir();
    expect(b.carreras().pantalla).toBe('garage');
    expect(b.sala()).toMatchObject({ estado: 'libre', solo: false });
  }, 60_000);

  it('en la sala, si se cierra, avisa por qué', async () => {
    const [jefe, b] = (await sala(2)) as [Compu, Compu];
    jefe.sala().salir();
    await hasta(() => b.sala().estado === 'libre');
    expect(b.sala().aviso).toBe('Se fue el que armó la sala.');
    expect(b.carreras().pantalla).toBe('garage');
  });

  it('solo no se larga, entran seis y el séptimo no', async () => {
    const todos = await sala(6);
    expect(new Set(todos[0]!.sala().gente.map((p) => p.corredor)).size).toBe(6);
    const otro = await prenderCompu(9);
    compus.push(otro);
    await otro.sala().entrar(todos[0]!.sala().codigo);
    expect(otro.sala()).toMatchObject({ estado: 'libre', aviso: 'Esa sala ya está completa.' });
    await otro.sala().crear();
    otro.sala().largar();
    expect(otro.carreras().pantalla).toBe('sala');
  }, 30_000);

  it('códigos mal escritos y salas de pelea', async () => {
    const c = await prenderCompu(1);
    compus.push(c);
    await c.sala().entrar('ab');
    expect(c.sala().aviso).toMatch(/5 letras/);
    await c.sala().entrar('BBBBB');
    expect(c.sala().aviso).toMatch(/no existe/);
    const { crearGrupo } = await import('../../online/sala');
    const { codigo } = await crearGrupo(String(import.meta.env.VITE_SERVIDOR_ONLINE), 4, 'peleas');
    await c.sala().entrar(codigo);
    expect(c.sala()).toMatchObject({ estado: 'libre' });
    expect(c.sala().aviso).toMatch(/pelea/);
  });
});
