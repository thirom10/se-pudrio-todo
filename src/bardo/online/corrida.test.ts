import { describe, expect, it } from 'vitest';
import { sortear } from '../../carreras/motor/azar';
import { crearInvitado, crearJefe } from '../../online/enVivo/corrida';
import type { JuegoEnVivo } from '../../online/enVivo/linea';
import { crearRedSimulada } from '../../online/redSimulada';
import type { CalidadDeRed } from '../../online/redSimulada';
import { SUELTO } from '../bits';
import { armarPelea, armarPuestos } from '../estado';
import { TICKS_CUENTA } from '../motor/constantes';
import { huellaDe, copiarPelea } from '../motor/copiar';
import { pilotear } from '../motor/cpu';
import { terminada } from '../motor/pelea';
import { vive } from '../motor/sentidos';
import type { Pelea, Suceso } from '../motor/tipos';
import { PELEA } from './corrida';
import type { Corrida } from './corrida';

const BUENA: CalidadDeRed = { ida: 15, variacion: 5, perdida: 0 };
const MALA: CalidadDeRed = { ida: 70, variacion: 40, perdida: 0.12 };
const LEJOS: CalidadDeRed = { ida: 150, variacion: 30, perdida: 0.05 };

const PERSONAJES = ['thiago', 'juan', 'mateo', 'mariano', 'workill', 'juan', 'thiago', 'mateo'];

/** Varias compus peleando, con un reloj de mentira. `redes[i]` es la del invitado `i + 1`. */
function armar(redes: readonly CalidadDeRed[], semilla = 5) {
  const cuantos = redes.length + 1;
  const gente = PERSONAJES.slice(0, cuantos).map((personaje, i) => ({
    lugar: i + 1,
    nombre: '',
    personaje,
  }));
  const puestos = armarPuestos(gente, 0, semilla);
  const personas = gente.map((g) => puestos.findIndex((p) => p.lugar === g.lugar));
  const nueva = () => armarPelea(puestos, 'plaza-monte-grande', semilla)!;
  /** El juego de una compu, que anota cómo quedó lo confirmado en cada tick. */
  const espiar = () => {
    const [vista, firme] = [nueva(), nueva()];
    const cada = new Map<number, number>();
    const juego: JuegoEnVivo<Pelea, Suceso> = {
      ...PELEA,
      avanzar: (s, quienes, cuadro) => {
        PELEA.avanzar(s, quienes, cuadro);
        // Con muchos, uno de cada cinco: si algo se desvía, no vuelve a coincidir.
        if (s === firme && (cuantos < 6 || s.tick % 5 === 0)) cada.set(s.tick, huellaDe(s));
      },
    };
    return { juego, cada, datos: { vista, firme, personas, numero: 1 } };
  };
  const azar = { azar: semilla };
  const cables = redes.map((r) => crearRedSimulada(r, () => sortear(azar)));
  const corte = redes.map(() => false);
  const suyo = espiar();
  const jefe = crearJefe(suyo.juego, suyo.datos, (p, d) => {
    if (!corte[p - 1]) cables[p - 1]!.enviar(1, d);
  });
  const deOtros = redes.map((_, i) => {
    const e = espiar();
    const corrida = crearInvitado(e.juego, { ...e.datos, yo: i + 1 }, (d) => {
      if (!corte[i]) cables[i]!.enviar(0, d);
    });
    return { corrida, cada: e.cada };
  });
  const invitados = deOtros.map((o) => o.corrida);
  const compus = [{ corrida: jefe as Corrida, cada: suyo.cada }, ...deOtros].map((c, i) => ({
    ...c,
    cual: personas[i]!,
    copia: nueva(),
    proximo: i * 3,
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
        if (reloj < c.proximo) continue;
        c.proximo += 1000 / 60;
        // Cada persona pelea mirando su propia pantalla, sin tocarla.
        c.corrida.cuadro(1 / 60, () => {
          const { vista } = c.corrida.linea;
          if (vista.fase !== 'pelea' || !vive(vista.peleadores[c.cual]!)) return SUELTO;
          copiarPelea(vista, c.copia);
          return pilotear(c.copia, c.cual);
        });
        c.corrida.sacarHuellas();
      }
    }
  };
  const hastaElFinal = (quienes: readonly Corrida[] = compus.map((c) => c.corrida)) => {
    const listas = () => quienes.every((c) => terminada(c.linea.firme));
    while (!listas() && reloj < 300_000) pasar(250);
    expect(listas()).toBe(true);
  };
  return { jefe, invitados, compus, corte, personas, pasar, hastaElFinal };
}

