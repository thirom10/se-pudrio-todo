/**
 * Del lado de una compu invitada: arma lo que se ve con lo que llega de la que creó la sala.
 *
 * Lo que llega ya pasó hace un rato (lo que tarda internet). Para que lo propio responda al instante, sobre el
 * último cuadro se vuelve a jugar lo que uno apretó y allá todavía no llegó, suponiendo que los demás siguen igual.
 * Cuando algo no fue como se suponía, se corrige de a poco. El que decide siempre es el que creó la sala. No sabe
 * de red ni de pantallas.
 */
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { miniDe } from '../juegos/registro';
import { vueltaCorta } from '../motor/comun';
import { avanzarPatio, pilotearPodio } from '../motor/patio';
import type { Patio } from '../motor/patio';
import type { Partida, Suceso } from '../motor/tipos';
import { aplicar, fijar, volcar } from './cambios';
import type { Dato } from './cambios';
import { APARTE, lugarDe } from './mensajes';
import type { DeEspejo, Instante, Reloj, Reunion } from './mensajes';

/** Cuánto se adelanta como mucho a lo último que llegó (ticks). Después, espera. */
export const MAX_ADELANTO = 45;
/** El mismo suceso, supuesto y confirmado, puede caer unos ticks antes o después: suena una vez. */
const VENTANA = 14;
/** Más lejos que esto (m) no se disimula: aparece en su lugar. */
const SALTO = 2.6;
/** Qué rápido se acomoda (por segundo). */
const APURO = 11;
/** Antes de pasar del podio a la tabla, lo que se espera a que esta compu saque su foto (s). */
const ESPERA_FOTO = 0.5;

type Movible = { x: number; y?: number; z: number; rumbo?: number };
interface Corrido {
  x: number;
  y: number;
  z: number;
  rumbo: number;
}
const esMovible = (v: unknown): v is Movible =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Movible).x === 'number' &&
  typeof (v as Movible).z === 'number';

/** Todo lo que está en algún lado: la gente, la pelota, los sueltos. */
function movibles(s: object): Map<string, Movible[]> {
  const sale = new Map<string, Movible[]>();
  for (const [k, v] of Object.entries(s)) {
    if (esMovible(v)) sale.set(k, [v]);
    else if (Array.isArray(v) && v.length && v.every(esMovible)) sale.set(k, v);
  }
  return sale;
}

interface Llegado extends Reloj {
  estado: Dato;
}
/** Lo que se está viendo, que va más adelante que lo que llegó. */
interface Vista {
  s: Patio | Partida;
  /** Las palancas de los demás, como estaban. */
  ajenas: Entrada[];
  /** En qué tick arrancó y qué paquete propio era el último que ya estaba. */
  desde: number;
  aplicado: number;
}

export interface CuadroDeEspejo {
  /** Cambió la reunión. */
  reunion?: Reunion;
  /** Otro lugar o otro mini juego: lo de antes no sirve. */
  otroLugar?: boolean;
  /** Lo que se dibuja: el mismo objeto mientras no cambie de lugar. */
  dibujo: Patio | Partida | null;
  falta: number;
  va: number;
  sucesos: Suceso[];
}

