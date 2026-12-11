"""BVH reader: joint world positions per frame, in metres, for the CMU database (ASF length unit 0.45 in)."""
import numpy as np, re
UNIT = 0.0254 / 0.45
def load(path):
    toks = open(path, encoding='ascii', errors='replace').read().split()
    i = 0; joints = []; stack = []
    def rot(axis, deg):
        c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
        if axis == 'X': return np.array([[1,0,0],[0,c,-s],[0,s,c]])
        if axis == 'Y': return np.array([[c,0,s],[0,1,0],[-s,0,c]])
        return np.array([[c,-s,0],[s,c,0],[0,0,1]])
    while toks[i] != 'MOTION':
        t = toks[i]
        if t in ('ROOT', 'JOINT'):
            joints.append({'name': toks[i+1], 'parent': stack[-1] if stack else -1, 'offset': None, 'channels': []}); i += 2
        elif t == 'End':
            joints.append({'name': joints[stack[-1]]['name'] + '_end', 'parent': stack[-1], 'offset': None, 'channels': []}); i += 2
        elif t == '{': stack.append(len(joints) - 1); i += 1
        elif t == '}': stack.pop(); i += 1
        elif t == 'OFFSET': joints[stack[-1]]['offset'] = np.array(list(map(float, toks[i+1:i+4]))); i += 4
        elif t == 'CHANNELS':
            n = int(toks[i+1]); joints[stack[-1]]['channels'] = toks[i+2:i+2+n]; i += 2 + n
        else: i += 1
    frames = int(toks[toks.index('Frames:', i) + 1]); k = toks.index('Time:', i); dt = float(toks[k+1])
    data = np.array(list(map(float, toks[k+2:])), dtype=float).reshape(frames, -1)
    names = [j['name'] for j in joints]; out = np.zeros((frames, len(joints), 3))
    for f in range(frames):
        col = 0; R = [None] * len(joints); P = [None] * len(joints)
        for n, j in enumerate(joints):
            pos = j['offset'].copy(); r = np.eye(3)
            for ch in j['channels']:
                val = data[f, col]; col += 1
                if ch.endswith('position'): pos['XYZ'.index(ch[0])] = val if j['parent'] < 0 else pos['XYZ'.index(ch[0])] + val
                else: r = r @ rot(ch[0], val)
            if j['parent'] < 0: P[n] = pos; R[n] = r
            else: P[n] = P[j['parent']] + R[j['parent']] @ pos; R[n] = R[j['parent']] @ r
            out[f, n] = P[n]
    return names, out * UNIT, dt
