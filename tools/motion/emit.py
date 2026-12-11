"""Writes the run cycle as the JavaScript constant the rig reads: millimetres, ankles resting at the rig's 0.055 m."""
import sys, json
src = json.load(open(sys.argv[1])); c = src['cycle']; info = src['info']; K = info['samples']; dh = .055 - info['ankleFloor']
mm = lambda rows: ','.join(str(round(1000 * (x + (dh if i == 1 else 0)))) for row in rows for i, x in enumerate(row))
centre = {'pelvis': 'pelvis', 'chest': 'chest', 'head': 'head'}; left = {'hip': 'hipL', 'knee': 'kneeL', 'ankle': 'ankleL', 'root': 'rootL', 'elbow': 'elbowL', 'wrist': 'wristL'}
# the right side must be the left side half a cycle on, mirrored
import numpy as np
for k, name in left.items():
    L = np.array(c[name]); Rr = np.array(c[name[:-1] + 'R']); M = np.roll(L, -K // 2, axis=0) * np.array([-1, 1, 1]); assert np.abs(M - Rr).max() < 2e-4, (k, np.abs(M - Rr).max())
for k, name in centre.items():
    A = np.array(c[name]); M = np.roll(A, -K // 2, axis=0) * np.array([-1, 1, 1]); assert np.abs(M - A).max() < 2e-4, k
out = "{n:%d,stride:3.2,reach:1.1,period:%.2f,source:'CMU Graphics Lab Motion Capture Database, subject 16, trial 45',\n   centre:{%s},\n   left:{%s}}" % (
    K, info['period'], ','.join("%s:[%s]" % (k, mm(c[n][:K // 2])) for k, n in centre.items()), ',\n    '.join("%s:[%s]" % (k, mm(c[n])) for k, n in left.items()))
open(sys.argv[2], 'w').write(out); print(len(out), 'chars; hip half-width', info['hipHalf'], 'arm', round(info['arm'] * info['scale'], 3), 'trunk', round(info['trunk'] * info['scale'], 3))
