import type { StorageLike } from './state.ts';

export const NOTEBOOK_PREFIX = 'dc:notes:';
export const NOTEBOOK_NOTES_MAX = 1600;
const STEP_COUNT = 4;
const IDEA_CODE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/;
// JSON can use up to six characters for one escaped code unit.
const RECORD_MAX = 6 * NOTEBOOK_NOTES_MAX + 80;

export interface Notebook { notes: string; checked: boolean[] }

function emptyNotebook(): Notebook {
  return { notes: '', checked: Array.from({ length: STEP_COUNT }, () => false) };
}

function cleanNotes(text: string): string {
  const cleaned = text.replace(/\r\n?|\u0085|\u2028|\u2029/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .slice(0, NOTEBOOK_NOTES_MAX)
    .replace(/[\uD800-\uDFFF]/gu, '\uFFFD');
  return cleaned.trim() ? cleaned : '';
}

function cleanNotebook(value: unknown): Notebook | null {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 2) return null;
  if (!Object.hasOwn(value, 'notes') || !Object.hasOwn(value, 'checked')) return null;
  const { notes, checked } = value as Partial<Notebook>;
  if (typeof notes !== 'string' || !Array.isArray(checked) || checked.length !== STEP_COUNT) return null;
  const steps = [...checked];
  if (!steps.every((step) => typeof step === 'boolean')) return null;
  return { notes: cleanNotes(notes), checked: steps };
}

export function loadNotebook(code: string, storage: StorageLike | null): { notebook: Notebook; available: boolean } {
  if (!storage || !IDEA_CODE.test(code)) return { notebook: emptyNotebook(), available: false };
  let raw: string | null;
  try { raw = storage.getItem(NOTEBOOK_PREFIX + code); }
  catch { return { notebook: emptyNotebook(), available: false }; }
  if (raw && raw.length <= RECORD_MAX) {
    try {
      const notebook = cleanNotebook(JSON.parse(raw));
      if (notebook) return { notebook, available: true };
    } catch { /* A damaged record can be replaced by the next edit. */ }
  }
  return { notebook: emptyNotebook(), available: true };
}

export function readNotebook(code: string, storage: StorageLike | null): Notebook {
  return loadNotebook(code, storage).notebook;
}

export function writeNotebook(code: string, storage: StorageLike | null, notebook: Notebook): boolean {
  if (!storage || !IDEA_CODE.test(code)) return false;
  try {
    const clean = cleanNotebook(notebook);
    if (!clean) return false;
    storage.setItem(NOTEBOOK_PREFIX + code, JSON.stringify(clean));
    return true;
  } catch { return false; }
}

export function briefWithNotebook(brief: string, notebook: Notebook, milestones: readonly string[]): string {
  const completed = milestones.filter((_, index) => notebook.checked[index]).map((step) => `- [x] ${step}`);
  const notes = cleanNotes(notebook.notes);
  if (!completed.length && !notes) return brief;

  const lines = [brief.trimEnd(), '', '## Playtest notes'];
  if (completed.length) lines.push('', ...completed);
  if (notes) {
    // A longer fence keeps any Markdown or HTML typed in the notes inside a literal text block.
    let fenceSize = 3;
    for (const [run] of notes.matchAll(/~{3,}/g)) fenceSize = Math.max(fenceSize, run.length + 1);
    const fence = '~'.repeat(fenceSize);
    lines.push('', fence, notes, fence);
  }
  return `${lines.join('\n')}\n`;
}
