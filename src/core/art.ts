// Art styles and camera views, for Tune's "Art style" and "View". The copied prompt always says "no image files", so each
// style says how to get its look from code: shapes, a small canvas scaled up, a filter, a palette rule. The defaults
// (Plain shapes, Any view) add nothing, so a prompt made with them is the one the spec shows.

export interface ArtDef {
  id: string;
  label: string;
  /** The group heading in the Tune list. */
  group: string;
  /** One or two sentences for the prompt: what the look is, and how to draw it in code. */
  how: string;
}

const PIXEL = 'Pixel art';
const FLAT = 'Flat and vector';
const DRAWN = 'Drawn and printed';
const HAND = 'Handmade and toys';
const RETRO = 'Retro screens';
const D3 = '3D looks';
const MOOD = 'Mood and mix';

export const ART_STYLES = [
  { id: 'shapes', label: 'Plain shapes', group: '', how: '' },

  { id: 'pixel', label: 'Pixel art', group: PIXEL, how: 'Render at a low resolution of about 192 x 108 pixels and scale it up with no smoothing. Hard pixel edges, no anti-aliasing, at most 16 colors.' },
  { id: 'pixel1bit', label: '1-bit pixel art', group: PIXEL, how: 'Two colors only, one dark and one light, on a small pixel grid scaled up with no smoothing. Show shade with dither patterns.' },
  { id: 'gameboy', label: 'Game Boy green', group: PIXEL, how: 'Four shades of green on a 160 x 144 pixel screen scaled up with no smoothing.' },
  { id: 'nes', label: '8-bit console', group: PIXEL, how: 'A 256 x 240 pixel screen with 8 x 8 and 16 x 16 pixel sprites, and at most 4 colors per sprite.' },
  { id: 'snes', label: '16-bit console', group: PIXEL, how: 'A pixel screen of about 320 x 180 with 16 x 16 and 32 x 32 pixel sprites, 4 to 6 tones in each color ramp, and two or three parallax layers.' },
  { id: 'pico', label: 'Fantasy console', group: PIXEL, how: 'A 128 x 128 pixel screen scaled up with no smoothing, and one fixed 16-color palette for everything.' },
  { id: 'chunky', label: 'Chunky pixels', group: PIXEL, how: 'Very big pixels on a grid of about 64 x 36, so every shape is readable from across the room.' },
  { id: 'dither', label: 'Dithered pixels', group: PIXEL, how: 'A small pixel grid that uses ordered dither patterns for shade and gradients instead of smooth color.' },
  { id: 'cga', label: 'Old PC graphics', group: PIXEL, how: 'A 320 x 200 pixel screen with four colors, black, cyan, magenta and white, in hard blocks.' },
  { id: 'hdpixel', label: 'HD pixel art', group: PIXEL, how: 'Pixel art on a bigger grid of about 480 x 270 with sharp pixel edges, more colors, and soft light and glow layered on top.' },

  { id: 'flat', label: 'Flat vector', group: FLAT, how: 'Clean flat shapes with solid fills, no outlines and no gradients, and one soft shadow under each object.' },
  { id: 'vexel', label: 'Vexel', group: FLAT, how: 'Vector shapes that imitate pixel art: many small flat polygons with hard edges and no outlines, three or four tones per color, lit from one side.' },
  { id: 'geometric', label: 'Minimal geometry', group: FLAT, how: 'Only circles, squares and triangles, two or three colors per scene, and a lot of empty space.' },
  { id: 'outline', label: 'Thick outlines', group: FLAT, how: 'Flat colors with a thick dark outline of about 4 px around every shape, like a sticker.' },
  { id: 'duotone', label: 'Two colors', group: FLAT, how: 'The whole game uses two colors and their tints, chosen from the palette.' },
  { id: 'gradient', label: 'Soft gradients', group: FLAT, how: 'Smooth gradients on backgrounds and shapes, rounded corners and a gentle glow, like a modern app.' },
  { id: 'papercut', label: 'Cut paper', group: FLAT, how: 'Flat shapes stacked in layers, with a soft drop shadow under each layer, like cut paper.' },
  { id: 'memphis', label: 'Memphis', group: FLAT, how: 'Bold squiggles, dots, zigzags and triangles in bright colors on flat backgrounds.' },
  { id: 'bauhaus', label: 'Bauhaus', group: FLAT, how: 'Primary colors, circles, squares and triangles, a strong grid and bold diagonal lines.' },
  { id: 'deco', label: 'Art deco', group: FLAT, how: 'Gold and black, symmetrical fans, sunbursts and stepped shapes with thin lines.' },
  { id: 'silhouette', label: 'Silhouettes', group: FLAT, how: 'Solid black shapes against a bright flat background, with one color for the sky or the light.' },
  { id: 'stained', label: 'Stained glass', group: FLAT, how: 'Flat colored panes separated by thick dark lines, with light glowing through them.' },

  { id: 'sketch', label: 'Pencil sketch', group: DRAWN, how: 'Thin wobbly lines with light cross-hatching on off-white paper.' },
  { id: 'doodle', label: 'Notebook doodle', group: DRAWN, how: 'Blue pen lines on lined notebook paper, with a wobble and a few scribbled shadows.' },
  { id: 'crayon', label: 'Crayon drawing', group: DRAWN, how: 'Rough wax strokes with uneven fills, and the white paper showing through.' },
  { id: 'watercolor', label: 'Watercolor', group: DRAWN, how: 'Soft color washes with uneven edges and paper grain, made with semi-transparent shapes and no hard outlines.' },
  { id: 'ink', label: 'Black ink', group: DRAWN, how: 'Black ink lines and solid black areas on white, with grey washes for shadow.' },
  { id: 'comic', label: 'Comic book', group: DRAWN, how: 'Bold outlines, flat colors, halftone dots for shade, and speech bubbles for text.' },
  { id: 'manga', label: 'Manga', group: DRAWN, how: 'Black and white with dot screentones and fast speed lines.' },
  { id: 'woodblock', label: 'Woodblock print', group: DRAWN, how: 'Flat areas of muted color, bold black outlines and fine wood-grain lines, like a Japanese print.' },
  { id: 'riso', label: 'Risograph', group: DRAWN, how: 'Two or three bright ink colors that overprint each other with a slight misalignment and a grain texture.' },
  { id: 'newspaper', label: 'Newspaper print', group: DRAWN, how: 'Black ink on grey paper, halftone dots and tiny columns of text.' },
  { id: 'blueprint', label: 'Blueprint', group: DRAWN, how: 'Thin white lines on a blue background, with a grid and measurement marks.' },
  { id: 'chalk', label: 'Chalkboard', group: DRAWN, how: 'Chalk-white and pastel lines on a smudged dark green board.' },
  { id: 'poster', label: 'Screen print poster', group: DRAWN, how: 'Few flat colors, big shapes, a worn paper texture and bold lettering.' },

  { id: 'origami', label: 'Origami', group: HAND, how: 'Folded paper shapes with sharp creases, flat facets and soft shadows.' },
  { id: 'felt', label: 'Felt', group: HAND, how: 'Soft shapes with fuzzy edges and stitched borders, like felt patches.' },
  { id: 'crossstitch', label: 'Cross-stitch', group: HAND, how: 'A grid of small x-shaped stitches in thread colors on cloth.' },
  { id: 'clay', label: 'Clay', group: HAND, how: 'Rounded, lumpy shapes with fingerprints, soft shading and a slight shine.' },
  { id: 'bricks', label: 'Toy bricks', group: HAND, how: 'Everything built from bright plastic bricks with round studs on top.' },
  { id: 'woodtoy', label: 'Wooden toys', group: HAND, how: 'Painted wooden blocks with visible grain, chunky shapes and soft shadows.' },
  { id: 'sticker', label: 'Stickers', group: HAND, how: 'Shapes with a thick white border and a slight shadow, as if stuck on.' },
  { id: 'cardboard', label: 'Cardboard', group: HAND, how: 'Brown corrugated texture, cut-out shapes held with tape, and marker lines.' },
  { id: 'puppet', label: 'Puppet theater', group: HAND, how: 'Flat painted cut-outs on sticks that move in front of a painted backdrop, with stage curtains at the sides.' },

  { id: 'crt', label: 'Old CRT', group: RETRO, how: 'Scanlines, a soft glow, a slight screen curve and colors that bleed a little.' },
  { id: 'phosphor', label: 'Green terminal', group: RETRO, how: 'Bright green shapes on a black screen, with glow and a faint flicker.' },
  { id: 'vector', label: 'Vector arcade', group: RETRO, how: 'Thin glowing lines on black, like an old vector monitor, with no filled shapes.' },
  { id: 'wireframe', label: 'Wireframe', group: RETRO, how: 'Only the edges of shapes, drawn as thin lines on a plain background.' },
  { id: 'ascii', label: 'ASCII', group: RETRO, how: 'Everything drawn with text characters in a monospaced font on a grid.' },
  { id: 'teletext', label: 'Teletext', group: RETRO, how: 'Big blocky mosaic graphics on a black screen, in eight bright colors.' },
  { id: 'synthwave', label: 'Synthwave', group: RETRO, how: 'A purple and pink sunset, a glowing grid floor, chrome text and neon lines.' },
  { id: 'vaporwave', label: 'Vaporwave', group: RETRO, how: 'Pastel pink and teal, marble busts, palm trees and a faint grid.' },
  { id: 'neon', label: 'Neon glow', group: RETRO, how: 'Bright glowing lines on a near-black background, with bloom.' },
  { id: 'cyberpunk', label: 'Cyberpunk', group: RETRO, how: 'Rain, neon signs in magenta and cyan, dark streets and glowing reflections.' },
  { id: 'glitch', label: 'Glitch', group: RETRO, how: 'Color-split edges, sliced and shifted rows of pixels, and short flickers.' },
  { id: 'lcd', label: 'Handheld LCD', group: RETRO, how: 'Dark grey shapes on a pale green-grey screen, with visible ghosting and no other color.' },

  { id: 'lowpoly', label: 'Low poly', group: D3, how: 'Flat-shaded triangles with no textures, and a few hundred triangles per object.' },
  { id: 'voxel', label: 'Voxels', group: D3, how: 'Everything made of small cubes on a grid, like blocks.' },
  { id: 'ps1', label: 'PlayStation 1', group: D3, how: 'Low-poly models, wobbling vertices, small blurry textures with no filtering, and heavy fog.' },
  { id: 'cel', label: 'Cel shaded', group: D3, how: 'Flat bands of light and dark, with a thin black outline around each object.' },
  { id: 'tiltshift', label: 'Tilt-shift miniature', group: D3, how: 'A 3D scene where the top and the bottom of the screen are blurred, so it looks like a toy model.' },
  { id: 'mono3d', label: 'Black and white 3D', group: D3, how: 'Hard-lit shapes in black, white and grey, with strong shadows.' },
  { id: 'lowres3d', label: 'Low-res 3D', group: D3, how: 'Render at 320 x 180 and scale up with no smoothing.' },
  { id: 'chrome', label: 'Glass and chrome', group: D3, how: 'Shiny glass and chrome shapes with sharp reflections on a dark floor.' },

  { id: 'noir', label: 'Film noir', group: MOOD, how: 'Black and white, hard light, long shadows and a lot of black.' },
  { id: 'pastel', label: 'Soft pastel', group: MOOD, how: 'Pale pink, mint and sky blue, round shapes and no black.' },
  { id: 'cozy', label: 'Cozy storybook', group: MOOD, how: 'Warm colors, round shapes, soft light, and small details like lamps and plants.' },
  { id: 'picturebook', label: 'Picture book', group: MOOD, how: 'Visible brush texture, kind colors and rough shapes, like a children\'s book.' },
  { id: 'cute', label: 'Cute', group: MOOD, how: 'Round faces, big eyes, small bodies and pastel colors.' },
  { id: 'eerie', label: 'Eerie grain', group: MOOD, how: 'Washed-out colors, heavy film grain, dark edges and a slow flicker.' },
  { id: 'darkfairy', label: 'Dark fairy tale', group: MOOD, how: 'Deep purples, thin spiky shapes, a pale moon and fog.' },
  { id: 'goldenhour', label: 'Golden hour', group: MOOD, how: 'Long warm light, orange and pink skies, and long soft shadows.' },
  { id: 'acid', label: 'Acid', group: MOOD, how: 'Acid green, hot pink and black, sharp shapes and warning stripes.' },
  { id: 'cartoon', label: 'Saturday cartoon', group: MOOD, how: 'Bright colors, bouncy shapes, squash and stretch, and thick outlines.' },
] as const satisfies readonly ArtDef[];

