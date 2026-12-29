/** El lector de QR del navegador, si tiene. */
import { useEffect, useState } from 'react';

export interface Detector {
  detect: (de: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
/** Todavía no está en los tipos de TypeScript. */
type ClaseDetector = {
  new (o: { formats: string[] }): Detector;
  getSupportedFormats: () => Promise<string[]>;
};
export const lectorDeQr = (): ClaseDetector | undefined =>
  (window as unknown as { BarcodeDetector?: ClaseDetector }).BarcodeDetector;

export function useHayEscaner(): boolean {
  const [hay, setHay] = useState(false);
  useEffect(() => {
    // La cámara solo se presta en páginas con https.
    if (!lectorDeQr() || !navigator.mediaDevices?.getUserMedia) return;
    let vale = true;
    lectorDeQr()!
      .getSupportedFormats()
      .then((f) => vale && setHay(f.includes('qr_code')))
      .catch(() => undefined);
    return () => {
      vale = false;
    };
  }, []);
  return hay;
}
