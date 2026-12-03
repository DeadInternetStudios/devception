// Modules the build makes up. See vite.config.ts.
declare module 'virtual:market' {
  import type { Market } from './reality/render.ts';
  const market: Market;
  export default market;
}
