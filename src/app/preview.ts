import type { Idea } from '../core/types.ts';
import { el, reducedMotion } from './dom.ts';
import { paint, inks } from './pixels.ts';
import { giant } from './giants.ts';
import { scenery, WIDTH, HEIGHT } from './scenery.ts';
import { places } from './places.ts';
import { oddities } from './oddities.ts';
import { rngFromString } from '../core/rng.ts';

const helmet = [
  '.....KKKKKKK','...KKWWWWWWWKK','..KWWWWWSSSSSSK','..KWSSKKKKKKKKK','..KWKKCCCCCCCCBK',
  '..KWSKCWCCBBBBBK','..KWSKCBBBBBBBDK','..KWKKBDDDDDDDK','...KSSKKKKKKKK','....KKRRRRRRK',
  '..KKKRROOOOKK','.KWSKKWWWSKWSK','.KSDKKSGSSKSSK','..KKKWWSSSSKK','....KKKKKKKK',
].join('/');
const runner = [
  '......KKKKK','....KKYYYYYKK','...KYWYYYYYYOK','..KYWWWYYYYYYOK','..KYYYYYKKKKKKKK',
  '..KOOOKKTTTTTTK','..KKKKTTTKTTKTK','...KHTTTTKTTKTK','...KHHPTTTTTTTK','....KKKKKKKKKK',
  '..KKKRRRRRRRK','.KRKKKYOOYOKK','..KKTYWWYYWKTK','...KKKOOOOOKK','.....KKKKKKK',
].join('/');
const ghost = [
  '....KKKKKK','..KKWWWWWWKK','.KWWWWWWWWWCK','.KWWWWWWWWCCK','KWWWWWWWWWWCCK','KWWWKKWWWKKWCK',
  'KWWWKBWWWKBWCK','KWWWWWWWWWWCCK','KWWPPWWKWWPCCK','KWWWWWCCWWCCCK','KWWCCCCCCCCCBK',
  'KCCCKCCCKCCKBK','KCBK.KBK.KK.KK','.KK...K',
].join('/');
const bat = [
  '.K............K','KPK..K....K..KPK','KPPKKVKKKKVKKPPK','KPVVKVVVVVVKVVPK','KPVKVYKVVKYVKVPK',
  'KVVKVYKVVKYVKVVK','KKKKVVVVVVVVKKKK','...KKVWKKWVK','.....KKVVKK','.......KK',
].join('/');
const slug = [
  '..K......K','.KPK....KPK','..KKKKKKKK','..KRPPPPPRK','.KRPRRRRRRRK','KRPKRRKRRRRRKK',
  'KRRKRRKRRRRRRRK','KRRRRRRROOOOOOK','.KYYYYYYYYYYYK','..KKKKKKKKKKK',
].join('/');
const drone = [
  '......R','......K','...KKKKKKK','..KWWSSSSSK','.KWKKKKKKKSK','KDSKRRRRRKSDK','KDSKPPWRRKSDK',
  '.KSKKKKKKKSK','..KDDDDDDDK','...KKKKKKK','....O.Y.O','....Y...Y',
].join('/');
const yeti = [
  '.....K...K','..KKKCKKKCKKK','..KWWWWWWWWWK','.KWWWKWWWKWWWK','.KWWKKKKKKKWWK',
  'KWWKRYKKKRYKWWK','KWWKSSSKSSSKWWK','KWCWKSSSSSKWCCK','KWCCWKKKKKWWCCK',
  'KWCWWWWWWWWWCCK','KCCWWCWWWWCWCCK','.KKWWWWWWWWKKK','..KCCCCCCCCCK','..KCCCKKKCCCK','..KKKK...KKKK',
].join('/');
const shark = [
  '........K','.......KSK','......KSBK','...KKKSSSBKK...K','..KSSSSSSSSSK.KBK',
  '.KSSKSSSSSBBBKBK','KCCCKCCBBBBBBBK','KWWWWWWWWWSBK.KBK','.KKRWRWRWKKK...K',
  '...KWRWRWK','....KKKKK',
].join('/');
const gull = [
  '........K','.......KWK','..KKKK.KWWK','.KWWWKKWWSK','KWKWWKWWSK...KK',
  'KWWWWWWWKKKKKWK','OOOOWWWWWWWWKK','..KWWWWSSSSK','...KKKWWWKK','......KKK',
].join('/');
const snowman = [
  '....KKKKK','....KDDDK','...KKKKKKK','...KWWWWCK','..KWKWWKWCK','OOOOWWWWWCK',
  '...KWWWWCK','..KRRRRRRRK','..KWWWWWWCK','H.KWWKWWWWKH','.KWWWWWWWWCK',
  '.KWWWKWWWWCK','.KWWWWWWWCCK','..KCCCCCCCK','...KKKKKKK',
].join('/');
const skeleton = [
  '...KKKKKK','..KWWWWWWK','.KWWWWWWWK','.KKKWWKKWK','.KKKWWKKWK','..KWKWWWK',
  '...KWKWK','....KKK','..KKWWKK','..KSKKKSK','..KWKWKWK','....KSK','...KSKSK','...KWKWK','..KKKKKK',
].join('/');
const bee = [
  '.....KK..KK','....KCCKKCCK','....KWCCWCWK','..K..KKKKKK','...KKYYYYKKK',
  '..KYKKYKKYYKK','.KYRKYYKKYYKOKK','.KYYYKKYYKKOKK','..KKOOOOOOKK','....KKKKKK',
].join('/');
const foes: Record<string, string> = {
  arctic_station: yeti, snow_globe: snowman, bathtub_seas: shark, sunken_liner: shark,
  rainy_rooftops: gull, worst_wedding: gull, sky_pastures: gull, lily_pond: gull, museum_night: skeleton,
  underworld_ferry: ghost, laundromat: ghost, volcano_spa: ghost, tea_garden: ghost, beehive: bee,
  mushroom_hollow: slug, ant_picnic: slug, petri_dish: slug, desert_caravan: slug,
  library: places.jungle_temple, jungle_temple: places.jungle_temple, toy_box: drone, robot_factory: drone,
  four_fifty_nine: drone, neon_noodle: drone, orbital_junkyard: drone, closing_time: drone,
  last_castle: oddities.boss_only, divine_post: oddities.boss_only, arcade_cabinet: oddities.rule_shift,
  mars_greenhouse: oddities.waves, night_bakery: oddities.chaser,
};
const walking = new Set([yeti, snowman, skeleton, slug, places.jungle_temple, oddities.chaser, oddities.boss_only]);
const crate = [
  'KKKKKKKKKKKK','KYYYYYYYYYOK','KYHHHHHHHHOK','KYOHHHHHOOOK','KYOOHHHOOHOK','KYHOOHOOHHOK',
  'KYHHOOOHHHOK','KYHOOHOOHHOK','KYOOHHHOOHOK','KYHHHHHHHHOK','KOOOOOOOOOOK','KKKKKKKKKKKK',
].join('/');
const snowball = '..KKKKK../.KWWWWCK./KWWSWWWCK/KWWWWWWCK/KWWWWWCCK/KWWWWCCCK/.KCCCCCK./..KKKKK..';
const heart = '.KK.KK./KRPKRRKK/KWRRRRRK/KRRRRROK/.KRRROK/..KROK/...KK';
const gem = '..KK../.KYOK./KYWWOK/KYYWOK/KOYYOK/.KROK./..KK..';
const cast: Record<string,string> = {
  ant_picnic: 'ant_picnic', library: 'ghost', beehive: 'beehive', rainy_rooftops: 'rainy_rooftops',
  bathtub_seas: 'bathtub_seas', closing_time: 'closing_time', moth_dream: 'moth_dream', robot_factory: 'robot_factory',
  lily_pond: 'lily_pond', arcade_cabinet: 'ghost', petri_dish: 'ghost',
};
const hats: Record<string,string> = {
  night_bakery:'W', neon_noodle:'W', last_castle:'W', jungle_temple:'O', desert_caravan:'T', mushroom_hollow:'R',
  four_fifty_nine:'S', tea_garden:'R', sky_pastures:'C', worst_wedding:'P', divine_post:'B', museum_night:'B',
};

