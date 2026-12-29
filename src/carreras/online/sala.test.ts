/**
 * Varias compus enteras contra el servidor de salas de verdad: cada una con sus propios módulos, su sala y
 * su carrera. Lo único de mentira es el WebRTC, que entrega tarde y pierde paquetes, y el reloj, que
 * corre más rápido.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apagarRed, pasarHasta, prenderRed } from '../../online/testing/red';
import { manejar } from '../motor/cpu';
import type { Carrera, MemoriaCpu } from '../motor/tipos';
import { aBits } from './volantes';

/* ---------- Una compu ---------- */

function conductor(semilla: number) {
  const suyo = { azar: semilla };
  const cpu: MemoriaCpu = { carril: 0, cambio: 0, conPoder: 0, punto: 0.8, trabado: 0, reversa: 0 };
  return (c: Carrera, n: number) => {
    const copia = { ...c, azar: suyo.azar };
    const v = manejar(copia, { ...c.karts[n]!, cpu });
    suyo.azar = copia.azar;
    return aBits(v);
  };
}

async function prenderCompu(semilla: number) {
  vi.resetModules();
  const { useSala, yaCargue, anotarHuellas } = await import('./useSala');
  const { useCarreras } = await import('../estado');
  const maneja = conductor(semilla);
  let carrera: Carrera | null = null;
  let cuadros = 0;
  return {
    sala: useSala.getState,
    carreras: useCarreras.getState,
    /** Lo que hace `useLoop` en cada cuadro. */
    cuadro: (dt: number) => {
      const e = useCarreras.getState();
      if (!e.enLinea || !e.carrera) return;
      if (carrera !== e.carrera) [carrera, cuadros] = [e.carrera, 0];
      if (++cuadros === 3) yaCargue();
      const nuevos = e.enLinea.cuadro(dt, () => maneja(e.carrera!, e.yo));
      anotarHuellas(e.enLinea.sacarHuellas());
      e.publicar(e.enLinea.alfa, nuevos);
      const yo = e.carrera.karts[e.yo]!;
      if (yo.llegada !== null && e.carrera.tick - yo.llegada > 180) e.terminar();
    },
  };
}
type Compu = Awaited<ReturnType<typeof prenderCompu>>;

let compus: Compu[] = [];

/** Pasa el tiempo hasta que se cumpla algo. */
const hasta = (que: () => boolean, maximo?: number) =>
  pasarHasta(que, (dt) => compus.forEach((c) => c.cuadro(dt)), corriendo, maximo);
const corriendo = () => compus.some((c) => c.carreras().pantalla === 'carrera');

beforeEach(async () => {
  compus = [];
  await prenderRed();
});
afterEach(async () => {
  for (const c of compus) c.sala().salir();
  await apagarRed();
});

/** `n` compus en la misma sala; la primera la armó. */
async function sala(n: number): Promise<Compu[]> {
  const jefe = await prenderCompu(1);
  compus.push(jefe);
  await jefe.sala().crear();
  expect(jefe.sala()).toMatchObject({ estado: 'adentro', yo: 1 });
  expect(jefe.carreras().pantalla).toBe('sala');
  for (let i = 1; i < n; i++) {
    const c = await prenderCompu(i + 1);
    compus.push(c);
    void c.sala().entrar(`https://x.test/?juego=carreras&sala=${jefe.sala().codigo}`);
    await hasta(() => c.sala().estado === 'adentro' && jefe.sala().gente.length === i + 1);
  }
  await hasta(() => compus.every((c) => c.sala().gente.length === n));
  return compus;
}

const tabla = (c: Compu) => {
  const { firme } = c.carreras().enLinea!.linea;
  return firme.karts
    .filter((k) => k.humano)
    .sort((a, b) => a.llegada! - b.llegada!)
    .map((k) => [k.id, k.llegada]);
};
const llegaron = (c: Compu) =>
  c.carreras().pantalla === 'resultados' &&
  c.carreras().enLinea!.linea.firme.karts.every((k) => !k.humano || k.llegada !== null);

