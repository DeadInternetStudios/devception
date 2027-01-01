import { buildKit } from '../core/kit.ts';
import type { BuildKitInput } from '../core/kit.ts';
import { briefWithNotebook, loadNotebook, NOTEBOOK_NOTES_MAX, writeNotebook } from '../core/notebook.ts';
import type { StorageLike } from '../core/state.ts';
import { downloadMarkdown, el, icon } from './dom.ts';
import { promptBox } from './views.ts';
import { openSheet } from './sheets.ts';
import type { Sheet } from './sheets.ts';
import '../styles/kit.css';

// ---- The build kit -----------------------------------------------------------------------------------

const manualCopy = 'Use your device’s copy command on the selected text.';
let kitCount = 0;

function deviceStorage(): StorageLike | null {
  try { return window.localStorage; }
  catch { return null; }
}

function playtestNotes(prefix: string, { idea, pitch }: BuildKitInput, storage: StorageLike | null) {
  const { notebook, available } = loadNotebook(pitch.code, storage);
  const milestones = [
    `Make “${idea.verb.name}” work in one room.`,
    `Play to a win and a loss under “${idea.pressure.name}”.`,
    `Play through “${idea.twist.name}” and check its cue.`,
    'Watch a new player try the room twice.',
  ];
  const deviceOnly = 'Progress stays in this browser.';
  const blocked = 'Device storage is unavailable. Download the brief to keep your progress.';
  const status = el('p', { role: 'status' }, available ? deviceOnly : blocked);
  const completed = () => notebook.checked.filter(Boolean).length;
  const count = el('span', {}, `${completed()}/${milestones.length}`);

  function persist(): void {
    const message = available && writeNotebook(pitch.code, storage, notebook) ? deviceOnly : blocked;
    if (status.textContent !== message) status.textContent = message;
  }

  const checklist = el('ol', { class: 'kit__checklist', role: 'list' }, ...milestones.map((step, index) =>
    el('li', {}, el('label', {},
      el('input', { type: 'checkbox', checked: notebook.checked[index], onchange: (event) => {
        notebook.checked[index] = (event.currentTarget as HTMLInputElement).checked;
        count.textContent = `${completed()}/${milestones.length}`;
        persist();
      } }), step))));
  const questionId = `${prefix}-question`;
  const notesId = `${prefix}-notes`;
  const notes = el('textarea', {
    class: 'kit__notes-input', id: notesId, rows: 3, maxlength: NOTEBOOK_NOTES_MAX, 'aria-describedby': questionId,
    oninput: (event) => {
      notebook.notes = (event.currentTarget as HTMLTextAreaElement).value;
      persist();
    },
  });
  notes.value = notebook.notes;

  const panel = el('details', { class: 'kit__notes', open: completed() > 0 || notebook.notes !== '' },
    el('summary', {}, icon('chevron', 18), 'Playtest notes',
      el('span', { class: 'kit__progress', role: 'status' }, count, el('span', { class: 'sr-only' }, ' steps complete'))),
    el('div', { class: 'kit__notes-body' },
      checklist,
      el('p', { class: 'kit__question', id: questionId }, pitch.question),
      el('div', { class: 'field' }, el('label', { class: 'field__k', for: notesId }, 'Notes'), notes),
      el('div', { class: 'kit__notes-help' }, status, el('p', {}, 'Save the idea to find it again.')),
    ));
  return { panel, addToBrief: (brief: string) => briefWithNotebook(brief, notebook, milestones) };
}

interface PromptSheetOptions {
  failed?: boolean;
  kit: BuildKitInput;
  copy?: (text: string) => Promise<boolean>;
  storage?: StorageLike | null;
}

export function promptSheet(text: string, opts: PromptSheetOptions): Sheet {
  const { idea, pitch } = opts.kit;
  const { mvp, polish, markdown, filename } = buildKit(opts.kit);
  const modes = [['Full build', text], ['Tiny MVP', mvp], ['Polish', polish]] as const;
  const prefix = `kit-${++kitCount}`;
  return openSheet('Prompt kit', (body, sheet) => {
    let active = 0;
    const notes = playtestNotes(prefix, opts.kit, opts.storage === undefined ? deviceStorage() : opts.storage);
    const status = el('p', { class: 'kit__status', role: 'status' }, opts.failed ? manualCopy : '');
    const tabs = modes.map(([label, prompt], index) => {
      const tabId = `${prefix}-tab-${index}`;
      const panelId = `${prefix}-panel-${index}`;
      const box = promptBox(prompt);
      box.setAttribute('aria-label', `${label} prompt`);
      const panel = el('div', { id: panelId, role: 'tabpanel', 'aria-labelledby': tabId, hidden: index !== 0 }, box);
      const button = el('button', {
        class: 'key', type: 'button', role: 'tab', id: tabId, tabindex: index === 0 ? 0 : -1,
        'aria-controls': panelId, 'aria-selected': String(index === 0), autofocus: index === 0,
        onclick: () => select(index),
      }, label);
      return { button, panel, box };
    });
    function select(index: number): void {
      active = index;
      status.textContent = '';
      tabs.forEach(({ button, panel }, i) => {
        const selected = i === active;
        button.tabIndex = selected ? 0 : -1;
        button.setAttribute('aria-selected', String(selected));
        panel.hidden = !selected;
      });
      tabs[active].button.focus();
    }
    const tabList = el('div', { class: 'kit__tabs', role: 'tablist', 'aria-label': 'Prompt versions', onkeydown: (event) => {
      const { key } = event as KeyboardEvent;
      let next: number;
      switch (key) {
        case 'ArrowLeft': next = (active + tabs.length - 1) % tabs.length; break;
        case 'ArrowRight': next = (active + 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next);
    } }, ...tabs.map(({ button }) => button));

    const copy = el('button', { type: 'button', class: 'key key--primary', onclick: async () => {
      const index = active;
      const [label, prompt] = modes[index];
      let ok = false;
      try {
        if (opts.copy) ok = await opts.copy(prompt);
        else { await navigator.clipboard.writeText(prompt); ok = true; }
      } catch { /* Leave the prompt selected for manual copy. */ }
      if (active !== index || !sheet.dialog.open) return;
      status.textContent = ok ? `${label} prompt copied.` : manualCopy;
      if (!ok) tabs[index].box.focus();
    } }, icon('copy', 18), 'Copy prompt');
    const download = el('button', { type: 'button', class: 'key', 'aria-label': 'Download Markdown build brief', onclick: () => {
      downloadMarkdown(body, notes.addToBrief(markdown), filename);
      status.textContent = 'Build brief download started.';
    } }, 'Download .md');

    const palette = idea.world.palette;
    body.append(
      el('div', { class: 'kit__idea' }, el('p', { class: 'kit__title' }, pitch.title),
        el('div', { class: 'kit__palette', role: 'img', 'aria-label': `World palette ${palette.join(', ')}`, title: palette.join(' ') },
          ...palette.map((color) => el('span', { style: `background-color:${color}` })))),
      tabList,
      ...tabs.map(({ panel }) => panel),
      el('div', { class: 'kit__actions' }, copy, download),
      status,
      notes.panel,
    );
    if (opts.failed) window.setTimeout(() => { if (sheet.dialog.open && active === 0) tabs[0].box.focus(); }, 0);
  }, { cls: 'sheet--kit' });
}