/** `yo`, el `id` con que se juega en esta compu; `null`, solo mira. */
export function crearEspejo(yo: string | null) {
  const llegados = new Map<number, Dato>();
  const textos = new Map<string, string>();
  const usados = new Set<string>();
  let reunion: Reunion | null = null;
  let hayReunion = false;
  /** La tabla del final espera a que salga la foto. */
  let esperaFoto = 0;
  let clave = '';
  let ultimo: Llegado | null = null;
  let nuevo = false;
  let vista: Vista | null = null;
  let dibujo: Patio | Partida | null = null;
  /** Lo propio, por número de paquete, y el último que salió. */
  const mios = new Map<number, Entrada>();
  let numero = 0;
  /** Cuántos ticks le lleva la compu que creó la sala a la cuenta de paquetes de esta: parejo, sin temblar. */
  let diferenciaDeReloj = 0;
  let promedio: number | null = null;
  /** Cuántos cuadros se promediaron: los primeros, recién conectada, llegan tarde y pesan de más. */
  let medidos = 0;
  let falta = 0;
  let va = 0;
  let deAfuera: (readonly [number, Suceso])[] = [];
  let oidos: { clave: string; tick: number }[] = [];
  const corridos = new Map<string, Corrido[]>();

  const claveDe = (r: Reunion) => `${lugarDe(r)} ${r.numero}`;
  const poner = (l: Llegado) => {
    llegados.set(l.n, l.estado);
    ultimo = l;
    nuevo = true;
  };

  const oir = (m: DeEspejo): void => {
    switch (m.t) {
      case 'base':
        if (m.r) {
          reunion = m.r;
          hayReunion = true;
          llegados.clear();
        }
        return poner(m);
      case 'reunion':
        reunion = m.r;
        hayReunion = true;
        return;
      case 'cuadro': {
        const base = llegados.get(m.b);
        if (base === undefined || !ultimo || m.n <= ultimo.n) return;
        poner({ ...m, estado: aplicar(base, m.d) });
        // Lo que viene se calcula desde este o desde uno más nuevo.
        for (const n of llegados.keys()) if (n < m.b) llegados.delete(n);
        return;
      }
      case 'sucesos':
        deAfuera.push(...m.l);
        return;
      case 'dato':
        textos.set(m.id, m.texto);
    }
  };

  const conTextos = (t: string): string => {
    if (!t.startsWith(APARTE)) return t;
    const id = t.slice(1);
    usados.add(id);
    return textos.get(id) ?? '';
  };
  /** Una vista recién sacada de lo que llegó. */
  const sacar = (l: Llegado): Vista => {
    const antes = new Set(usados);
    usados.clear();
    const { e, s } = fijar(l.estado, conTextos) as unknown as Instante;
    // Las fotos que ya no se muestran no quedan en ningún lado.
    for (const id of antes) if (!usados.has(id)) textos.delete(id);
    // El número viaja en 16 bits: es el más cercano al que va esta compu.
    const atras = (numero - l.a) & 0xffff;
    return {
      s: s as Patio | Partida,
      ajenas: e.map(([x, y, botones]) => ({
        ...QUIETO,
        x,
        y,
        a: (botones & 1) !== 0,
        b: (botones & 2) !== 0,
      })),
      desde: (s as Partida).tick,
      aplicado: numero - (atras > 0x8000 ? 0 : atras),
    };
  };
  /** Lo que se apretó en ese tick. Si allá se atrasó, se sigue con lo último. */
  const mioEn = (v: Vista): Entrada => {
    const cual = v.aplicado + (v.s.tick - v.desde) + 1;
    const e = mios.get(Math.min(cual, numero));
    if (!e) return QUIETO;
    return cual <= numero ? e : { ...e, tocoA: false, tocoB: false };
  };
  const unTick = (v: Vista, r: Reunion, suena: (tick: number, s: Suceso) => void): void => {
    const mio = mioEn(v);
    if (lugarDe(r) === 'mini') {
      const m = miniDe(r.mini!);
      const p = v.s as Partida;
      m.avanzar(
        p,
        r.participantes.map((x, i) =>
          x.cpu ? m.pilotear(p, i) : x.id === yo ? mio : (v.ajenas[i] ?? QUIETO),
        ),
      );
    } else {
      const p = v.s as Patio;
      const ganador = Math.max(0, r.puestos.indexOf(1));
      avanzarPatio(
        p,
        p.gente.map((c, i) =>
          c.id.startsWith('cpu-')
            ? pilotearPodio(p, i, ganador)
            : c.id === yo
              ? mio
              : (v.ajenas[i] ?? QUIETO),
        ),
      );
    }
    for (const s of v.s.sucesos) suena(v.s.tick, s);
  };

  /** Lo que se veía y lo que resultó ser: la diferencia se achica de a poco. */
  const corregir = (veia: object, es: object): void => {
    const antes = movibles(veia);
    const ahora = movibles(es);
    for (const k of corridos.keys()) if (!ahora.has(k)) corridos.delete(k);
    for (const [k, lista] of ahora) {
      const viejos = antes.get(k);
      const previos = corridos.get(k);
      if (viejos?.length !== lista.length) {
        corridos.delete(k);
        continue;
      }
      corridos.set(
        k,
        lista.map((c, i) => {
          const [v, p] = [viejos[i]!, previos?.[i]];
          const d = {
            x: (p?.x ?? 0) + v.x - c.x,
            y: (p?.y ?? 0) + (v.y ?? 0) - (c.y ?? 0),
            z: (p?.z ?? 0) + v.z - c.z,
            rumbo: vueltaCorta((p?.rumbo ?? 0) + (v.rumbo ?? 0) - (c.rumbo ?? 0)),
          };
          return Math.hypot(d.x, d.y, d.z) > SALTO ? { x: 0, y: 0, z: 0, rumbo: 0 } : d;
        }),
      );
    }
  };
  const dibujar = (dt: number): void => {
    if (!vista) return;
    dibujo = volcar(vista.s, dibujo) as Patio | Partida;
    const queda = Math.exp(-dt * APURO);
    for (const [k, lista] of movibles(dibujo))
      corridos.get(k)?.forEach((d, i) => {
        const c = lista[i];
        if (!c) return;
        for (const eje of ['x', 'y', 'z', 'rumbo'] as const) {
          d[eje] *= queda;
          if (c[eje] !== undefined) c[eje] += d[eje];
        }
      });
  };

  return {
    oir,
    /** El último cuadro que llegó: se lo manda con cada paquete. */
    get acuse() {
      return ultimo?.n ?? 0;
    },
    /** Ya llegó lo primero. */
    get listo() {
      return reunion !== null && ultimo !== null;
    },
    /**
     * Un cuadro de pantalla. `tocar` se llama una vez por tick: manda lo que se está apretando y dice con qué número
     * salió, o `null` si no hay conexión. `hayFoto`, ya se sacó la del podio.
     */
    pasar: (
      ticks: number,
      dt: number,
      tocar: () => { numero: number; e: Entrada } | null,
      hayFoto: boolean,
    ): CuadroDeEspejo => {
      for (let k = 0; k < ticks; k++) {
        const t = tocar();
        if (!t) continue;
        numero = t.numero;
        mios.set(numero, t.e);
        mios.delete(numero - 600);
      }
      const nada: CuadroDeEspejo = { dibujo, falta, va, sucesos: [] };
      if (!reunion || !ultimo) return nada;

      const sale: CuadroDeEspejo = nada;
      const deFoto = reunion.fase === 'podio' && clave === claveDe(reunion) && !hayFoto;
      esperaFoto = hayReunion && deFoto ? esperaFoto + dt : 0;
      if (hayReunion && !(deFoto && esperaFoto < ESPERA_FOTO)) {
        hayReunion = false;
        sale.reunion = reunion;
        if (clave !== claveDe(reunion)) {
          clave = claveDe(reunion);
          sale.otroLugar = true;
          vista = null;
          dibujo = null;
          promedio = null;
          oidos = [];
          deAfuera = [];
          corridos.clear();
        }
      }
      const r = reunion;
      const corre = !r.pausado && (r.fase === 'juego' || r.fase === 'sala' || r.fase === 'festejo');

      const miIndice =
        lugarDe(r) === 'mini'
          ? r.participantes.findIndex((p) => p.id === yo)
          : ((vista?.s as Patio | undefined)?.gente.findIndex((c) => c.id === yo) ?? -1);
      const sonar = (tick: number, s: Suceso) => {
        const k = `${s.que} ${s.quien}`;
        if (oidos.some((o) => o.clave === k && Math.abs(o.tick - tick) <= VENTANA)) return;
        oidos.push({ clave: k, tick });
        sale.sucesos.push(s);
      };
      // Lo propio y lo que ya se sabía que iba a pasar suena ya; lo de los demás, cuando se confirma.
      const supuesto = (tick: number, s: Suceso) => {
        if (s.quien === undefined || s.quien === miIndice) sonar(tick, s);
      };

      const objetivo = () =>
        corre && vista
          ? Math.min(numero + diferenciaDeReloj, vista.desde + MAX_ADELANTO)
          : -Infinity;
      if (vista) while (vista.s.tick < objetivo()) unTick(vista, r, supuesto);
      if (nuevo || !vista) {
        nuevo = false;
        const veia = vista;
        vista = sacar(ultimo);
        if (corre) {
          const x = vista.desde - vista.aplicado;
          if (promedio === null || Math.abs(x - promedio) > 15) {
            promedio = x;
            diferenciaDeReloj = x + 1;
            medidos = 0;
          }
          promedio += (x - promedio) * (++medidos < 30 ? 0.3 : 0.06);
          // Con uno de más, lo que se aprieta se ve en el mismo cuadro aunque los paquetes lleguen desparejos.
          if (Math.abs(promedio + 1 - diferenciaDeReloj) > 0.8)
            diferenciaDeReloj = Math.round(promedio + 1);
        } else promedio = null;
        while (vista.s.tick < objetivo()) unTick(vista, r, supuesto);
        if (veia && corre) corregir(veia.s, vista.s);
        falta = ultimo.f;
        va = ultimo.v;
      } else if (!r.pausado) {
        falta -= dt;
        if (r.fase === 'previa') va += dt;
      }
      // Que esta compu también saque la suya.
      if (esperaFoto > 0) falta = -0.01;
      for (const [tick, s] of deAfuera) sonar(tick, s);
      deAfuera = [];
      if (oidos.length > 80) oidos = oidos.slice(-50);
      dibujar(dt);
      return { ...sale, dibujo, falta, va };
    },
  };
}
export type Espejo = ReturnType<typeof crearEspejo>;
