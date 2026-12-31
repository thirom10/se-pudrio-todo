/**
 * El camino largo: si un celular no puede hablar directo con la pantalla (datos móviles, un wifi que aísla
 * a cada uno), lo suyo pasa por el servidor de salas, con los mismos mensajes con que se presentan. Es un
 * poco más lento, pero juega igual y no necesita TURN.
 */
export type PorServidor =
  | { que: 'texto'; texto: string }
  /** Los bytes de un paquete, de a números: son ocho. */
  | { que: 'bytes'; bytes: number[] };

/**
 * De la pantalla a otra compu, lo que se manda muchas veces por segundo. Va uno a la vez: si el anterior todavía
 * está saliendo, este se saltea, que el próximo trae todo.
 */
export function crearCarteroRapido(servidor: string, codigo: string, clave: string) {
  const viajan = new Set<number>();
  return (para: number, texto: string): boolean => {
    if (viajan.has(para)) return false;
    viajan.add(para);
    void fetch(`${servidor}/salas/${codigo}/mensajes`, {
      method: 'POST',
      body: JSON.stringify({ clave, para, datos: { que: 'texto', texto } satisfies PorServidor }),
      signal: AbortSignal.timeout(5000),
    })
      .catch(() => {
        // Sin señal un momento.
      })
      .finally(() => viajan.delete(para));
    return true;
  };
}

export function esPorServidor(datos: unknown): datos is PorServidor {
  const d = datos as PorServidor | null;
  return (
    (d?.que === 'texto' && typeof d.texto === 'string') ||
    (d?.que === 'bytes' && Array.isArray(d.bytes) && d.bytes.length <= 64)
  );
}

/** Entre un paquete y el siguiente, como mínimo (ms): unos doce por segundo. */
const RESPIRO = 80;
/** Aunque no cambie nada, cada tanto se avisa que sigue ahí. */
const SEGUIR = 900;

/** Manda paquetes de a uno: mientras viaja uno, de los que se juntan sale solo el último. */
export function crearCartero(
  servidor: string,
  codigo: string,
  clave: string,
  /** El servidor ya no conoce la sala o el lugar: hay que volver a entrar. */
  alPerder: () => void,
) {
  let proximo: Uint8Array | null = null;
  let anterior = '';
  let ultimo = 0;
  let viajando = false;
  let cerrado = false;

  const mandar = async () => {
    if (viajando || cerrado || !proximo) return;
    viajando = true;
    const espera = ultimo + RESPIRO - performance.now();
    if (espera > 0) await new Promise((listo) => setTimeout(listo, espera));
    const bytes = [...proximo];
    proximo = null;
    ultimo = performance.now();
    try {
      const r = await fetch(`${servidor}/salas/${codigo}/mensajes`, {
        method: 'POST',
        body: JSON.stringify({ clave, para: 1, datos: { que: 'bytes', bytes } }),
        signal: AbortSignal.timeout(5000),
      });
      if ((r.status === 403 || r.status === 404) && !cerrado) alPerder();
    } catch {
      // Sin señal un momento: el próximo trae todo.
    }
    viajando = false;
    void mandar();
  };

  return {
    /** Los bytes 1 y 2 son el número de paquete: no cuentan para saber si cambió algo. */
    enviar: (datos: Uint8Array) => {
      const firma = datos.slice(3).join();
      if (firma === anterior && performance.now() - ultimo < SEGUIR) return;
      anterior = firma;
      proximo = datos;
      void mandar();
    },
    cerrar: () => {
      cerrado = true;
    },
  };
}
