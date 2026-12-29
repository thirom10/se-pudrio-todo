import { useMemo } from 'react';
import { codigoQr, trazoDe } from '../qr';

/** Negro sobre blanco y con margen: al revés, muchas cámaras no lo leen. */
export function Qr({ texto }: { texto: string }) {
  const { lado, trazo } = useMemo(() => {
    const qr = codigoQr(texto);
    return { lado: qr.length, trazo: trazoDe(qr) };
  }, [texto]);
  return (
    <svg
      className="minis-qr"
      viewBox={`-4 -4 ${lado + 8} ${lado + 8}`}
      role="img"
      aria-label="Código QR para entrar con el celular"
      shapeRendering="crispEdges"
    >
      <rect x="-4" y="-4" width={lado + 8} height={lado + 8} fill="#fff" />
      <path d={trazo} fill="#000" />
    </svg>
  );
}