export function scene(idea: Idea, seed: string) {
  const { world: { id }, verb, twist, pressure } = idea;
  const { canvas: ground, trim, land } = scenery(id, seed);
  const rand = rngFromString('motes:' + seed);
  const motes = Array.from({length: 26}, () => [rand()*192,rand()*60,rand()*8+4]);
  const actor = verb.id === 'steer' ? places.steer : cast[id] === 'ghost' ? ghost : places[cast[id]] ?? (hats[id] ? runner : helmet);
  const airborne = ['glide','grapple','orbit'].includes(verb.id) || land === 'reef' || land === 'space' || ['beehive','moth_dream','rainy_rooftops'].includes(id);
  const foe = foes[id] ?? bat;
  const foot = walking.has(foe) ? 59 - foe.split('/').length : null;
  const tint = { ...inks, Y: inks[hats[id]] ?? inks.Y, R: ['arctic_station','orbital_junkyard'].includes(id) ? inks.O : inks.R };
  const rain = id === 'rainy_rooftops' || pressure.id === 'storm';
  const snow = ['snow_globe','arctic_station'].includes(id);
  const ghosted = ['echo','copycats','two_heroes','mirror_twin'].includes(twist.id);
  const block = ['arctic_station','snow_globe'].includes(id) ? snowball
    : ['library','neon_noodle','tea_garden','mushroom_hollow','beehive'].includes(id) ? places[id] : crate;
  const blockSize = block.split('/').length;
  const canvas = el('canvas', { width: WIDTH, height: HEIGHT, 'aria-hidden': 'true' });
  const g = canvas.getContext('2d')!;
  const boss = idea.spice?.id === 'boss_only' ? giant(g, foe, verb.id) : null;
  const rect = (x:number,y:number,w:number,h:number,color:string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x),Math.round(y),w,h);
  };
  function line(x: number, y: number, u: number, v: number, color: string) {
    const n = Math.max(1, Math.abs(x-u), Math.abs(y-v));
    for (let i=0;i<=n;i++) rect(x+(u-x)*i/n,y+(v-y)*i/n,1,1,color);
  }
  function frame(t: number) {
    g.drawImage(ground,0,0);
    for (const [x,y,v] of motes) {
      const px = (x + t * (rain ? -12 : 3) + WIDTH*100) % WIDTH;
      const py = (y + t * v * (rain ? 5 : snow ? 1 : -.5) + 60000) % 60;
      rect(px,py,1,rain ? 4 : 1, rain || snow ? '#e2feffaf' : trim);
      if (land === 'reef') rect(px+1,py-1,2,1,'#a5eaff99');
    }
    const x = Math.round(54 + Math.sin(t*1.65) * (verb.id === 'dash' || verb.id === 'steer' ? 23 : 8));
    const jump = Math.max(0,Math.sin(t*3-1));
    const dy = airborne ? 9+Math.sin(t*3)*5 : ['jump','juggle','dash'].includes(verb.id) ? jump*16 : 0;
    const y = Math.round((verb.id === 'steer' ? 45 : 42) - dy + Math.sin(t*8)*.7);
    if (verb.id === 'grapple') line(x+8,y+5,84,0,inks.W);
    if (verb.id === 'steer' || verb.id === 'dash') {
      for (let j=0;j<4;j++) rect(x-4-(t*32+j*4)%18,y+7+j*2,4+j,1,inks.W);
    }
    if (verb.id === 'sneak' && !boss) {
      const beam = Math.round(94+Math.sin(t*2)*16);
      for (let j=-11;j<=11;j++) line(110,0,beam+j,58,'#fffaae12');
      rect(beam-11,59,23,1,inks.Y);
    }
    rect(x,59,17,2,'#170e37a6');
    if (ghosted) {
      g.globalAlpha = .5;
      paint(g,actor,x-16,y-3,tint);
      g.globalAlpha = 1;
    }
    if (actor === runner || actor === helmet) {
      const step = Math.round(Math.sin(t*10)*2);
      for (const leg of [-1,1]) {
        rect(x+5+leg*(3+step),y+14,4,3,inks.K);
        rect(x+6+leg*(3+step),y+15,3,1,inks.S);
      }
      paint(g, 'KKK..KKKK/RRRKKRRRK/KRRRRRKK/.KKKKK', x-5,y+9+Math.round(Math.sin(t*8)));
    }
    paint(g, actor,x,y,tint);
    const [fx, fy] = boss ? boss(t) : [Math.round(137+Math.sin(t*2)*9), foot ?? Math.round(31+Math.sin(t*3.3)*5)];
    if (!boss) {
      rect(fx,59,13,1,'#170e37a6');
      paint(g,foe,fx,fy);
    }
    if (!boss && foe === bat && Math.sin(t*11)>0) {
      paint(g,'K..K/KPKK/KVPK/.KVK/..KK',fx-1,fy-3);
      paint(g,'K..K/KKPK/KPVK/KVK./KK..',fx+13,fy-3);
    }
    const phase = t % 1;
    const wave = Math.sin(t*3);
    const bob = Math.round(wave*3);
    const prop = (name: string, u: number, v: number) => paint(g,places[name],Math.round(u),Math.round(v));
    switch (verb.id) {
      case 'stack': case 'balance': case 'sort':
        paint(g, block,90,59-blockSize);
        paint(g, block,90+Math.round(wave*5),Math.round(59-2*blockSize-15*(1-phase*phase)));
        if (verb.id === 'sort') prop('sort',107,43);
        break;
      case 'push': case 'deliver':
        paint(g,verb.id === 'deliver' ? places.deliver : block,x+16,verb.id === 'deliver' ? y-1 : 59-blockSize);
        break;
      case 'reel': case 'catch': {
        const hook = x+39+bob;
        line(x+12,y+7,x+32,y-15,inks.K);
        line(x+32,y-15,hook,42+bob,inks.W);
        prop(verb.id === 'reel' ? 'reel' : 'catch',hook-7,37+bob);
        break;
      }
      case 'grow': case 'dig':
        for (let i=0;i<3;i++) prop(verb.id,79+i*17,44+Math.sin(t*4+i)*3);
        break;
      case 'herd': case 'defend': case 'trade': case 'cook':
        prop(verb.id,88+bob,43);
        if (verb.id === 'herd') prop('herd',108+bob,42+jump*2);
        else paint(g,gem,93+bob,28+bob);
        break;
      case 'orbit': case 'juggle': case 'merge': case 'swap':
        for (let i=0;i<3;i++) {
          const r = t*3+i*2*Math.PI/3;
          const radius = verb.id === 'merge' ? (1+wave)*11 : 20;
          paint(g,gem,Math.round(91+Math.cos(r)*radius),Math.round(32+Math.sin(r)*12));
        }
        break;
      case 'shoot': case 'lob': case 'sling': case 'slice': case 'parry': case 'draw': {
        const p = t*1.35%1;
        const arc = verb.id === 'lob' || verb.id === 'sling' ? 19*Math.sin(p*Math.PI) : 0;
        const px = x+15+(fx-x-15)*p, py = y+9+(fy-y-4)*p-arc;
        prop(verb.id,x+12,y+1);
        rect(px-7,py,9,2,inks.O); rect(px-1,py-1,4,4,inks.Y); rect(px,py,3,2,inks.W);
        if (p>.87) paint(g,'.W./WWW/.W.',fx-1,fy-2);
        break;
      }
      case 'connect': case 'enclose':
        for (const [u,v] of [[85,45],[100,23],[117,42]]) {
          line(98,39,u,v,trim);
          paint(g,gem,u-3,v-3);
        }
        break;
      case 'possess':
        paint(g,ghost,Math.round(88+wave*21),22+bob);
        break;
      default:
        for (let i=0;i<3;i++) {
          const ax=80+i*14, ay=Math.round(32+Math.sin(t*3+i)*2-i*4);
          paint(g,gem,ax,ay);
          if (Math.sin(t*4+i)>.7) paint(g,'.W./WWW/.W.',ax+5,ay-3);
        }
    }
    if (pressure.id === 'flood') {
      const level = Math.floor(62 - 8*(1+Math.sin(t*.7)));
      rect(0,level,WIDTH,HEIGHT-level,'#29bded80');
      for (let i=0;i<WIDTH;i+=3) rect(i,level+Math.sin(t*4+i*.3),3,1,inks.C);
    }
    if (idea.spice?.id !== 'no_hud') {
      for (let i=0;i<(pressure.id === 'one_hit' ? 1 : 3);i++) paint(g,heart,5+i*10,5);
      if (oddities[twist.id]) {
        rect(169,3,20,20,'#140c2aba');
        paint(g,oddities[twist.id],171,5);
      }
    }
  }
  frame(0);
  return { canvas, frame };
}

let paused: boolean | undefined;
let dispose: (() => void) | undefined;

export function stopPreview(): void {
  dispose?.();
  dispose = undefined;
}

export function preview(host: HTMLElement, idea: Idea, code: string): void {
  stopPreview();
  const { canvas, frame } = scene(idea, code);
  const toggle = el('button', { type:'button', class:'pause' });
  host.replaceChildren(canvas, toggle);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, time = 0, last = 0, raf = 0;
  const loop = (now: number) => {
    if (now-last >= 1000/18) {
      time += Math.min(100, now-last)/1000;
      frame(time);
      last = now;
    }
    raf = requestAnimationFrame(loop);
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    const still = paused ?? reducedMotion();
    toggle.setAttribute('aria-label', still ? 'Play pixel scene' : 'Pause pixel scene');
    toggle.dataset.play = String(still);
    if (!still && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const observe = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  observe.observe(host);
  toggle.onclick = () => { paused = !(paused ?? reducedMotion()); sync(); };
  motion.onchange = () => { paused = undefined; sync(); };
  document.addEventListener('visibilitychange',sync);
  sync();
  dispose = () => {
    observe.disconnect();
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange',sync);
    motion.onchange = null;
  };
}