type Compu = ReturnType<typeof armar>['compus'][number];

/** En todos los ticks que confirmaron los dos, el estado entero es el mismo. */
function mismaPelea([uno, ...otros]: readonly Compu[]): void {
  for (const o of otros) {
    const juntos = [...o.cada].filter(([t]) => uno!.cada.has(t));
    expect(juntos.length).toBeGreaterThan(uno!.cada.size * 0.9);
    expect(juntos.filter(([t, v]) => uno!.cada.get(t) !== v)).toEqual([]);
  }
}

describe('un todos contra todos entre varias compus', () => {
  it.each([
    ['tres', [BUENA, MALA]],
    ['cinco', [BUENA, MALA, LEJOS, MALA]],
    ['ocho', [BUENA, MALA, LEJOS, MALA, BUENA, LEJOS, MALA]],
  ] as const)(
    '%s con internet distinta: en cada tick, la misma pelea',
    (_, redes) => {
      const { jefe, compus, hastaElFinal } = armar(redes);
      jefe.arrancar();
      hastaElFinal();
      mismaPelea(compus);
      // Desde que se puede pelear, a nadie lo manejó la CPU.
      expect(
        jefe.linea.firmes
          .slice(TICKS_CUENTA)
          .flat()
          .filter((b) => b & 0x8000),
      ).toHaveLength(0);
    },
    120_000,
  );

  it('si a uno se le corta, los demás siguen, pelea la CPU por él y al volver sigue donde está', () => {
    const { jefe, invitados, compus, corte, pasar, hastaElFinal } = armar([BUENA, MALA, BUENA]);
    jefe.arrancar();
    pasar(6000);
    corte[1] = true;
    const antes = jefe.linea.tick;
    pasar(4000);
    expect(jefe.linea.tick - antes).toBeGreaterThan(230);
    expect(invitados[0]!.linea.tick - antes).toBeGreaterThan(220);
    expect(jefe.autos()).toEqual([false, false, true, false]);
    corte[1] = false;
    pasar(3000);
    expect(jefe.autos()).toEqual([false, false, false, false]);
    expect(Math.abs(invitados[1]!.linea.tick - jefe.linea.tick)).toBeLessThan(12);
    hastaElFinal();
    mismaPelea(compus);
  }, 120_000);

  it('si uno se va, sigue la CPU; si se va el jefe, cada uno la termina solo', () => {
    const { jefe, invitados, compus, corte, pasar, hastaElFinal } = armar([BUENA, MALA, BUENA]);
    jefe.arrancar();
    pasar(5000);
    corte[2] = true;
    jefe.darDeBaja(3);
    pasar(3000);
    expect(jefe.autos()).toEqual([false, false, false, true]);
    corte.fill(true);
    for (const i of invitados.slice(0, 2)) i.seguirSolo();
    hastaElFinal(invitados.slice(0, 2));
    // Hasta que se fue, todos vieron lo mismo.
    const [a, b] = [compus[0]!.cada, compus[1]!.cada];
    const juntos = [...b].filter(([t]) => a.has(t) && t < 420);
    expect(juntos.length).toBeGreaterThan(380);
    expect(juntos.filter(([t, v]) => a.get(t) !== v)).toEqual([]);
  }, 120_000);
});
