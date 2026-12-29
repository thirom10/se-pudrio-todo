/** Todo lo que se dispara: las balas de siempre y los cinco poderes. Se lleva uno solo y tiene los usos contados. */
import { sortear, vueltaCorta } from '../../carreras/motor/azar';
import { angulo, coseno, seno } from '../../carreras/motor/cuentas';
import {
  BALA,
  CAJA,
  CANON,
  DT,
  ENTRE_BALAS,
  ESQUIRLA,
  GRACIA,
  GRANADA,
  GUARDA_PODER,
  LASER,
  MAX_BALAS,
  MINA,
  MISIL,
  RADIO,
  RAFAGA,
} from './constantes';
import { chocaAlgo, rayoCirculo, rebotar, trazar } from './choques';
import { celdaDe, centroDe, pasosDesde, vecinas } from './laberinto';
import type { Arma, Partida, Tanque, TipoDePoder, TipoDeTiro, Tiro } from './tipos';

export const PODERES: Readonly<
  Record<TipoDePoder, { nombre: string; usos: number; color: string; ayuda: string }>
> = {
  laser: {
    nombre: 'Láser',
    usos: 1,
    color: '#ff5470',
    ayuda: 'Un rayo que llega al instante y rebota',
  },
  misil: {
    nombre: 'Teledirigido',
    usos: 1,
    color: '#ffa53c',
    ayuda: 'Busca al rival más cercano por los pasillos. Si te cruza a vos, te baja',
  },
  rafaga: {
    nombre: 'Ametralladora',
    usos: 25,
    color: '#ffe14d',
    ayuda: '25 balas: mantené apretado',
  },
  granada: {
    nombre: 'Granada',
    usos: 1,
    color: '#6fe06a',
    ayuda: 'La tirás, y apretando de nuevo estalla en esquirlas',
  },
  minas: {
    nombre: 'Minas',
    usos: 3,
    color: '#b98cff',
    ayuda: 'Quedan atrás tuyo. Los demás casi no las ven, y a vos también te bajan',
  },
};

/** Los números de cada tiro. */
export const TIROS: Readonly<Record<TipoDeTiro, { vel: number; radio: number; vida: number }>> = {
  bala: BALA,
  misil: MISIL,
  rafaga: RAFAGA,
  granada: GRANADA,
  esquirla: ESQUIRLA,
};
const gracia = (tipo: TipoDeTiro): number =>
  tipo === 'misil' ? MISIL.gracia : tipo === 'esquirla' ? 0 : GRACIA;

/** `apreta`: tiene el botón apretado; `recien`: lo acaba de apretar. */
export function disparar(s: Partida, t: Tanque, apreta: boolean, recien: boolean): void {
  if (t.granada !== null) {
    // Con la granada propia dando vueltas, apretar de nuevo la hace estallar.
    const g = s.tiros.find((x) => x.id === t.granada);
    if (g && recien && g.edad >= GRANADA.minimo) estallar(s, g);
    return;
  }
  if (t.espera > 0) return;
  if (t.poder === 'rafaga') {
    if (!apreta) return;
    lanzar(s, t, 'rafaga', t.torreta + (sortear(s) * 2 - 1) * RAFAGA.desvio);
    t.espera = RAFAGA.cada;
    return gastar(t);
  }
  if (!t.poder) {
    // Manteniendo apretado sale una atrás de otra.
    if (!apreta) return;
    const suyas = s.tiros.filter((b) => b.duenio === t.n && b.tipo === 'bala').length;
    if (suyas >= MAX_BALAS) return;
    lanzar(s, t, 'bala', t.torreta);
    t.espera = ENTRE_BALAS;
    return;
  }
  if (!recien) return;
  t.espera = ENTRE_BALAS;
  switch (t.poder) {
    case 'laser':
      laser(s, t);
      t.espera = LASER.espera;
      break;
    case 'misil':
      lanzar(s, t, 'misil', t.torreta);
      break;
    case 'granada':
      t.granada = lanzar(s, t, 'granada', t.torreta).id;
      break;
    case 'minas': {
      let [x, z] = [t.x - seno(t.rumbo) * CANON, t.z - coseno(t.rumbo) * CANON];
      if (chocaAlgo(s.lab, x, z, 0.4)) [x, z] = [t.x, t.z];
      s.minas.push({ id: ++s.serie, duenio: t.n, x, z, falta: MINA.arma });
      s.sucesos.push({ tipo: 'mina', de: t.n, x, z });
    }
  }
  gastar(t);
}

