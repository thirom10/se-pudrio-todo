/**
 * La música que pone el jugador: archivos de su compu guardados en el navegador (IndexedDB).
 * No se suben a ningún lado. Sin IndexedDB, duran lo que dura la pestaña.
 */
export interface CancionPropia {
  id: string;
  nombre: string;
  archivo: Blob;
}

const BASE = 'se-pudrio-todo';
const TABLA = 'canciones';
/** Tope por archivo: alcanza para un tema largo en buena calidad. */
export const MAX_BYTES = 40 * 1024 * 1024;

const memoria = new Map<string, CancionPropia>();

/** "mi_tema - final.mp3" → "mi tema - final". */
export function nombreDeArchivo(archivo: string): string {
  const limpio = archivo
    .replace(/\.[^.]+$/, '')
    .replace(/_+/g, ' ')
    .trim();
  return limpio.slice(0, 60) || 'Sin nombre';
}

/** Motivo por el que un archivo no sirve, o `null` si está bien. */
export function problemaDe(f: Pick<File, 'type' | 'size' | 'name'>): string | null {
  const esAudio = f.type.startsWith('audio/') || /\.(mp3|ogg|wav|m4a|flac|opus)$/i.test(f.name);
  if (!esAudio) return `«${f.name}» no es un archivo de audio.`;
  if (f.size > MAX_BYTES) return `«${f.name}» pesa más de ${MAX_BYTES / 1024 / 1024} MB.`;
  return null;
}

function abrir(): Promise<IDBDatabase | null> {
  return new Promise((listo) => {
    try {
      const pedido = indexedDB.open(BASE, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABLA, { keyPath: 'id' });
      pedido.onsuccess = () => listo(pedido.result);
      pedido.onerror = pedido.onblocked = () => listo(null);
    } catch {
      listo(null);
    }
  });
}

async function conTabla<T>(
  modo: IDBTransactionMode,
  hacer: (t: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  const base = await abrir();
  if (!base) return null;
  return new Promise((listo) => {
    try {
      const tx = base.transaction(TABLA, modo);
      const pedido = hacer(tx.objectStore(TABLA));
      tx.oncomplete = () => {
        base.close();
        listo(pedido.result);
      };
      tx.onerror = tx.onabort = () => {
        base.close();
        listo(null);
      };
    } catch {
      base.close();
      listo(null);
    }
  });
}

export async function listarPropias(): Promise<CancionPropia[]> {
  const guardadas = await conTabla<CancionPropia[]>('readonly', (t) => t.getAll());
  for (const c of guardadas ?? []) memoria.set(c.id, c);
  return [...memoria.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export async function agregarPropia(f: File): Promise<CancionPropia> {
  const id = `propia-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const cancion: CancionPropia = { id, nombre: nombreDeArchivo(f.name), archivo: f };
  memoria.set(id, cancion);
  await conTabla('readwrite', (t) => t.put(cancion));
  return cancion;
}

export async function borrarPropia(id: string): Promise<void> {
  memoria.delete(id);
  await conTabla('readwrite', (t) => t.delete(id));
}

export function buscarPropia(id: string): CancionPropia | undefined {
  return memoria.get(id);
}
