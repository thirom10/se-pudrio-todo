/**
 * Todos los carteles, afiches, grafitis y pantallas de la escuela en una sola textura: así se
 * dibujan juntos (ver `Pintado.tsx`) en vez de uno por uno. Se arma la primera vez que se usa.
 */
import { CanvasTexture, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import type { BufferGeometry } from 'three';
import { azar } from '../../scenes/guion/pedazos';

type G = CanvasRenderingContext2D;
type Dibujo = (g: G, w: number, h: number) => void;

const LADO = 2048;
const MARGEN = 10;
const LETRA = 'Arial, Helvetica, sans-serif';
const MANO = '"Comic Sans MS", "Segoe Print", cursive';

/** Renglones centrados; si alguno no entra, se angosta. */
function renglones(
  g: G,
  w: number,
  lista: readonly (readonly [texto: string, y: number, px: number, color?: string])[],
  fuente = LETRA,
  peso = 'bold',
) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [texto, y, px, color] of lista) {
    if (color) g.fillStyle = color;
    g.font = `${peso} ${px}px ${fuente}`;
    g.fillText(texto, w / 2, y, w * 0.92);
  }
}

function hoja(g: G, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#00000030';
  g.lineWidth = 4;
  g.strokeRect(2, 2, w - 4, h - 4);
}

function pantalla(g: G, w: number, h: number, caida: boolean) {
  g.fillStyle = caida ? '#8c1016' : '#1b1e2b';
  g.fillRect(0, 0, w, h);
  if (caida) {
    renglones(g, w, [
      ['BUILD FAILED', h * 0.36, 34, '#fff'],
      ['final_final_v3.c', h * 0.62, 20],
      ['nota: 2 (dos)', h * 0.8, 20],
    ]);
    return;
  }
  const r = azar(5);
  const tonos = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff'];
  for (let y = 14; y < h - 8; y += 11) {
    let x = 12 + Math.floor(r() * 4) * 14;
    for (let i = 0; i < 1 + r() * 3; i++) {
      const largo = 14 + r() * 40;
      g.fillStyle = tonos[Math.floor(r() * tonos.length)]!;
      g.fillRect(x, y, largo, 5);
      x += largo + 7;
    }
  }
}

/** Pared de bloques o ladrillos con las juntas corridas. `fila` y `largo` en píxeles. */
function mamposteria(
  g: G,
  w: number,
  h: number,
  tono: readonly [number, number, number],
  junta: string,
  fila: number,
  largo: number,
  semilla: number,
) {
  const r = azar(semilla);
  g.fillStyle = junta;
  g.fillRect(0, 0, w, h);
  for (let f = 0; f * fila < h; f++)
    for (let x = f % 2 ? -largo / 2 : 0; x < w; x += largo) {
      const v = 0.9 + r() * 0.16;
      g.fillStyle = `rgb(${tono.map((c) => Math.round(Math.min(255, c * v))).join()})`;
      g.fillRect(x + 1, f * fila + 1, largo - 2, fila - 2);
    }
  // Chorreadas de humedad desde arriba.
  for (let i = 0; i < w / 40; i++) {
    const x = r() * w;
    const gr = g.createLinearGradient(0, 0, 0, h * (0.3 + r() * 0.6));
    gr.addColorStop(0, '#2b241c30');
    gr.addColorStop(1, '#2b241c00');
    g.fillStyle = gr;
    g.fillRect(x, 0, 6 + r() * 22, h);
  }
}
const BLOQUE_BLANCO = [214, 213, 207] as const;
const BLOQUE_GRIS = [146, 142, 133] as const;

