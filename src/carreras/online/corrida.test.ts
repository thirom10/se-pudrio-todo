import { describe, expect, it } from 'vitest';
import { personajes } from '../../characters/registro';
import { crearRedSimulada } from '../../online/redSimulada';
import type { CalidadDeRed } from '../../online/redSimulada';
import { armarGrilla } from '../estado';
import { sortear } from '../motor/azar';
import { crearCarrera } from '../motor/carrera';
import { aTexto, huellaDe } from '../motor/copiar';
import { manejar } from '../motor/cpu';
import { finDe } from '../motor/kart';
import type { Carrera, MemoriaCpu, Modo, Suceso } from '../motor/tipos';
import { pistas, trazadoDe } from '../pistas/registro';
import { CADA_HUELLA, MAX_ADELANTO } from '../../online/enVivo/corrida';
import { crearInvitado, crearJefe } from './corrida';
import type { Corrida, DatosDeCorrida, Invitado, Jefe } from './corrida';
import { aBits, SUELTO } from './volantes';

const BUENA: CalidadDeRed = { ida: 15, variacion: 5, perdida: 0 };
const MALA: CalidadDeRed = { ida: 70, variacion: 40, perdida: 0.12 };
const LEJOS: CalidadDeRed = { ida: 170, variacion: 30, perdida: 0.05 };

/** Alguien que maneja mirando su propia pantalla, sin tocarla. */
function conductor(semilla: number) {
  const suyo = { azar: semilla };
  const cpu: MemoriaCpu = { carril: 0, cambio: 0, conPoder: 0, punto: 0.8, trabado: 0, reversa: 0 };
  return (c: Carrera, n: number) => {
    const copia = { ...c, azar: suyo.azar };
    const v = manejar(copia, { ...c.karts[n]!, cpu });
    suyo.azar = copia.azar;
    return aBits(c.fase === 'largada' ? { ...v, acelera: c.tick > 210 } : v);
  };
}

interface Compu {
  corrida: Corrida;
  hz: number;
  proximo: number;
  cpu: ReturnType<typeof conductor>;
  kart: number;
  sucesos: Suceso[];
  huellas: Map<number, number>;
  prendida: boolean;
  saltoMax: number;
}

/** Varias compus corriendo, con un reloj de mentira. `redes[i]` es la del invitado `i + 1`. */
function armar(
  redes: readonly CalidadDeRed[],
  { semilla = 5, pista = 0, hz = [60], modo = 'carrera' as Modo } = {},
) {
  const cuantos = redes.length + 1;
  const grilla = armarGrilla(personajes[0]!.id, semilla).map((c, i) => ({
    ...c,
    humano: i < cuantos,
  }));
  const nueva = () =>
    crearCarrera(trazadoDe(pistas[pista]!), grilla, { semilla, dificultad: 'dificil', modo });
  const datos = (): DatosDeCorrida => ({
    vista: nueva(),
    firme: nueva(),
    personas: Array.from({ length: cuantos }, (_, i) => i),
    numero: 1,
  });
  const azar = { azar: semilla };
  const cables = redes.map((r) => crearRedSimulada(r, () => sortear(azar)));
  const corte = redes.map(() => false);
  const jefe = crearJefe(datos(), (p, d) => {
    if (!corte[p - 1]) cables[p - 1]!.enviar(1, d);
  });
  const invitados = redes.map((_, i) =>
    crearInvitado({ ...datos(), yo: i + 1 }, (d) => {
      if (!corte[i]) cables[i]!.enviar(0, d);
    }),
  );
  const compus = [jefe, ...invitados].map((corrida, i): Compu => ({
    corrida,
    hz: hz[i % hz.length]!,
    proximo: i * 3,
    cpu: conductor(semilla * 10 + i),
    kart: i,
    sucesos: [],
    huellas: new Map(),
    prendida: true,
    saltoMax: 0,
  }));
  let reloj = 0;
  const pasar = (ms: number) => {
    for (const hasta = reloj + ms; reloj < hasta; reloj++) {
      cables.forEach((c, i) =>
        c.entregar(reloj, (lado, d) =>
          lado === 0 ? jefe.recibir(d, i + 1) : invitados[i]!.recibir(d, 0),
        ),
      );
      for (const c of compus) {
        if (!c.prendida || reloj < c.proximo) continue;
        c.proximo += 1000 / c.hz;
        const { vista } = c.corrida.linea;
        c.sucesos.push(...c.corrida.cuadro(1 / c.hz, () => c.cpu(vista, c.kart)));
        for (const h of c.corrida.sacarHuellas()) c.huellas.set(h.tick, h.valor);
        const o = c.corrida.linea.corrimientos[c.kart]!;
        c.saltoMax = Math.max(c.saltoMax, Math.hypot(o.x, o.z));
      }
    }
  };
  const llegaron = (c: Corrida) => c.linea.firme.karts.every((k) => !k.humano || finDe(k) !== null);
  const hastaElFinal = (quienes: readonly Corrida[] = [jefe, ...invitados]) => {
    while (!quienes.every(llegaron) && reloj < 400_000) pasar(500);
    expect(quienes.every(llegaron)).toBe(true);
  };
  return { jefe, invitados, compus, corte, pasar, hastaElFinal };
}