describe('una sala de carreras contra el servidor de verdad', () => {
  it('cuatro entran, eligen, corren hasta el final con la misma tabla y vuelven a correr', async () => {
    const [jefe, b, c, d] = (await sala(4)) as [Compu, Compu, Compu, Compu];
    // Todos querían el mismo corredor: cada uno quedó con uno.
    const elegidos = () => jefe.sala().gente.map((p) => p.corredor);
    expect(new Set(elegidos()).size).toBe(4);
    const deC = c.sala().gente.find((p) => p.lugar === c.sala().yo)!.corredor;
    b.sala().elegir({ corredor: deC });
    c.sala().elegir({ corredor: 'jesus' });
    // Solo el jefe decide la pista y larga.
    d.sala().elegir({ pista: 'barrio', cpu: 'sin' });
    d.sala().largar();
    jefe.sala().elegir({ pista: 'escritorio', cpu: 'dificil' });
    await hasta(() =>
      compus.every(
        (x) =>
          x.sala().pista === 'escritorio' &&
          x.sala().cpu === 'dificil' &&
          x.sala().gente.some((p) => p.corredor === 'jesus'),
      ),
    );
    expect(d.carreras().pantalla).toBe('sala');
    expect(c.carreras().corredor).toBe('jesus');

    jefe.sala().largar(11);
    await hasta(() => compus.every((x) => x.carreras().pantalla === 'carrera'));
    for (const x of compus) {
      const { carrera, yo } = x.carreras();
      expect(carrera!.karts).toHaveLength(7);
      expect(carrera!.karts[yo]).toMatchObject({ humano: true, id: x.carreras().corredor });
    }
    expect(new Set(compus.map((x) => x.carreras().yo)).size).toBe(4);
    await hasta(() => compus.every(llegaron));
    for (const x of compus) expect(tabla(x)).toEqual(tabla(jefe));
    // Y no fue porque no hubiera nada que corregir.
    expect(d.carreras().enLinea!.linea.correcciones.veces).toBeGreaterThan(100);
    // Lo que se ve en pantalla es esa misma tabla.
    for (const x of compus)
      for (const [id, llegada] of tabla(jefe))
        expect(x.carreras().carrera!.karts.find((k) => k.id === id)!.llegada).toBe(llegada);

    const primera = compus.map((x) => x.carreras().numero);
    jefe.sala().largar(12);
    await hasta(() => compus.every((x, i) => x.carreras().numero === primera[i]! + 1));
    await hasta(() => compus.every((x) => x.carreras().carrera!.tick > 600));

    // Uno se va en plena carrera: su kart sigue con la CPU y su lugar queda libre.
    b.sala().salir();
    expect(b.carreras().pantalla).toBe('garage');
    await hasta(() => c.sala().gente.length === 3);
    await hasta(() => c.carreras().enLinea!.autos().filter(Boolean).length === 1);
    // Alguien nuevo puede entrar mientras tanto, y espera en la sala.
    void b.sala().entrar(jefe.sala().codigo);
    await hasta(() => b.sala().estado === 'adentro');
    expect(b.sala().corriendo).toBe(true);
    expect(b.carreras().pantalla).toBe('sala');

    // El jefe corta y vuelven todos a la sala.
    jefe.sala().volverALaSala();
    await hasta(() => compus.every((x) => x.carreras().pantalla === 'sala' && !x.sala().corriendo));
    expect(d.sala().gente).toHaveLength(4);
  }, 60_000);

  it('si se va el que armó la sala, cada uno termina la carrera solo', async () => {
    const [jefe, b, c] = (await sala(3)) as [Compu, Compu, Compu];
    jefe.sala().largar(3);
    await hasta(() =>
      compus.every((x) => x.carreras().carrera && x.carreras().carrera!.tick > 900),
    );
    jefe.sala().salir();
    await hasta(() => b.sala().solo && c.sala().solo);
    expect(b.carreras().pantalla).toBe('carrera');
    const llego = (x: Compu) => x.carreras().pantalla === 'resultados';
    await hasta(() => llego(b) && llego(c));
    b.sala().salir();
    expect(b.carreras().pantalla).toBe('garage');
    expect(b.sala()).toMatchObject({ estado: 'libre', solo: false });
  }, 60_000);

  it('en la sala, si se cierra, avisa por qué', async () => {
    const [jefe, b] = (await sala(2)) as [Compu, Compu];
    jefe.sala().salir();
    await hasta(() => b.sala().estado === 'libre');
    expect(b.sala().aviso).toBe('Se fue el que armó la sala.');
    expect(b.carreras().pantalla).toBe('garage');
  });

  it('solo no se larga, entran seis y el séptimo no', async () => {
    const todos = await sala(6);
    expect(new Set(todos[0]!.sala().gente.map((p) => p.corredor)).size).toBe(6);
    const otro = await prenderCompu(9);
    compus.push(otro);
    await otro.sala().entrar(todos[0]!.sala().codigo);
    expect(otro.sala()).toMatchObject({ estado: 'libre', aviso: 'Esa sala ya está completa.' });
    await otro.sala().crear();
    otro.sala().largar();
    expect(otro.carreras().pantalla).toBe('sala');
  }, 120_000);

  it('códigos mal escritos y salas de pelea', async () => {
    const c = await prenderCompu(1);
    compus.push(c);
    await c.sala().entrar('ab');
    expect(c.sala().aviso).toMatch(/5 letras/);
    await c.sala().entrar('BBBBB');
    expect(c.sala().aviso).toMatch(/no existe/);
    const { crearGrupo } = await import('../../online/sala');
    const { codigo } = await crearGrupo(String(import.meta.env.VITE_SERVIDOR_ONLINE), 4, 'peleas');
    await c.sala().entrar(codigo);
    expect(c.sala()).toMatchObject({ estado: 'libre' });
    expect(c.sala().aviso).toMatch(/pelea/);
  });
});
