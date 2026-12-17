// Each world is a tiny stage painted at 192 x 72. Keep the terrain on a separate canvas.
// The animated cast can move in front of it without rebuilding all the individual bricks.
import { rngFromString } from '../core/rng.ts';
import { paint } from './pixels.ts';
import { places } from './places.ts';

type Stage = [string, string, string, string, string, string, string];
// Sky, horizon, distance, shadow, trim, landscape and foreground prop.
const stages: Record<string, Stage> = {
  night_bakery: ['271c4f','e58475','95527d','452345','ffbb56','town','oven'],
  sunken_liner: ['127895','072651','105276','0b2346','4be5c2','reef','wreck'],
  snow_globe: ['5066b5','ffd2dd','8a93de','2b3c70','ddfff9','peaks','fir'],
  laundromat: ['30235b','d07eac','72498f','36214e','76ffdf','city','washer'],
  orbital_junkyard: ['130e3b','644088','46336e','201835','f38f54','space','antenna'],
  ant_picnic: ['319fbb','fff690','66b96b','224a53','c7f068','hills','flower'],
  volcano_spa: ['361647','ff7145','c73948','451935','ffca45','peaks','lava'],
  worst_wedding: ['c071bf','fff1be','f99f9f','6d386a','fff4ea','hills','blossom'],
  moth_dream: ['1d123e','7b4886','562661','23163f','ffd774','hills','lamp'],
  library: ['35142f','b65f43','783044','331a3a','f6b85d','stacks','books'],
  lily_pond: ['715095','ffba6f','cf6689','313650','75e781','water','reeds'],
  neon_noodle: ['211349','fb4081','822977','261542','23eaff','city','sign'],
  last_castle: ['343476','ffa076','8e5381','312449','ffbd7d','peaks','tower'],
  desert_caravan: ['e96055','fede7e','db784b','732d46','ffca61','dunes','cactus'],
  petri_dish: ['0b326a','27b9b1','12677c','10325b','e8fb81','reef','cell'],
  arctic_station: ['125684','8ff7ff','4a92bd','1e3455','e5fbff','peaks','antenna'],
  toy_box: ['332263','df96bb','674d96','301e50','ffbd50','town','blocks'],
  underworld_ferry: ['151431','449180','295266','16132e','a8ffcb','water','lamp'],
  closing_time: ['186ba7','ffcea3','a1678b','38285a','ffca38','stacks','shelves'],
  sky_pastures: ['456ade','ffdbf5','aba5ed','52418c','adfa82','clouds','isle'],
  beehive: ['ec7d4d','ffec94','eaa33a','783241','ffcf36','hills','honey'],
  mars_greenhouse: ['7d3173','ffb070','db5a49','572342','9aee75','dunes','dome'],
  arcade_cabinet: ['17082c','8730bb','612c98','211339','49fff3','city','sign'],
  jungle_temple: ['0e5465','f5dd7e','458a5c','143d49','abdf57','hills','ruins'],
  tea_garden: ['9a7abd','ffd9ab','d98593','432c53','ffb9cf','peaks','gate'],
  divine_post: ['4285bd','ffe6ba','ce9faf','554482','ffdf65','clouds','pillar'],
  bathtub_seas: ['2c9ed3','ffefc2','54cabd','19538a','ffdc55','water','foam'],
  mushroom_hollow: ['211344','9345ad','71338b','261442','67efcf','hills','caps'],
  robot_factory: ['152447','ed784e','754262','252043','ffb934','city','crane'],
  four_fifty_nine: ['393571','fc9373','935186','2a1e44','ffbc45','city','desk'],
  rainy_rooftops: ['232055','cf6795','584281','19193a','86eafa','city','antenna'],
  museum_night: ['130f33','427197','2e436e','1e193c','76e4d2','town','pillar'],
};

