/**
 * Navegadores de mentira para probar las salas contra el servidor de verdad: `EventSource`,
 * `sendBeacon` y un `RTCPeerConnection` que se conecta de verdad con el del otro, siempre que se hayan
 * pasado la descripción por el servidor. Cada `abrirNavegador` es una página aparte, con su propio estado.
 */
import { vi } from 'vitest';

export const PAGINA = 'http://localhost:5173';

/** Las conexiones por su descripción: así el que la recibe encuentra a quién llamó. */
const porSdp = new Map<string, ConexionFalsa>();
let correlativo = 0;

class CanalFalso {
  binaryType = 'arraybuffer';
  readyState: 'connecting' | 'open' | 'closed' = 'connecting';
  bufferedAmount = 0;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor(
    readonly dueno: ConexionFalsa,
    readonly id: number,
  ) {}
  send(datos: string | Uint8Array<ArrayBuffer>) {
    const otro = this.dueno.par?.canales.get(this.id);
    // Se copia, como al viajar: el que manda puede volver a usar lo suyo.
    const data = typeof datos === 'string' ? datos : datos.slice().buffer;
    setTimeout(() => {
      if (otro?.readyState === 'open' && !this.dueno.cortada) otro.onmessage?.({ data });
    }, 1);
  }
}

export class ConexionFalsa {
  readonly canales = new Map<number, CanalFalso>();
  par: ConexionFalsa | null = null;
  /** Sin señal: no pasa nada, pero no se cuelga. */
  cortada = false;
  connectionState = 'new';
  localDescription: { type: string; sdp: string; toJSON: () => object } | null = null;
  remoteDescription: { sdp: string } | null = null;
  onicecandidate: ((e: { candidate: null }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  constructor() {
    abiertas.add(this);
  }
  createDataChannel(_: string, { id }: { id: number }) {
    const canal = new CanalFalso(this, id);
    this.canales.set(id, canal);
    return canal;
  }
  private describir = (type: string) => ({ type, sdp: `sdp-${++correlativo}` });
  createOffer = () => Promise.resolve(this.describir('offer'));
  createAnswer = () => Promise.resolve(this.describir('answer'));
  setLocalDescription(d: { type: string; sdp: string }) {
    this.localDescription = { ...d, toJSON: () => d };
    porSdp.set(d.sdp, this);
    return Promise.resolve();
  }
  setRemoteDescription(d: { type: string; sdp: string }) {
    this.remoteDescription = d;
    this.par = porSdp.get(d.sdp) ?? null;
    // Con la respuesta en la mano, los dos quedan conectados.
    if (d.type === 'answer' && this.par)
      for (const c of [this, this.par]) {
        c.connectionState = 'connected';
        for (const canal of c.canales.values()) {
          canal.readyState = 'open';
          canal.onopen?.();
        }
        c.onconnectionstatechange?.();
      }
    return Promise.resolve();
  }
  addIceCandidate = () => Promise.resolve();
  restartIce() {}
  close() {
    abiertas.delete(this);
    for (const canal of this.canales.values()) canal.readyState = 'closed';
    for (const canal of this.par?.canales.values() ?? [])
      if (canal.readyState === 'open') {
        canal.readyState = 'closed';
        canal.onclose?.();
      }
  }
}
export const abiertas = new Set<ConexionFalsa>();

class EventosFalsos {
  onmessage: ((e: { data: string }) => void) | null = null;
  private readonly corte = new AbortController();
  constructor(url: string) {
    void this.escuchar(url).catch(() => undefined);
  }
  private async escuchar(url: string) {
    const r = await fetch(url, { signal: this.corte.signal });
    let texto = '';
    const lector = r.body!.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { value, done } = await lector.read();
      if (done) return;
      texto += value;
      for (let fin = texto.indexOf('\n\n'); fin >= 0; fin = texto.indexOf('\n\n')) {
        const datos = /^data: (.*)$/m.exec(texto.slice(0, fin))?.[1];
        texto = texto.slice(fin + 2);
        if (datos) this.onmessage?.({ data: datos });
      }
    }
  }
  close() {
    this.corte.abort();
  }
}

/** Prepara el entorno para hablar con el servidor en `base`. */
export function enchufar(base: string): void {
  const pedir = globalThis.fetch;
  vi.stubEnv('VITE_SERVIDOR_ONLINE', base);
  vi.stubGlobal('fetch', (url: string, opciones: RequestInit = {}) =>
    pedir(url, { ...opciones, headers: { ...opciones.headers, Origin: PAGINA } }),
  );
  vi.stubGlobal('RTCPeerConnection', ConexionFalsa);
  vi.stubGlobal('EventSource', EventosFalsos);
  vi.stubGlobal('navigator', {
    getGamepads: () => [],
    sendBeacon: (url: string, body: string) => {
      void fetch(url, { method: 'POST', body }).catch(() => undefined);
      return true;
    },
  });
}

/** Otra página del juego, con módulos propios: nada de lo que pasa en una se ve en las demás. */
export async function abrirNavegador() {
  vi.resetModules();
  const [equipos, online, store, seleccion] = await Promise.all([
    import('../useEquipos'),
    import('../useOnline'),
    import('../../ui/store'),
    import('../../ui/useSeleccion'),
  ]);
  return {
    ...equipos,
    useOnline: online.useOnline,
    store: store.useGameStore,
    useSeleccion: seleccion.useSeleccion,
    ladoMio: seleccion.ladoMio,
  };
}
export type Navegador = Awaited<ReturnType<typeof abrirNavegador>>;
