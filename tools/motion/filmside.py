"""filmside.py <track.json> <pan.json> <out.json> <scale px per m> <ground y in the anchor frame> <takeoff s> <back foot s> <front foot s> <release s> <slowed> <angle> <leg m> <right|left> <source...>
A bowler filmed from the side by a panning camera, as the game keeps him (tools/motion/bowl-side-film.json). The track is
filmtrack.py's and the pan is filmpan.py's. Positions are in the plane of the picture: along, towards the batter, and up.
The camera is not square to the pitch, so "along" is the distance along the pitch times the cosine of `angle`, plus the
sine's share of anything that lies across it; bowlside.cjs looks at the rig through the same camera. The four moments are
read from the feet and the ball, in seconds of film. `slowed` is how many times the film is slowed; this script prints what the fall of his hips, chest and whole body while
he is off the ground makes it (he falls at 9.81 m/s^2, the film shows that divided by the square of the slowing). `leg` is his thigh and shin together at the film's scale."""
import sys, json, statistics as st
T = json.load(open(sys.argv[1])); P = json.load(open(sys.argv[2])); scale, ground = float(sys.argv[4]), float(sys.argv[5])
takeoff, back, front, release, slowed, angle, leg = (float(v) for v in sys.argv[6:13]); arm = sys.argv[13]; source = ' '.join(sys.argv[14:])
W, H, fps = T['width'], T['height'], T['fps']; pan = {p['frame']: p for p in P['frames']}; first = P['first']
names = {'head': (0,), 'pelvis': (23, 24), 'chest': (11, 12), 'backHip': (24,), 'frontHip': (23,), 'backKnee': (26,), 'frontKnee': (25,), 'backAnkle': (28,), 'frontAnkle': (27,),
         'backHeel': (30,), 'frontHeel': (29,), 'backToe': (32,), 'frontToe': (31,), 'bowlShoulder': (12,), 'leadShoulder': (11,), 'bowlElbow': (14,), 'bowlWrist': (16,), 'leadWrist': (15,)}
if arm == 'left': names = {k: tuple(i - 1 if i % 2 == 0 else i + 1 for i in v) if v != (0,) else v for k, v in names.items()}   # a left-armer's bowling side is his left
raw = {}
for f in T['frames']:
    n = round((f['t'] - first) * fps)
    if 'image' not in f or n not in pan: continue
    sx, gy = pan[n]['stumpsX'], ground + pan[n]['dy']
    raw[n] = {k: [sum((sx - f['image'][i][0] * W) / scale for i in v) / len(v), sum((gy - f['image'][i][1] * H) / scale for i in v) / len(v)] for k, v in names.items()}
def at(n, k):   # the middle of three frames, against a single frame's slip
    near = [raw[m][k] for m in (n - 1, n, n + 1) if m in raw]; return [st.median(p[i] for p in near) for i in (0, 1)]
frame = lambda s: round((s - first) * fps)
def fall(height):   # least squares for height = a + b n + c n^2 over the frames in which he is off the ground
    ns = [n for n in range(frame(takeoff) - 3, frame(back)) if n in raw]; m = sum(ns) / len(ns); x = [n - m for n in ns]; y = [height(raw[n]) for n in ns]
    s2, s4 = sum(v ** 2 for v in x), sum(v ** 4 for v in x); N = len(x); c = (N * sum(v * v * w for v, w in zip(x, y)) - s2 * sum(y)) / (N * s4 - s2 * s2)
    return (9.81 / (-2 * c * fps * fps)) ** .5 if c < 0 else float('nan')
body = lambda r: .30 * r['pelvis'][1] + .30 * r['chest'][1] + .08 * r['head'][1] + .07 * (r['backKnee'][1] + r['frontKnee'][1]) + .04 * (r['backAnkle'][1] + r['frontAnkle'][1]) + .05 * (r['bowlWrist'][1] + r['leadWrist'][1])
print('slowed, by his fall while off the ground: hips %.1f, chest %.1f, a rough centre of mass %.1f times' % (fall(lambda r: r['pelvis'][1]), fall(lambda r: r['chest'][1]), fall(body)))
F0, F1 = frame(front) + 6, frame(release) - 3
planted = [raw[n]['frontAnkle'] for n in range(F0, F1 + 1) if n in raw]; a0, u0 = (st.median(p[i] for p in planted) for i in (0, 1))
samples = []
for n in range(frame(takeoff) - 10, max(raw) - 1, 2):
    if n not in raw: continue
    row = {'t': round((first + n / fps - release) / slowed, 4)}
    for k in names: p = at(n, k); row[k] = [round(p[0] - a0, 3), round(p[1] - u0, 3)]
    samples.append(row)
json.dump({'source': source, 'units': 't in seconds from release; points are [along, up] in metres at the film\'s scale, in the plane of the picture: along towards the batter from where the front ankle stays once planted, up from that ankle\'s height',
           'angle': angle, 'slowed': slowed, 'leg': leg, 'stumps': round(-a0, 3),
           'events': {'takeoff': round((takeoff - release) / slowed, 4), 'back': round((back - release) / slowed, 4), 'front': round((front - release) / slowed, 4), 'release': 0},
           'samples': samples}, open(sys.argv[3], 'w'), separators=(',', ':'))
print(len(samples), 'rows; the front ankle stays %.3f m past the stumps in the picture, %.3f m above the ground line' % (a0, u0))