function gastar(t: Tanque): void {
  if (--t.usos <= 0) t.poder = null;
}

function lanzar(s: Partida, t: Tanque, tipo: TipoDeTiro, rumbo: number): Tiro {
  const { vel, radio } = TIROS[tipo];
  const b: Tiro = {
    id: ++s.serie,
    tipo,
    duenio: t.n,
    x: t.x,
    z: t.z,
    vx: seno(rumbo) * vel,
    vz: coseno(rumbo) * vel,
    edad: 0,
    blanco: null,
  };
  // Del medio del tanque a la punta del cañón, rebotando: pegado a una pared, vuelve.
  rebotar(s.lab, b, CANON / vel, radio);
  s.tiros.push(b);
  s.sucesos.push({ tipo: 'tiro', de: t.n, que: tipo, vez: t.usos, x: b.x, z: b.z });
  return b;
}

function laser(s: Partida, t: Tanque): void {
  let victima: Tanque | null = null;
  const puntos = trazar(
    s.lab,
    t,
    seno(t.torreta),
    coseno(t.torreta),
    LASER,
    (x, z, dx, dz, hasta, tramo) => {
      let cerca = hasta;
      for (const otro of s.tanques) {
        // Sale de adentro del que dispara: a él le puede pegar recién después de rebotar.
        if (!otro.vive || (tramo === 0 && otro === t)) continue;
        const d = rayoCirculo(x, z, dx, dz, otro, RADIO);
        if (d === null || d > cerca) continue;
        cerca = d;
        victima = otro;
      }
      return victima ? cerca : null;
    },
  );
  s.sucesos.push({ tipo: 'laser', de: t.n, puntos });
  if (victima) bajar(s, victima, t.n, 'laser');
}

export function bajar(s: Partida, t: Tanque, de: number, con: Arma): void {
  if (!t.vive) return;
  Object.assign(t, { vive: false, poder: null, granada: null, vel: 0, giro: 0 });
  t.cayo = s.tick;
  t.verdugo = de;
  if (de === t.n) t.propias++;
  else s.tanques[de]!.bajas++;
  s.sucesos.push({ tipo: 'baja', de, a: t.n, con, x: t.x, z: t.z });
}

function estallar(s: Partida, g: Tiro): void {
  s.tiros = s.tiros.filter((t) => t !== g);
  const duenio = s.tanques[g.duenio]!;
  if (duenio.granada === g.id) duenio.granada = null;
  for (let i = 0; i < ESQUIRLA.cuantas; i++) {
    const a = (i / ESQUIRLA.cuantas) * Math.PI * 2 + sortear(s) * 0.2;
    const [vx, vz] = [seno(a) * ESQUIRLA.vel, coseno(a) * ESQUIRLA.vel];
    s.tiros.push({
      ...{ id: ++s.serie, tipo: 'esquirla', duenio: g.duenio },
      ...{ x: g.x, z: g.z, vx, vz, edad: 0, blanco: null },
    });
  }
  s.sucesos.push({ tipo: 'estalla', que: 'granada', de: g.duenio, x: g.x, z: g.z });
}

const distancia2 = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