export type ArtId = (typeof ART_STYLES)[number]['id'];
export const ART_IDS: readonly ArtId[] = ART_STYLES.map((a) => a.id);
export const DEFAULT_ART: ArtId = 'shapes';

export interface ViewDef { id: string; label: string; how: string }

export const VIEWS = [
  { id: 'any', label: 'Any view', how: '' },
  { id: 'side', label: 'Side view', how: 'The camera looks at the world from the side, so gravity pulls down and the level runs left and right.' },
  { id: 'top', label: 'Top down', how: 'The camera looks straight down, so things are seen from above and sprites do not turn to face the camera.' },
  { id: 'threeq', label: 'Three-quarter', how: 'A slightly tilted top down, so the top and the front of things are both visible.' },
  { id: 'iso', label: 'Isometric', how: 'A fixed camera at 45 degrees looking down at the world, with tiles drawn as diamonds twice as wide as they are tall.' },
  { id: 'first', label: 'First person', how: 'The camera is the player\'s eyes, and a hand or a tool shows at the bottom of the screen.' },
  { id: 'third', label: 'Third person', how: 'The camera follows just behind and above the player.' },
  { id: 'front', label: 'Front-on', how: 'A flat stage seen head-on, like a puppet theater, with layers that move at different speeds.' },
  { id: 'twohalf', label: '2.5D', how: 'Play on a flat line, with 3D-looking objects and a camera that tilts a little with the action.' },
] as const satisfies readonly ViewDef[];

export type ViewId = (typeof VIEWS)[number]['id'];
export const VIEW_IDS: readonly ViewId[] = VIEWS.map((v) => v.id);
export const DEFAULT_VIEW: ViewId = 'any';

export const artOf = (id: string | undefined): ArtDef => ART_STYLES.find((a) => a.id === id) ?? ART_STYLES[0];
export const viewOf = (id: string | undefined): ViewDef => VIEWS.find((v) => v.id === id) ?? VIEWS[0];
export const isSpatialArt = (id: string | undefined): boolean => artOf(id).group === D3;

/** The lines the prompt adds under "Look and feel" for a style and a view. Nothing for the defaults. */
export function lookLines(art: string | undefined, view: string | undefined): string[] {
  const a = artOf(art);
  const v = viewOf(view);
  const out: string[] = [];
  if (a.how) out.push(`- Art style: ${a.label}. ${a.how}`);
  if (v.how) out.push(`- View: ${v.label}. ${v.how}`);
  return out;
}
