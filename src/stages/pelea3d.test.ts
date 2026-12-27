/** Pelea 3D en los escenarios de verdad: nadie atraviesa nada ni queda encerrado. */
import { describe, expect, it } from 'vitest';
import { fichaAFighter } from '../characters/ficha';
import { personajesJugables } from '../characters/registro';
import { mulberry32 } from '../engine/ai';
import { BODY_RADIUS } from '../engine/constants';
import { isFree } from '../engine/depth';
import { createMatch, step } from '../engine/match';
import { NEUTRAL_INPUT } from '../engine/types';
import type { DepthArena, InputFrame } from '../engine/types';
import { opcionesDePartida } from '../ui/practica';
import { crearRival } from '../ui/rival';
import { altoDelPiso, arena3dDe, validarFichaEscenario } from './fichaEscenario';
import { escenarios } from './registro';

const DIBUJOS = import.meta.glob<string>(['../scenes/*.tsx', './**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const PASO = 0.1;
const clave = (i: number, j: number) => `${i},${j}`;

/** Todos los lugares donde entra un luchador, y a cuáles se llega caminando desde el medio. */
function recorrer(arena: DepthArena) {
  const libres = new Set<string>();
  for (let i = Math.ceil(arena.xMin / PASO); i * PASO <= arena.xMax; i++)
    for (let j = Math.ceil(arena.zMin / PASO); j * PASO <= arena.zMax; j++)
      if (isFree(arena, { x: i * PASO, z: j * PASO })) libres.add(clave(i, j));
  const vistos = new Set([clave(0, 0)]);
  const cola = [[0, 0]];
  while (cola.length > 0) {
    const [i, j] = cola.pop()!;
    for (const [a, b] of [
      [i! + 1, j!],
      [i! - 1, j!],
      [i!, j! + 1],
      [i!, j! - 1],
    ]) {
      const k = clave(a!, b!);
      if (!libres.has(k) || vistos.has(k)) continue;
      vistos.add(k);
      cola.push([a!, b!]);
    }
  }
  return { libres, vistos };
}

describe.each(escenarios.map((e) => [e.id, e] as const))('pelea 3D en %s', (_, ficha) => {
  const arena = arena3dDe(ficha);

  it('la ficha dice hasta dónde se puede ir y con qué se choca', () => {
    expect(ficha.pelea3d).toBeDefined();
    expect(validarFichaEscenario(ficha)).toEqual([]);
    expect(arena.obstacles.filter((o) => o.name).length).toBeGreaterThan(5);
  });

  it('hay lugar de sobra y casi ningún rincón encerrado', () => {
    const { libres, vistos } = recorrer(arena);
    expect(vistos.size * PASO * PASO).toBeGreaterThan(70);
    // Lo que queda tapado entre un mueble y la pared, donde nadie puede caer.
    expect((libres.size - vistos.size) / libres.size).toBeLessThan(0.02);
  });

  it('se puede salir de contra cualquier cosa', () => {
    const [def] = [fichaAFighter(personajesJugables[0]!)];
    // Cada uno camina contra el otro lado durante un rato, apretando cualquier cosa.
    for (let semilla = 1; semilla <= 6; semilla++) {
      const azar = mulberry32(semilla);
      let m = createMatch({ p1: def, p2: def }, opcionesDePartida(ficha, false, '3d'));
      const teclas: InputFrame[] = [NEUTRAL_INPUT, NEUTRAL_INPUT];
      const lugares = new Set<string>();
      for (let t = 0; t < 1500 && m.phase !== 'match_over'; t++) {
        for (const i of [0, 1])
          if (t % 25 === i * 9)
            teclas[i] = {
              ...NEUTRAL_INPUT,
              left: azar() < 0.4,
              right: azar() < 0.4,
              up: azar() < 0.15,
              sideIn: azar() < 0.35,
              sideOut: azar() < 0.35,
              kickHeavy: azar() < 0.2,
            };
        m = step(m, teclas[0]!, teclas[1]!);
        for (const f of [m.p1, m.p2]) {
          expect(isFree(m.depth!.arena, { x: f.x, z: f.depth!.z }), `tick ${t}`).toBe(true);
          lugares.add(clave(Math.round(f.x), Math.round(f.depth!.z)));
        }
      }
      expect(lugares.size).toBeGreaterThan(6);
    }
  });

  it('la CPU termina la pelea y los objetos cuentan', () => {
    let choques = 0;
    let golpeados = 0;
    personajesJugables.slice(0, 4).forEach((a, i) => {
      const b = personajesJugables[(i + 3) % personajesJugables.length]!;
      let m = createMatch(
        { p1: fichaAFighter(a), p2: fichaAFighter(b) },
        opcionesDePartida(ficha, false, '3d'),
      );
      const [uno, dos] = [crearRival('normal', i + 1, a), crearRival('dificil', i + 50, b)];
      for (let t = 0; t < 60 * 330 && m.phase !== 'match_over'; t++) {
        m = step(m, uno(m, 1), dos(m, 2));
        for (const f of [m.p1, m.p2])
          if (!isFree(m.depth!.arena, { x: f.x, z: f.depth!.z }))
            throw new Error(`${a.id}, tick ${t}`);
        choques += m.events.filter((e) => e.type === 'crash').length;
        golpeados += m.events.filter((e) => e.type.startsWith('object_')).length;
      }
      expect(m.phase, `${a.id} contra ${b.id}`).toBe('match_over');
    });
    expect(choques).toBeGreaterThan(0);
    expect(golpeados).toBeGreaterThan(0);
  });

  it('los muebles se rompen, y las paredes, los árboles, los postes y el perro no', () => {
    const seRompen = arena.obstacles.filter((o) => o.toughness !== undefined);
    expect(seRompen.length).toBeGreaterThan(5);
    for (const o of seRompen) expect(o.toughness, o.id).toBeLessThanOrEqual(5);
    const firme = /^(rampa|columna|perro|parada|cartel|platano|poste|farola)/;
    for (const o of arena.obstacles) expect(o.toughness === undefined, o.id).toBe(firme.test(o.id));
  });

  it('todo lo que se rompe está marcado en el dibujo, para poder sacarlo', () => {
    const dibujos = Object.values(DIBUJOS).join('\n');
    // Los que van numerados o por lado llevan el id armado: alcanza con cómo empieza.
    const marcados = [...dibujos.matchAll(/<Rompible\s[^>]*?id=(?:"([^"]+)"|\{`([^$`]+))/g)].map(
      (m) => m[1] ?? m[2]!,
    );
    for (const o of ficha.pelea3d!.obstaculos)
      if (o.aguante !== undefined && !o.mueble)
        expect(
          marcados.some((id) => o.id.startsWith(id)),
          o.id,
        ).toBe(true);
  });

  it('los pisos y los muebles nuevos están adentro', () => {
    expect(altoDelPiso(ficha, 0, 0)).toBe(0);
    for (const o of ficha.pelea3d!.obstaculos)
      if (o.mueble) {
        expect(Math.abs(o.x)).toBeLessThan(6);
        // Lejos de la línea en la que arrancan.
        expect(Math.abs(o.z)).toBeGreaterThan(BODY_RADIUS + 1);
      }
  });
});
