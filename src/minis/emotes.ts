/** Los emotes de cada uno en la sala y en el podio: un botón por cada uno en su celular. Cómo se ven: `escena/festejos.ts`. */
export type IdEmote =
  | 'suyo'
  | 'baile'
  | 'siesta'
  | 'burla'
  | 'flexiones'
  | 'dab'
  | 'llorar'
  | 'jadear'
  | 'musculos'
  | 'senalar'
  | 'aplaudir'
  | 'rezar'
  | 'bendecir'
  | 'trompo';

export interface Emote {
  id: IdEmote;
  /** Lo que dice el botón. */
  nombre: string;
}
const e = (id: IdEmote, nombre: string): Emote => ({ id, nombre });

const EMOTES: Readonly<Record<string, readonly Emote[]>> = {
  thiago: [
    e('suyo', 'Birra'),
    e('baile', 'Cumbia'),
    e('burla', 'Burla'),
    e('flexiones', 'Flexiones'),
    e('siesta', 'Siesta'),
  ],
  juan: [
    e('suyo', 'Paf'),
    e('baile', 'Cuarteto'),
    e('jadear', 'Sin aire'),
    e('dab', 'Dab'),
    e('llorar', 'Llorar'),
  ],
  mariano: [
    e('suyo', 'Llave'),
    e('baile', 'Robot'),
    e('musculos', 'Músculos'),
    e('senalar', 'Fuiste vos'),
    e('aplaudir', 'Aplaudir'),
  ],
  mateo: [
    e('suyo', 'Biblia'),
    e('baile', 'Alabar'),
    e('rezar', 'Rezar'),
    e('bendecir', 'Bendecir'),
    e('llorar', 'Llorar'),
  ],
  workill: [
    e('suyo', 'Latón'),
    e('baile', 'Panza'),
    e('trompo', 'Trompo'),
    e('burla', 'Burla'),
    e('siesta', 'Siesta'),
  ],
};
/** Para un personaje nuevo que todavía no tiene los suyos. */
const DE_TODOS: readonly Emote[] = [
  e('baile', 'Bailar'),
  e('aplaudir', 'Aplaudir'),
  e('burla', 'Burla'),
  e('dab', 'Dab'),
  e('llorar', 'Llorar'),
];

export const emotesDe = (personaje: string): readonly Emote[] => EMOTES[personaje] ?? DE_TODOS;
