"""filmtable.py <frontal-arms.json> <frontal-all.json> <slow> <yawDeg> <out.json>
The film's measurements as the game keeps them (tools/motion/bowl-film.json): one row every 0.025 s of real time.
Both inputs come from filmfrontal.py run on the same track. The first is started at the landing, where left and right are sure,
and gives the arms, the shoulders' tilt and the ankles; the second is started earlier and gives the trunk's lean throughout.
`slow` is how many times the film is slowed (4 for a 120 frames a second recording played at 30); `yawDeg` is the angle between
the camera's line and the pitch's, read from where the net's posts vanish."""
import sys, json
A = json.load(open(sys.argv[1]))['rows']; L = json.load(open(sys.argv[2]))['rows']; slow, yaw = float(sys.argv[3]), float(sys.argv[4])
def avg(rows, t, key, w=.034):
    xs = [r[key] for r in rows if abs(r['t'] - t) <= w]
    if isinstance(xs[0], (list, tuple)): return [round(sum(x[k] for x in xs) / len(xs), 3) for k in range(2)]
    return round(sum(xs) / len(xs), 1)
out = []
for k in range(-20, 17):
    tau = k * .025; tv = tau * slow; row = {'t': round(tau, 3), 'lean': avg(L, tv, 'lean')}
    if -1.42 <= tv <= .22: row.update(tilt=avg(A, tv, 'tilt'), bowl=avg(A, tv, 'lw'), lead=avg(A, tv, 'rw'))
    if -1.42 <= tv <= .45: row.update(back=avg(A, tv, 'la'), front=avg(A, tv, 'ra'))
    out.append(row)
json.dump({'source': 'Pexels video 15806484, 30 frames a second, slowed four times; an adult left-arm bowler in a net, filmed from behind and about 22 degrees to the left of the pitch line',
           'units': 't in seconds from release; lean and tilt in degrees as the camera sees them (positive to the picture right, and with the right shoulder high); points are [across, up] in trunk lengths, wrists from the middle of the shoulders, ankles from the middle of the hips',
           'yaw': yaw, 'samples': out}, open(sys.argv[5], 'w'), separators=(',', ':'))
print(len(out), 'rows')
