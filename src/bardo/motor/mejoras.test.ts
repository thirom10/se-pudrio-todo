/** Zona roja, contragolpe, pegar con cosas, la gente, el lugar que cambia y el tiempo. */
import { describe, expect, it } from 'vitest';
import { aBits } from '../../online/entradas';
import { NEUTRAL_INPUT } from '../../engine/types';
import type { InputFrame } from '../../engine/types';
import {
  CONTRAGOLPE,
  ENTRE_CONTRAS,
  ROJO,
  TICKS_DE_AIRE,
  TICKS_DE_AVISO,
  TICKS_ENTRE_COSAS,
  TICKS_ENTRE_REGALOS,
  TICKS_POR_PUNTO,
  VENTANA_DE_CONTRA,
} from './constantes';
import { enRojo } from './golpes';
import { avanzarPelea, terminada } from './pelea';
import { huirDe } from './peligros';
import { peleaDe, todosCpu } from './prueba';
import { mirarA, vive } from './sentidos';
import type { Pelea, Suceso } from './tipos';

const b = (...botones: (keyof InputFrame)[]): number =>
  aBits({ ...NEUTRAL_INPUT, ...Object.fromEntries(botones.map((x) => [x, true])) });

/** Dos enfrentados al alcance de la mano, sin nada alrededor. */
function duelo(o = {}): Pelea {
  const s = peleaDe(2, { humanos: 2, cosas: [], ...o });
  while (s.fase === 'cuenta') avanzarPelea(s, []);
  s.peleadores.forEach(({ f }, i) => Object.assign(f, { x: i * 0.95, z: 0 }));
  mirarA(s.peleadores[0]!.f, s.peleadores[1]!.f);
  mirarA(s.peleadores[1]!.f, s.peleadores[0]!.f);
  return s;
}
function jugar(s: Pelea, ticks: number, bits: readonly number[] = []): Suceso[] {
  const paso: Suceso[] = [];
  for (let i = 0; i < ticks; i++) {
    avanzarPelea(
      s,
      s.peleadores.map((_, j) => bits[j] ?? 0),
    );
    paso.push(...s.sucesos);
  }
  return paso;
}
const tipos = (l: readonly Suceso[]) => l.map((x) => x.tipo);
const el = (s: Pelea) => s.peleadores[1]!;
const pegar = (s: Pelea, boton: keyof InputFrame) => {
  const paso = jugar(s, 1, [b(boton)]);
  return [...paso, ...jugar(s, 40)];
};
const con = (s: Pelea, kind: string, usos: number, quien = 0) => {
  s.cosas = [
    {
      ...{ id: 'x', kind, home: 0, homeZ: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
      ...{ state: 'held', holder: quien, owner: quien, lift: 0.1, usos },
    } as unknown as Pelea['cosas'][number],
  ];
  s.peleadores[quien]!.f.heldProp = 'x';
};

describe('la zona roja', () => {
  const casiMuerto = (s: Pelea) => {
    el(s).f.health = 2;
    expect(enRojo(el(s))).toBe(true);
    return s;
  };

  it('un golpe suave no baja a nadie; uno fuerte, sí, y en rojo duele más', () => {
    const suave = casiMuerto(duelo());
    expect(tipos(pegar(suave, 'punchLight'))).toContain('golpe');
    expect(el(suave).f.health).toBe(1);
    const fuerte = casiMuerto(duelo());
    expect(tipos(pegar(fuerte, 'punchHeavy'))).toContain('eliminado');

    const saca = (parte: number) => {
      const s = duelo();
      const { f } = el(s);
      f.health = Math.floor(f.maxHealth * parte);
      const antes = f.health;
      jugar(s, 1, [b('punchHeavy')]);
      while (f.health === antes) jugar(s, 1);
      return antes - f.health;
    };
    expect(saca(ROJO)).toBeGreaterThan(saca(0.9));
  });

  it('si lo dejan en paz se repone, pero nunca lo que ya perdió para siempre', () => {
    const s = duelo();
    const { f } = el(s);
    pegar(s, 'punchHeavy');
    el(s).f.x = 6;
    const quedo = f.health;
    const { techo } = el(s);
    expect(techo).toBeGreaterThan(quedo);
    expect(techo).toBeLessThan(f.maxHealth);
    jugar(s, TICKS_DE_AIRE - 60);
    expect(f.health).toBe(quedo);
    jugar(s, 60 + TICKS_POR_PUNTO * 60);
    expect(f.health).toBe(techo);
  });
});

describe('el contragolpe', () => {
  /** El 1 se cubre `antes` ticks antes de que le llegue el puño fuerte. */
  const cubrirse = (antes: number, previo?: (s: Pelea) => void) => {
    const llega = (() => {
      const s = duelo();
      jugar(s, 1, [b('punchHeavy')]);
      for (let n = 1; ; n++) if (tipos(jugar(s, 1)).includes('golpe')) return n;
    })();
    const s = duelo();
    previo?.(s);
    const paso = jugar(s, 1, [b('punchHeavy')]);
    paso.push(...jugar(s, llega - 1 - antes));
    paso.push(...jugar(s, antes + 2, [0, b('block')]));
    return { s, paso: tipos(paso) };
  };

  it('justo a tiempo lo devuelve; cubrirse antes solo ataja', () => {
    const { s, paso } = cubrirse(3);
    expect(paso).toContain('contra');
    const [yo, otro] = s.peleadores.map((p) => p.f);
    expect(otro!.health).toBe(otro!.maxHealth);
    expect(yo!.state).toBe('hit');
    expect(yo!.maxHealth - yo!.health).toBeGreaterThan(CONTRAGOLPE / 2);
    // Al que pegó le queda un rato grogui: hay tiempo de pegarle.
    expect(tipos(jugar(s, 20, [0, b('punchLight')]))).toContain('golpe');

    const temprano = duelo();
    jugar(temprano, VENTANA_DE_CONTRA, [0, b('block')]);
    const ataja = tipos(jugar(temprano, 30, [b('punchHeavy'), b('block')]));
    expect(ataja).toContain('bloqueo');
    expect(ataja).not.toContain('contra');
  });

  it('apretar y soltar todo el tiempo no sirve', () => {
    const { paso } = cubrirse(3, (s) => {
      for (let i = 0; i < 4; i++) {
        jugar(s, 3, [0, b('block')]);
        jugar(s, 3);
      }
      // Menos que lo que hay que esperar entre uno y otro.
      expect(el(s).cubierto).toBeLessThan(ENTRE_CONTRAS);
    });
    expect(paso).not.toContain('contra');
  });

  it('le saca de la mano lo que tenía', () => {
    const { s } = cubrirse(2, (q) => con(q, 'llave', 6));
    expect(s.peleadores[0]!.f.heldProp).toBeNull();
    expect(el(s).f.heldProp).toBe('x');
    expect(s.cosas[0]).toMatchObject({ state: 'held', holder: 1 });
  });
});

describe('pegar con lo que se tiene en la mano', () => {
  it('duele más, llega más lejos y se gasta', () => {
    const saca = (lejos: number, armado: boolean) => {
      const s = duelo();
      el(s).f.x = lejos;
      if (armado) con(s, 'silla', 4);
      pegar(s, 'punchLight');
      return el(s).f.maxHealth - el(s).f.health;
    };
    expect(saca(0.95, true)).toBeGreaterThan(saca(0.95, false));
    const lejos = [1.7, 1.8, 1.9, 2, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6];
    expect(lejos.filter((x) => saca(x, true) > 0).length).toBeGreaterThan(
      lejos.filter((x) => saca(x, false) > 0).length,
    );

    const s = duelo();
    con(s, 'monitor', 2);
    expect(tipos(pegar(s, 'punchLight'))).not.toContain('gastada');
    expect(s.cosas[0]!.usos).toBe(1);
    expect(tipos(pegar(s, 'punchLight'))).toContain('gastada');
    expect(s.peleadores[0]!.f.heldProp).toBeNull();
  });

  it('las patadas siguen siendo patadas, y al aire no se gasta', () => {
    const s = duelo();
    con(s, 'silla', 4);
    pegar(s, 'kickLight');
    el(s).f.x = 6;
    pegar(s, 'punchHeavy');
    expect(s.cosas[0]!.usos).toBe(4);
  });

  it('cuando queda poco en el piso, cae algo nuevo que se puede levantar', () => {
    const s = duelo();
    el(s).f.x = 6;
    const paso = jugar(s, TICKS_ENTRE_COSAS);
    expect(tipos(paso)).toContain('aparece');
    const c = s.cosas[0]!;
    expect(c.y).toBeGreaterThan(3);
    jugar(s, 80);
    expect(c.y).toBe(0);
    Object.assign(s.peleadores[0]!.f, { x: c.x, z: c.z });
    expect(tipos(jugar(s, 2, [b('grab')]))).toContain('levanta');
  });
});

describe('la gente', () => {
  it('contra el borde y mirándola, alcanza algo; no todo el tiempo', () => {
    const s = duelo({ escenario: 'plaza-monte-grande' });
    const { f } = s.peleadores[0]!;
    const alBorde = () => {
      Object.assign(f, { x: s.arena.xMax - 0.6, z: 1, heldProp: null });
      mirarA(f, { x: f.x + 1, z: f.z });
      const paso = jugar(s, 1, [b('grab')]);
      jugar(s, 30);
      return tipos(paso);
    };
    expect(alBorde()).toContain('regalo');
    expect(alBorde()).not.toContain('regalo');
    jugar(s, TICKS_ENTRE_REGALOS);
    expect(alBorde()).toContain('regalo');
    const oficina = duelo();
    Object.assign(oficina.peleadores[0]!.f, { x: oficina.arena.xMax - 0.6 });
    mirarA(oficina.peleadores[0]!.f, { x: 99, z: 0 });
    expect(tipos(jugar(oficina, 1, [b('grab')]))).not.toContain('regalo');
  });
});

describe('el lugar cambia', () => {
  const alaMitad = (escenario: string) => {
    const s = duelo({ escenario });
    el(s).f.x = 6;
    jugar(s, 5);
    expect(s.cambio).toBe(0);
    for (const { f } of s.peleadores) f.health = Math.floor(f.maxHealth / 2);
    expect(tipos(jugar(s, 1))).toContain('cambia');
    return s;
  };

  it('a la mitad, una sola vez; en la oficina se rompen los muebles', () => {
    const s = alaMitad('oficina');
    expect(s.arena.obstacles.some((o) => o.toughness !== undefined)).toBe(false);
    expect(tipos(jugar(s, 200))).not.toContain('cambia');
    const plaza = alaMitad('plaza-monte-grande');
    expect(plaza.arena.obstacles.length).toBeGreaterThan(0);
  });

  it('lo que cae se ve venir: el que se corre zafa, el que se queda lo recibe', () => {
    const s = alaMitad('oficina');
    while (s.peligros.length === 0) jugar(s, 1);
    // Todo sobre el 0, que se queda; el 1 mira de lejos.
    s.peligros = [{ ...s.peligros[0]!, x: s.peleadores[0]!.f.x, z: s.peleadores[0]!.f.z }];
    expect(s.peligros[0]!.ticks).toBeGreaterThan(TICKS_DE_AVISO - 3);
    expect(huirDe(s, 0)).not.toBeNull();
    expect(huirDe(s, 1)).toBeNull();
    const [antes, lejos] = s.peleadores.map((p) => p.f.health);
    s.proximaTanda = 999;
    expect(tipos(jugar(s, TICKS_DE_AVISO))).toContain('cae');
    expect(s.peleadores[0]!.f.health).toBeLessThan(antes!);
    expect(s.peleadores[0]!.f.state).toBe('knockdown');
    expect(el(s).f.health).toBe(lejos);
  });
});

describe('sin límite de tiempo', () => {
  it('sigue hasta que queda uno, y nunca corta por reloj', () => {
    const s = duelo({ segundos: 0 });
    el(s).f.x = 6;
    s.proximaTanda = 0;
    // Diez minutos sin tocarse: solo los puede bajar lo que cae.
    for (let i = 0; i < 60 * 600 && s.fase === 'pelea'; i++) {
      s.peligros = [];
      jugar(s, 1);
    }
    expect(s.fase).toBe('pelea');
    const cpu = peleaDe(4, { segundos: 0 });
    for (let i = 0; i < 60 * 300 && !terminada(cpu); i++) avanzarPelea(cpu, todosCpu(cpu));
    expect(terminada(cpu)).toBe(true);
    expect(cpu.peleadores.filter(vive).length).toBeLessThan(2);
  }, 20000);
});
