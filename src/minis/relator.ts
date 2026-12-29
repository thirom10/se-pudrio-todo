/**
 * El relator: la voz sintetizada del propio navegador, sin ningún servicio aparte. Si no tiene, quedan los
 * subtítulos, que alcanzan solos.
 */
import { volumenes } from '../audio/mezcla';

/** En el orden en que se prefieren. */
const ACENTOS = ['es-AR', 'es-UY', 'es-419', 'es-US', 'es-MX', 'es'];

/** Los nombres de los botones van en mayúsculas, y algunas voces los deletrean. */
export const paraDecir = (texto: string): string =>
  texto.replace(/[A-ZÁÉÍÓÚÑ]{2,}/g, (x) => x[0] + x.slice(1).toLowerCase());

export function elegirVoz<V extends { lang: string }>(voces: readonly V[]): V | undefined {
  for (const acento of ACENTOS) {
    const voz = voces.find((v) =>
      v.lang.replace('_', '-').toLowerCase().startsWith(acento.toLowerCase()),
    );
    if (voz) return voz;
  }
  return undefined;
}

export function relatar(texto: string): void {
  try {
    const voz = globalThis.speechSynthesis;
    if (!voz || typeof SpeechSynthesisUtterance === 'undefined') return;
    const frase = new SpeechSynthesisUtterance(paraDecir(texto));
    frase.lang = 'es-AR';
    const cual = elegirVoz(voz.getVoices());
    if (cual) frase.voice = cual;
    frase.rate = 1.12;
    frase.pitch = 0.95;
    frase.volume = volumenes().efectos;
    // Sin cortar la anterior: si venía atrasada, la termina.
    voz.speak(frase);
  } catch {
    // Quedan los subtítulos.
  }
}

export function callar(): void {
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    // No había nada que callar.
  }
}
