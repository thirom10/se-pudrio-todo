import { StrictMode } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

// Un celular que escaneó el QR de los mini juegos es solo un joystick: no baja ni three.js ni los demás juegos.
const esMando = new URLSearchParams(window.location.search).has('mando');
const pagina: Promise<ComponentType> = esMando
  ? import('./minis/celular/Celular').then((m) => m.Celular)
  : import('./ui/Inicio').then((m) => m.App);

void pagina.then((Pagina) =>
  createRoot(root).render(
    <StrictMode>
      <Pagina />
    </StrictMode>,
  ),
);
