// What a key press means on the machine. Pure, so a test can press every key, held or not.

export type KeyAction =
  | { kind: 'roll' }
  /** 0 to 4 are the five idea reels, 5 is the Art reel, 6 and 7 are the Vibe and the Mechanic. */
  | { kind: 'hold'; slot: number }
  | { kind: 'step'; by: -1 | 1 }
  | { kind: 'save' }
  | { kind: 'copy' }
  | { kind: 'prompt' }
  | { kind: 'share' }
  | { kind: 'ban' };

export interface KeyPress {
  key: string;
  code: string;
  /** The key is held down and the browser is repeating it. */
  repeat: boolean;
  /** The press landed on a button, link or summary, which answers Space and Enter itself. */
  onButton: boolean;
}

export interface KeyResult {
  action: KeyAction;
  /** Do it. A held key is one press, so only the stepping keys go on running while it is held. */
  run: boolean;
  /** Keep the browser's own answer (Space scrolling the page, a digit typing) away, held or not. */
  swallow: boolean;
}

export function keyAction(k: KeyPress): KeyResult | null {
  const digit = /^Digit([1-8])$/.exec(k.code);
  if (digit) return { action: { kind: 'hold', slot: Number(digit[1]) - 1 }, run: !k.repeat, swallow: true };
  switch (k.key.toLowerCase()) {
    case ' ': case 'enter': return k.onButton ? null : { action: { kind: 'roll' }, run: !k.repeat, swallow: true };
    case '[': case 'arrowleft': return { action: { kind: 'step', by: -1 }, run: true, swallow: false };
    case ']': case 'arrowright': return { action: { kind: 'step', by: 1 }, run: true, swallow: false };
    case 'p': return { action: { kind: 'save' }, run: !k.repeat, swallow: false };
    case 'c': return { action: { kind: 'copy' }, run: !k.repeat, swallow: false };
    case 'v': return { action: { kind: 'prompt' }, run: !k.repeat, swallow: false };
    case 's': return { action: { kind: 'share' }, run: !k.repeat, swallow: false };
    case 'b': return { action: { kind: 'ban' }, run: !k.repeat, swallow: false };
    default: return null;
  }
}
