import type { Idea, Locks, SlotName } from '../core/types.ts';
import { SLOTS } from '../core/types.ts';
import type { Store } from '../core/state.ts';
import { findByCode, findIdeas, searchContext, searchIdeas } from '../core/finder.ts';
import { hook, titleFor } from '../core/text.ts';
import { randomSeed } from '../core/rng.ts';
import { mechanicOf } from '../core/genremix.ts';
import { el, icon } from './dom.ts';
import { SLOT_LABEL } from './reels.ts';
import { tileImage } from './symbols.ts';
import { openSheet } from './sheets.ts';
import '../styles/finder.css';

const PAGE = 12;

/** This is a working set of real deals. Searching never rerolls the rooms under the pointer. */
export function finderSheet(store: Store, filters: Locks, first: SlotName | undefined, use: (idea: Idea, locks: Locks) => boolean): void {
  const { engine } = store;
  openSheet('Find an idea', (body, sheet) => {
    const settings = store.nextSettings;
    const pin = engine.jamPin(settings);
    const jamFixed = !!pin || !engine.jamOn(settings);
    if (jamFixed) delete filters.spice;
    const genre = store.lookHeld.mechanic ? settings.mechanic : undefined;
    const seen = new Set(store.recent.openings);
    const inputs = new Map<SlotName, HTMLSelectElement>();
    let batch: Idea[] = [];
    let results: Idea[] = [];
    let count = 0;
    let seed = randomSeed();
    let pending = 0;
    let query = '';
    const search = el('input', { type: 'search', class: 'pick', placeholder: 'Search ideas or paste a ticket code',
      'aria-label': 'Search ideas, first rooms or ticket codes', autocomplete: 'off', maxlength: 120, oninput: () => {
        window.clearTimeout(pending);
        pending = window.setTimeout(searchBatch, 100);
      }, onkeydown: (event) => {
        const key = event as KeyboardEvent;
        if (key.key !== 'Enter' || key.isComposing || key.repeat) return;
        event.preventDefault();
        searchBatch();
        if (results.length === 1) choose(results[0]);
        else list.querySelector('button')?.focus();
      } });
    const check = el('input', { type: 'checkbox', onchange: searchBatch });
    const status = el('span', { class: 'finder__count', role: 'status' });
    const list = el('div', { class: 'finder__list' });
    const more = el('button', { type: 'button', class: 'key', onclick: () => showNext(true) });
    const random = el('button', { type: 'button', class: 'key key--primary', onclick: () => {
      if (query !== search.value) searchBatch();
      if (results.length) choose(results[Math.floor(Math.random() * results.length)]);
    } }, icon('dice', 20), 'Roll a match');
    const reset = el('button', { type: 'button', class: 'finder__text', onclick: () => {
      search.value = '';
      check.checked = false;
      for (const [slot, select] of inputs) {
        delete filters[slot];
        if (!select.disabled) select.value = '';
      }
      deal();
    } }, 'Reset');

    function choose(idea: Idea): void {
      if (use(idea, filters)) { sheet.close(); return; }
      status.textContent = 'Your settings changed. Close the finder and try again.';
      status.scrollIntoView({ block: 'center' });
    }

    function showNext(focus = false): void {
      const firstNew = count;
      const end = Math.min(count + PAGE, results.length);
      for (; count < end; count++) {
        const idea = results[count];
        const heading = titleFor(idea, engine.encode(idea));
        const badges = [idea.world.name, idea.pressure.name, idea.spice?.name].filter(Boolean).join(' · ');
        const context = query ? searchContext(idea, query) : '';
        list.append(el('button', { type: 'button', class: 'finder__row', onclick: () => choose(idea) },
          el('span', { class: 'finder__tile', 'aria-hidden': 'true' }, tileImage(idea.verb)),
          el('span', { class: 'finder__desc' },
            el('strong', {}, heading),
            el('span', { class: 'finder__pair' }, idea.verb.name + ' × ' + idea.twist.name),
            el('span', {}, hook(idea)),
            context ? el('span', { class: 'finder__context' }, context) : null,
            el('small', {}, badges)),
          icon('arrow', 20)));
      }
      more.hidden = count >= results.length;
      more.textContent = 'Show ' + Math.min(PAGE, results.length - count) + ' more';
      if (focus) (list.children[firstNew] as HTMLElement | undefined)?.focus();
    }

    function searchBatch(): void {
      window.clearTimeout(pending);
      query = search.value;
      const byCode = findByCode(engine, settings, filters, { banned: store.banned, mechanic: genre, seed }, query);
      results = byCode ?? searchIdeas(batch, query);
      const hasMatches = results.length > 0;
      if (check.checked) results = results.filter((i) => !seen.has(i.verb.code + i.twist.code));
      count = 0;
      list.replaceChildren();
      status.textContent = byCode && results.length ? 'Ticket found' : results.length === 1 ? '1 idea' : results.length + ' ideas';
      random.disabled = !results.length;
      if (!results.length) {
        const message = hasMatches ? 'No new matches. Uncheck “New to me” to include ideas you’ve rolled.'
          : byCode ? 'This ticket is unavailable. Check the code, filters and settings in Tune.'
          : !batch.length ? 'These cards don’t fit together. Try a different filter, or check your input, genre and jam settings in Tune.'
          : 'No matches in this selection. Try a shorter search or another world.';
        list.append(el('p', { class: 'finder__empty' }, message));
      }
      showNext();
    }

    function deal(): void {
      batch = findIdeas(engine, settings, filters, { banned: store.banned, mechanic: genre, seed });
      searchBatch();
    }

    const picks = el('div', { class: 'finder__picks' });
    for (const slot of SLOTS) {
      const select = el('select', { class: 'pick', autofocus: first === slot && (slot !== 'spice' || !jamFixed) });
      inputs.set(slot, select);
      select.append(el('option', { value: '' }, 'Any'));
      if (slot === 'spice') select.append(el('option', { value: '-' }, 'No rule'));
      const cards = engine.active[slot].filter((c) => !store.banned.has(slot + ':' + c.id)).sort((a, b) => a.name.localeCompare(b.name));
      for (const card of cards) select.append(el('option', { value: card.id }, card.name));
      if (slot === 'spice' && jamFixed) {
        select.disabled = true;
        select.replaceChildren(el('option', {}, pin?.name ?? 'Off'));
      } else {
        const value = filters[slot] === null ? '-' : filters[slot]?.id ?? '';
        if (value !== '-' && !cards.some((card) => card.id === value)) delete filters[slot];
        select.value = filters[slot] === undefined ? '' : value;
      }
      select.addEventListener('change', () => {
        if (!select.value) delete filters[slot];
        else Object.assign(filters, { [slot]: select.value === '-' ? null : engine.get(slot, select.value) });
        deal();
      });
      picks.append(el('label', { class: 'field' }, el('span', { class: 'field__k' }, SLOT_LABEL[slot]), select));
    }

    const rules = [genre && mechanicOf(genre)?.label, settings.input !== 'any' ? settings.input : '', jamFixed && pin?.name].filter(Boolean);
    const hint = 'Pick an idea to print its ticket. Your chosen filters stay locked.' + (rules.length ? ' Using ' + rules.join(' · ') + '.' : '');
    body.append(
      el('div', { class: 'finder__search' }, icon('search', 20), search, reset),
      picks,
      el('div', { class: 'finder__tools' }, status, el('label', {}, check, 'New to me'),
        el('button', { type: 'button', class: 'finder__text', title: 'Refresh the unlocked cards for every pair', onclick: () => { seed = randomSeed(); deal(); } }, 'Reshuffle'), random),
      el('p', { class: 'field__help' }, hint),
      list, more,
    );
    sheet.dialog.addEventListener('close', () => window.clearTimeout(pending), { once: true });
    deal();
  }, { cls: 'sheet--finder' });
}
