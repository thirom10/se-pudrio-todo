/** Carteles y dibujos de la plaza y la estación, en una sola textura. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { azar } from '../../scenes/guion/pedazos';
import { crearAtlas } from '../comun/crearAtlas';
import { LETRA, MANO, aerosol, hoja, renglones } from '../comun/pinceles';
import type { Dibujo, G } from '../comun/pinceles';

/** Frente de edificio con ventanas, balcones y ropa colgada. */
function edificio(
  base: string,
  tono: string,
  pisos: number,
  columnas: number,
  semilla: number,
): Dibujo {
  return (g, w, h) => {
    const r = azar(semilla);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const [pw, ph] = [w / columnas, h / pisos];
    for (let p = 0; p < pisos; p++) {
      g.fillStyle = tono;
      g.fillRect(0, p * ph, w, ph * 0.1);
      for (let c = 0; c < columnas; c++) {
        const [x, y] = [c * pw + pw * 0.16, p * ph + ph * 0.26];
        g.fillStyle = r() < 0.7 ? '#4c5f6e' : '#7d93a1';
        g.fillRect(x, y, pw * 0.68, ph * 0.5);
        g.fillStyle = '#e8e4d8';
        g.fillRect(x, y, pw * 0.68, ph * 0.5 * r() * 0.8);
        g.fillStyle = '#00000038';
        g.fillRect(x, y + ph * 0.5, pw * 0.68, ph * 0.05);
        if (r() < 0.16) {
          g.fillStyle = ['#d62839', '#2667ff', '#f3b61f', '#f4f1e8'][Math.floor(r() * 4)]!;
          g.fillRect(x + pw * 0.1, y + ph * 0.52, pw * 0.18, ph * 0.18);
          g.fillRect(x + pw * 0.36, y + ph * 0.52, pw * 0.14, ph * 0.13);
        }
      }
    }
  };
}

/** Las bicis amontonadas de la guardería de la estación, detrás de las rejas. */
function bicicletero(g: G, w: number, h: number) {
  const r = azar(12);
  const fondo = g.createLinearGradient(0, 0, 0, h);
  fondo.addColorStop(0, '#3a3d3f');
  fondo.addColorStop(1, '#6d6a63');
  g.fillStyle = fondo;
  g.fillRect(0, 0, w, h);
  const tonos = ['#8f3a30', '#3a5a78', '#a9a5a2', '#4a7480', '#a08640', '#2b2d30', '#55705a'];
  for (const [y, radio] of [
    [h * 0.42, 30],
    [h * 0.72, 38],
  ] as const)
    for (let x = -20; x < w + 40; x += 34 + r() * 26) {
      const yy = y + r() * 14;
      const largo = radio * 2.5;
      g.strokeStyle = '#0c0e10';
      g.lineWidth = 6;
      for (const d of [0, largo]) {
        g.beginPath();
        g.arc(x + d, yy, radio, 0, 7);
        g.stroke();
      }
      g.strokeStyle = tonos[Math.floor(r() * tonos.length)]!;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x + largo * 0.38, yy - radio * 1.15);
      g.lineTo(x + largo * 0.86, yy - radio * 1.15);
      g.lineTo(x + largo * 0.42, yy);
      g.lineTo(x, yy);
      g.moveTo(x + largo * 0.86, yy - radio * 1.5);
      g.lineTo(x + largo, yy);
      g.stroke();
    }
}

