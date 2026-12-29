/** El impostor en la pantalla grande: la categoría, a quién le toca y los votos. La palabra, recién al final. */
import type { CSSProperties } from 'react';
import type { Participante } from '../estado';
import { votosDe } from '../juegos/impostor/motor';
import type { Impostor } from '../juegos/impostor/motor';
import { CATEGORIAS } from '../juegos/impostor/palabras';
import './impostor.css';

export function PanelDeImpostor({
  s,
  participantes,
}: {
  s: Impostor;
  participantes: readonly Participante[];
}) {
  if (s.fase !== 'juego') return null;
  const nombre = (i: number) => participantes[i]?.nombre ?? '';
  const malos = s.gente.flatMap((c, i) => (c.impostor ? [nombre(i)] : []));
  const [grande, chico] = decir(s, nombre, malos);
  // Quién votó se sabe; a quién, cuando votaron todos.
  const votos = s.momento === 'votado' ? votosDe(s) : null;
  return (
    <div className="minis-impostor">
      <p>
        <small>
          Categoría: <b>{CATEGORIAS[s.categoria]!.nombre}</b>
          {malos.length > 1 && s.momento === 'palabra' ? ' · Hay dos impostores' : ''}
        </small>
        <strong>{grande}</strong>
        <span>{chico}</span>
      </p>
      {(s.momento === 'voto' || votos) && (
        <ul>
          {participantes.map((p, i) => {
            const c = s.gente[i]!;
            if (c.afuera !== null && i !== s.echado) return null;
            return (
              <li key={p.id} style={{ '--acento': p.color } as CSSProperties}>
                <strong>{p.nombre}</strong>
                <span>{votos ? '●'.repeat(votos[i]!) || '0' : c.voto === null ? '…' : 'Votó'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function decir(s: Impostor, nombre: (i: number) => string, malos: string[]): [string, string] {
  switch (s.momento) {
    case 'palabra':
      return ['Miren su celular', 'Sin mostrárselo a nadie'];
    case 'pista': {
      const cuantos = s.hablan.length / s.vueltas;
      return [
        `Habla ${nombre(s.hablan[s.va]!)}`,
        s.vueltas > 1
          ? `Vuelta ${Math.floor(s.va / cuantos) + 1} de ${s.vueltas}`
          : 'Una vuelta más, y votan de nuevo',
      ];
    }
    case 'voto':
      return ['¿Quién es el impostor?', 'Voten en el celular'];
    case 'votado':
      if (s.echado === null) return ['Empate', 'No se va nadie'];
      return [
        `Se va ${nombre(s.echado)}`,
        s.gente[s.echado]!.impostor ? '¡Era impostor!' : 'No era impostor',
      ];
    case 'chance':
      return ['¡Lo descubrieron!', `Si ${nombre(s.echado!)} adivina la palabra, gana igual`];
    case 'final':
      return [
        s.ganan === 'todos'
          ? '¡Lo descubrieron!'
          : malos.length > 1
            ? '¡Ganaron los impostores!'
            : '¡Ganó el impostor!',
        `La palabra era ${s.palabra}. ${malos.length > 1 ? 'Eran' : 'Era'} ${malos.join(' y ')}`,
      ];
  }
}
