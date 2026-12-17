"""Rebuild local WOFF2 assets after npm install. Requires fonttools and brotli."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

modules = Path(__file__).resolve().parents[1] / 'node_modules'
output = modules.parent / 'src/styles/fonts'
latin = ''.join(chr(i) for i in range(32, 127)) + ' °·×é‐‑–—‘’“”…←↑→↓−'
for package, face, chars in [
    ('@fontsource-variable/bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal', latin),
    ('@fontsource/dm-mono', 'dm-mono-latin-500-normal', latin),
    ('@fontsource/press-start-2p', 'press-start-2p-latin-400-normal', ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.'),
]:
    font = TTFont(modules / package / 'files' / (face + '.woff2'), recalcTimestamp=False)
    options = subset.Options()
    options.hinting = False
    options.name_IDs += [13, 14]
    tool = subset.Subsetter(options)
    tool.populate(text=chars)
    tool.subset(font)
    # The source pixel font reserves its name under the OFL.
    if 'press-start' in face:
        face = 'cabinet-sign'
        for record in font['name'].names:
            if record.nameID in (1, 3, 4, 6):
                record.string = ('CabinetSign' if record.nameID == 6 else 'Cabinet Sign').encode(record.getEncoding())
    font.save(output / (face + '.woff2'))
