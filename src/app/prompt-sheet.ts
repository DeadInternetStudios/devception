import { buildKit } from '../core/kit.ts';
import type { BuildKitInput } from '../core/kit.ts';
import { el, icon } from './dom.ts';
import { promptBox } from './views.ts';
import { openSheet } from './sheets.ts';
import type { Sheet } from './sheets.ts';
import '../styles/kit.css';

// ---- The build kit -----------------------------------------------------------------------------------

const manualCopy = 'Use your device’s copy command on the selected text.';
let kitCount = 0;

export function promptSheet(text: string, opts: { failed?: boolean; kit: BuildKitInput; copy?: (text: string) => Promise<boolean> }): Sheet {
  const { idea, pitch } = opts.kit;
  const { mvp, polish, markdown, filename } = buildKit(opts.kit);
  const modes = [['Full build', text], ['Tiny MVP', mvp], ['Polish', polish]] as const;
  const prefix = `kit-${++kitCount}`;
  return openSheet('Prompt kit', (body, sheet) => {
    let active = 0;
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
      const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
      const link = el('a', { href: url, download: filename });
      body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    );
    if (opts.failed) window.setTimeout(() => { if (sheet.dialog.open && active === 0) tabs[0].box.focus(); }, 0);
  }, { cls: 'sheet--kit' });
}
