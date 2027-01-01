// Bottom sheets: Tune, a card's own sheet (ban), saved ideas, share and the prompt to copy by hand. They are native <dialog>s,
// so focus is trapped, Escape closes them and the page behind is inert without any script of ours.

import type { Engine } from '../core/engine.ts';
import type { Idea, Settings, SlotName } from '../core/types.ts';
import type { Pitch } from '../core/pitch.ts';
import type { Store } from '../core/state.ts';
import { STORE_KEY, ticketSettings } from '../core/state.ts';
import { NOTEBOOK_PREFIX } from '../core/notebook.ts';
import { ART_STYLES, VIEWS } from '../core/art.ts';
import { STACKS } from '../core/stacks.ts';
import type { LookSlot } from '../core/looks.ts';
import { BASE_PATH, absolute, ideaPath, shareText } from '../core/share.ts';
import {
  JAM_LENGTHS, JAM_RULE_ANY, JAM_RULE_NONE, JAM_THEME_MAX, cleanJamMinutes, cleanJamTheme, jamLength, jamLengthLabel, jamRuleCard,
} from '../core/jam.ts';
import { SKINS, SKIN_KEY } from '../core/skins.ts';
import type { SkinId } from '../core/skins.ts';
import { $, el, icon } from './dom.ts';
import { JAM_KEY } from './jam.ts';
import { tileImage } from './symbols.ts';
import { SLOT_LABEL } from './reels.ts';
import { currentSkin, wearSkin } from './skin.ts';
import { stampEl } from './views.ts';

export interface Sheet { dialog: HTMLDialogElement; close(): void; body: HTMLElement }

