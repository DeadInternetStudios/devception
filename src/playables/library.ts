import type { Deck, Settings } from '../core/types.ts';
import { BASE_PATH } from '../core/links.ts';
import { STACKS } from '../core/stacks.ts';
import { $, el, icon } from '../app/dom.ts';
import { openSheet } from '../app/sheets.ts';
import { promptBox } from '../app/views.ts';
import { cover, gameActions, gameMeta } from './shelf.ts';
import { GAMES } from './catalog.ts';
import type { Game, Mode } from './catalog.ts';
import { BRIEFS, buildGamePrompt } from './briefs.ts';
import type { Factory } from './model.ts';
import { mountGame } from './player.ts';
import './screen.css';
import '../styles/library.css';

const cartridges = import.meta.glob<Factory>('./games/*.ts', { import: 'default' });

interface LibraryOptions {
  copyText(text: string): Promise<boolean>;
  select(game: Game): void;
  find(action: string): void;
  close(): void;
  deck: Deck;
  settings: Settings;
}

function buildPanel(game: Game, opts: LibraryOptions, variant: boolean, compare: () => void): HTMLElement {
  const panel = el('div', { class: 'build' });
  const brief = BRIEFS[game.id];
  const prompt = buildGamePrompt(game, opts.settings, opts.deck, variant);
  const stack = STACKS.find((item) => item.id === opts.settings.stack)?.label ?? 'HTML';
  const notice = el('p', { class: 'library__status', role: 'status' });
  const box = promptBox(prompt);
  box.setAttribute('aria-label', game.name + ' build prompt');
  const preview = el('details', { class: 'build__prompt' }, el('summary', {}, 'Read the ' + stack + ' prompt'), box);
  const download = el('button', { type: 'button', class: 'key key--primary', onclick: async () => {
    download.disabled = true;
    try {
      const module = await import('./download.ts');
      await module.downloadGame(game, variant);
      notice.textContent = game.id + '.html is ready. Open it in your browser to play or in a text editor to change the game.';
    } catch { notice.textContent = 'Could not load the source. Try downloading again.'; }
    finally { download.disabled = false; }
  } }, icon('download', 20), 'Download .html');
  const copy = el('button', { type: 'button', class: 'key', onclick: async () => {
    const ok = await opts.copyText(prompt);
    notice.textContent = ok ? stack + ' prompt copied.' : 'Use your device’s copy command on the selected text.';
    if (!ok) { preview.open = true; box.focus(); }
  } }, icon('copy', 19), 'Copy build prompt');
  const verb = opts.deck.verbs.find((v) => v.id === game.action)!;
  panel.append(
    el('div', { class: 'build__intro' },
      cover(game),
      el('div', {}, el('h3', {}, 'The decision'), el('p', {}, brief.decision))),
    el('div', { class: 'build__actions' }, download, copy),
    el('p', { class: 'field__help' }, 'One editable HTML file with both rulesets. Opens offline in ' + (variant ? brief.variant : 'Original') + ' mode.'),
    notice, preview,
    el('section', { class: 'build__experiment' }, el('h3', {}, 'Change one rule · ' + brief.variant),
      el('p', {}, brief.change),
      el('button', { type: 'button', class: 'key', onclick: compare }, icon('play', 16), variant ? 'Compare with original' : 'Play ' + brief.variant)),
    el('section', {}, el('h3', {}, 'First playable'), el('p', {}, brief.build)),
    el('section', {}, el('h3', {}, 'Test it'), el('p', {}, brief.test)),
    el('button', { class: 'key', type: 'button', onclick: () => opts.find(game.action) }, icon('search', 20), 'Find ideas with ' + verb.name),
  );
  return panel;
}

