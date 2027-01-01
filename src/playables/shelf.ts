import { el, icon } from '../app/dom.ts';
import { GAMES } from './catalog.ts';
import type { Game, Mode } from './catalog.ts';
import '../styles/shelf.css';

const covers = import.meta.glob<string>('./covers/*.webp', { eager: true, import: 'default', query: '?url' });
export function cover(game: Game, lazy = false): HTMLImageElement {
  return el('img', { src: covers['./covers/' + game.id + '.webp'], width: 828, height: 462, alt: '',
    loading: lazy ? 'lazy' : 'eager', decoding: 'async', fetchpriority: lazy ? 'auto' : 'high' });
}

function pad(): HTMLCanvasElement {
  const mark = el('canvas', { width: 20, height: 14, 'aria-hidden': 'true' });
  const g = mark.getContext('2d')!;
  g.fillStyle = '#d6ff4f';
  g.fillRect(4, 1, 12, 9);
  for (let i = 0; i < 4; i++) {
    g.fillRect(3 - i, 2 + i * 2, 5, 6);
    g.fillRect(12 + i, 2 + i * 2, 5, 6);
  }
  g.fillRect(4, 0, 4, 2);
  g.fillRect(12, 0, 4, 2);
  g.fillRect(3, 10, 4, 2);
  g.fillRect(13, 10, 4, 2);
  g.clearRect(4, 4, 2, 6);
  g.clearRect(2, 6, 6, 2);
  g.clearRect(12, 7, 2, 2);
  g.clearRect(15, 4, 2, 2);
  return mark;
}

export function gameMeta(game: Game): HTMLElement {
  return el('span', { class: 'cart-meta' },
    el('span', {}, icon('puzzle', 17), game.genre), el('span', {}, icon('clock', 17), game.minutes + ' min'));
}

export function gameActions(game: Game, open: (game: Game, mode: Mode) => void): HTMLElement {
  return el('div', { class: 'cart-keys' },
    el('button', { type: 'button', class: 'cart-play', 'aria-label': 'Play ' + game.name, onclick: () => open(game, 'play') },
      icon('play', 23), 'Play'),
    el('button', { type: 'button', class: 'cart-build', 'aria-label': 'Build ' + game.name, onclick: () => open(game, 'build') },
      icon('code', 23), 'Build it'));
}

export function mountShelf(host: HTMLElement, open: (game?: Game, mode?: Mode) => void): (game: Game) => void {
  let index = 0;
  const number = el('span', { class: 'shelf__number', 'aria-hidden': 'true' });
  const front = el('div', { class: 'shelf__front', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const select = (game: Game): void => {
    index = GAMES.indexOf(game);
    number.textContent = String(index + 1).padStart(2, '0') + ' / ' + GAMES.length;
    front.replaceChildren(el('button', { class: 'shelf__cover', type: 'button', tabindex: -1, 'aria-label': 'Play ' + game.name, onclick: () => open(game, 'play') },
      cover(game)),
      el('div', { class: 'shelf__copy' },
        el('div', { class: 'shelf__title' }, el('h3', {}, game.name), gameMeta(game)),
        el('p', {}, game.pitch)),
      gameActions(game, open));
  };
  const button = (step: number): HTMLButtonElement => el('button', { type: 'button', class: 'shelf__step',
    'aria-label': step < 0 ? 'Previous game' : 'Next game',
    onclick: () => select(GAMES[(index + step + GAMES.length) % GAMES.length]) }, icon('arrow', 23));
  host.append(el('div', { class: 'shelf' },
    el('i', { class: 'shelf__trim', 'aria-hidden': 'true' }), el('i', { class: 'shelf__trim', 'aria-hidden': 'true' }),
    el('div', { class: 'shelf__face' },
      el('div', { class: 'shelf__top' }, el('h2', {}, pad(), 'Playables'), button(-1), number, button(1)),
      front,
      el('button', { type: 'button', class: 'shelf__browse', onclick: () => open() }, icon('grid', 21), 'Browse all ' + GAMES.length + ' games'))));
  select(GAMES[0]);
  return select;
}