export const WIDTH = 192, HEIGHT = 72;
export function scenery(id: string, seed: string) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  const random = rngFromString(seed);
  const rand = (n: number) => Math.floor(random() * n);
  const [a,b,c,d,e,land,prop] = stages[id] ?? stages.sky_pastures;
  const [sky, light, far, dark, trim] = [a,b,c,d,e].map(v => '#' + v);
  const box = (x: number,y: number,w: number,h: number,color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const oval = (x: number,y: number,w: number,h: number,color: string) => {
    for (let j = -h; j <= h; j++) {
      const dx = Math.round(Math.sqrt(1 - (j / (h + .3)) ** 2) * w);
      box(x-dx,y+j,2*dx+1,1,color);
    }
  };
  const gradient = g.createLinearGradient(0,0,0,51);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(1, light);
  g.fillStyle = gradient;
  g.fillRect(0,0,WIDTH,HEIGHT);
  for (let i=0;i<75;i++) box(rand(192),rand(44),1,1,'#fffada88');
  const sunX = 108 + rand(34);
  if (land !== 'reef') {
    const radius = land === 'space' ? 22 : 11;
    oval(sunX,22,radius+4,radius+4,'#ffecaa22');
    oval(sunX,22,radius,radius,'#fff4c2');
    oval(sunX,24,radius-1,radius-2,land === 'space' ? '#e96878' : '#ffda80');
    if (land === 'space') {
      for (let i=-32;i<33;i++) box(sunX+i,24-i/4,1,2,'#ffc586');
      oval(49,16,5,5,'#81edf3');
    }
    for (let i=0;i<28;i++) box(rand(192),rand(33)+7,rand(32)+3,1+rand(2),'#ffd7bc36');
  }
  if (land === 'clouds') {
    for (let i=0;i<40;i++) oval(rand(192),34+rand(20),13,10,'#fff0ecaa');
  } else if (land === 'city' || land === 'town' || land === 'stacks') {
    for (let layer=0;layer<2;layer++) {
      for (let x=-3;x<192;) {
        const w = 7+rand(13);
        const y = 44-rand(layer ? 17 : 30);
        const wall = layer ? dark : far;
        box(x,y,w,60-y,wall);
        if (land === 'town') {
          for (let j=0;j<w/2;j++) box(x+j,y-j,w-2*j,1,wall);
        } else {
          box(x+2,y-2,w-5,2,wall);
          if (!rand(3)) { box(x+3,y-9,1,8,wall); box(x+3,y-9,1,1,trim); }
        }
        box(x,y,1,60-y,light+'88');
        for (let u=x+2;u<x+w-2;u+=4) for (let v=y+3;v<55;v+=5) {
          if (rand(3)) box(u,v,2,3,(rand(3) ? trim : light) + (layer ? '88' : '66'));
        }
        x+=w+1;
      }
    }
  } else if (land !== 'space') {
    for (let layer=0;layer<2;layer++) {
      const phase = rand(100);
      for (let x=0;x<192;x++) {
        const peaks = land === 'peaks';
        const wave = peaks ? Math.abs((x+phase)%42-21) : Math.sin((x + phase) / 18)*6;
        const y = Math.floor((peaks ? 17 : 35) + layer*11 + wave + random() * (land === 'dunes' ? .6 : 3));
        box(x,y,1,60-y,layer ? dark : far);
        if (peaks && wave < 6 + rand(3)) box(x,y,1,Math.floor(8-wave)+rand(3),prop === 'lava' ? trim : '#fff3f4');
      }
    }
    if (land === 'water') {
      box(0,41,192,22,far);
      for (let i=0;i<100;i++) box(rand(192),41+rand(17),rand(8)+1,1,light+'99');
    }
  }
  // Strong side silhouettes leave a bright stage for the character and the action.
  for (const [x,h] of [[7,41],[29,23],[165,28],[186,43]] as const) {
    const y = 60-h;
    const post = () => { box(x-2,y,5,h,dark); box(x+1,y,1,h,far); };
    switch (prop) {
      case 'fir': case 'cactus': case 'reeds': case 'flower': case 'blossom': case 'caps': case 'honey':
        post();
        if (prop === 'fir') {
          for (let k=0;k<3;k++) for (let j=0;j<12;j++) {
            const w = Math.floor(j/1.6)+k;
            box(x-w,y+k*7+j,2*w+1,1,j<4 ? trim : dark);
          }
        } else if (prop === 'cactus' || prop === 'reeds') {
          for (const side of [-1,1]) {
            box(x+side*7-1,y+5+side*4,3,h/2|0,dark);
            box(x+(side<0?-7:0),y+5+side*4+(h/2|0),8,2,dark);
          }
        } else {
          const color = prop === 'caps' ? '#f54a91' : trim;
          oval(x,y+5,11,7,dark); oval(x,y+3,10,6,color); oval(x-4,y,3,2,'#fff3cb');
          oval(x+5,y+4,2,2,light);
          if (prop === 'caps') box(x-8,y+8,17,2,trim);
        }
        break;
      case 'tower': case 'ruins': case 'pillar': case 'gate':
        box(x-5,y,11,h,dark); box(x-3,y,2,h,far);
        box(x-8,y,17,5,dark); box(x-8,y,17,1,trim);
        if (prop === 'tower') for (let i=-7;i<8;i+=6) box(x+i,y-3,3,4,dark);
        if (prop === 'gate') box(x-16,y-2,32,3,'#da425a');
        for (let j=9;j<h;j+=11) box(x+1,y+j,2,5,trim);
        break;
      case 'oven': case 'washer': case 'desk': case 'shelves': case 'books':
        box(x-11,y,22,h,dark); box(x-10,y,20,2,trim);
        for (let j=y+5;j<58;j+=11) {
          if (prop === 'books' || prop === 'shelves') {
            for (let u=x-9;u<x+9;u+=3) box(u,j+rand(3),2,7,[light,trim,far][rand(3)]);
            box(x-10,j+7,20,2,far);
          } else if (prop === 'desk') {
            box(x-8,j,16,8,far); box(x-7,j+1,14,6,trim);
          } else {
            oval(x,j+2,6,5,far); oval(x,j+2,4,4,trim); oval(x,j+3,3,2,sky);
          }
        }
        break;
      case 'cell': case 'foam': case 'wreck': case 'dome':
        for (let j=0;j<6;j++) {
          const r = 3+rand(8);
          const u = x+rand(15)-7, v = y+rand(h);
          oval(u,v,r,r,trim); oval(u,v+1,r-1,r-1,far); box(u-2,v-r+2,3,1,'#ffffff');
        }
        break;
      case 'lamp': case 'sign': case 'crane': case 'antenna':
        post();
        box(x-8,y,17,2,dark);
        if (prop === 'sign' || prop === 'lamp') {
          box(x-7,y+2,15,16,dark); box(x-6,y+3,13,14,trim);
          box(x-5,y+4,11,12,dark);
          box(x-3,y+7,7,2,trim); box(x-1,y+6,2,8,trim); box(x-3,y+11,7,1,trim);
        } else {
          box(x,y-8,1,8,dark); box(x,y-9,1,1,'#ff3e73');
          for (let j=4;j<h;j+=6) box(x-4,y+j,9,1,far);
        }
        break;
      default:
        for (let j=0;j<h;j+=9) {
          box(x-8,56-j,18,9,dark); box(x-7,56-j,16,2,trim);
          box(x-4,59-j,10,3,far);
        }
    }
  }
  box(0,59,192,13,dark);
  box(0,59,192,3,trim);
  box(0,62,192,2,far);
  for (let x=0;x<192;x+=8) {
    box(x,59,1,3,dark+'66'); box(x+1,59,5,1,'#fffbdc99');
    box(x,64,rand(6),rand(4),far);
    box(x+rand(6),68+rand(4),3,1,far);
  }
  // A world emblem hung from the scenery.
  if (places[id] && ['blocks','wreck','honey','isle','desk','gate','sign','books','shelves','dome'].includes(prop)) {
    paint(g,places[id],13,36);
  }
  return { canvas, land, trim };
}
