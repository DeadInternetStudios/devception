import { inks, paint } from './pixels.ts';
import { places } from './places.ts';
import { oddities } from './oddities.ts';
import type { ReelCard } from './reels.ts';
import { artOf } from '../core/art.ts';
import { xmur3 } from '../core/rng.ts';

const deck: Record<string, string> = { ...places, ...oddities };
const labels: Record<string,string> = {
  horror: 'health_ammo', cozy: 'toy_box', fantasy: 'last_castle', western: 'desert_caravan', apocalypse: 'hot_potato',
  cyberpunk: 'neon_noodle', noir: 'sneak', absurd: 'fail_funny', space: 'orbit', ocean: 'flood', mystery: 'hidden_rule',
  folklore: 'mushroom_hollow', surreal: 'see_once', war: 'defend', pirate: 'underworld_ferry', heist: 'bank_it',
  idler: 'time_is_money', shop: 'closing_time', bullet: 'speed_power', deck: 'loaded_dice', action: 'slice',
  survival: 'dig', colony: 'ant_picnic', city: 'rainy_rooftops', factory: 'robot_factory', farming: 'mars_greenhouse',
  cooking: 'cook', life: 'lovestruck', boomer: 'shoot', souls: 'parry', metroidvania: 'grapple', collector: 'one_hit',
  tactics: 'defend', novel: 'library', td: 'last_castle', precision: 'jump', platformer: 'dash', puzzle: 'stack',
  racing: 'steer', pointclick: 'mouse_only', rhythm: 'on_beat', twinstick: 'shoot', walking: 'restless', any: 'swap',
};

const handheld = [
  '...KKKKKKKKKK','..KWWWWWWWWWK','..KWSSSSSSSSDK','..KWKKKKKKKKDK','..KWKLLLLLLKDK','..KWKLLGLLLKDK',
  '..KWKLGGGLGKDK','..KWKGGGGGGKDK','..KWKKKKKKKKDK','..KWSSSSSSSSDK','..KWSKSSSSPRDK','..KWKKKSSRSDK',
  '..KWSKSSSSSDK','..KWSSSSDDDK','..KDDDDDDDK','...KKKKKKK',
].join('/');
const monitor = [
  '....K......K','.....K....K','......KKKK','.KKKKKKKKKKKKKK','KWSSSSSSSSSSSSDK','KSKKKKKKKKKKDSDK',
  'KSKBBBBBBBBKDKDK','KSKBCCCCCCBKDSDK','KSKBCWWCCCBKDKDK','KSKBCCCCCCBKDSDK','KSKBBBBBBBBKDDDK',
  'KSKKKKKKKKKKDGDK','KDDDDDDDDDDDDDDK','.KKKKKKKKKKKKKK','..KDK......KDK','..KKK......KKK',
].join('/');
const palette = [
  '.....KKKKKK','...KKWWWWTTKK','..KWRRWWGGTTTK','.KWRRRWTGGGTBTK','.KWWTWWTTTTTBBK','KWYYWTTTTTTTBBTK',
  'KWYYWTTTTTTTTTTK','KWWTTTTKKTTVVVHK','KWTTTTK..KTVVVHK','KWPPPTK..KTTTHK','KTPPPTTKKTTTHHK',
  '.KTTTTTTTTTHHK','.KHTTTTHHHHKK','..KHHHHKKKK','...KKKK',
].join('/');

const seen = new Map<string, HTMLCanvasElement>();
export function symbol(card: ReelCard): HTMLCanvasElement {
  const slot = 'slot' in card ? card.slot : 'idea';
  const key = slot + ':' + card.id;
  const prior = seen.get(key);
  if (prior) return prior;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const g = canvas.getContext('2d')!;
  if (slot === 'art') {
    const group = artOf(card.id as Parameters<typeof artOf>[0]).group;
    const art = group === 'Pixel art' ? handheld : group === 'Retro screens' ? monitor
      : group === 'Handmade and toys' ? deck.stack : group === '3D looks' ? deck.push : group === 'Drawn and printed' ? deck.draw : palette;
    const colors = ['P','B','V','Y','G','C','R'];
    const seed = xmur3(card.id)();
    paint(g, art, 0, 0, { ...inks, S: inks[colors[seed % 7]], T: inks[colors[(seed + 2) % 7]] });
  } else paint(g, deck[slot === 'idea' ? card.id : labels[card.id]] ?? palette);
  seen.set(key, canvas);
  return canvas;
}

export function tileImage(card: ReelCard): HTMLCanvasElement {
  const image = document.createElement('canvas');
  image.width = image.height = 16;
  image.getContext('2d')!.drawImage(symbol(card),0,0);
  return image;
}
