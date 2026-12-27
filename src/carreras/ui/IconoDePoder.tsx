/** Un dibujito por poder, a bloques como todo lo demás. */
import type { ReactNode } from 'react';
import type { Poder } from '../motor/tipos';

const DIBUJOS: Readonly<Record<Poder, ReactNode>> = {
  hotfix: (
    <>
      <path d="M18 3 6 18h7l-3 11 14-17h-8z" fill="#ffd166" />
    </>
  ),
  bug: (
    <>
      <path
        d="M4 10l6 4M4 18h6M5 26l6-4M28 10l-6 4M28 18h-6M27 26l-6-4M12 4l2 5M20 4l-2 5"
        stroke="#f2eee8"
        strokeWidth="2.4"
        fill="none"
      />
      <rect x="9" y="11" width="14" height="17" rx="6" fill="#ff4d4d" />
      <rect x="11" y="7" width="10" height="7" rx="3" fill="#2a2730" />
      <path d="M16 13v15" stroke="#2a2730" strokeWidth="2" />
    </>
  ),
  barril: (
    <>
      <rect x="7" y="4" width="18" height="24" rx="4" fill="#b0743a" />
      <path d="M7 10h18M7 16h18M7 22h18" stroke="#3a3d43" strokeWidth="2.6" />
    </>
  ),
  charco: (
    <>
      <path d="M5 23c0-4 6-3 8-6s9-2 10 1 5 2 5 5-7 6-12 6S5 27 5 23z" fill="#e0a92e" />
      <path d="M9 4h9l-1 10h-7z" fill="#f2eee8" />
      <circle cx="13" cy="23" r="1.8" fill="#fff3cf" />
      <circle cx="20" cy="22" r="2.4" fill="#fff3cf" />
    </>
  ),
  firewall: (
    <>
      <path d="M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill="#ff7b39" />
      <path
        d="M8 11h16M7 17h18M10 23h12M16 5v6M12 11v6M20 11v6M16 17v6"
        stroke="#5a2210"
        strokeWidth="1.8"
      />
    </>
  ),
  lag: (
    <>
      <path
        d="M4 13a17 17 0 0 1 24 0M8 18a11 11 0 0 1 16 0M12 23a5.5 5.5 0 0 1 8 0"
        stroke="#6cc7f5"
        strokeWidth="3"
        fill="none"
      />
      <circle cx="16" cy="27" r="2.2" fill="#6cc7f5" />
      <path d="M5 28 27 5" stroke="#ff4d4d" strokeWidth="3.4" />
    </>
  ),
};

export function IconoDePoder({ poder }: { poder: Poder }) {
  return (
    <svg className="icono-poder" viewBox="0 0 32 32" aria-hidden="true">
      {DIBUJOS[poder]}
    </svg>
  );
}