export function library(opts: LibraryOptions, initial?: Game, initialMode: Mode = 'play', initialVariant = false): void {
  let player: ReturnType<typeof mountGame> | undefined;
  let generation = 0;
  let current = initial;
  const sheet = openSheet('Playables', (body, sheet) => {
    const { dialog } = sheet;
    const title = $('.sheet__title', dialog);
    const head = $('.sheet__head', dialog);
    title.tabIndex = -1;
    const back = el('button', { class: 'icon', type: 'button', 'aria-label': 'Back to all games', title: 'All games', onclick: () => gallery() }, icon('arrow', 20));
    head.prepend(back);
    dialog.addEventListener('close', () => { generation++; player?.destroy(); opts.close(); }, { once: true });

    function redraw(label: string, all: boolean): void {
      generation++;
      player?.destroy();
      player = undefined;
      body.replaceChildren();
      head.querySelector('.library__tabs')?.remove();
      dialog.scrollTop = 0;
      dialog.classList.toggle('is-gallery', all);
      dialog.setAttribute('aria-label', label);
      title.textContent = label;
      back.hidden = all;
      if (dialog.open) title.focus({ preventScroll: true });
    }

    function gallery(): void {
      redraw('Playables', true);
      const grid = el('div', { class: 'library__grid' });
      for (const game of GAMES) {
        const card = el('article', { class: 'library__item' },
          el('button', { class: 'library__cover', type: 'button', tabindex: -1, 'aria-label': 'Play ' + game.name, onclick: () => show(game, 'play') }, cover(game, true)),
          el('h3', {}, game.name), gameMeta(game),
          el('p', {}, game.pitch), gameActions(game, show));
        if (game === current) card.dataset.current = '';
        grid.append(card);
      }
      body.append(el('p', { class: 'library__intro' }, 'Play 12 small games. Take any one home as an editable HTML file.'), grid);
      if (current && dialog.open) {
        const previous = grid.querySelector<HTMLButtonElement>('[data-current] .cart-play');
        previous?.focus();
      }
    }

    function show(game: Game, initialTab: Mode, variant = false): void {
      current = game;
      opts.select(game);
      redraw(game.name, false);
      const token = generation;
      const play = el('div', { class: 'library__player' }, el('p', { role: 'status' }, 'Loading ' + game.name + '…'));
      function makePanel(): HTMLElement {
        return buildPanel(game, { ...opts, find: (verb) => { sheet.close(); opts.find(verb); } }, variant, () => {
          if (player) player.select(!variant);
          else setVariant(!variant);
          switchTo('play');
        });
      }
      function setVariant(next: boolean): void {
        variant = next;
        const previous = build;
        build = makePanel();
        build.hidden = previous.hidden;
        previous.replaceWith(build);
        fallback.hidden = true;
      }
      let build = makePanel();
      const gameTab = el('button', { type: 'button', onclick: () => switchTo('play') }, icon('play', 16), 'Play');
      const buildTab = el('button', { type: 'button', onclick: () => switchTo('build') }, icon('code', 18), 'Build it');
      const fallback = el('input', { class: 'pick', readonly: true, hidden: true, 'aria-label': 'Game link' });
      const link = import.meta.env.MODE === 'portable'
        ? el('button', { type: 'button', class: 'library__link', onclick: async () => {
          link.disabled = true;
          try {
            const { downloadGame } = await import('./download.ts');
            await downloadGame(game, variant);
            link.replaceChildren(icon('check', 17), 'Saved');
          } catch { link.textContent = 'Try again'; }
          finally {
            link.disabled = false;
            window.setTimeout(() => link.replaceChildren(icon('download', 17), 'Get .html'), 1800);
          }
        } }, icon('download', 17), 'Get .html')
        : el('button', { type: 'button', class: 'library__link', onclick: async () => {
        const url = new URL(BASE_PATH + (import.meta.env.DEV ? '/' : ''), location.origin);
        url.searchParams.set('play', game.id);
        if (variant) url.searchParams.set('variant', '1');
        const ok = await opts.copyText(url.href);
        if (!ok) { fallback.value = url.href; fallback.hidden = false; fallback.select(); }
        link.replaceChildren(icon(ok ? 'check' : 'link', 17), ok ? 'Copied' : 'Select link');
        window.setTimeout(() => link.replaceChildren(icon('link', 17), 'Copy link'), 1800);
      } }, icon('link', 17), 'Copy link');
      head.insertBefore(el('div', { class: 'library__tabs' },
        el('div', { role: 'group', 'aria-label': 'Game view' }, gameTab, buildTab), link), head.lastElementChild);
      body.append(fallback, play, build);
      let loaded = false;
      function switchTo(tab: Mode): void {
        const visible = tab === 'play';
        play.hidden = !visible;
        build.hidden = visible;
        gameTab.setAttribute('aria-pressed', String(visible));
        buildTab.setAttribute('aria-pressed', String(!visible));
        dialog.scrollTop = 0;
        player?.show(visible);
        if (visible && dialog.open) title.focus({ preventScroll: true });
        if (visible && !loaded) {
          loaded = true;
          void load();
        }
      }
      async function load(): Promise<void> {
        try {
          const factory = await cartridges['./games/' + game.id + '.ts']();
          if (token !== generation || !dialog.open) return;
          player = mountGame(play, factory, { label: BRIEFS[game.id].variant, active: variant, change: setVariant });
          player.show(!play.hidden);
        } catch {
          if (token !== generation) return;
          play.replaceChildren(el('p', { role: 'status' }, 'Could not start this game. '),
            el('button', { type: 'button', class: 'key', onclick: () => { void load(); } }, 'Try again'));
        }
      }
      switchTo(initialTab);
    }
    if (initial) show(initial, initialMode, initialVariant);
    else gallery();
  }, { cls: 'sheet--library' });
  $('.sheet__title', sheet.dialog).focus({ preventScroll: true });
}
