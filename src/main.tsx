import { StrictMode } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { esTelefono, quiereCompleto } from './telefono';

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

// Un celular es solo el joystick de los mini juegos, haya escaneado el QR o no: no baja ni three.js ni los demás
// juegos, que piden teclado y lo dejan lento.
const esMando =
  new URLSearchParams(window.location.search).has('mando') ||
  (esTelefono() && !quiereCompleto(window.location.search));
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
