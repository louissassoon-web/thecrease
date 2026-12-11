# rigsheet.py <in.json> <out.png>: side-on and front-on stick figures for each row of rigsheet.cjs.
import json, sys
from PIL import Image, ImageDraw
rows = json.load(open(sys.argv[1]))
S, W, H = 150, 190, 300
img = Image.new('RGB', (W * 12 + 130, H * len(rows) * 2 + 10), 'white'); d = ImageDraw.Draw(img)
def dot(a, b): return a['x'] * b['x'] + a['y'] * b['y'] + a['z'] * b['z']
for r, row in enumerate(rows):
    for view in (0, 1):
        y0 = (r * 2 + view) * H
        d.text((6, y0 + 8), f"{row['name']}\n{'captured' if row['motion'] else 'revision 40'}\n{'from the side' if view == 0 else 'from the front'}", fill='black')
        d.line((120, y0 + H - 20, img.width, y0 + H - 20), fill=(190, 190, 190))
        for k, f in enumerate(row['frames']):
            ax = f['front'] if view == 0 else f['side']
            def P(p): return (130 + k * W + W / 2 + dot(p, ax) * S, y0 + H - 20 - p['y'] * S)
            p = f['pts']
            def seg(a, b, col, w=3): d.line((*P(a), *P(b)), fill=col, width=w)
            for i, col in ((0, (60, 110, 200)), (1, (210, 80, 60))):
                seg(p['hips'][i], p['knees'][i], col); seg(p['knees'][i], p['ankles'][i], col)
                seg(p['roots'][i], p['elbows'][i], col); seg(p['elbows'][i], p['wrists'][i], col)
            seg(p['pelvis'], p['shoulders'], (40, 40, 40)); seg(p['hips'][0], p['hips'][1], (40, 40, 40)); seg(p['roots'][0], p['roots'][1], (40, 40, 40))
            hx, hy = P(p['head']); d.ellipse((hx - 14, hy - 14, hx + 14, hy + 14), outline=(40, 40, 40), width=3)
            if 'bat' in p: seg(p['bat'][0], p['bat'][1], (170, 130, 50), 5)
img.save(sys.argv[2]); print(img.size)
