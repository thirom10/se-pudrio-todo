import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { personajes, personajesJugables } from '../../characters/registro';
import { MenuDeJuegos } from '../../ui/MenuDeJuegos';
import { miKart, useCarreras } from '../estado';
import { crearJefe } from '../online/corrida';
import { useSala } from '../online/useSala';
import { crearCarrera } from '../motor/carrera';
import {
  AvisosDeCarrera,
  DespuesDeCorrer,
  MenuEnCarrera,
  PuertaOnline,
  SalaDeCarreras,
} from './Online';
import { TICKS_LARGADA } from '../motor/constantes';
import { pistas, trazadoDe } from '../pistas/registro';
import { dibujoDe } from './dibujoDePista';
import { Garage } from './Garage';
import { PausaDeCarrera, Resultados } from './PausaYFinal';
import { Tablero } from './Tablero';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useCarreras.subscribe((s) => Object.assign(useCarreras.getInitialState(), s));
useSala.subscribe((s) => Object.assign(useSala.getInitialState(), s));

const texto = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const e = useCarreras.getState;
afterEach(() => e().volver());

describe('las pantallas de las carreras', () => {
  it('la primera pregunta ofrece los dos juegos', () => {
    const t = texto(renderToStaticMarkup(<MenuDeJuegos />));
    expect(t).toContain('Peleas');
    expect(t).toContain('Carreras');
  });

  it('el garage muestra corredor, pista, rivales y cómo salir', () => {
    e().elegir({ corredor: personajesJugables[0]!.id, pista: 'barrio' });
    const t = texto(renderToStaticMarkup(<Garage />));
    for (const x of [
      'Corredor',
      'Vuelta a la manzana',
      'Rivales',
      '¡A correr!',
      'Cambiar de juego',
    ])
      expect(t).toContain(x);
  });

  it('el tablero muestra puesto, vuelta y a todos los que corren', () => {
    e().largar(3);
    const t = texto(renderToStaticMarkup(<Tablero />));
    expect(t).toContain('1/3');
    expect(t).toContain('5º');
    for (const p of personajes) expect(t).toContain(p.nombre);
  });

  it('el modo se elige en el menú, y contra el reloj no se eligen rivales', () => {
    expect(texto(renderToStaticMarkup(<Garage />))).toContain('Modo');
    e().elegir({ modo: 'eliminacion' });
    expect(texto(renderToStaticMarkup(<Garage />))).toContain('queda afuera el último');
    e().elegir({ modo: 'contrarreloj' });
    const t = texto(renderToStaticMarkup(<Garage />));
    expect(t).toContain('contra tu mejor vuelta');
    expect(t).not.toContain('Rivales');
    e().elegir({ modo: 'carrera' });
  });

  it('eliminación: avisa al que va último y la tabla dice quién quedó afuera', () => {
    e().elegir({ modo: 'eliminacion' });
    e().largar(3);
    const c = e().carrera!;
    const yo = miKart(c)!;
    c.fase = 'carrera';
    yo.puesto = 7;
    c.karts.find((k) => k !== yo && k.puesto === 7)!.puesto = 5;
    expect(texto(renderToStaticMarkup(<Tablero />))).toContain('Vas último');
    yo.fuera = c.tick;
    c.orden = [...c.orden.filter((n) => n !== yo.n), yo.n];
    expect(renderToStaticMarkup(<Tablero />)).toContain('afuera');
    const t = texto(renderToStaticMarkup(<Resultados />));
    expect(t).toContain('Quedaste afuera, 7º');
    expect(t).toContain('Afuera en la vuelta 1');
    e().elegir({ modo: 'carrera' });
    e().volver();
    e().elegir({ modo: 'carrera' });
  });

  it('la pausa y la tabla del final', () => {
    e().largar(3);
    expect(texto(renderToStaticMarkup(<PausaDeCarrera />))).toContain('Volver al garage');
    const c = e().carrera!;
    const yo = miKart(c)!;
    Object.assign(yo, { puesto: 1, llegada: TICKS_LARGADA + 60 * 95, mejorVuelta: 60 * 31 });
    c.orden = [yo.n, ...c.orden.filter((n) => n !== yo.n)];
    useCarreras.setState({ record: { carrera: true, vuelta: false } });
    const t = texto(renderToStaticMarkup(<Resultados />));
    for (const x of [
      '¡Ganaste!',
      '1:35.00',
      '0:31.00',
      'Sigue corriendo',
      'de carrera',
      'Revancha',
    ])
      expect(t).toContain(x);
  });

  it('la puerta del online: crear, entrar y por qué se cortó', () => {
    useSala.setState({ aviso: 'Se fue el que armó la sala.' });
    const t = texto(renderToStaticMarkup(<Garage />));
    for (const x of ['Se fue el que armó', 'Crear una sala', 'Entrar', 'hasta 6'])
      expect(t).toContain(x);
    useSala.setState({ aviso: null });
    expect(texto(renderToStaticMarkup(<PuertaOnline volver={() => {}} />))).not.toContain('Se fue');
    expect(texto(renderToStaticMarkup(<Garage />))).toContain('Con amigos, cada uno en su compu');
  });

  describe('en una sala', () => {
    const adentro = (yo: number) =>
      useSala.setState({
        estado: 'adentro',
        codigo: 'BCDFG',
        yo,
        pista: 'barrio',
        cpu: 'normal',
        modo: 'eliminacion',
        corriendo: false,
        pings: { 1: 34, 2: 34 },
        gente: [
          { lugar: 1, corredor: 'thiago' },
          { lugar: 2, corredor: 'juan' },
        ],
      });
    const correr = () => {
      e().largar(3);
      const c = e().carrera!;
      const grilla = c.karts.map(({ id, n }) => ({
        id,
        humano: n < 2,
        stats: { velocidad: 5, fuerza: 5, aguante: 5 },
      }));
      const firme = crearCarrera(c.pista, grilla, {});
      const vista = crearCarrera(c.pista, grilla, {});
      const corrida = crearJefe({ vista, firme, personas: [0, 1], numero: 1 }, () => {});
      e().largarOnline({ pista: 'barrio', carrera: vista, yo: 0, corrida });
      return { corrida, vista };
    };
    afterEach(() => useSala.setState({ estado: 'libre', gente: [], solo: false, pings: {} }));

    it('el que la armó elige la pista y larga; los demás, solo su corredor', () => {
      adentro(1);
      const jefe = texto(renderToStaticMarkup(<SalaDeCarreras />));
      for (const x of [
        'BCDFG',
        'Copiar el link',
        '¡A correr!',
        'Pista',
        'Eliminación',
        'Largan 2 y la CPU',
        '34 ms',
      ])
        expect(jefe).toContain(x);
      adentro(2);
      const otro = texto(renderToStaticMarkup(<SalaDeCarreras />));
      expect(otro).not.toContain('¡A correr!');
      expect(otro).toContain('Thiago elige la pista y larga');
      // El corredor de otro no se ofrece ni se puede pisar.
      useSala.setState({ corriendo: true });
      expect(texto(renderToStaticMarkup(<SalaDeCarreras />))).toContain('entrás en la próxima');
    });

    it('corriendo: esperar la carga, quién se cortó, el menú que no frena y otra carrera', () => {
      adentro(1);
      const { corrida, vista } = correr();
      expect(texto(renderToStaticMarkup(<Tablero />))).toContain('1/3');
      expect(texto(renderToStaticMarkup(<AvisosDeCarrera />))).toContain('carguen todos');
      corrida.arrancar();
      corrida.darDeBaja(1);
      for (let i = 0; i < 20; i++)
        e().publicar(
          0,
          corrida.cuadro(1 / 60, () => 0),
        );
      expect(texto(renderToStaticMarkup(<AvisosDeCarrera />))).toMatch(
        /Sin señal de .+: maneja la CPU/,
      );
      e().alternarPausa();
      expect(e()).toMatchObject({ menu: true, pausado: false });
      expect(texto(renderToStaticMarkup(<MenuEnCarrera />))).toContain('volver todos a la sala');
      vista.karts[0]!.llegada = 9000;
      e().terminar();
      const t = texto(renderToStaticMarkup(<Resultados />));
      for (const x of ['Todavía corre uno', 'Otra carrera', 'Volver a la sala', 'CPU'])
        expect(t).toContain(x);
      expect(t).not.toContain('Revancha');
      useSala.setState({ yo: 2 });
      expect(texto(renderToStaticMarkup(<DespuesDeCorrer />))).toContain('Salir de la sala');
      useSala.setState({ estado: 'libre', solo: true });
      expect(texto(renderToStaticMarkup(<DespuesDeCorrer />))).toContain('contra la CPU');
    });
  });

  it.each(pistas.map((p) => [p.id, p] as const))('el mapita de «%s» entra en el cuadro', (_, p) => {
    const pista = trazadoDe(p);
    const { en } = dibujoDe(pista);
    for (const m of pista.muestras)
      for (const v of en(m.x, m.z)) {
        expect(v).toBeGreaterThan(5);
        expect(v).toBeLessThan(95);
      }
  });
});
