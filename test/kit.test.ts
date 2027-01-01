import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKit } from '../src/core/kit.ts';
import { makePitch } from '../src/core/pitch.ts';
import { DEFAULT_SETTINGS } from '../src/core/types.ts';
import type { Idea, Settings } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';

function frostStill(): Idea {
  const decoded = engine.decode('DC-STTI-FLSN-MO');
  assert.ok(decoded.ok);
  return decoded.idea;
}

test('Tiny MVP gives the rolled action, twist and pressure one playable finish', () => {
  const idea = frostStill();
  const settings = { ...DEFAULT_SETTINGS, goal: 'ship' } as const;
  const pitch = makePitch(engine, idea, settings);
  const { mvp } = buildKit({ idea, pitch, settings });
  assert.match(mvp, /one-screen prototype in this folder with HTML canvas/);
  assert.match(mvp, /\*\*Loop\*\* Watch a piece swing above the stack of snowballs/);
  assert.match(mvp, /\*\*Controls\*\* Click to drop the swinging piece/);
  assert.match(mvp, /\*\*Twist\*\* Run the scene at full speed while the player is stacking/);
  assert.match(mvp, /\*\*Win\*\* Reach one marked height/);
  assert.match(mvp, /\*\*Loss\*\* The waterline reaches/);
  assert.match(mvp, /\*\*Test\*\* .*restart/);
  assert.doesNotMatch(mvp, /ship plan|Steam|best score|\{\w+\}/i);
  assert.ok(mvp.length < pitch.prompt.length / 2);
});

test('Tiny MVP scopes a large twist to one event and respects the selected stack and input', () => {
  const twist = deck.twists.find((card) => card.id === 'rule_shift');
  assert.ok(twist);
  const idea = { ...frostStill(), twist, spice: null };
  const settings: Settings = { ...DEFAULT_SETTINGS, input: 'touch', stack: 'godot', promptType: 'chat' };
  const pitch = makePitch(engine, idea, settings);
  const { mvp } = buildKit({ idea, pitch, settings });
  assert.match(mvp, /Write complete runnable code for a one-screen prototype in Godot/);
  assert.match(mvp, /Tap to drop the swinging piece/);
  assert.match(mvp, /At 20 seconds, trigger the modifier described in the first room/);
  assert.match(mvp, /First room\*\* .*bouncy at 20 seconds/);
  assert.doesNotMatch(mvp, /change in action speed/);
  assert.doesNotMatch(mvp, /list of 8|eight modifiers|WASD/);
});

test('the Markdown brief keeps the rolled palette, specific polish cues and all three build modes', () => {
  const idea = frostStill();
  const settings = DEFAULT_SETTINGS;
  const pitch = makePitch(engine, idea, settings);
  const kit = buildKit({ idea, pitch, settings });
  assert.equal(kit.filename, 'devception-dc-stti-flsn-mo-build-brief.md');
  assert.ok(kit.markdown.startsWith(`# ${pitch.title}\n\nDC-${pitch.code} · HTML canvas`));
  assert.ok(kit.markdown.includes(`## Palette\n\n${idea.world.palette.join(', ')}`));
  assert.ok(kit.markdown.includes('## Tiny MVP\n\n' + kit.mvp.split('\n').slice(2).join('\n')));
  assert.ok(kit.markdown.includes('## Polish\n\n' + kit.polish.split('\n').slice(2).join('\n')));
  assert.match(kit.markdown, /## Full build\n\nYou're building a small, complete, playable game/);
  assert.match(kit.polish, /Squash and stretch on every landing/);
  assert.match(kit.polish, /A shaken-globe snow swirl whenever the screen shakes/);
  assert.match(kit.polish, /- \[ \] Trigger “Time moves when you do”/);
  assert.match(kit.polish, /- \[ \] Win, lose and restart twice/);
});
