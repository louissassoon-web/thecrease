"""keepmeasure.py <track.json> <t0> <t1> <step> [out.json]: a wicketkeeper seen from behind, in the picture plane.
The unit is his shoulder width in the picture, which stays true while his back is square to the camera (the rig's is 0.40 m).
Heights are above the lower ankle. Knee bends and the trunk's angle come from the estimator's three-dimensional joints.
The track is what filmtrack.py writes."""
import sys, json, math
T = json.load(open(sys.argv[1])); W, H = T['width'], T['height']
t0, t1, step = float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
F = [f for f in T['frames'] if 'image' in f]
def P(f, i): p = f['image'][i]; return (p[0] * W, p[1] * H)
def Q(f, i): return f['world'][i]
def mid(a, b): return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
def d3(a, b): return math.dist(a[:3], b[:3])
def bend(f, a, b, c):
    A, B, C = Q(f, a), Q(f, b), Q(f, c); u = [A[i] - B[i] for i in range(3)]; v = [C[i] - B[i] for i in range(3)]
    return 180 - math.degrees(math.acos(max(-1, min(1, sum(x * y for x, y in zip(u, v)) / (math.hypot(*u) * math.hypot(*v))))))
print('   t  | shoulders px | feet apart  hips up  shoulders up  hands up  hands apart  hands across | knee bends  trunk3d')
rows = []; t = t0
while t <= t1 + 1e-9:
    f = min(F, key=lambda f: abs(f['t'] - t))
    ls, rs, lh, rh, la, ra, lw, rw = (P(f, i) for i in (11, 12, 23, 24, 27, 28, 15, 16))
    unit = math.dist(ls, rs); low = max(la[1], ra[1]); hp = mid(lh, rh); sh = mid(ls, rs); wr = mid(lw, rw)
    A = [(Q(f, 11)[i] + Q(f, 12)[i]) / 2 - (Q(f, 23)[i] + Q(f, 24)[i]) / 2 for i in range(3)]
    trunk = math.degrees(math.acos(max(-1, min(1, -A[1] / math.hypot(*A)))))
    row = {'t': round(f['t'], 3), 'shouldersPx': round(unit), 'feetApart': round(math.dist(la, ra) / unit, 2), 'hipsUp': round((low - hp[1]) / unit, 2), 'shouldersUp': round((low - sh[1]) / unit, 2),
           'handsUp': round((low - wr[1]) / unit, 2), 'handsApart': round(math.dist(lw, rw) / unit, 2), 'handsAcross': round((wr[0] - mid(la, ra)[0]) / unit, 2), 'kneeBends': [round(bend(f, 23, 25, 27)), round(bend(f, 24, 26, 28))], 'trunk3d': round(trunk)}
    rows.append(row)
    print(f"{row['t']:5.2f} | {row['shouldersPx']:5d}        | {row['feetApart']:6.2f}    {row['hipsUp']:6.2f}   {row['shouldersUp']:6.2f}      {row['handsUp']:6.2f}    {row['handsApart']:6.2f}      {row['handsAcross']:6.2f}     | {row['kneeBends'][0]:4d} {row['kneeBends'][1]:4d}   {row['trunk3d']:4d}")
    t += step
if len(sys.argv) > 5: json.dump({'clip': T.get('clip'), 'fps': T.get('fps'), 'width': W, 'height': H, 'rows': rows}, open(sys.argv[5], 'w'), indent=1)
