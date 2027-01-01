import type { Store, Ticket } from '../core/state.ts';
import { ticketKey } from '../core/state.ts';
import { compareTickets } from '../core/compare.ts';
import { hook, titleFor } from '../core/text.ts';
import { readNotebook } from '../core/notebook.ts';
import { looksOf } from '../core/looks.ts';
import { STACKS } from '../core/stacks.ts';
import { viewOf } from '../core/art.ts';
import { $, downloadMarkdown, el, icon } from './dom.ts';
import { scene } from './preview.ts';
import { tileImage } from './symbols.ts';
import { stampEl } from './views.ts';
import { openSheet } from './sheets.ts';
import '../styles/saved.css';

interface Actions {
  storage: Storage | null;
  roll(index: number): void;
  bookmark(ticket: Ticket): void;
}

const format = (ticket: Ticket, extended = false) => {
  const { settings } = ticket;
  const { art, vibe, mechanic } = looksOf(settings);
  const stack = STACKS.find((item) => item.id === settings.stack)?.label;
  return [art.name, vibe.name, mechanic.name,
    extended || settings.stack !== STACKS[0].id ? stack : null,
    settings.view !== 'any' ? viewOf(settings.view).label : null,
    settings.input !== 'any' ? ({ keys: 'Keyboard', onebutton: 'One button', touch: 'Touch', mouse: 'Mouse' })[settings.input] : null,
    settings.promptType === 'chat' ? 'Chat prompt' : null,
    settings.jamTheme, settings.jamMinutes ? settings.jamMinutes + ' min jam' : null,
  ].filter(Boolean).join(' · ');
};

