import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { personajes, personajesJugables } from '../../characters/registro';
import { MenuDeJuegos } from '../../ui/MenuDeJuegos';
import { miKart, useCarreras } from '../estado';
import { TICKS_LARGADA } from '../motor/constantes';
import { pistas, trazadoDe } from '../pistas/registro';
import { dibujoDe } from './dibujoDePista';
import { Garage } from './Garage';
import { PausaDeCarrera, Resultados } from './PausaYFinal';
import { Tablero } from './Tablero';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useCarreras.subscribe((s) => Object.assign(useCarreras.getInitialState(), s));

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
