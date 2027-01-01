// Tiny boundary between the rules and the cabinet. No game needs the DOM, a network or a global clock.
export interface Button {
  id: string;
  label: string;
  hint?: string;
  keys?: string[];
  tone?: 'go' | 'selected' | 'warn' | 'muted';
  pressed?: boolean;
  disabled?: boolean;
  hold?: boolean;
}

export interface Frame {
  hud: string[];
  status: string;
  rows: Button[][];
  state?: 'won' | 'lost';
  /** Useful equivalent of a board position, when its full state is not in the buttons. */
  description?: string;
}

export interface Screen {
  box(x: number, y: number, width: number, height: number, color: string): void;
  line(x: number, y: number, toX: number, toY: number, color: string, size?: number): void;
  disk(x: number, y: number, radius: number, color: string): void;
  ring(x: number, y: number, radius: number, color: string, size?: number): void;
  text(message: string, x: number, y: number, color?: string, size?: number, align?: CanvasTextAlign): void;
  sprite(x: number, y: number, rows: string[], colors: Record<string, string>, scale?: number): void;
  sky(top: string, bottom: string): void;
  stars(count: number, height?: number, color?: string): void;
}

export interface Cartridge {
  help: string;
  view(): Frame;
  draw(screen: Screen): void;
  act(id: string): void;
  /** Optional direct board input. The returned action must have an equivalent enabled button. */
  hit?(x: number, y: number): string | undefined;
  release?(id: string): void;
  /** Time moves only while running, in seconds, in identical steps on every device. */
  running?(): boolean;
  step?(dt: number): void;
}
export type Factory = (variant?: boolean) => Cartridge;
