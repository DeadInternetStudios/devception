// Each entry is [what the player faces, how to set it up]. Keep this book out of the idle cabinet bundle.
import stack from '../../data/openings/stack.json' with { type: 'json' };
import sling from '../../data/openings/sling.json' with { type: 'json' };
import dash from '../../data/openings/dash.json' with { type: 'json' };
import jump from '../../data/openings/jump.json' with { type: 'json' };
import shoot from '../../data/openings/shoot.json' with { type: 'json' };
import grapple from '../../data/openings/grapple.json' with { type: 'json' };
import herd from '../../data/openings/herd.json' with { type: 'json' };
import draw from '../../data/openings/draw.json' with { type: 'json' };
import merge from '../../data/openings/merge.json' with { type: 'json' };
import dig from '../../data/openings/dig.json' with { type: 'json' };
import catching from '../../data/openings/catch.json' with { type: 'json' };
import parry from '../../data/openings/parry.json' with { type: 'json' };
import defend from '../../data/openings/defend.json' with { type: 'json' };
import steer from '../../data/openings/steer.json' with { type: 'json' };
import orbit from '../../data/openings/orbit.json' with { type: 'json' };
import swap from '../../data/openings/swap.json' with { type: 'json' };
import push from '../../data/openings/push.json' with { type: 'json' };
import enclose from '../../data/openings/enclose.json' with { type: 'json' };
import trade from '../../data/openings/trade.json' with { type: 'json' };
import cook from '../../data/openings/cook.json' with { type: 'json' };
import sort from '../../data/openings/sort.json' with { type: 'json' };
import grow from '../../data/openings/grow.json' with { type: 'json' };
import sneak from '../../data/openings/sneak.json' with { type: 'json' };
import lob from '../../data/openings/lob.json' with { type: 'json' };
import balance from '../../data/openings/balance.json' with { type: 'json' };
import connect from '../../data/openings/connect.json' with { type: 'json' };
import juggle from '../../data/openings/juggle.json' with { type: 'json' };
import slice from '../../data/openings/slice.json' with { type: 'json' };
import reel from '../../data/openings/reel.json' with { type: 'json' };
import deliver from '../../data/openings/deliver.json' with { type: 'json' };
import glide from '../../data/openings/glide.json' with { type: 'json' };
import possess from '../../data/openings/possess.json' with { type: 'json' };

export const OPENINGS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  stack, sling, dash, jump, shoot, grapple, herd, draw, merge, dig, catch: catching, parry, defend, steer, orbit, swap, push, enclose, trade, cook, sort, grow, sneak, lob, balance, connect, juggle, slice, reel, deliver, glide, possess,
};
