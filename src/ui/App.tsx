import { Arena } from '../scenes/Arena';
import { useGameStore } from './store';
import './app.css';

export function App() {
  const screen = useGameStore((s) => s.screen);
  return (
    <main className="app" data-screen={screen}>
      <h1 className="titulo">Se Pudrió Todo</h1>
      <Arena />
    </main>
  );
}
