"""One clean, closed, left-right symmetric gait cycle from a CMU capture, in the game's rig frame.
   usage: extract.py <file.bvh> <out.json> [samples]
   Rig frame: s = to the figure's right, h = up, a = forward. Offsets in metres after scaling the legs to the rig's 0.88 m."""
import os, sys, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bvh
path, out = sys.argv[1], sys.argv[2]; K = int(sys.argv[3]) if len(sys.argv) > 3 else 24
names, P, dt = bvh.load(path); P = P[1:]; ix = {n: i for i, n in enumerate(names)}
J = lambda n: P[:, ix[n]]
hip_mid = (J('LeftUpLeg') + J('RightUpLeg')) / 2
d = hip_mid[-1] - hip_mid[0]; f = np.array([d[0], 0, d[2]]); f /= np.linalg.norm(f); up = np.array([0., 1, 0]); r = np.cross(f, up)
a = (J('LeftFoot') - J('RightFoot')) @ f
cross = [i - 1 + (-a[i-1]) / (a[i] - a[i-1]) for i in range(1, len(a)) if a[i-1] < 0 <= a[i]]
assert len(cross) >= 2, 'no full cycle'
c0, c1 = cross[0], cross[1]; T = (c1 - c0) * dt
def at(arr, t):
    i = int(np.floor(t)); k = t - i; i2 = min(i + 1, len(arr) - 1); return arr[i] * (1 - k) + arr[i2] * k
src = {'pelvis': hip_mid, 'hipL': J('LeftUpLeg'), 'hipR': J('RightUpLeg'), 'kneeL': J('LeftLeg'), 'kneeR': J('RightLeg'), 'ankleL': J('LeftFoot'), 'ankleR': J('RightFoot'),
       'toeL': J('LeftToeBase'), 'toeR': J('RightToeBase'), 'chest': (J('LeftArm') + J('RightArm')) / 2, 'rootL': J('LeftArm'), 'rootR': J('RightArm'),
       'elbowL': J('LeftForeArm'), 'elbowR': J('RightForeArm'), 'wristL': J('LeftHand'), 'wristR': J('RightHand'), 'head': J('Head')}
g0, g1 = at(hip_mid, c0), at(hip_mid, c1)
stride = float((g1 - g0) @ f)
def local(v): return np.array([v @ r, v[1], v @ f])
cyc = {k: np.zeros((K, 3)) for k in src}
for n in range(K):
    t = c0 + (c1 - c0) * n / K; origin = g0 + (g1 - g0) * n / K; origin = np.array([origin[0], 0, origin[2]])
    for k, arr in src.items(): cyc[k][n] = local(at(arr, t) - origin)
end = {k: local(at(arr, c1) - np.array([g1[0], 0, g1[2]])) for k, arr in src.items()}
for k in cyc:                                              # close the loop
    e = end[k] - cyc[k][0]
    for n in range(K): cyc[k][n] -= e * n / K
def mirror(c):
    m = {}
    for k, v in c.items():
        o = k[:-1] + ('R' if k.endswith('L') else 'L') if k[-1] in 'LR' and k not in ('pelvis',) else k
        w = np.roll(v, -K // 2, axis=0).copy(); w[:, 0] *= -1; m[o] = w
    return m
m = mirror(cyc); cyc = {k: (cyc[k] + m[k]) / 2 for k in cyc}
leg = float(np.mean(np.linalg.norm(src['kneeL'] - src['hipL'], axis=1) + np.linalg.norm(src['ankleL'] - src['kneeL'], axis=1)))
arm = float(np.mean(np.linalg.norm(src['elbowL'] - src['rootL'], axis=1) + np.linalg.norm(src['wristL'] - src['elbowL'], axis=1)))
trunk = float(np.mean(np.linalg.norm(src['chest'] - src['pelvis'], axis=1)))
S = .88 / leg
for k in cyc: cyc[k] *= S
floor = min(cyc['ankleL'][:, 1].min(), cyc['ankleR'][:, 1].min())
info = {'source': path.split('/')[-1], 'samples': K, 'period': round(T, 4), 'stride': round(stride * S, 3), 'speed': round(stride / T, 2), 'scale': round(S, 4),
        'leg': round(leg, 3), 'arm': round(arm, 3), 'trunk': round(trunk, 3), 'ankleFloor': round(float(floor), 3), 'pelvisMean': round(float(cyc['pelvis'][:, 1].mean()), 3),
        'pelvisBob': round(float(np.ptp(cyc['pelvis'][:, 1])), 3), 'hipHalf': round(float(np.mean(np.linalg.norm(cyc['hipR'] - cyc['pelvis'], axis=1))), 3),
        'rootHalf': round(float(np.mean(np.linalg.norm(cyc['rootR'] - cyc['chest'], axis=1))), 3), 'headUp': round(float(np.mean(cyc['head'][:, 1] - cyc['chest'][:, 1])), 3),
        'ankleReach': [round(float(cyc['ankleL'][:, 2].min()), 3), round(float(cyc['ankleL'][:, 2].max()), 3)], 'ankleLift': round(float(cyc['ankleL'][:, 1].max() - floor), 3),
        'wristSwing': [round(float(cyc['wristL'][:, 2].min()), 3), round(float(cyc['wristL'][:, 2].max()), 3)], 'lean': round(float(np.mean(cyc['chest'][:, 2] - cyc['pelvis'][:, 2])), 3)}
json.dump({'info': info, 'cycle': {k: np.round(v, 4).tolist() for k, v in cyc.items()}}, open(out, 'w'))
print(json.dumps(info))
