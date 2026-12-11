"""Speed, stride and cadence of each capture named: survey.py <file.bvh>..."""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bvh
for path in sys.argv[1:]:
    names, P, dt = bvh.load(path); P = P[1:]           # frame 0 is an added T pose
    ix = {n: i for i, n in enumerate(names)}
    hips = P[:, ix['Hips']]; d = hips[-1] - hips[0]; dist = float(np.hypot(d[0], d[2])); T = (len(P) - 1) * dt
    leg = np.linalg.norm(P[:, ix['LeftLeg']] - P[:, ix['LeftUpLeg']], axis=1).mean() + np.linalg.norm(P[:, ix['LeftFoot']] - P[:, ix['LeftLeg']], axis=1).mean()
    f = np.array([d[0], 0, d[2]]) / (dist or 1)
    a = (P[:, ix['LeftFoot']] - P[:, ix['RightFoot']]) @ f
    cross = [i for i in range(1, len(a)) if a[i-1] < 0 <= a[i]]
    cyc = np.diff(cross) * dt if len(cross) > 1 else []
    print(f"{path.split('/')[-1]:12s} frames={len(P):4d} fps={1/dt:5.1f} T={T:5.2f}s dist={dist:5.2f}m speed={dist/T:4.2f}m/s leg={leg:.3f}m hipH={hips[:,1].mean():.3f} cycles={len(cyc)} cycleT={np.mean(cyc) if len(cyc) else 0:.3f}s stride={dist/T*np.mean(cyc) if len(cyc) else 0:.2f}m")
