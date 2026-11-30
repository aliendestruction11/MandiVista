"""Stitch the viewport slices written by screenshot.js into one tall image.

Each slice is pasted at the scroll offset it was taken from, so overlapping
regions simply overwrite each other and the result is exactly one page tall.
"""
import sys, glob, os, re, json
from PIL import Image

out_dir = sys.argv[1]
for manifest_path in sorted(glob.glob(os.path.join(out_dir, '*__manifest.json'))):
    name = os.path.basename(manifest_path).replace('__manifest.json', '')
    manifest = json.load(open(manifest_path))
    files = sorted(glob.glob(os.path.join(out_dir, f'{name}__slice*.png')),
                   key=lambda f: int(re.search(r'slice(\d+)', f).group(1)))
    ims = [Image.open(f) for f in files]
    width = ims[0].width
    scale = width / 390            # deviceScaleFactor, derived not assumed
    offset = manifest.get('offsetY', 0)
    height = round((offset + manifest['scrollHeight']) * scale)
    canvas = Image.new('RGB', (width, height), 'white')
    for index, (top, im) in enumerate(zip(manifest['tops'], ims)):
        # Slice 0 carries the header; later slices are scroller-only, so they start
        # below it.
        canvas.paste(im, (0, 0 if index == 0 else round((offset + top) * scale)))
    canvas.save(os.path.join(out_dir, f'{name}.png'))
    for f in files + [manifest_path]:
        os.remove(f)
    print(f'{name}.png  {canvas.width}x{canvas.height}')