/** Lo que se adivina detrás de los vidrios. Con `mate`, el portero mira la pelea y no se mete. */
function interior(g: G, w: number, h: number, mate: boolean, abajo: boolean) {
  const fondo = g.createLinearGradient(0, 0, 0, h);
  // Abajo el vidrio está esmerilado de mugre, como en la foto.
  fondo.addColorStop(0, abajo ? '#8d8576' : '#6b7f86');
  fondo.addColorStop(0.55, abajo ? '#6f675a' : '#4b5c62');
  fondo.addColorStop(1, abajo ? '#4d463c' : '#2f3b40');
  g.fillStyle = fondo;
  g.fillRect(0, 0, w, h);
  // Reflejo del cielo, pintado: los materiales no reflejan nada.
  g.fillStyle = '#b8d0dc26';
  g.beginPath();
  g.moveTo(w * 0.1, 0);
  g.lineTo(w * 0.42, 0);
  g.lineTo(w * 0.2, h);
  g.lineTo(-w * 0.12, h);
  g.fill();
  g.fillStyle = '#22303a';
  if (mate) {
    const x = w * 0.7;
    g.fillStyle = '#1b242b';
    g.beginPath();
    g.arc(x, h * 0.42, w * 0.06, 0, 7);
    g.fill();
    g.beginPath();
    g.roundRect(x - w * 0.11, h * 0.52, w * 0.22, h * 0.5, 18);
    g.fill();
    // Gorra, bigote y mate.
    g.fillStyle = '#31414d';
    g.fillRect(x - w * 0.075, h * 0.33, w * 0.13, h * 0.05);
    g.fillStyle = '#8f9ba0';
    g.fillRect(x - w * 0.03, h * 0.455, w * 0.06, h * 0.016);
    g.fillStyle = '#7a4a24';
    g.beginPath();
    g.arc(x - w * 0.1, h * 0.6, w * 0.03, 0, 7);
    g.fill();
    g.strokeStyle = '#c9ced2';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - w * 0.1, h * 0.58);
    g.lineTo(x - w * 0.045, h * 0.48);
    g.stroke();
  } else {
    // Pizarrón y bancos del aula.
    g.fillRect(w * 0.12, h * 0.2, w * 0.5, h * 0.3);
    g.fillStyle = '#9fb3b0';
    g.font = `bold ${h * 0.075}px ${MANO}`;
    g.textAlign = 'left';
    g.fillText('while(vivo) rendir();', w * 0.15, h * 0.33, w * 0.44);
    g.fillText('T.P. para AYER', w * 0.15, h * 0.44, w * 0.44);
    g.fillStyle = '#26323a';
    for (let i = 0; i < 4; i++) g.fillRect(w * (0.1 + i * 0.22), h * 0.74, w * 0.15, h * 0.05);
  }
}

function aerosol(texto: string, color: string, px: number): Dibujo {
  return (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.rotate(-0.05);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `italic 900 ${px}px ${MANO}`;
    g.shadowColor = color;
    g.shadowBlur = 14;
    g.fillStyle = color;
    g.fillText(texto, 0, 0, w * 0.9);
    g.shadowBlur = 0;
    // Chorreadas.
    const r = azar(texto.length * 31);
    for (let i = 0; i < 5; i++) g.fillRect((r() - 0.5) * w * 0.7, 4, 3, h * (0.12 + r() * 0.26));
  };
}

