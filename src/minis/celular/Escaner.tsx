/**
 * Leer el QR sin salir de la página, donde el navegador sabe hacerlo (Chrome en Android). En los demás, como el
 * iPhone, no aparece: ahí se usa la cámara del teléfono, que abre el link sola, o se pone el código.
 */
import { useEffect, useRef, useState } from 'react';
import { codigoDeUnQr } from '../conexion/mensajes';
import { lectorDeQr } from './useHayEscaner';
import type { Detector } from './useHayEscaner';

/** Cada cuánto se mira lo que ve la cámara (ms). */
const CADA = 180;

export function Escaner({
  alLeer,
  alCerrar,
}: {
  alLeer: (codigo: string) => void;
  alCerrar: (motivo?: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [otro, setOtro] = useState(false);
  // Lo que venga de afuera puede cambiar en cada dibujo: la cámara no se reinicia por eso.
  const avisar = useRef({ alLeer, alCerrar });
  useEffect(() => {
    avisar.current = { alLeer, alCerrar };
  });
  useEffect(() => {
    let vale = true;
    let camara: MediaStream | null = null;
    let proximo: ReturnType<typeof setTimeout> | undefined;
    const mirar = async (detector: Detector): Promise<void> => {
      if (!vale || !video.current) return;
      // Hasta que llega la primera imagen, da error: se vuelve a probar.
      const leidos = await detector.detect(video.current).catch(() => []);
      if (!vale) return;
      const codigo = leidos.map((l) => codigoDeUnQr(l.rawValue)).find((c) => c !== null);
      if (codigo) return avisar.current.alLeer(codigo);
      setOtro(leidos.length > 0);
      proximo = setTimeout(() => void mirar(detector), CADA);
    };
    const prender = async (): Promise<void> => {
      try {
        const nueva = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        // Cerró mientras daba el permiso.
        if (!vale) return nueva.getTracks().forEach((t) => t.stop());
        camara = nueva;
        video.current!.srcObject = nueva;
        await video.current!.play();
        await mirar(new (lectorDeQr()!)({ formats: ['qr_code'] }));
      } catch {
        if (vale) avisar.current.alCerrar('No se pudo usar la cámara. Poné el código a mano.');
      }
    };
    void prender();
    return () => {
      vale = false;
      clearTimeout(proximo);
      camara?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <section className="celular-escaner" aria-label="Escanear el QR">
      <video ref={video} playsInline muted />
      <p role="status">
        {otro ? 'Ese QR no es el de los mini juegos.' : 'Apuntá al QR que está en la compu.'}
      </p>
      <button className="grande" onClick={() => alCerrar()}>
        Cancelar
      </button>
    </section>
  );
}
