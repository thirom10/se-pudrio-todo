/**
 * Varias compus enteras contra el servidor de salas de verdad. Lo único de mentira es el WebRTC, que entrega
 * tarde y pierde paquetes, y el reloj, que corre más rápido.
 */
import { vi } from 'vitest';
import { sortear } from '../../carreras/motor/azar';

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
export const dormir = (ms = 0) => new Promise((listo) => setTimeout(listo, ms));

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

/* ---------- Prender y apagar ---------- */

let servidor: Servidor;

/** Antes de cada prueba: el servidor en esta compu y los navegadores de mentira. */
export async function prenderRed(): Promise<void> {
  [reloj, enViaje, malaSuerte] = [0, [], 0];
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
}

export async function apagarRed(): Promise<void> {
  await dormir(20);
  servidor.closeAllConnections();
  servidor.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
}

/** Pasa el tiempo hasta que se cumpla algo. `cuadro` dibuja en todas las compus. */
export async function pasarHasta(
  que: () => boolean,
  cuadro: (dt: number) => void,
  jugando: () => boolean,
  maximo = 300_000,
): Promise<void> {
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
      cuadro(1 / 60);
      if (que()) break;
    }
    // Un respiro para lo que pasa por el servidor.
    await dormir(jugando() ? 0 : 3);
  }
}
