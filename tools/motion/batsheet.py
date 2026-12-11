# batsheet.py <out.png> <in.json>...: each file from batsheet.cjs as a row pair: the striker from behind (as the batting camera sees him, off side to the
# right) and from the off side (bowler to the left). Front leg and top hand blue, back leg and bottom hand red, bat brown.
import json, sys
from PIL import Image, ImageDraw
files = [json.load(open(p)) for p in sys.argv[2:]]; S, W, H = 150, 190, 300
img = Image.new('RGB', (W * len(files[0]['frames']) + 20, (H * 2 + 26) * len(files) + 8), 'white'); d = ImageDraw.Draw(img)
for r, D in enumerate(files):
    y0 = r * (H * 2 + 26); d.text((6, y0 + 3), f"{D['frames'][8]['name']}, rig version {D['version']} ({D['mode']}, {D['lengthName']}), milliseconds from contact", fill='black')
    for view in (0, 1):
        base = y0 + 22 + view * H + H - 14; d.line((0, base, img.width, base), fill=(190, 190, 190))
        for k, f in enumerate(D['frames']):
            cx = 10 + k * W + W / 2 - (30 if view == 0 else 0); p = f['pts']
            P = (lambda q: (cx + q['x'] * S, base - q['y'] * S)) if view == 0 else (lambda q: (cx - (q['z'] - .15) * S, base - q['y'] * S))
            seg = lambda a, b, col, w=3: d.line((*P(a), *P(b)), fill=col, width=w)
            seg(p['knob'], p['toe'], (150, 110, 50), 5)
            for i, col in ((0, (60, 110, 200)), (1, (210, 80, 60))):
                seg(p['hips'][i], p['knees'][i], col); seg(p['knees'][i], p['ankles'][i], col); seg(p['roots'][i], p['elbows'][i], col); seg(p['elbows'][i], p['wrists'][i], col)
            seg(p['pelvis'], p['shoulders'], (40, 40, 40)); seg(p['hips'][0], p['hips'][1], (40, 40, 40)); seg(p['roots'][0], p['roots'][1], (40, 40, 40))
            hx, hy = P(p['head']); d.ellipse((hx - 14, hy - 14, hx + 14, hy + 14), outline=(40, 40, 40), width=3)
            if view == 0: d.text((10 + k * W + 4, y0 + 22), f['label'], fill=(90, 90, 90))
img.save(sys.argv[1]); print(img.size)