const DIBUJOS = {
  letrero: [
    1000,
    210,
    (g, w) => {
      // Sombra corta: son letras de chapa separadas de la pared.
      for (const [d, color] of [
        [5, '#6b430c90'],
        [0, '#33302c'],
      ] as const) {
        g.save();
        g.translate(d, d);
        renglones(
          g,
          w,
          [
            ['ESCUELA  TECNICA  Nº1', 58, 92, color],
            ['MALVINAS  ARGENTINAS', 156, 92, color],
          ],
          LETRA,
          '900',
        );
        g.restore();
      }
    },
  ],
  escudo: [
    190,
    230,
    (g, w, h) => {
      g.translate(w / 2, h / 2);
      g.fillStyle = '#5d4a24';
      for (let i = 0; i < 26; i++) {
        const a = Math.PI * (0.14 + (i % 13) * 0.115) * (i < 13 ? 1 : -1) + Math.PI / 2;
        g.save();
        g.translate(Math.cos(a) * 74, Math.sin(a) * 88);
        g.rotate(a + (i < 13 ? 0.7 : -0.7) + Math.PI / 2);
        g.beginPath();
        g.ellipse(0, 0, 9, 20, 0, 0, 7);
        g.fill();
        g.restore();
      }
      // Engranaje con un chip: el escudo de la técnica.
      g.fillStyle = '#7b6433';
      for (let i = 0; i < 10; i++) {
        g.save();
        g.rotate((i * Math.PI) / 5);
        g.fillRect(-9, -60, 18, 20);
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, 50, 0, 7);
      g.fill();
      g.fillStyle = '#d6a43a';
      g.fillRect(-24, -24, 48, 48);
      g.fillStyle = '#5d4a24';
      g.fillRect(-14, -14, 28, 28);
    },
  ],
  aula: [560, 330, (g, w, h) => interior(g, w, h, false, false)],
  aulaAbajo: [560, 330, (g, w, h) => interior(g, w, h, false, true)],
  portero: [560, 330, (g, w, h) => interior(g, w, h, true, true)],
  bloqueBlanco: [640, 300, (g, w, h) => mamposteria(g, w, h, BLOQUE_BLANCO, '#b0ada3', 19, 38, 3)],
  bloqueBlancoLado: [
    150,
    300,
    (g, w, h) => mamposteria(g, w, h, BLOQUE_BLANCO, '#a5a298', 19, 38, 4),
  ],
  bloqueGris: [640, 340, (g, w, h) => mamposteria(g, w, h, BLOQUE_GRIS, '#7d796f', 19, 38, 5)],
  bloqueGrisLado: [150, 340, (g, w, h) => mamposteria(g, w, h, BLOQUE_GRIS, '#757167', 19, 38, 6)],
  ladrillo: [500, 260, (g, w, h) => mamposteria(g, w, h, [150, 84, 62], '#a5917d', 13, 30, 8)],
  chapa: [
    170,
    60,
    (g, w, h) => {
      g.fillStyle = '#efefea';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [['NULL 404', 32, 34, '#1d1d1d']]);
    },
  ],
  /** Marca de la gorra y la campera de los fisuras: no es la que parece, es trucha. */
  trucha: [
    190,
    100,
    (g, w, h) => {
      g.fillStyle = '#f2f0e8';
      g.beginPath();
      g.ellipse(w * 0.45, h * 0.32, 44, 19, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(w * 0.64, h * 0.32);
      g.lineTo(w * 0.82, h * 0.1);
      g.lineTo(w * 0.82, h * 0.54);
      g.fill();
      g.fillStyle = '#16181c';
      g.beginPath();
      g.arc(w * 0.32, h * 0.28, 5, 0, 7);
      g.fill();
      renglones(g, w, [['TRUCHA', h * 0.78, 38, '#f2f0e8']], LETRA, '900');
    },
  ],
  tecnica: [360, 110, aerosol('LA TÉCNICA MANDA', '#24443a', 38)],
  pasacalle: [
    1000,
    250,
    (g, w, h) => {
      g.fillStyle = '#f1efe6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b5fb3';
      g.fillRect(0, 0, w, 16);
      g.fillRect(0, h - 16, w, 16);
      renglones(
        g,
        w,
        [
          ['EGRESADOS 6º INFORMÁTICA', 82, 74, '#b3262e'],
          ['¡compilamos con 247 warnings y nos vamos!', 176, 50, '#22304a'],
        ],
        MANO,
      );
    },
  ],
  sinSistema: [
    250,
    320,
    (g, w, h) => {
      hoja(g, w, h, '#fbfaf3');
      renglones(g, w, [
        ['AVISO', 46, 46, '#b3262e'],
        ['HOY NO HAY', 118, 34, '#1d1f24'],
        ['CLASES:', 156, 34],
        ['se cayó', 210, 32],
        ['el sistema', 246, 32],
        ['(de nuevo)', 288, 24, '#777'],
      ]);
    },
  ],
  mesas: [
    250,
    320,
    (g, w, h) => {
      hoja(g, w, h, '#ffe98a');
      renglones(g, w, [
        ['MESA DE', 40, 34, '#1d1f24'],
        ['EXAMEN', 76, 34],
        ['Punteros .... 18 hs', 138, 24],
        ['Redes ....... 19 hs', 172, 24],
        ['Educ. Física: se rinde', 226, 22, '#b3262e'],
        ['en la vereda', 254, 22],
        ['Traer el .zip', 296, 20, '#555'],
      ]);
    },
  ],
  forzado: [620, 200, aerosol('git push --force', '#23242b', 78)],
  amor: [260, 170, aerosol('J ♥ E', '#b3262e', 88)],
  promo: [420, 190, aerosol("6º3ª '26", '#1f4fa8', 100)],
  kd: [260, 200, aerosol('KD', '#2a2a2e', 130)],
  mural: [
    1000,
    420,
    (g, w, h) => {
      const cielo = g.createLinearGradient(0, 0, 0, h);
      cielo.addColorStop(0, '#3d7ec2');
      cielo.addColorStop(1, '#f0b44c');
      g.fillStyle = cielo;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffd75e';
      g.beginPath();
      g.arc(w * 0.76, h * 0.52, 96, 0, 7);
      g.fill();
      // Pistas de una plaqueta que salen del engranaje.
      g.strokeStyle = '#1e5a3a';
      g.lineWidth = 9;
      for (let i = 0; i < 7; i++) {
        const y = 40 + i * 56;
        g.beginPath();
        g.moveTo(w * 0.24, h / 2);
        g.lineTo(w * 0.36 + i * 8, y);
        g.lineTo(w * 0.62, y);
        g.stroke();
        g.fillStyle = '#1e5a3a';
        g.beginPath();
        g.arc(w * 0.62, y, 12, 0, 7);
        g.fill();
      }
      g.save();
      g.translate(w * 0.2, h / 2);
      g.fillStyle = '#c0392b';
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.fillRect(-20, -158, 40, 44);
      }
      g.beginPath();
      g.arc(0, 0, 124, 0, 7);
      g.fill();
      g.fillStyle = '#f4ead2';
      g.beginPath();
      g.arc(0, 0, 62, 0, 7);
      g.fill();
      g.restore();
      g.lineJoin = 'round';
      g.textAlign = 'center';
      g.font = `900 112px ${LETRA}`;
      g.strokeStyle = '#1c2a44';
      g.lineWidth = 22;
      g.strokeText('SOMOS', w * 0.69, 170, 500);
      g.strokeText('TÉCNICA', w * 0.69, 300, 500);
      g.fillStyle = '#fff7e0';
      g.fillText('SOMOS', w * 0.69, 170, 500);
      g.fillText('TÉCNICA', w * 0.69, 300, 500);
    },
  ],
  bandera: [
    320,
    200,
    (g, w, h) => {
      g.fillStyle = '#74b2e2';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f7f7f4';
      g.fillRect(0, h / 3, w, h / 3);
      g.translate(w / 2, h / 2);
      g.fillStyle = '#e0a526';
      for (let i = 0; i < 16; i++) {
        g.rotate(Math.PI / 8);
        g.fillRect(-2.5, -28, 5, 28);
      }
      g.beginPath();
      g.arc(0, 0, 15, 0, 7);
      g.fill();
    },
  ],
  kiosco: [
    620,
    120,
    (g, w, h) => {
      g.fillStyle = '#12492f';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['KIOSCO «EL PUNTERO NULO»', 44, 44, '#ffe27a'],
        ['abierto 24 hs (salvo segfault)', 92, 26, '#e9f3ea'],
      ]);
    },
  ],
  golosinas: [
    560,
    270,
    (g, w, h) => {
      g.fillStyle = '#4a2f1b';
      g.fillRect(0, 0, w, h);
      const r = azar(41);
      const tonos = ['#d62839', '#f3b61f', '#2a9d5c', '#2667ff', '#ff7b39', '#7b2cbf', '#f4f1e8'];
      for (let f = 0; f < 4; f++) {
        const y = 10 + f * 65;
        for (let x = 10; x < w - 24;) {
          const largo = 18 + r() * 26;
          const alto = 34 + r() * 16;
          g.fillStyle = tonos[Math.floor(r() * tonos.length)]!;
          g.fillRect(x, y + 52 - alto, largo, alto);
          g.fillStyle = '#ffffff66';
          g.fillRect(x + 4, y + 58 - alto, largo - 8, 7);
          x += largo + 5;
        }
        g.fillStyle = '#c69a5b';
        g.fillRect(0, y + 53, w, 8);
      }
    },
  ],
  precios: [
    260,
    330,
    (g, w, h) => {
      hoja(g, w, h, '#20262b');
      renglones(
        g,
        w,
        [
          ['HOY', 34, 38, '#ffe27a'],
          ['Alfajor  $1024', 90, 30, '#fff'],
          ['Fotocopia  $64', 128, 30],
          ['Sánguche  $2048', 166, 30],
          ['Carga SUBE:', 218, 28, '#9fe0b4'],
          ['sin sistema', 248, 28],
          ['NO SE FÍA', 296, 32, '#ff8a80'],
        ],
        MANO,
      );
    },
  ],
  parada: [
    210,
    300,
    (g, w, h) => {
      g.fillStyle = '#1c4f8f';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['PARADA', 36, 36, '#fff'],
        ['404', 122, 104, '#ffd84d'],
        ['parada', 206, 34, '#fff'],
        ['no encontrada', 242, 30],
      ]);
    },
  ],
  despacio: [
    200,
    200,
    (g, w) => {
      g.save();
      g.translate(100, 100);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#1d1d1d';
      g.fillRect(-68, -68, 136, 136);
      g.fillStyle = '#ffcb2e';
      g.fillRect(-62, -62, 124, 124);
      g.restore();
      renglones(g, w, [
        ['DESPACIO', 84, 25, '#1d1d1d'],
        ['PROGRAMADORES', 108, 17],
        ['RINDIENDO', 128, 17],
      ]);
    },
  ],
  ciber: [
    420,
    110,
    (g, w, h) => {
      g.fillStyle = '#1b1030';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['CIBER «EL LAG»', 40, 48, '#7dffb0'],
        ['no se fía ni en localhost', 84, 26, '#ff8ad0'],
      ]);
    },
  ],
  basura: [
    320,
    90,
    (g, w) =>
      renglones(g, w, [
        ['GARBAGE', 26, 34, '#e8ece9'],
        ['COLLECTOR', 62, 34],
      ]),
  ],
  firewall: [
    200,
    60,
    (g, w, h) => {
      g.fillStyle = '#a5282f';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [['FIREWALL', 32, 38, '#fff']]);
    },
  ],
  examen: [
    150,
    210,
    (g, w, h) => {
      hoja(g, w, h, '#f6f4ea');
      g.fillStyle = '#7f8794';
      for (let i = 0; i < 9; i++) g.fillRect(16, 62 + i * 15, 60 + ((i * 37) % 58), 4);
      g.strokeStyle = '#c81e1e';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(110, 36, 24, 0, 7);
      g.stroke();
      g.fillStyle = '#c81e1e';
      g.font = `bold 34px ${MANO}`;
      g.textAlign = 'center';
      g.fillText('2', 110, 48);
    },
  ],
  codigo: [280, 170, (g, w, h) => pantalla(g, w, h, false)],
  error: [280, 170, (g, w, h) => pantalla(g, w, h, true)],
  /** De transparente (arriba) a oscuro (abajo): sombra de los rincones y mugre de las paredes. */
  sombra: [
    64,
    128,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(38,24,14,0)');
      gr.addColorStop(1, 'rgba(38,24,14,.62)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
  ],
  mancha: [
    128,
    128,
    (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
      gr.addColorStop(0, 'rgba(24,18,14,.6)');
      gr.addColorStop(1, 'rgba(24,18,14,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
  ],
} satisfies Record<string, readonly [number, number, Dibujo]>;

export type Dibujado = keyof typeof DIBUJOS;

/** Rincón de la textura donde quedó un dibujo: `u`/`v` de abajo a la izquierda y de arriba a la derecha. */
export interface Recorte {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/** Acomoda los dibujos en estantes, de más alto a más bajo. Puro, para poder probar que entren. */
export function acomodarAtlas(): Record<Dibujado, { x: number; y: number; w: number; h: number }> {
  const orden = (Object.keys(DIBUJOS) as Dibujado[]).sort((a, b) => DIBUJOS[b][1] - DIBUJOS[a][1]);
  const lugares = {} as Record<Dibujado, { x: number; y: number; w: number; h: number }>;
  const estantes: { x: number; y: number; alto: number }[] = [];
  let y = MARGEN;
  for (const nombre of orden) {
    const [w, h] = DIBUJOS[nombre];
    let e = estantes.find((s) => s.x + w + MARGEN <= LADO);
    if (!e) {
      e = { x: MARGEN, y, alto: h };
      estantes.push(e);
      y += h + MARGEN;
    }
    lugares[nombre] = { x: e.x, y: e.y, w, h };
    e.x += w + MARGEN;
  }
  if (y > LADO) throw new Error(`Los dibujos de la escuela no entran en ${LADO} px (${y})`);
  return lugares;
}

let hecho: { textura: CanvasTexture; recortes: Record<Dibujado, Recorte> } | null = null;

export function atlas() {
  if (hecho) return hecho;
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d');
  const recortes = {} as Record<Dibujado, Recorte>;
  for (const [nombre, l] of Object.entries(acomodarAtlas())) {
    if (g) {
      g.save();
      g.beginPath();
      g.rect(l.x, l.y, l.w, l.h);
      g.clip();
      g.translate(l.x, l.y);
      DIBUJOS[nombre as Dibujado][2](g, l.w, l.h);
      g.restore();
    }
    recortes[nombre as Dibujado] = {
      u0: l.x / LADO,
      v0: 1 - (l.y + l.h) / LADO,
      u1: (l.x + l.w) / LADO,
      v1: 1 - l.y / LADO,
    };
  }
  const textura = new CanvasTexture(c);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  hecho = { textura, recortes };
  return hecho;
}

/** Plano con las coordenadas de textura apuntando a su rincón del atlas. */
export function planoDe(dibujo: Dibujado, ancho: number, alto: number, tramos = 1): BufferGeometry {
  const { u0, v0, u1, v1 } = atlas().recortes[dibujo];
  const g = new PlaneGeometry(ancho, alto, tramos, tramos > 1 ? 3 : 1);
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}

let baldosa: CanvasTexture | null = null;

/** Baldosones de la vereda: 4 x 4 por repetición, con manchas y juntas. */
export function baldosas(): CanvasTexture {
  if (baldosa) return baldosa;
  const lado = 1024;
  const n = 4;
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const g = c.getContext('2d');
  if (g) {
    const r = azar(19);
    const l = lado / n;
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) * l;
      const y = Math.floor(i / n) * l;
      const v = 168 + r() * 22;
      g.fillStyle = `rgb(${v},${v - 8},${v - 24})`;
      g.fillRect(x, y, l, l);
      for (let k = 0; k < 900; k++) {
        g.fillStyle = r() < 0.5 ? '#ffffff16' : '#3a2f2218';
        g.fillRect(x + r() * l, y + r() * l, 2 + r() * 3, 2 + r() * 3);
      }
      if (r() < 0.35) {
        const [mx, my, radio] = [x + r() * l, y + r() * l, 24 + r() * 50];
        const gr = g.createRadialGradient(mx, my, 2, mx, my, radio);
        gr.addColorStop(0, '#4a3b2a22');
        gr.addColorStop(1, '#4a3b2a00');
        g.fillStyle = gr;
        g.fillRect(x, y, l, l);
      }
    }
    g.fillStyle = '#6a5f5090';
    for (let i = 0; i < n; i++) {
      g.fillRect(i * l - 2.5, 0, 5, lado);
      g.fillRect(0, i * l - 2.5, lado, 5);
    }
  }
  baldosa = new CanvasTexture(c);
  baldosa.colorSpace = SRGBColorSpace;
  baldosa.anisotropy = 8;
  baldosa.wrapS = baldosa.wrapT = RepeatWrapping;
  return baldosa;
}