const tabla = (c: Carrera) => c.orden.map((n) => [c.karts[n]!.id, c.karts[n]!.llegada]);

function mismasHuellas(compus: readonly Compu[]) {
  const [uno, ...otros] = compus;
  for (const o of otros) {
    const juntas = [...o.huellas].filter(([t]) => uno!.huellas.has(t));
    expect(juntas.length).toBeGreaterThan(20);
    for (const [t, valor] of juntas) expect(uno!.huellas.get(t)).toBe(valor);
  }
}

describe('una carrera entre varias compus', () => {
  it.each(pistas.map((p, i) => [p.id, i] as const))(
    'cuatro con internet distinta en «%s»: todos ven la misma carrera y la misma tabla',
    (_, pista) => {
      const { jefe, invitados, compus, hastaElFinal } = armar([BUENA, MALA, LEJOS], {
        pista,
        hz: [60, 144, 30, 60],
      });
      jefe.arrancar();
      hastaElFinal();
      mismasHuellas(compus);
      for (const i of invitados) {
        expect(tabla(i.linea.firme)).toEqual(tabla(jefe.linea.firme));
        // Lo que ve cada uno al final es eso mismo.
        const suyo = (c: Corrida) => c.linea.vista.karts.filter((k) => k.humano);
        expect(suyo(i).map((k) => k.llegada)).toEqual(suyo(jefe).map((k) => k.llegada));
      }
      // A nadie lo manejó la CPU, y lo que apretó cada uno valió.
      const todos = jefe.linea.firmes.slice(300);
      expect(todos.flat().filter((b) => b & 0x8000)).toHaveLength(0);
    },
    120_000,
  );

  it('en una eliminación todos ven salir a los mismos y en el mismo momento', () => {
    const { jefe, invitados, compus, hastaElFinal } = armar([BUENA, MALA], { modo: 'eliminacion' });
    jefe.arrancar();
    hastaElFinal();
    mismasHuellas(compus);
    const salidas = (c: Corrida) => c.linea.firme.karts.map((k) => k.fuera);
    expect(salidas(jefe).filter((f) => f !== null).length).toBeGreaterThan(1);
    for (const i of invitados)
      salidas(i).forEach((f, n) => {
        const suya = salidas(jefe)[n]!;
        // Uno puede ir unos ticks más adelante y haber visto salir a otro más.
        if (f !== null && suya !== null) expect(f).toBe(suya);
      });
  }, 120_000);

  it('lo que aprieta cada uno llega a tiempo, y su kart casi no se corrige', () => {
    const { jefe, invitados, compus, pasar } = armar([BUENA, MALA, LEJOS]);
    jefe.arrancar();
    pasar(40_000);
    invitados.forEach((inv, i) => {
      const { firmes } = jefe.linea;
      let perdidos = 0;
      for (let t = 300; t < firmes.length; t++)
        if (firmes[t]![i + 1] !== inv.linea.anotado(i + 1, t)) perdidos++;
      expect(perdidos / firmes.length).toBeLessThan(0.01);
      // Se juega con la hora del jefe, o apenas adelante.
      expect(Math.abs(inv.linea.tick - jefe.linea.tick)).toBeLessThan(10);
    });
    for (const c of compus) expect(c.sucesos.filter((s) => s.tipo === 'semaforo')).toHaveLength(3);
  });

  it('si a uno se le corta, los demás siguen, la CPU maneja por él y al volver recupera el volante', () => {
    const { jefe, invitados, compus, corte, pasar, hastaElFinal } = armar([BUENA, MALA]);
    jefe.arrancar();
    pasar(20_000);
    corte[1] = true;
    const antes = jefe.linea.tick;
    pasar(8000);
    expect(jefe.linea.tick - antes).toBeGreaterThan(470);
    expect(invitados[0]!.linea.tick - antes).toBeGreaterThan(460);
    expect(jefe.autos()).toEqual([false, false, true]);
    expect(invitados[1]!.esperando).toBeGreaterThan(5);
    expect(invitados[1]!.linea.tick - invitados[1]!.linea.firmes.length).toBe(MAX_ADELANTO);
    corte[1] = false;
    pasar(3000);
    expect(jefe.autos()).toEqual([false, false, false]);
    expect(Math.abs(invitados[1]!.linea.tick - jefe.linea.tick)).toBeLessThan(12);
    hastaElFinal();
    mismasHuellas(compus);
  }, 120_000);

  it('si uno se va, sigue la CPU; si se va el jefe, cada uno la termina solo', () => {
    const { jefe, invitados, compus, corte, pasar, hastaElFinal } = armar([BUENA, MALA]);
    jefe.arrancar();
    pasar(15_000);
    compus[1]!.prendida = false;
    jefe.darDeBaja(1);
    pasar(5000);
    expect(invitados[1]!.autos()).toEqual([false, true, false]);
    corte[1] = true;
    compus[0]!.prendida = false;
    invitados[1]!.seguirSolo();
    hastaElFinal([invitados[1]!]);
    expect(invitados[1]!.autos()).toEqual([true, true, false]);
  }, 120_000);

  it('una compu que estuvo parada se pone al día', () => {
    const { jefe, invitados, compus, pasar } = armar([BUENA]);
    jefe.arrancar();
    pasar(10_000);
    compus[1]!.prendida = false;
    pasar(20_000);
    compus[1]!.prendida = true;
    compus[1]!.proximo = 30_000;
    pasar(2500);
    expect(Math.abs(invitados[0]!.linea.tick - jefe.linea.tick)).toBeLessThan(12);
    mismasHuellasDesde(compus);
  });

  it('hasta que no cargan todos, nadie larga', () => {
    const { jefe, invitados, pasar } = armar([BUENA]);
    pasar(3000);
    expect([jefe.linea.tick, invitados[0]!.linea.tick]).toEqual([0, 0]);
    expect([jefe.quieta, invitados[0]!.quieta]).toEqual([true, true]);
    jefe.arrancar();
    pasar(1000);
    expect(invitados[0]!.linea.tick).toBeGreaterThan(50);
  });

  it('si se desfasa, el jefe le pasa su carrera y vuelven a ver lo mismo', () => {
    const { jefe, invitados, compus, pasar } = armar([MALA]);
    jefe.arrancar();
    pasar(12_000);
    const inv = invitados[0]!;
    inv.linea.firme.karts[3]!.vel += 0.5;
    pasar(4000);
    const ultimo = Math.floor(inv.linea.firmes.length / CADA_HUELLA) * CADA_HUELLA;
    expect(compus[1]!.huellas.get(ultimo)).not.toBe(compus[0]!.huellas.get(ultimo));
    const viaja = jefe.estado();
    pasar(300);
    expect(inv.ponerEstado('{"tick":3}')).toBe(false);
    expect(inv.ponerEstado(viaja)).toBe(true);
    pasar(5000);
    const nuevo = Math.floor(inv.linea.firmes.length / CADA_HUELLA) * CADA_HUELLA;
    expect(nuevo).toBeGreaterThan(ultimo);
    expect(compus[1]!.huellas.get(nuevo)).toBe(compus[0]!.huellas.get(nuevo));
  });

  it('un estado más nuevo que lo confirmado también sirve', () => {
    const { jefe, invitados, pasar, corte } = armar([BUENA]);
    jefe.arrancar();
    pasar(8000);
    corte[0] = true;
    pasar(2000);
    expect(invitados[0]!.ponerEstado(jefe.estado())).toBe(true);
    expect(huellaDe(invitados[0]!.linea.firme)).toBe(huellaDe(jefe.linea.firme));
    corte[0] = false;
    pasar(2000);
    const n = invitados[0]!.linea.firmes.length;
    expect(n).toBeGreaterThan(600);
    expect(invitados[0]!.linea.firme.tick).toBe(n);
  });

  it('la basura no hace nada', () => {
    const { jefe, invitados, pasar } = armar([BUENA]);
    jefe.arrancar();
    pasar(1000);
    const antes = aTexto(jefe.linea.firme);
    for (const n of [0, 1, 15, 16, 17, 18, 2000]) {
      jefe.recibir(new Uint8Array(n).fill(255), 1);
      (invitados as Invitado[])[0]!.recibir(new Uint8Array(n).fill(255), 0);
    }
    (jefe as Jefe).recibir(new Uint8Array(20), 7);
    expect(aTexto(jefe.linea.firme)).toBe(antes);
    expect(jefe.linea.anotado(1, 4_000_000)).toBeUndefined();
    expect(SUELTO).toBe(31 << 6);
  });
});

function mismasHuellasDesde([uno, dos]: readonly Compu[]) {
  const juntas = [...dos!.huellas].filter(([t]) => uno!.huellas.has(t));
  expect(juntas.length).toBeGreaterThan(10);
  for (const [t, valor] of juntas) expect(uno!.huellas.get(t)).toBe(valor);
}
