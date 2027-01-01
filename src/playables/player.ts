import type { Button, Factory, Screen } from './model.ts';

// The screen is a 320 × 128 pixel surface. Round only when drawing, never in the simulation.
function screenFor(canvas: HTMLCanvasElement): Screen {
  const ctx = canvas.getContext('2d')!;
  canvas.width = 320;
  canvas.height = 128;
  ctx.imageSmoothingEnabled = false;
  const box: Screen['box'] = (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  };
  return {
    box,
    sky(top, bottom) {
      const fill = ctx.createLinearGradient(0, 0, 0, 128);
      fill.addColorStop(0, top);
      fill.addColorStop(1, bottom);
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 320, 128);
    },
    stars(count, height = 128, color = '#ffefc9') {
      for (let i = 1; i <= count; i++) {
        const x = (193 * i + (i * i * 7)) % 320;
        const y = (59 * i + 3 * i * i) % (height + 1);
        box(x, y, 1, 1, color);
        if (i % 11 === 0) { box(x - 1, y, 3, 1, color); box(x, y - 1, 1, 3, color); }
      }
    },
    disk(x, y, radius, color) {
      const r = Math.round(radius);
      for (let i = -r; i <= r; i++) {
        const w = Math.round(Math.sqrt(r * r - i * i));
        box(x - w, y + i, 2 * w + 1, 1, color);
      }
    },
    ring(x, y, radius, color, size = 1) {
      const count = Math.ceil(2 * Math.PI * radius);
      for (let i = 0; i < count; i++) {
        const a = i * 2 * Math.PI / count;
        box(x + radius * Math.cos(a), y + radius * Math.sin(a), size, size, color);
      }
    },
    line(x, y, toX, toY, color, size = 1) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y))));
      for (let i = 0; i <= steps; i++) {
        box(x + (toX - x) * i / steps, y + (toY - y) * i / steps, size, size, color);
      }
    },
    text(message, x, y, color = '#fff6db', size = 10, align = 'center') {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + size + 'px monospace';
      ctx.fillText(message, Math.round(x), Math.round(y));
    },
    sprite(x, y, rows, colors, scale = 1) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const color = colors[row[i]];
          if (color) box(x + i * scale, y + j * scale, scale, scale, color);
        }
      });
    },
  };
}