export function openSheet(title: string, build: (body: HTMLElement, sheet: Sheet) => void, opts: { cls?: string; noPad?: boolean } = {}): Sheet {
  const root = $('#sheet-root');
  const dialog = el('dialog', { class: `sheet ${opts.cls ?? ''}`.trim(), 'aria-label': title });
  const body = el('div', { class: 'sheet__body' });
  if (opts.noPad) body.style.padding = '0';
  const sheet: Sheet = { dialog, body, close: () => dialog.close() };
  dialog.append(
    el('div', { class: 'sheet__head' },
      el('h2', { class: 'sheet__title' }, title),
      el('button', { class: 'icon', type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'))),
    body,
  );
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  build(body, sheet);
  root.append(dialog);
  dialog.showModal();
  return sheet;
}

function seg<T extends string>(label: string, options: { value: T; label: string }[], current: T, pick: (v: T) => void, help?: string): HTMLElement {
  const row = el('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const o of options) {
    row.append(el('button', { type: 'button', 'data-focus': `${label}:${o.value}`, 'aria-pressed': String(o.value === current), onclick: () => { pick(o.value); } }, o.label));
  }
  return el('div', { class: 'field' }, el('span', { class: 'field__k' }, label), row, help ? el('span', { class: 'field__help' }, help) : null);
}

/** A long list as a native select, so it is one tap on a phone and a keyboard works. Items with a group go under its heading. */
function pick<T extends string>(label: string, items: readonly { id: T; label: string; group: string }[], current: T, choose: (v: T) => void, help?: string): HTMLElement {
  const id = `pick-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const option = (it: { id: T; label: string }): HTMLOptionElement => {
    const o = el('option', { value: it.id }, it.label);
    o.selected = it.id === current;
    return o;
  };
  const select = el('select', { class: 'pick', id, 'data-focus': label, onchange: (e) => { choose((e.target as HTMLSelectElement).value as T); } });
  const groups: string[] = [];
  for (const it of items) if (it.group && !groups.includes(it.group)) groups.push(it.group);
  for (const it of items) if (!it.group) select.append(option(it));
  for (const g of groups) select.append(el('optgroup', { label: g }, ...items.filter((it) => it.group === g).map(option)));
  return el('div', { class: 'field' }, el('label', { class: 'field__k', for: id }, label), select, help ? el('span', { class: 'field__help' }, help) : null);
}

// ---- Tune ------------------------------------------------------------------------------------------

/** What the Jam rule pick shows: a pinned rule, None, or Any; an older save with rules off reads as None. */
function jamRuleShown(engine: Engine, s: Settings): string {
  if (s.jamRule === JAM_RULE_NONE) return JAM_RULE_NONE;
  if (s.jamRule !== JAM_RULE_ANY && jamRuleCard(engine, s.jamRule)) return s.jamRule;
  return s.spice ? JAM_RULE_ANY : JAM_RULE_NONE;
}

export function tuneSheet(store: Store, engine: Engine, changed: () => void): Sheet {
  return openSheet('Tune', (body) => {
    const draw = (): void => {
      const s = store.settings;
      const set = <K extends keyof Settings>(k: K) => (v: Settings[K]): void => { store.set(k, v); changed(); draw(); };
      // An art style picked here is held, so Roll keeps it. Holding the reel again lets Roll pick it.
      const choose = <K extends LookSlot>(k: K) => (v: Settings[K]): void => { store.chooseLook(k, v); changed(); draw(); };
      const banned = [...store.banned].map((key) => {
        const [slot, id] = key.split(':') as [SlotName, string];
        const c = engine.get(slot, id);
        return { key, slot, name: c?.name ?? id };
      });
      const focused = (document.activeElement as HTMLElement | null)?.dataset?.focus;
      body.replaceChildren(
        seg('Input', [{ value: 'any', label: 'Any' }, { value: 'mouse', label: 'Mouse' }, { value: 'keys', label: 'Keyboard' }, { value: 'onebutton', label: 'One button' }, { value: 'touch', label: 'Touch' }], s.input, set('input'), 'The machine deals only actions that can be played this way.'),
        pick('Build with', STACKS, s.stack, set('stack'), 'The prompt tells your AI how to make the game in this tool.'),
        pick('Art style', ART_STYLES, s.art, choose('art'), 'Adds a line to the prompt that says how to get this look from code. Roll picks one for you until you choose here or hold the Art reel. Plain shapes adds nothing.'),
        pick('View', VIEWS.map((v) => ({ ...v, group: '' })), s.view, set('view'), 'Where the camera is. Any view lets your AI choose what fits the game.'),
        seg<SkinId>('Cabinet', SKINS.map((k) => ({ value: k.id, label: k.id === 'bone' ? 'Violet' : k.label })), currentSkin(), (v) => { wearSkin(v); draw(); }, 'Only changes how the machine looks.'),
        seg('Prompt for', [{ value: 'agent', label: 'An agent' }, { value: 'chat', label: 'A chat AI' }], s.promptType, set('promptType'), 'An agent (Claude Code, Cursor, Codex) works in a folder. A chat AI replies with the code.'),
        pick('Jam rule', [
          { id: JAM_RULE_ANY, label: 'Any jam rule', group: '' },
          { id: JAM_RULE_NONE, label: 'No jam rule', group: '' },
          ...engine.active.spice.map((c) => ({ id: c.id, label: c.name, group: 'Pin one rule' })),
        ], jamRuleShown(engine, s), (v) => {
          // Pinning a rule turns rules on, None turns them off, and Any leaves the next roll to pick a rule.
          store.set('jamRule', v);
          store.set('spice', v !== JAM_RULE_NONE);
          changed(); draw();
        }, 'Pick a technical constraint or time limit to pin it to every roll, or choose Any for a different rule on each roll. A pinned rule has to fit the rest of the idea.'),
        el('div', { class: 'field' },
          el('label', { class: 'field__k', for: 'jam-theme' }, 'Jam theme'),
          el('input', { class: 'pick', id: 'jam-theme', type: 'text', maxlength: JAM_THEME_MAX, value: s.jamTheme, placeholder: 'e.g. Only one colour', 'data-focus': 'Jam theme',
            // No redraw while typing: the input keeps the space you just typed, and the store gets the clean line.
            oninput: (e) => { store.set('jamTheme', cleanJamTheme((e.target as HTMLInputElement).value)); changed(); },
            onblur: (e) => { (e.target as HTMLInputElement).value = store.settings.jamTheme; } }),
          el('span', { class: 'field__help' }, 'A theme the jam host set, like "Only one colour". It is written into the build prompt and shown on the ticket. Leave it empty when the jam has none.')),
        pick('Jam length', [
          { id: 'default', label: 'By default (rule length, else 48 hours)', group: '' },
          ...JAM_LENGTHS.map((n) => ({ id: String(n), label: jamLengthLabel(n), group: 'The timer runs for' })),
          ...(s.jamMinutes !== null && !JAM_LENGTHS.includes(s.jamMinutes) ? [{ id: String(s.jamMinutes), label: jamLengthLabel(s.jamMinutes), group: 'The timer runs for' }] : []),
        ], s.jamMinutes === null ? 'default' : String(s.jamMinutes), (v) => {
          store.set('jamMinutes', v === 'default' ? null : cleanJamMinutes(Number(v)));
          changed(); draw();
        }, 'How long Start a jam counts down. By default a jam takes the length its rule sets, or 48 hours with no rule.'),
        el('div', { class: 'field' },
          el('span', { class: 'field__k' }, 'Cards you banned'),
          banned.length
            ? el('div', { class: 'list' }, ...banned.map((b) => el('div', { class: 'list__item' },
              el('span', { class: 'pip', 'data-slot': b.slot }),
              el('span', {}, el('span', { class: 'list__name' }, b.name), el('br'), el('span', { class: 'list__why' }, SLOT_LABEL[b.slot])),
              el('button', { class: 'key', type: 'button', onclick: () => { store.unban(b.key); draw(); } }, 'Allow'))))
            : el('span', { class: 'empty' }, 'None. Long-press a card to ban it.')),
        el('div', { class: 'field' },
          el('span', { class: 'field__k' }, 'On this device'),
          el('span', { class: 'field__help' }, 'Recent rolls, saved ideas, playtest notes, bans and settings stay in this browser.'),
          el('div', { class: 'seg' }, el('button', { type: 'button', onclick: () => {
            if (!confirm('Forget your recent rolls, saved ideas, playtest notes, bans and settings on this device?')) return;
            try {
              for (let i = localStorage.length - 1; i >= 0; i--) {
                const key = localStorage.key(i);
                if (key?.startsWith(NOTEBOOK_PREFIX)) localStorage.removeItem(key);
              }
              localStorage.removeItem(STORE_KEY);
              localStorage.removeItem(JAM_KEY);
              localStorage.removeItem(SKIN_KEY);
            } catch { /* Storage may be disabled. */ }
            if (import.meta.env.MODE === 'portable') {
              history.replaceState(null, '', '#');
              location.reload();
            } else location.href = BASE_PATH + (import.meta.env.DEV ? '/' : '');
          } }, 'Forget everything'))),
      );
      if (focused) body.querySelector<HTMLElement>(`[data-focus="${focused}"]`)?.focus({ preventScroll: true });
    };
    draw();
  });
}

// ---- A card's own sheet --------------------------------------------------------------------------

export function cardSheet(store: Store, slot: SlotName, onBanned: () => void, choose: () => void): Sheet | null {
  const card = store.idea?.[slot];
  if (!card) return null;
  return openSheet(card.name, (body, sheet) => {
    body.append(
      el('div', { class: 'list', 'data-slot': slot },
        el('div', { class: 'list__item', style: 'grid-template-columns:auto 1fr' },
          el('span', { class: 'reel__tile', 'aria-hidden': 'true' }, tileImage(card)),
          el('span', {}, el('span', { class: 'list__name' }, card.name), el('br'), el('span', { class: 'list__why' }, SLOT_LABEL[slot])))),
      el('button', { type: 'button', class: 'key key--primary', onclick: () => { sheet.close(); choose(); } }, icon('search', 20), `Choose another ${SLOT_LABEL[slot].toLowerCase()}`),
      el('span', { class: 'field__help' }, 'Banning keeps this card out of every roll you make from now on. The idea on screen stays as it is. You can allow it again in Tune.'),
      el('button', { class: 'key', type: 'button', style: 'justify-content:flex-start;min-height:52px', onclick: () => { store.ban(slot); sheet.close(); onBanned(); } },
        icon('ban'), `Never deal ${card.name} again`),
    );
  });
}

// ---- Share ------------------------------------------------------------------------------------------

interface ShareItem { icon: string; label: string; hint?: string; run: () => void | Promise<void> }

export function shareIdeaSheet(engine: Engine, idea: Idea, pitch: Pitch, settings: Settings, actions: {
  copyText: (text: string) => Promise<boolean>;
  toast: (message: string) => void;
  onShare: () => void;
  startJam: (minutes: number) => void;
}): void {
  const { code, title } = pitch;
  const options = ticketSettings(settings);
  const link = absolute(ideaPath(code, options));
  const text = shareText(engine, idea, pitch.rarity, { settings: options });
  const caption = `${title}, DC-${code}`;
  const { copyText, toast, onShare, startJam } = actions;
  const items: ShareItem[] = [
    {
      icon: 'image', label: 'Share card image', hint: '1080 x 1350',
      run: async () => {
        try {
          const { drawShareCard, toBlob } = await import('./sharecard.ts');
          const blob = await toBlob(await drawShareCard(idea, pitch, settings, link));
          const file = new File([blob], `game-idea-${code}.png`, { type: 'image/png' });
          onShare();
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title, text: caption });
          } else {
            const href = URL.createObjectURL(blob);
            const a = el('a', { href, download: file.name });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(href), 5000);
            toast('Saved the share card.');
          }
        } catch (error) {
          if ((error as Error).name !== 'AbortError') toast('Could not make the card on this device.');
        }
      },
    },
    { icon: 'copy', label: 'Copy share text', hint: 'Pastes anywhere', run: async () => { toast((await copyText(text)) ? 'Copied the share text.' : 'Could not copy.'); onShare(); } },
    { icon: 'link', label: 'Copy link', run: async () => { toast((await copyText(link)) ? 'Copied the link.' : 'Could not copy.'); } },
  ];
  if (typeof navigator.share === 'function') {
    items.push({ icon: 'share', label: 'Share link', run: async () => { try { await navigator.share({ title, text: caption, url: link }); onShare(); } catch { /* cancelled */ } } });
  }
  const minutes = jamLength(settings, idea.spice);
  items.push({ icon: 'timer', label: 'Start a jam', hint: jamLengthLabel(minutes), run: () => { startJam(minutes); toast('Jam started. The timer is at the top.'); } });
  shareSheet(items, code);
}

export function shareSheet(items: ShareItem[], code: string): Sheet {
  return openSheet('Share', (body, sheet) => {
    body.append(
      el('div', {}, stampEl(code)),
      el('div', { class: 'menu' }, ...items.map((it) => el('button', { class: 'key', type: 'button', onclick: async () => { sheet.close(); await it.run(); } },
        icon(it.icon), it.label, it.hint ? el('small', {}, it.hint) : null))),
    );
  });
}
