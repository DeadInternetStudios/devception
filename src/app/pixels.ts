// One pixel grid for the reels, operator and pocket illustrations. A dot leaves the paper showing.
export const inks: Record<string, string> = {
  K: '#20152e', W: '#fffceb', Y: '#ffdb42', O: '#f48828', R: '#f44054', P: '#ff80bd', V: '#9961e8',
  B: '#4381ef', C: '#56e9ff', G: '#52ce69', L: '#c7f34c', S: '#b5b2ce', D: '#575074', T: '#f9bb82', H: '#995037',
};

export function paint(g: CanvasRenderingContext2D, art: string, left = 0, top = 0, palette = inks): void {
  art.split('/').forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue;
      g.fillStyle = palette[row[x]];
      g.fillRect(left + x, top + y, 1, 1);
    }
  });
}

const stick = [
  '........KKKKK', '.......KWWPPPK', '......KWPRRRROK', '......KWPRRRRHK', '......KPRRRRRHK',
  '......KRRRRRHHK', '.......KRHHHHK', '........KKKKK....Y', '.........KSK....YYY', '.....KK..KSK.....Y',
  '....KCCK.KSK', '...KKBBKKKDKKKKKKK', '..KVVKKVVKKKVVVVVVK', '.KVVVVVVVVVVVVVVVVVK',
  'KWWWWWWWWWWWWWWWWWWWK', 'KSSSSSSSSSSSSSSSSSSSK', 'KDDKKKKKKKKKKKKKKDDDK', 'KDDKLLKKYYKKPPKKKDDDK',
  'KDDKKKKKKKKKKKKKKDDDK', '.KKKKKKKKKKKKKKKKKKK',
].join('/');

const bot = [
  '..........LLL', '..........LWL', '...........G', '...........L',
  '.....LLLLLLLLLLLLL', '....LWWWWLLLLLLLLLL', '...LWWLLLLLLLLLLLLLG', '...LLLKKKKKKKKKKKLLG',
  '.GGLlK...........KLGGG', '.LLLlK..CC...CC..KLGLL', '.WLLlK..WC...WC..KLGLW', '.LLLlK..CC...CC..KLGLL',
  '.GGLlK...........KLGGG', '...LLLKKKKKKKKKKKLLG', '...GLLLLLLLGGGGLLLLG', '....GGLLLLLLLLLLGGG',
  '......GGGGGGGGGGG', '......LLG.....LLG', '.....LLLG.....LLLG',
].join('/').replaceAll('l','L');

export function signage(): void {
  paint(document.querySelector<HTMLCanvasElement>('#logo')!.getContext('2d')!, stick, 2, 2);
  const g = document.querySelector<HTMLCanvasElement>('#face')!.getContext('2d')!;
  const button = document.getElementById('operator')!;
  const draw = (blink = false) => {
    g.clearRect(0, 0, 24, 20);
    const spinning = button.closest('.is-spinning');
    paint(g, bot, 1, 0, spinning ? { ...inks, L: inks.Y, G: inks.O, C: inks.P } : inks);
    if (blink || spinning) {
      g.clearRect(8, 9, 9, 3);
      paint(g, spinning ? 'P.P..P.P/.P....P./P.P..P.P' : '......../CC...CC', 9, 9);
    }
  };
  draw();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const blink = () => {
    if (motion.matches || document.hidden) return;
    draw(true);
    window.setTimeout(() => draw(), 155);
  };
  window.setInterval(blink, 4200);
  button.addEventListener('click', blink);
  new MutationObserver(() => draw()).observe(button.closest('.cabinet')!, { attributes: true, attributeFilter: ['class'] });
}