/** The same controls, input timing and reset are used in the cabinet and downloaded HTML. */
export function mountGame(root: HTMLElement, createGame: Factory, experiment: {
  label: string;
  active: boolean;
  change?: (value: boolean) => void;
}) {
  function node<K extends keyof HTMLElementTagNameMap>(tag: K, role: string, label = ''): HTMLElementTagNameMap[K] {
    const item = document.createElement(tag);
    item.className = 'playbox__' + role;
    item.textContent = label;
    return item;
  }
  // Keep the original and the alternative independent. Swapping rules in the
  // middle of a puzzle should never throw away the solution a player was trying.
  let alternate = experiment.active;
  let game = createGame(alternate);
  let parked: ReturnType<Factory> | undefined;
  let active = true;
  let paused = false;
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let lastLayout = '';
  let lastStats = '';
  const tick = 1 / 120;
  const held = new Map<string, string>();
  const life = new AbortController();
  const options = { signal: life.signal };
  const help = node('p', 'help', game.help);
  const stats = node('div', 'stats');
  const board = node('div', 'board');
  const canvas = node('canvas', 'screen');
  canvas.setAttribute('role', 'img');
  canvas.tabIndex = -1;
  const screen = screenFor(canvas);
  const status = node('p', 'status');
  status.setAttribute('role', 'status');
  const controls = node('div', 'controls');
  const restart = node('button', 'restart', 'Restart');
  const pause = node('button', 'pause', 'Pause');
  const rules = node('select', 'rules');
  rules.setAttribute('aria-label', 'Game rules');
  rules.title = 'Compare two versions. Each keeps its own progress.';
  rules.append(new Option('Original', 'original'), new Option(experiment.label, 'variant'));
  rules.value = alternate ? 'variant' : 'original';
  rules.addEventListener('change', () => select(rules.value === 'variant'));
  pause.type = restart.type = 'button';
  const actions = node('div', 'actions');
  const toolbar = node('div', 'bar');
  actions.append(rules, pause, restart);
  toolbar.append(stats, actions);
  board.append(canvas);
  root.classList.add('playbox');
  root.replaceChildren(help, toolbar, board, status, controls);
  if (game.hit) {
    canvas.style.cursor = 'pointer';
    canvas.addEventListener('click', (event) => {
      const bounds = canvas.getBoundingClientRect();
      const action = game.hit?.((event.clientX - bounds.left) * canvas.width / bounds.width,
        (event.clientY - bounds.top) * canvas.height / bounds.height);
      if (action && game.view().rows.flat().some((key) => key.id === action && !key.disabled)) press(action);
    });
  }

  function release(key: string): void {
    const id = held.get(key);
    if (!id) return;
    held.delete(key);
    if (![...held.values()].includes(id)) game.release?.(id);
  }

  function stop(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = elapsed = 0;
    for (const key of held.keys()) release(key);
  }

  function press(id: string, key?: string): void {
    if (paused || !active) return;
    if (key) held.set(key, id);
    game.act(id);
    render();
  }

  function makeButton(data: Button): HTMLButtonElement {
    const button = node('button', 'choice');
    button.type = 'button';
    button.dataset.id = data.id;
    button.dataset.tone = data.tone ?? '';
    button.disabled = !!data.disabled;
    if (data.keys) button.setAttribute('aria-keyshortcuts', data.keys.map((key) => key.replace(/^(Key|Digit)/, '')).join(' '));
    if (data.pressed !== undefined) button.setAttribute('aria-pressed', String(data.pressed));
    button.append(node('span', 'label', data.label));
    if (data.hint) button.append(node('small', 'hint', data.hint));
    if (data.hold) {
      button.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || !event.isPrimary || button.disabled) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        press(data.id, 'pointer:' + event.pointerId);
      });
      button.addEventListener('lostpointercapture', (event) => {
        release('pointer:' + event.pointerId);
        render();
      });
      // Screen readers activate a button without first sending pointer or key events.
      button.addEventListener('click', (event) => {
        if (event.detail !== 0 || held.size) return;
        const source = 'activate:' + data.id;
        const current = game;
        press(data.id, source);
        window.setTimeout(() => {
          if (current === game && held.has(source)) { release(source); render(); }
        }, 220);
      });
    } else button.addEventListener('click', () => press(data.id));
    return button;
  }

  function updateControls(rows: Button[][]): void {
    const layout = JSON.stringify(rows);
    if (layout === lastLayout) return;
    lastLayout = layout;
    const previous = document.activeElement;
    const id = previous instanceof HTMLElement && controls.contains(previous) ? previous.dataset.id : null;
    controls.replaceChildren(...rows.map((buttons) => {
      const row = node('div', 'row');
      row.append(...buttons.map(makeButton));
      return row;
    }));
    if (id) {
      const buttons = [...controls.querySelectorAll<HTMLButtonElement>('button:enabled')];
      // Some games briefly disable every action during flight. Space must never
      // restart a game just because its last action left the screen.
      (buttons.find((button) => button.dataset.id === id) ?? buttons[0] ?? (paused ? pause : canvas)).focus({ preventScroll: true });
    }
  }

  function render(): void {
    if (!active) return;
    const view = game.view();
    const running = !!game.running?.();
    const key = view.hud.join('|');
    if (lastStats !== key) {
      lastStats = key;
      stats.replaceChildren(...view.hud.map((label) => node('span', 'stat', label)));
    }
    if (pause.hidden !== (!running && !paused)) pause.hidden = !running && !paused;
    const pauseLabel = paused ? 'Resume' : 'Pause';
    if (pause.textContent !== pauseLabel) pause.textContent = pauseLabel;
    const state = paused ? 'paused' : view.state ?? 'play';
    if (root.dataset.state !== state) root.dataset.state = state;
    const message = paused ? 'Paused. Resume when you’re ready.' : view.status;
    if (message !== status.textContent) status.textContent = message;
    const description = view.description ?? game.help;
    if (canvas.getAttribute('aria-label') !== description) canvas.setAttribute('aria-label', description);
    game.draw(screen);
    if (paused) {
      screen.box(0, 0, 320, 128, '#100923c9');
      screen.text('PAUSED', 160, 64, '#ffefbf', 16);
    }
    updateControls(paused ? [] : view.rows);
    if (running && !paused && !frame) frame = requestAnimationFrame(loop);
    if (!running || paused) stop();
  }

  function loop(now: number): void {
    frame = 0;
    if (!active || paused) return;
    if (lastTime) elapsed += Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    while (elapsed >= tick && game.running?.()) {
      game.step?.(tick);
      elapsed -= tick;
    }
    render();
  }

  function suspend(): void {
    if (!active || !game.running?.() || paused) return;
    stop();
    paused = true;
    render();
  }

  function reset(): void {
    stop();
    game = createGame(alternate);
    paused = false;
    lastLayout = lastStats = '';
    render();
    canvas.focus({ preventScroll: true });
  }

  function select(value: boolean): void {
    if (value === alternate) return;
    stop();
    alternate = value;
    const previous = game;
    game = parked ?? createGame(alternate);
    parked = previous;
    rules.value = alternate ? 'variant' : 'original';
    help.textContent = game.help;
    paused = !!game.running?.();
    lastLayout = lastStats = '';
    render();
    if (active) canvas.focus({ preventScroll: true });
    experiment.change?.(alternate);
  }

  pause.addEventListener('click', () => {
    if (!paused) suspend();
    else { paused = false; render(); canvas.focus({ preventScroll: true }); }
  });
  restart.addEventListener('click', reset);
  window.addEventListener('blur', suspend, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); }, options);
  window.addEventListener('keydown', (event) => {
    if (!active || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.code === 'KeyP' && (game.running?.() || paused)) {
      event.preventDefault();
      if (!event.repeat) pause.click();
      return;
    }
    if (paused) return;
    const focused = target.closest('button, a, summary');
    const data = game.view().rows.flat().find((item) => !item.disabled && (item.keys?.includes(event.code)
      || (item.hold && event.code === 'Enter' && focused instanceof HTMLElement && focused.dataset.id === item.id)));
    if (!data) return;
    if (focused && (event.code === 'Space' || event.code === 'Enter') &&
        (!controls.contains(focused) || (focused as HTMLElement).dataset.id !== data.id)) return;
    event.preventDefault();
    if (!event.repeat) press(data.id, data.hold ? event.code : undefined);
  }, options);
  window.addEventListener('keyup', (event) => {
    if (!held.has(event.code)) return;
    release(event.code);
    render();
  }, options);
  render();
  return {
    select,
    show(visible: boolean) {
      if (!visible) { suspend(); stop(); }
      active = visible;
      if (active) render();
    },
    destroy() {
      active = false;
      stop();
      life.abort();
      root.replaceChildren();
    },
  };
}
