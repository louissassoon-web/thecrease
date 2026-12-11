"""batmeasure.py <track.json> <t0> <t1> <step> [out.json]: view-plane and three-dimensional measures of a batter, insensitive to left and right.
The track is what filmtrack.py writes. With a fifth argument the table is also written as JSON.
In the picture plane: the trunk's lean from upright (degrees, positive to the picture right), the middle of the hips' height above the lower ankle and the ankles'
spread, the mean wrist and the nose from the middle of the shoulders, all in lengths of the upright leg as it looks in the picture (the longer-looking leg, hip to knee to ankle).
From the estimator's three-dimensional joints: both knee angles (degrees of bend), the trunk's angle from the picture's vertical, the ankles' distance over leg length."""
import sys, json, math
T = json.load(open(sys.argv[1])); t0, t1, step = float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]); W, H = T['width'], T['height']
fr = [f for f in T['frames'] if 'image' in f]
P = lambda f, i: (f['image'][i][0] * W, f['image'][i][1] * H)
Q = lambda f, i: f['world'][i]
d3 = lambda a, b: math.dist(a, b)
def ang(a, b, c):   # bend at b, degrees: 0 straight
    u = [a[k] - b[k] for k in range(3)]; v = [c[k] - b[k] for k in range(3)]; n = math.sqrt(sum(x * x for x in u) * sum(x * x for x in v)) or 1
    return 180 - math.degrees(math.acos(max(-1, min(1, sum(u[k] * v[k] for k in range(3)) / n))))
print('   t  | lean  hipH  spread | hands dx  dy | nose dx  dy | knee bends  trunk3d  stride3d  legpx')
t = t0; rows = []
while t <= t1 + 1e-9:
    f = min(fr, key=lambda f: abs(f['t'] - t))
    ls, rs, lh, rh, la, ra, lw, rw, nose = [P(f, i) for i in (11, 12, 23, 24, 27, 28, 15, 16, 0)]
    sh = ((ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2); hp = ((lh[0] + rh[0]) / 2, (lh[1] + rh[1]) / 2); wr = ((lw[0] + rw[0]) / 2, (lw[1] + rw[1]) / 2)
    leg3 = (d3(Q(f, 23), Q(f, 25)) + d3(Q(f, 25), Q(f, 27)) + d3(Q(f, 24), Q(f, 26)) + d3(Q(f, 26), Q(f, 28))) / 2
    torso3 = d3([(Q(f, 11)[k] + Q(f, 12)[k]) / 2 for k in range(3)], [(Q(f, 23)[k] + Q(f, 24)[k]) / 2 for k in range(3)])
    # picture scale: pixels per leg length, from the longer-looking leg (the one most nearly in the picture plane)
    legpx = max(math.dist(lh, P(f, 25)) + math.dist(P(f, 25), la), math.dist(rh, P(f, 26)) + math.dist(P(f, 26), ra))
    lean = math.degrees(math.atan2(sh[0] - hp[0], hp[1] - sh[1])); low = max(la[1], ra[1])
    k1, k2 = ang(Q(f, 23), Q(f, 25), Q(f, 27)), ang(Q(f, 24), Q(f, 26), Q(f, 28))
    shw = [(Q(f, 11)[k] + Q(f, 12)[k]) / 2 for k in range(3)]; hpw = [(Q(f, 23)[k] + Q(f, 24)[k]) / 2 for k in range(3)]; tv = [shw[k] - hpw[k] for k in range(3)]
    trunk3 = math.degrees(math.acos(max(-1, min(1, -tv[1] / (math.sqrt(sum(x * x for x in tv)) or 1)))))
    print(f"{f['t']:5.2f} | {lean:5.0f} {(low - hp[1]) / legpx:5.2f} {math.dist(la, ra) / legpx:6.2f} | {(wr[0] - sh[0]) / legpx:6.2f} {(sh[1] - wr[1]) / legpx:5.2f} | {(nose[0] - sh[0]) / legpx:5.2f} {(sh[1] - nose[1]) / legpx:5.2f} |  {k1:3.0f} {k2:3.0f}     {trunk3:3.0f}     {d3(Q(f, 27), Q(f, 28)) / leg3:5.2f}   {legpx:5.0f}")
    rows.append({'t': f['t'], 'lean': round(lean), 'hipHeight': round((low - hp[1]) / legpx, 2), 'ankleSpread': round(math.dist(la, ra) / legpx, 2), 'hands': [round((wr[0] - sh[0]) / legpx, 2), round((sh[1] - wr[1]) / legpx, 2)],
                 'nose': [round((nose[0] - sh[0]) / legpx, 2), round((sh[1] - nose[1]) / legpx, 2)], 'kneeBends': [round(k1), round(k2)], 'trunk3d': round(trunk3), 'stride3d': round(d3(Q(f, 27), Q(f, 28)) / leg3, 2)})
    t += step
if len(sys.argv) > 5:
    json.dump({'clip': T.get('clip'), 'fps': T.get('fps'), 'width': W, 'height': H, 'rows': rows}, open(sys.argv[5], 'w'), indent=1)