export function savedSheet(store: Store, open: Actions): void {
  const engine = store.engine;
  const saved = new Set(store.bookmarks.map(ticketKey));
  const recent = store.rolls.map((ticket, index) => ({ ticket, index }))
    .filter(({ ticket }) => !saved.has(ticketKey(ticket))).reverse();

  openSheet('Saved ideas', (body, sheet) => {
    const title = $('.sheet__title', sheet.dialog);
    title.tabIndex = -1;
    const changePage = (name: string, ...content: HTMLElement[]) => {
      sheet.dialog.setAttribute('aria-label', name);
      title.textContent = name;
      body.replaceChildren(...content);
      sheet.dialog.scrollTop = 0;
      if (sheet.dialog.open) title.focus({ preventScroll: true });
    };
    const closeAndOpen = (go: () => void) => { sheet.close(); go(); };
    const entries: { button: HTMLButtonElement; key: string; tag: HTMLElement; index: string }[] = [];
    let selecting = false;
    let first: { ticket: Ticket; go: () => void; name: string } | undefined;
    const status = el('p', { class: 'saved__status', role: 'status' });
    const search = el('input', { type: 'search', class: 'pick', placeholder: 'Search saved and recent ideas',
      'aria-label': 'Search saved and recent ideas', maxlength: 120, oninput: filter });
    const compare = el('button', { type: 'button', class: 'key', onclick: () => {
      selecting = !selecting;
      first = undefined;
      update();
    } });
    const tools = el('div', { class: 'saved__tools' }, search, compare);
    const total = store.bookmarks.length + recent.length;
    compare.hidden = total < 2;
    search.hidden = total < 5;
    tools.hidden = compare.hidden && search.hidden;

    function update(): void {
      compare.replaceChildren(icon(selecting ? 'close' : 'cards', 17), selecting ? 'Cancel' : 'Compare');
      compare.setAttribute('aria-pressed', String(selecting));
      status.hidden = !selecting;
      status.textContent = first ? first.name + ' selected. Pick a second idea.' : 'Pick two ideas to compare their first rooms.';
      for (const entry of entries) {
        const picked = !!first && entry.key === ticketKey(first.ticket);
        if (selecting) entry.button.setAttribute('aria-pressed', String(picked));
        else entry.button.removeAttribute('aria-pressed');
        entry.tag.textContent = !selecting ? 'Open' : picked ? 'Picked' : 'Pick';
      }
    }

    function row(ticket: Ticket, go: () => void): HTMLElement {
      const { code } = ticket;
      const decoded = engine.decode(code);
      if (!decoded.ok) return el('span');
      const { idea } = decoded;
      const name = titleFor(idea, code);
      const book = readNotebook(code, open.storage);
      const progress = book.checked.filter(Boolean).length;
      const details = [format(ticket), progress ? progress + '/4 built' : '', book.notes ? 'Playtest notes' : ''].filter(Boolean).join(' · ');
      const tag = el('span', { class: 'list__go' });
      const key = ticketKey(ticket);
      const button = el('button', { class: 'list__item', type: 'button', onclick: () => {
        if (!selecting) { closeAndOpen(go); return; }
        if (!first || ticketKey(first.ticket) === key) {
          first = first ? undefined : { ticket, go, name };
          update();
          return;
        }
        showPair(first, { ticket, go });
      } },
        el('span', { class: 'saved__icon', 'aria-hidden': 'true' }, tileImage(idea.verb)),
        el('span', { class: 'saved__label' },
          el('span', { class: 'list__name' }, name),
          el('span', { class: 'saved__pair' }, idea.verb.name + ' × ' + idea.twist.name + ' · ' + idea.world.name),
          el('span', { class: 'saved__pitch' }, hook(idea)),
          el('span', { class: 'list__why' }, details),
          stampEl(code)), tag);
      const index = [button.textContent, idea.pressure.name, idea.spice?.name].join(' ').toLowerCase();
      entries.push({ button, key, tag, index });
      return button;
    }

    const savedList = el('div', { class: 'list' }, ...store.bookmarks.map((ticket) => row(ticket, () => open.bookmark(ticket))));
    const recentList = el('div', { class: 'list' }, ...recent.map(({ ticket, index }) => row(ticket, () => open.roll(index))));
    const recents = el('section', { class: 'field' }, el('h3', { class: 'field__k' }, 'Recent rolls'), recentList);
    const empty = el('p', { class: 'empty' }, 'Use Save on any idea to keep it here.');
    const miss = el('p', { class: 'empty', role: 'status' }, 'No matches. Try an action, title or ticket code.');

    function filter(): void {
      const terms = search.value.toLowerCase().trim().split(/\s+/);
      for (const entry of entries) entry.button.hidden = !terms.every((term) => entry.index.includes(term));
      savedList.hidden = !savedList.querySelector('button:not([hidden])');
      recents.hidden = !recentList.querySelector('button:not([hidden])');
      empty.hidden = !!saved.size || !!search.value;
      miss.hidden = !search.value || !savedList.hidden || !recents.hidden;
    }

    function list(): void {
      sheet.dialog.classList.remove('is-comparing');
      selecting = false;
      first = undefined;
      update();
      filter();
      changePage('Saved ideas', tools, status, empty, savedList, recents, miss);
    }

    function showPair(one: { ticket: Ticket; go: () => void }, two: { ticket: Ticket; go: () => void }): void {
      const result = compareTickets(engine, one.ticket, two.ticket);
      if (!result) { status.textContent = 'Could not open that ticket. Pick another idea.'; return; }
      const back = el('button', { type: 'button', class: 'key', onclick: list }, icon('undo', 18), 'Back to list');
      const save = el('button', { type: 'button', class: 'key', onclick: () => {
        downloadMarkdown(body, result.markdown, 'compare-' + one.ticket.code + '-' + two.ticket.code + '.md');
      } }, icon('download', 18), 'Download .md');
      const changes = el('details', { class: 'saved__changes' },
        el('summary', {}, result.rows.length === 1 ? 'View 1 difference' : 'View ' + result.rows.length + ' differences'),
        el('table', {},
          el('thead', {}, el('tr', {},
            el('th', { scope: 'col' }, 'What changes'),
            ...result.sides.map(({ pitch }, i) => el('th', { scope: 'col' }, (i === 0 ? 'A · ' : 'B · ') + pitch.title)))),
          el('tbody', {}, ...result.rows.map(({ label, first, second }) =>
            el('tr', {}, el('th', { scope: 'row' }, label), el('td', {}, first), el('td', {}, second))))));
      const choices = el('div', { class: 'saved__choices' }, ...result.sides.map(({ ticket, idea, pitch }, index) =>
        el('section', { class: 'saved__choice' },
          el('div', { class: 'saved__picture' }, scene(idea, pitch.code).canvas),
          el('h3', {}, el('small', {}, index === 0 ? 'A' : 'B'), pitch.title),
          el('p', { class: 'saved__pair' }, [idea.verb.name + ' × ' + idea.twist.name, idea.world.name, idea.pressure.name, idea.spice?.name].filter(Boolean).join(' · ')),
          el('p', {}, pitch.scene + ' ' + pitch.hook),
          el('h4', {}, 'First room' + (pitch.roomTitle ? ' · ' + pitch.roomTitle : '')), el('p', {}, pitch.room),
          el('h4', {}, 'Watch for'), el('p', {}, pitch.question),
          el('p', { class: 'list__why' }, format(ticket, true)),
          el('button', { type: 'button', class: 'key key--primary', onclick: () => closeAndOpen(index ? two.go : one.go) }, 'Open ' + pitch.title))));
      sheet.dialog.classList.add('is-comparing');
      changePage('Compare ideas',
        el('div', { class: 'saved__tools' }, back, save),
        el('div', { class: 'saved__question' }, el('h3', {}, result.question), changes),
        choices);
    }
    list();
  }, { cls: 'sheet--saved' });
}
