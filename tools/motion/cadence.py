"""cadence.py <track.json>: foot strikes in a run, from each ankle's height below the hips in the picture. The track is what filmtrack.py writes.
An ankle is lowest, measured in leg lengths below the middle of the hips, while its foot is on the ground and under the body."""
import sys, json
T = json.load(open(sys.argv[1])); F = [f for f in T['frames'] if 'image' in f]
W, H = T['width'], T['height']
def series(ankle, hip, knee):
    out = []
    for f in F:
        p = f['image']; hy = (p[23][1] + p[24][1]) / 2 * H
        leg = (((p[hip][0]-p[knee][0])*W)**2 + ((p[hip][1]-p[knee][1])*H)**2) ** .5 + (((p[knee][0]-p[ankle][0])*W)**2 + ((p[knee][1]-p[ankle][1])*H)**2) ** .5
        out.append((f['t'], (p[ankle][1] * H - hy) / max(leg, 1), p[ankle][3]))
    return out
def smooth(s, k=4):
    return [(s[i][0], sum(v[1] for v in s[max(0, i-k):i+k+1]) / len(s[max(0, i-k):i+k+1])) for i in range(len(s))]
def peaks(s, gap=.22):
    out = []
    for i in range(3, len(s) - 3):
        if s[i][1] >= max(v[1] for v in s[i-3:i+4]) and s[i][1] > .86 and (not out or s[i][0] - out[-1] > gap): out.append(s[i][0])
    return out
L = peaks(smooth(series(27, 23, 25))); R = peaks(smooth(series(28, 24, 26)))
print('left foot down at', [round(t, 3) for t in L]); print('right foot down at', [round(t, 3) for t in R])
both = sorted(L + R); gaps = [round(b - a, 3) for a, b in zip(both, both[1:])]
print('all strikes', [round(t, 3) for t in both]); print('gaps', gaps)
if len(both) > 2: print('steps a second over the run:', round((len(both) - 1) / (both[-1] - both[0]), 2))
for name, s in (('left', L), ('right', R)):
    if len(s) > 1: print(name, 'cycle', [round(b - a, 3) for a, b in zip(s, s[1:])])