const DIBUJOS = {
  torre: [300, 460, edificio('#c9bda5', '#a89c85', 10, 5, 3)],
  ladrillos: [300, 460, edificio('#a9634c', '#e3dccb', 9, 5, 8)],
  monobloque: [420, 330, edificio('#d5cfc0', '#b3ac9b', 7, 8, 21)],
  bicicletero: [1300, 250, bicicletero],
  cartel: [
    300,
    640,
    (g, w, h) => {
      const fondo = g.createLinearGradient(0, 0, 0, h);
      fondo.addColorStop(0, '#f7fbff');
      fondo.addColorStop(1, '#bfe0d4');
      g.fillStyle = fondo;
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['SE BUSCA', 54, 58, '#b3262e'],
        ['pusheó a main', 108, 34, '#1d2b3a'],
        ['un viernes a las 18', 146, 30],
      ]);
      // Un cualquiera de bloques, con lentes y sonrisa de campaña.
      g.fillStyle = '#26415f';
      g.fillRect(36, 446, w - 72, 130);
      g.fillStyle = '#f1efe8';
      g.fillRect(w / 2 - 30, 430, 60, 60);
      g.fillStyle = '#d49a72';
      g.fillRect(68, 210, w - 136, 236);
      g.fillStyle = '#3b2a20';
      g.fillRect(60, 188, w - 120, 58);
      g.fillStyle = '#15181c';
      g.fillRect(82, 288, 58, 34);
      g.fillRect(160, 288, 58, 34);
      g.fillRect(138, 298, 24, 8);
      g.fillStyle = '#b97b57';
      g.fillRect(138, 330, 24, 34);
      g.fillStyle = '#fff';
      g.fillRect(104, 386, 92, 22);
      renglones(g, w, [['recompensa: 1 alfajor', 610, 26, '#b3262e']]);
    },
  ],
  prohibido: [
    300,
    130,
    (g, w, h) => {
      g.fillStyle = '#c0242c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#fff';
      g.lineWidth = 6;
      g.strokeRect(6, 6, w - 12, h - 12);
      renglones(g, w, [
        ['PROHIBIDO ESTACIONAR', 46, 26, '#fff'],
        ['merges sin revisar', 88, 28],
      ]);
    },
  ],
  estacion: [
    640,
    130,
    (g, w, h) => {
      g.fillStyle = '#173a6b';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.fillRect(0, h - 40, w, 5);
      renglones(g, w, [
        ['MONTE GRANDE', 48, 70, '#fff'],
        ['← Plaza Constitución · Ezeiza →', 112, 24],
      ]);
    },
  ],
  led: [
    560,
    110,
    (g, w, h) => {
      g.fillStyle = '#0a0d10';
      g.fillRect(0, 0, w, h);
      renglones(
        g,
        w,
        [
          ['PRÓX. TREN: cuando compile', 36, 32, '#ffb020'],
          ['demora por conflicto en main', 80, 28, '#ff6b3d'],
        ],
        'monospace',
      );
    },
  ],
  colectivo: [
    360,
    110,
    (g, w, h) => {
      g.fillStyle = '#0a0d10';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['418', 40, 64, '#ffb020'],
        ['SOY UNA TETERA', 88, 28],
      ]);
    },
  ],
  filete: [
    760,
    150,
    (g, w, h) => {
      g.fillStyle = '#a3202a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f0c14b';
      g.lineWidth = 7;
      for (const l of [-1, 1])
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.arc(w / 2 + l * (250 + i * 44), h / 2 + (i % 2 ? 16 : -16), 26, i, i + 4.4);
          g.stroke();
        }
      renglones(
        g,
        w,
        [
          ['EXPRESO MONTE GRANDE', 52, 44, '#fff3d0'],
          ['«si no anda, reiniciá»', 104, 32, '#f0c14b'],
        ],
        MANO,
      );
    },
  ],
  panchos: [
    460,
    130,
    (g, w, h) => {
      g.fillStyle = '#ffcf33';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['PANCHOS «EL STACK»', 44, 46, '#b3202a'],
        ['el último que pide es el primero que sale', 96, 23, '#3a2412'],
      ]);
    },
  ],
  manta: [
    360,
    130,
    (g, w, h) => {
      hoja(g, w, h, '#fff7dc');
      renglones(
        g,
        w,
        [
          ['CABLES USB', 42, 46, '#17498f'],
          ['entran a la primera', 92, 32, '#b3202a'],
        ],
        MANO,
      );
    },
  ],
  papeles: [
    460,
    290,
    (g) => {
      g.fillStyle = '#aaa599';
      g.fillRect(0, 0, 460, 290);
      const r = azar(77);
      const textos = ['PERDÍ MI RAMA', 'ALQUILO', 'CLASES DE', 'SE OFRECE', 'BUSCO DEV', 'FLETES'];
      const abajo = [
        'si la ves, avisá',
        'monoambiente 8 GB',
        'regex y guitarra',
        'QA con ganas',
        'junior, 15 años exp.',
        'y backups',
      ];
      textos.forEach((t, i) => {
        g.save();
        g.translate(78 + (i % 3) * 150 + r() * 10, 76 + Math.floor(i / 3) * 140 + r() * 10);
        g.rotate((r() - 0.5) * 0.14);
        g.fillStyle = ['#f6f3e8', '#ffe27a', '#d9eef7'][i % 3]!;
        g.fillRect(-62, -58, 124, 118);
        g.fillStyle = '#23262b';
        g.textAlign = 'center';
        g.font = `bold 17px ${LETRA}`;
        g.fillText(t, 0, -26, 114);
        g.font = `13px ${LETRA}`;
        g.fillText(abajo[i]!, 0, -2, 114);
        g.fillStyle = '#00000022';
        for (let k = 0; k < 6; k++) g.fillRect(-58 + k * 20, 34, 15, 26);
        g.restore();
      });
    },
  ],
  placa: [
    230,
    150,
    (g, w, h) => {
      g.fillStyle = '#8a6a34';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['A LOS SERVERS', 38, 26, '#f5e7c4'],
        ['que ya no responden', 72, 19],
        ['ping, ping, ping...', 114, 18],
      ]);
    },
  ],
  pintada: [420, 150, aerosol('rm -rf lunes', '#23242b', 58)],
  teamo: [360, 140, aerosol('Juan usa Linux', '#1f4fa8', 44)],
  ajedrez: [
    200,
    200,
    (g, w) => {
      const l = w / 8;
      for (let i = 0; i < 64; i++) {
        g.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#2b2b2e' : '#e9e4d6';
        g.fillRect((i % 8) * l, Math.floor(i / 8) * l, l, l);
      }
    },
  ],
  volante: [
    150,
    210,
    (g, w, h) => {
      hoja(g, w, h, '#ffe98a');
      renglones(g, w, [
        ['COMPRO', 36, 28, '#1d1f24'],
        ['ORO', 82, 50, '#b3262e'],
        ['y RAM', 128, 34],
        ['pago más que', 166, 16, '#1d1f24'],
        ['el dólar tarjeta', 186, 15],
      ]);
    },
  ],
  codigo: [
    280,
    170,
    (g, w, h) => {
      g.fillStyle = '#1b1e2b';
      g.fillRect(0, 0, w, h);
      const r = azar(5);
      const tonos = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff'];
      for (let y = 14; y < h - 8; y += 11) {
        g.fillStyle = tonos[Math.floor(r() * tonos.length)]!;
        g.fillRect(12 + Math.floor(r() * 4) * 14, y, 40 + r() * 130, 5);
      }
    },
  ],
  error: [
    280,
    170,
    (g, w, h) => {
      g.fillStyle = '#8c1016';
      g.fillRect(0, 0, w, h);
      renglones(g, w, [
        ['BUILD FAILED', h * 0.36, 34, '#fff'],
        ['jaque mate en main.ts', h * 0.64, 20],
      ]);
    },
  ],
  sombra: [
    64,
    128,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(24,20,16,0)');
      gr.addColorStop(1, 'rgba(24,20,16,.6)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
  ],
  mancha: [
    128,
    128,
    (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
      gr.addColorStop(0, 'rgba(20,18,16,.55)');
      gr.addColorStop(1, 'rgba(20,18,16,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
  ],
} satisfies Record<string, readonly [number, number, Dibujo]>;

export const ATLAS = crearAtlas(DIBUJOS);
export type Dibujado = keyof typeof DIBUJOS;

function repetida(
  lado: number,
  dibujar: (g: G, l: number, r: () => number) => void,
  semilla: number,
) {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const g = c.getContext('2d');
  if (g) dibujar(g, lado, azar(semilla));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

let calle: CanvasTexture | null = null;
/** Calle de hormigón: losas con junta de brea, parches y rajaduras. Una repetición son 6 m. */
export const hormigon = () =>
  (calle ??= repetida(
    1024,
    (g, l, r) => {
      g.fillStyle = '#a39e94';
      g.fillRect(0, 0, l, l);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = r() < 0.5 ? '#ffffff14' : '#2a241c16';
        g.fillRect(r() * l, r() * l, 2 + r() * 4, 2 + r() * 4);
      }
      for (let i = 0; i < 10; i++) {
        const [x, y, radio] = [r() * l, r() * l, 50 + r() * 130];
        const gr = g.createRadialGradient(x, y, 4, x, y, radio);
        gr.addColorStop(0, '#3a332a2c');
        gr.addColorStop(1, '#3a332a00');
        g.fillStyle = gr;
        g.fillRect(x - radio, y - radio, radio * 2, radio * 2);
      }
      const raja = (x: number, y: number, a: number, pasos: number, ancho: number) => {
        g.strokeStyle = '#3f3a33b0';
        g.lineWidth = ancho;
        g.beginPath();
        g.moveTo(x, y);
        for (let i = 0; i < pasos; i++) {
          a += (r() - 0.5) * 1.1;
          x += Math.cos(a) * 26;
          y += Math.sin(a) * 26;
          g.lineTo(x, y);
        }
        g.stroke();
      };
      raja(l * 0.15, l * 0.2, 0.5, 16, 4);
      raja(l * 0.6, l * 0.7, -0.4, 13, 3);
      raja(l * 0.42, l * 0.42, 1.4, 11, 3);
      raja(l * 0.8, l * 0.25, 2.1, 10, 4);
      g.strokeStyle = '#4a453dcc';
      g.lineWidth = 9;
      g.strokeRect(0, 0, l, l);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(l / 2, 0);
      g.lineTo(l / 2, l);
      g.stroke();
    },
    27,
  ));

let vereda: CanvasTexture | null = null;
/** Vereda de vainillas: baldosas de rayitas en damero, cortadas por juntas. Una repetición son 2 m. */
export const vainillas = () =>
  (vereda ??= repetida(
    512,
    (g, l, r) => {
      const n = 5;
      const p = l / n;
      for (let i = 0; i < n * n; i++) {
        const [x, y] = [(i % n) * p, Math.floor(i / n) * p];
        const v = 188 + r() * 20;
        g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        g.fillRect(x, y, p, p);
        g.fillStyle = '#6c686040';
        for (let k = 1; k < 6; k++)
          if (i % 2) g.fillRect(x + (k * p) / 6 - 2, y, 4, p);
          else g.fillRect(x, y + (k * p) / 6 - 2, p, 4);
        g.strokeStyle = '#6f6a6070';
        g.lineWidth = 3;
        g.strokeRect(x, y, p, p);
      }
    },
    6,
  ));