export function avanzarTiros(s: Partida): void {
  const vencidas: Tiro[] = [];
  s.tiros = s.tiros.filter((b) => {
    const { radio, vida } = TIROS[b.tipo];
    if (++b.edad > vida) {
      if (b.tipo === 'granada') vencidas.push(b);
      return false;
    }
    if (b.tipo === 'misil') buscar(s, b);
    const rebotes = rebotar(s.lab, b, DT, radio);
    if (rebotes && b.tipo !== 'rafaga' && b.tipo !== 'esquirla')
      s.sucesos.push({ tipo: 'rebote', x: b.x, z: b.z });
    const pega = s.tanques.find(
      (t) =>
        t.vive &&
        !(t.n === b.duenio && b.edad < gracia(b.tipo)) &&
        distancia2(t, b) < (RADIO + radio) ** 2,
    );
    if (!pega) return true;
    const duenio = s.tanques[b.duenio]!;
    if (duenio.granada === b.id) duenio.granada = null;
    bajar(s, pega, b.duenio, b.tipo);
    return false;
  });
  for (const g of vencidas) estallar(s, g);
}

/** El misil dobla hacia el rival más cercano contando los pasillos, no en línea recta. */
function buscar(s: Partida, b: Tiro): void {
  if (b.edad < MISIL.derecho) return;
  const aca = celdaDe(s.lab, b.x, b.z);
  if (b.blanco === null || b.edad % 12 === 0 || !s.tanques[b.blanco]!.vive) {
    const pasos = pasosDesde(s.lab, aca);
    const vivos = s.tanques.filter((t) => t.vive);
    let mejor = Infinity;
    b.blanco = null;
    for (const t of vivos) {
      // Al que lo tiró lo busca recién cuando no queda nadie más.
      if (t.n === b.duenio && (vivos.length > 1 || b.edad < MISIL.gracia + 30)) continue;
      const d = pasos[celdaDe(s.lab, t.x, t.z)]!;
      if (d < mejor) [mejor, b.blanco] = [d, t.n];
    }
  }
  if (b.blanco === null) return;
  const blanco = s.tanques[b.blanco]!;
  const hacia = pasosDesde(s.lab, celdaDe(s.lab, blanco.x, blanco.z));
  const sigue = vecinas(s.lab, aca).find((v) => hacia[v]! === hacia[aca]! - 1);
  const va = sigue === undefined ? blanco : centroDe(s.lab, sigue);
  const rumbo = angulo(b.vx, b.vz);
  const falta = vueltaCorta(angulo(va.x - b.x, va.z - b.z) - rumbo);
  const paso = MISIL.giro * DT;
  const nuevo = rumbo + Math.max(-paso, Math.min(paso, falta));
  b.vx = seno(nuevo) * MISIL.vel;
  b.vz = coseno(nuevo) * MISIL.vel;
}

export function avanzarMinas(s: Partida): void {
  s.minas = s.minas.filter((m) => {
    if (m.falta > 0) {
      m.falta--;
      return true;
    }
    if (!s.tanques.some((t) => t.vive && distancia2(t, m) < (MINA.pisa + RADIO * 0.3) ** 2))
      return true;
    s.sucesos.push({ tipo: 'estalla', que: 'mina', de: m.duenio, x: m.x, z: m.z });
    for (const t of s.tanques)
      if (t.vive && distancia2(t, m) < MINA.alcance ** 2) bajar(s, t, m.duenio, 'mina');
    return false;
  });
}

export function levantarCajas(s: Partida): void {
  for (const t of s.tanques) {
    if (!t.vive || t.poder || t.granada !== null) continue;
    const c = s.cajas.find((x) => distancia2(x, t) < (RADIO + CAJA.radio) ** 2);
    if (!c) continue;
    s.cajas = s.cajas.filter((x) => x !== c);
    Object.assign(t, { poder: c.tipo, usos: PODERES[c.tipo].usos, queda: GUARDA_PODER });
    // Que con el botón apretado de antes no salga solo.
    t.espera = Math.max(t.espera, 12);
    s.sucesos.push({ tipo: 'caja', de: t.n, poder: c.tipo, x: c.x, z: c.z });
  }
}
