import { describe, expect, it } from 'vitest';
import { anchoOcupado, dibujarPista } from '../escena/cinta';
import { Obra } from '../escena/obra';
import { puntoEn, ubicar } from '../motor/pista';
import { ATLAS_BARRIO } from './barrio/carteles';
import { PASILLO } from './escuela/datos';
import { ATLAS_RECREO } from './escuela/carteles';
import { ATLAS_ESCRITORIO } from './escritorio/carteles';
import { ATLAS_MONTE_GRANDE } from './monte-grande/carteles';
import { obtenerPista, pistas, trazadoDe } from './registro';

const lista = pistas.map((p) => [p.id, p, trazadoDe(p)] as const);

describe('cada pista', () => {
  it('hay cuatro por lo menos, y se buscan por id', () => {
    expect(pistas.length).toBeGreaterThanOrEqual(4);
    expect(obtenerPista('barrio')?.nombre).toBe('Vuelta a la manzana');
    expect(obtenerPista('nada')).toBeUndefined();
  });

  it.each(lista)(
    '«%s» se puede correr: ni muy larga, ni muy cerrada, ni muy empinada',
    (_, _f, t) => {
      expect(t.largo).toBeGreaterThan(600);
      expect(t.largo).toBeLessThan(1600);
      const n = t.muestras.length;
      t.muestras.forEach((m, i) => {
        expect(Math.abs(m.curva)).toBeLessThan(1 / 13);
        const sig = t.muestras[(i + 1) % n]!;
        expect(Math.abs(sig.y - m.y) / t.paso).toBeLessThan(0.12);
        expect(Math.hypot(sig.x - m.x, sig.z - m.z)).toBeCloseTo(t.paso, 1);
      });
    },
  );

  it.each(lista)('en «%s» dos tramos distintos nunca se pisan', (_, _f, t) => {
    const n = t.muestras.length;
    const lejos = Math.ceil(70 / t.paso);
    for (let i = 0; i < n; i += 3)
      for (let j = i + lejos; j < n && n - (j - i) > lejos; j += 3) {
        const [a, b] = [t.muestras[i]!, t.muestras[j]!];
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(22);
      }
  });

  it.each(lista)('en «%s» un lugar de la pista va al mundo y vuelve', (_, _f, t) => {
    for (let s = 3; s < t.largo; s += 41)
      for (const d of [-5, 0, 5]) {
        const p = puntoEn(t, s, d);
        const vuelta = ubicar(t, p.x, p.z, p.i);
        expect(Math.abs(vuelta.s - s)).toBeLessThan(0.7);
        expect(Math.abs(vuelta.d - d)).toBeLessThan(0.25);
      }
  });

  it.each(lista)('las cajas y las empanadas de «%s» están donde se puede pasar', (_, _f, t) => {
    expect(t.cajas.length).toBeGreaterThanOrEqual(12);
    for (const o of [...t.cajas, ...t.empanadas]) {
      const m = t.muestras[puntoEn(t, o.s, 0).i]!;
      expect(Math.abs(o.d)).toBeLessThan(m.mitad + (o.d > 0 ? m.izq : m.der) - 0.5);
    }
  });

  it.each(lista)('el decorado de «%s» no se mete en el camino', (_, ficha, t) => {
    const o = new Obra();
    ficha.decorar(o, t);
    const metidos: string[] = [];
    for (const g of o.terminar()) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i += 5) {
        // Lo que cruza por arriba (el arco, los cables) no molesta.
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const cerca = t.muestras.reduce(
          (mejor, m) => {
            const d2 = (m.x - x) ** 2 + (m.z - z) ** 2;
            return d2 < mejor.d2 ? { d2, m } : mejor;
          },
          { d2: Infinity, m: t.muestras[0]! },
        );
        const alto = y - cerca.m.y;
        if (alto < 0.15 || alto > 3.2) continue;
        if (Math.sqrt(cerca.d2) < cerca.m.mitad + Math.min(cerca.m.izq, cerca.m.der) - 0.3)
          metidos.push([x, y, z].map((v) => v.toFixed(1)).join(' '));
      }
      g.dispose();
    }
    expect(metidos).toEqual([]);
  });

  it.each([
    ['el barrio', ATLAS_BARRIO],
    ['el escritorio', ATLAS_ESCRITORIO],
    ['la escuela', ATLAS_RECREO],
    ['Monte Grande', ATLAS_MONTE_GRANDE],
  ])('los carteles de %s entran en la textura sin pisarse', (_, atlas) => {
    const l = Object.values(atlas.acomodar());
    l.forEach((a, i) => {
      expect(a.x + a.w).toBeLessThanOrEqual(atlas.lado);
      expect(a.y + a.h).toBeLessThanOrEqual(atlas.lado);
      for (const b of l.slice(i + 1))
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(
          true,
        );
    });
  });
});

it('lo que ocupa la pista cuenta la banquina más ancha', () => {
  const m = trazadoDe(pistas[0]!).muestras[0]!;
  expect(anchoOcupado(m)).toBeGreaterThan(m.mitad + Math.max(m.izq, m.der));
});

it('un tramo cambia los colores del piso ahí, y nada más', () => {
  const ficha = obtenerPista('barrio')!;
  const t = trazadoDe(ficha);
  const colores = (g: ReturnType<typeof dibujarPista>) => g.getAttribute('color').array;
  const [desde, hasta] = [t.paso * 100, t.paso * 110];
  const liso = colores(dibujarPista(t, ficha.colores));
  const conTramo = colores(
    dibujarPista(t, { ...ficha.colores, tramos: [{ desde, hasta, asfalto: '#ff0000' }] }),
  );
  expect(conTramo).toHaveLength(liso.length);
  // Diez muestras de asfalto, cada una con dos triángulos.
  let vertices = 0;
  for (let i = 0; i < liso.length; i += 3)
    if (liso[i] !== conTramo[i] || liso[i + 1] !== conTramo[i + 1]) vertices++;
  expect(vertices).toBe(10 * 6);
});

describe('el pasillo de la escuela', () => {
  it('tiene lugar para la cámara y para los saltos', () => {
    const ficha = obtenerPista('escuela')!;
    const t = trazadoDe(ficha);
    const o = new Obra();
    ficha.decorar(o, t);
    let techo = Infinity;
    for (const g of o.terminar()) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const [x, z] = [p.getX(i), p.getZ(i)];
        const { s, d } = ubicar(t, x, z, Math.round(180 / t.paso));
        if (s < PASILLO.desde || s > PASILLO.hasta || Math.abs(d) > 6) continue;
        const aca = puntoEn(t, s, d);
        // Lo que está en otra parte de la pista cae lejos.
        if (Math.hypot(aca.x - x, aca.z - z) < 1 && p.getY(i) > 0.5)
          techo = Math.min(techo, p.getY(i));
      }
      g.dispose();
    }
    expect(techo).toBeGreaterThan(6.5);
  });
});
