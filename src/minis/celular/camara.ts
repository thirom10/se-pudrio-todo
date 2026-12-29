/**
 * La cámara de atrás, para buscar un color. Lo que ve lo mira este celular y nadie más: a la pantalla va solo que lo
 * encontró, con una foto chiquita si hablan directo. Se prende con un toque y se apaga cuando termina el mini juego.
 */
import { create } from 'zustand';
import { MAX_FOTO } from '../conexion/mensajes';

/** `pide`: falta que toquen el botón. `no`: no hay, o dijo que no. */
export type EstadoDeCamara = 'apagada' | 'pide' | 'esperando' | 'anda' | 'no';

export const useCamara = create<{ estado: EstadoDeCamara; imagen: MediaStream | null }>(() => ({
  estado: 'apagada',
  imagen: null,
}));

/** Cambia al apagarla: la que se estaba prendiendo ya no se usa. */
let turno = 0;

/** Deja lista la pregunta; si en esta web ya dijo que sí, la prende. */
export async function prepararCamara(): Promise<void> {
  if (useCamara.getState().estado !== 'apagada') return;
  if (!navigator.mediaDevices?.getUserMedia) return useCamara.setState({ estado: 'no' });
  useCamara.setState({ estado: 'pide' });
  const mio = turno;
  try {
    const permiso = await navigator.permissions.query({ name: 'camera' as PermissionName });
    const { estado } = useCamara.getState();
    if (mio === turno && estado === 'pide' && permiso.state === 'granted') await prenderCamara();
  } catch {
    // No todos los navegadores saben contestar por la cámara: queda el botón.
  }
}

export async function prenderCamara(): Promise<void> {
  if (useCamara.getState().estado === 'esperando') return;
  const mio = ++turno;
  useCamara.setState({ estado: 'esperando' });
  try {
    const imagen = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
    });
    if (mio !== turno) return cortar(imagen);
    // Si el celular se la da a otra app, se vuelve a ofrecer el botón.
    imagen.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (useCamara.getState().imagen === imagen)
        useCamara.setState({ estado: 'pide', imagen: null });
    });
    useCamara.setState({ estado: 'anda', imagen });
  } catch {
    if (mio === turno) useCamara.setState({ estado: 'no' });
  }
}

export function apagarCamara(): void {
  turno++;
  const { imagen } = useCamara.getState();
  useCamara.setState({ estado: 'apagada', imagen: null });
  if (imagen) cortar(imagen);
}
const cortar = (imagen: MediaStream) => imagen.getTracks().forEach((t) => t.stop());

/** El cuadrado del medio de lo que se está viendo, en un lienzo de ese lado. */
function recortar(video: HTMLVideoElement, lienzo: HTMLCanvasElement, lado: number, parte: number) {
  const corto = Math.min(video.videoWidth, video.videoHeight) * parte;
  if (!corto) return null;
  lienzo.width = lienzo.height = lado;
  const g = lienzo.getContext('2d', { willReadFrequently: true });
  g?.drawImage(
    video,
    (video.videoWidth - corto) / 2,
    (video.videoHeight - corto) / 2,
    corto,
    corto,
    0,
    0,
    lado,
    lado,
  );
  return g;
}

/** Lo que cae adentro del círculo del medio, que es más o menos la mitad de la imagen. */
export const PARTE = 0.45;
const LADO = 40;
export const mirar = (video: HTMLVideoElement, lienzo: HTMLCanvasElement) =>
  recortar(video, lienzo, LADO, PARTE)?.getImageData(0, 0, LADO, LADO).data ?? null;

/** Una foto chica de lo que se ve; `''` si no salió. */
export function sacarFoto(video: HTMLVideoElement, lienzo: HTMLCanvasElement): string {
  if (!recortar(video, lienzo, 200, 1)) return '';
  for (const calidad of [0.65, 0.45, 0.25]) {
    const foto = lienzo.toDataURL('image/jpeg', calidad);
    if (foto.length <= MAX_FOTO) return foto;
  }
  return '';
}
