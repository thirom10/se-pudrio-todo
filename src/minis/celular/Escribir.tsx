/** Para adivinar el dibujo: se escribe y se manda, las veces que haga falta. */
import { useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_TEXTO } from '../conexion/mensajes';
import { useMando } from './useMando';

export function Escribir() {
  const [texto, setTexto] = useState('');
  const mandar = (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    useMando.getState().enviar({ t: 'texto', texto: texto.trim() });
    setTexto('');
  };
  return (
    <form className="celular-escribir" onSubmit={mandar}>
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={MAX_TEXTO}
        aria-label="Qué es"
        placeholder="Es un…"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        autoFocus
      />
      <button className="grande fuerte">Probar</button>
    </form>
  );
}
