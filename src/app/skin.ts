// Wears the saved cabinet skin. `public/skin.js` does the same before the first paint, so the page never flashes the default.

import { DEFAULT_SKIN, SKIN_KEY, skinFrom } from '../core/skins.ts';
import type { SkinId } from '../core/skins.ts';

export function currentSkin(): SkinId {
  return skinFrom(document.documentElement.dataset.skin);
}

export function wearSkin(id: SkinId): void {
  const root = document.documentElement;
  if (id === DEFAULT_SKIN) delete root.dataset.skin; else root.dataset.skin = id;
  try {
    if (id === DEFAULT_SKIN) localStorage.removeItem(SKIN_KEY); else localStorage.setItem(SKIN_KEY, id);
  } catch { /* the choice then lasts until the tab closes */ }
}
