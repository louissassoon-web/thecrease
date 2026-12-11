"""frontal.py <track.json> <t0> <t1> <tRelease> [out.json]: the bowler seen from behind, with left and right kept consistent by
continuity, as offsets across and up the picture in torso lengths. Prints a table against time from release."""
import sys, json, math
T = json.load(open(sys.argv[1])); t0, t1, tR = float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]); W, H = T['width'], T['height']
fr = [f for f in T['frames'] if 'image' in f and t0 <= f['t'] <= t1]
P = lambda f, i: (f['image'][i][0] * W, f['image'][i][1] * H)
ARM = [(11, 12), (13, 14), (15, 16)]; LEG = [(23, 24), (25, 26), (27, 28)]
# start: seen from behind, his left is on the left of the picture
state = None; rows = []
for f in fr:
    pts = {i: P(f, i) for i in (0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28)}
    arms = [[pts[a], pts[b]] for a, b in ARM]; legs = [[pts[a], pts[b]] for a, b in LEG]
    if state is None:
        if arms[0][0][0] > arms[0][1][0]: arms = [p[::-1] for p in arms]
        if legs[0][0][0] > legs[0][1][0]: legs = [p[::-1] for p in legs]
    else:
        for name, cur in (('arms', arms), ('legs', legs)):
            prev = state[name]; keep = sum(math.dist(cur[k][s], prev[k][s]) for k in range(3) for s in (0, 1)); swap = sum(math.dist(cur[k][1 - s], prev[k][s]) for k in range(3) for s in (0, 1))
            if swap < keep:
                for k in range(3): cur[k].reverse()
    state = {'arms': arms, 'legs': legs}
    rows.append({'t': f['t'], 'nose': pts[0], 'arms': [list(a) for a in arms], 'legs': [list(l) for l in legs]})
# size: torso length, fitted as a line through the upright part before the delivery
def torso(r): sh = [(r['arms'][0][0][k] + r['arms'][0][1][k]) / 2 for k in (0, 1)]; hp = [(r['legs'][0][0][k] + r['legs'][0][1][k]) / 2 for k in (0, 1)]; return math.dist(sh, hp), sh, hp
up = [(r['t'], torso(r)[0]) for r in rows if r['t'] < tR - .45]
n = len(up); mx = sum(t for t, _ in up) / n; my = sum(s for _, s in up) / n; b = sum((t - mx) * (s - my) for t, s in up) / sum((t - mx) ** 2 for t, _ in up); a = my - b * mx
out = []
print(' t-rel  lean  tilt | bowl wrist dx  dy | front wrist dx  dy | L ankle dx  dy | R ankle dx  dy | L knee dy R knee dy | head dx dy')
for r in rows:
    size = a + b * r['t']; _, sh, hp = torso(r)
    rel = lambda p, o: ((p[0] - o[0]) / size, (o[1] - p[1]) / size)   # across to the picture's right, and up
    lean = math.degrees(math.atan2(sh[0] - hp[0], hp[1] - sh[1])); ls, rs = r['arms'][0]; tilt = math.degrees(math.atan2(-(rs[1] - ls[1]), rs[0] - ls[0]))
    lw, rw = rel(r['arms'][2][0], sh), rel(r['arms'][2][1], sh); la, ra = rel(r['legs'][2][0], hp), rel(r['legs'][2][1], hp); lk, rk = rel(r['legs'][1][0], hp), rel(r['legs'][1][1], hp); hd = rel(r['nose'], sh)
    row = {'t': round(r['t'] - tR, 3), 'lean': lean, 'tilt': tilt, 'lw': lw, 'rw': rw, 'le': rel(r['arms'][1][0], sh), 're': rel(r['arms'][1][1], sh), 'ls': rel(ls, hp), 'rs': rel(rs, hp), 'la': la, 'ra': ra, 'lk': lk, 'rk': rk, 'head': hd, 'hipY': hp[1] / size}
    out.append(row)
    print(f"{row['t']:6.2f} {lean:5.0f} {tilt:5.0f} |  {lw[0]:5.2f} {lw[1]:5.2f}   |   {rw[0]:5.2f} {rw[1]:5.2f}    | {la[0]:5.2f} {la[1]:5.2f}  | {ra[0]:5.2f} {ra[1]:5.2f}  |  {lk[1]:5.2f}   {rk[1]:5.2f}    | {hd[0]:5.2f} {hd[1]:4.2f}")
if len(sys.argv) > 5: json.dump({'size': [a, b], 'rows': out}, open(sys.argv[5], 'w'))
