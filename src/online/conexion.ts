/**
 * La conexión directa entre los dos navegadores (WebRTC). J1 siempre llama y J2 atiende. Lleva dos
 * canales: uno seguro para los mensajes y otro rápido, que no reintenta, para los botones. Si se corta,
 * J1 vuelve a llamar por la misma sala y los canales siguen como estaban.
 */
import type { Sala } from './sala';

export type EstadoConexion = 'conectando' | 'conectada' | 'cortada' | 'perdida';

export interface OidoDeConexion {
  alCambiar: (estado: EstadoConexion) => void;
  alMensaje: (texto: unknown) => void;
  alPaquete: (datos: ArrayBuffer) => void;
  /** Ida y vuelta, en ms. */
  alMedir: (ping: number) => void;
}

export interface Conexion {
  enviar: (texto: string) => void;
  enviarRapido: (datos: Uint8Array<ArrayBuffer>) => void;
  /** Llega algo del otro por la sala. */
  atender: (datos: unknown) => void;
  /** J1: el otro ya está en la sala. */
  llamar: () => void;
  cerrar: () => void;
}

/** Sin conectarse en este tiempo, se da por perdida (ms). */
const PACIENCIA = 30_000;
const CADA_LLAMADA = 5000;
const CADA_PING = 1000;
/** Los paquetes de pelea arrancan con el número de pelea en un byte y son más largos que estos. */
const PING = 1;
const PONG = 2;
const LARGO_PING = 9;

type Aviso =
  | { que: 'descripcion'; descripcion: RTCSessionDescriptionInit }
  | { que: 'candidato'; candidato: RTCIceCandidateInit }
  | { que: 'llamame' };

export function crearConexion(sala: Sala, oido: OidoDeConexion): Conexion {
  const pc = new RTCPeerConnection({ iceServers: sala.iceServers });
  // Los dos los abren con el mismo número, sin tener que avisarse.
  const seguro = pc.createDataChannel('mensajes', { negotiated: true, id: 0 });
  const rapido = pc.createDataChannel('botones', {
    negotiated: true,
    id: 1,
    ordered: false,
    maxRetransmits: 0,
  });
  rapido.binaryType = 'arraybuffer';

  let estado: EstadoConexion = 'conectando';
  let desde = performance.now();
  let llamada = 0;
  const pendientes: RTCIceCandidateInit[] = [];
  const cambiar = (nuevo: EstadoConexion) => {
    if (estado === nuevo || estado === 'perdida') return;
    estado = nuevo;
    desde = performance.now();
    oido.alCambiar(nuevo);
  };
  const avisar = (a: Aviso) => sala.mandar(a);

  const llamar = async () => {
    llamada = performance.now();
    if (sala.yo === 2) return avisar({ que: 'llamame' });
    // La primera vez es una llamada común; después, busca otro camino sin perder los canales.
    if (pc.remoteDescription) pc.restartIce();
    await pc.setLocalDescription(await pc.createOffer());
    avisar({ que: 'descripcion', descripcion: pc.localDescription!.toJSON() });
  };

  pc.onicecandidate = (e) => {
    if (e.candidate) avisar({ que: 'candidato', candidato: e.candidate.toJSON() });
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected' && seguro.readyState === 'open') cambiar('conectada');
    if (['disconnected', 'failed'].includes(pc.connectionState) && estado === 'conectada')
      cambiar('cortada');
  };
  seguro.onopen = () => cambiar('conectada');
  // El otro cerró la página: no hay a quién esperar.
  seguro.onclose = () => cambiar('perdida');
  seguro.onmessage = (e) => oido.alMensaje(e.data);
  rapido.onmessage = (e: MessageEvent<ArrayBuffer>) => {
    if (e.data.byteLength !== LARGO_PING) return oido.alPaquete(e.data);
    const v = new DataView(e.data);
    if (v.getUint8(0) === PING) {
      v.setUint8(0, PONG);
      enviarRapido(new Uint8Array(e.data));
    } else oido.alMedir(Math.max(0, performance.now() - v.getFloat64(1)));
  };

  const enviarRapido = (datos: Uint8Array<ArrayBuffer>) => {
    // Si se está juntando, es mejor perderlo: el próximo trae lo mismo.
    if (rapido.readyState === 'open' && rapido.bufferedAmount < 4096) rapido.send(datos);
  };

  const reloj = setInterval(() => {
    const ahora = performance.now();
    if (estado === 'conectada') {
      const v = new DataView(new ArrayBuffer(LARGO_PING));
      v.setUint8(0, PING);
      v.setFloat64(1, ahora);
      enviarRapido(new Uint8Array(v.buffer));
    } else if (ahora - desde > PACIENCIA) cambiar('perdida');
    else if (estado === 'cortada' && ahora - llamada > CADA_LLAMADA) void llamar().catch(anotar);
  }, CADA_PING);

  const atender = async (datos: unknown) => {
    const a = datos as Aviso;
    if (a?.que === 'llamame') {
      if (sala.yo === 1 && performance.now() - llamada > CADA_LLAMADA / 2) await llamar();
    } else if (a?.que === 'candidato') {
      if (pc.remoteDescription) await pc.addIceCandidate(a.candidato);
      else pendientes.push(a.candidato);
    } else if (a?.que === 'descripcion') {
      await pc.setRemoteDescription(a.descripcion);
      for (const c of pendientes.splice(0)) await pc.addIceCandidate(c);
      if (a.descripcion.type !== 'offer') return;
      await pc.setLocalDescription(await pc.createAnswer());
      avisar({ que: 'descripcion', descripcion: pc.localDescription!.toJSON() });
    }
  };
  // De a uno: una respuesta no se puede cruzar con la siguiente llamada.
  let turno = Promise.resolve();

  return {
    enviar: (texto) => {
      if (seguro.readyState === 'open') seguro.send(texto);
    },
    enviarRapido,
    atender: (datos) => {
      turno = turno.then(() => atender(datos)).catch(anotar);
    },
    llamar: () => void llamar().catch(anotar),
    cerrar: () => {
      clearInterval(reloj);
      seguro.onclose = null;
      pc.close();
    },
  };
}

const anotar = (e: unknown) => console.warn('Conexión online:', e);
