// A just-big-enough DOM for the one thing the tests render: element trees as a browser would hold them, so a test can walk
// what the page would show. No layout, no events, no styles. It exists so a view function can run in Node.

export class FakeText {
  readonly data: string;
  constructor(data: string) { this.data = data; }
  get textContent(): string { return this.data; }
}

export class FakeComment {
  readonly data: string;
  constructor(data: string) { this.data = data; }
  get textContent(): string { return ''; }
}

type Kid = FakeEl | FakeText | FakeComment;

export class FakeEl {
  readonly tag: string;
  children: Kid[] = [];
  readonly attrs = new Map<string, string>();
  className = '';
  readonly dataset: Record<string, string> = {};
  readonly styleProps = new Map<string, string>();
  readonly style = {
    setProperty: (k: string, v: string): void => { this.styleProps.set(k, v); },
    removeProperty: (k: string): void => { this.styleProps.delete(k); },
  };

  readonly classList = {
    add: (c: string): void => { if (!this.has(c)) this.className = `${this.className} ${c}`.trim(); },
    remove: (c: string): void => { this.className = this.className.split(/\s+/).filter((x) => x && x !== c).join(' '); },
  };
  /** Layout does not exist here; reading it only has to work. */
  readonly offsetWidth = 0;
  /** Height on purpose: a test can say what it wants the recorded height to be, and nothing lays out. */
  height: number | null = null;
  getBoundingClientRect(): { top: number; left: number; right: number; bottom: number; width: number; height: number } {
    const h = this.height ?? 0;
    return { top: 0, left: 0, right: 0, bottom: h, width: 0, height: h };
  }

  constructor(tag: string) { this.tag = tag; }

  setAttribute(k: string, v: string): void { this.attrs.set(k, v); }
  getAttribute(k: string): string | null { return this.attrs.get(k) ?? null; }
  addEventListener(): void {}
  get open(): boolean { return this.attrs.has('open'); }
  has(cls: string): boolean { return this.className.split(/\s+/).includes(cls); }
  append(...kids: (Kid | string)[]): void { for (const k of kids) this.children.push(typeof k === 'string' ? new FakeText(k) : k); }
  replaceChildren(...kids: (Kid | string)[]): void { this.children = []; this.append(...kids); }
  get textContent(): string { return this.children.map((k) => k.textContent).join(''); }
  get elements(): FakeEl[] { return this.children.filter((k): k is FakeEl => k instanceof FakeEl); }

  /** Every descendant element, in document order. */
  *walk(): Generator<FakeEl> {
    for (const k of this.elements) { yield k; yield* k.walk(); }
  }

  /** `tag`, `.class` or `tag.class`: the only selectors the pitch uses. */
  querySelector(sel: string): FakeEl | null {
    const [tag, cls] = sel.split('.');
    for (const n of this.walk()) if ((!tag || n.tag === tag) && (!cls || n.has(cls))) return n;
    return null;
  }
  querySelectorAll(sel: string): FakeEl[] {
    const [tag, cls] = sel.split('.');
    return [...this.walk()].filter((n) => (!tag || n.tag === tag) && (!cls || n.has(cls)));
  }
}

/** Put a fake `document` in place for the code under test. Returns the function that takes it away. */
export function installFakeDocument(): () => void {
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = { createElement: (tag: string) => new FakeEl(tag), createComment: (text: string) => new FakeComment(text) };
  return () => { if (before === undefined) delete g.document; else g.document = before; };
}
