"""filmpan.py <clip.mp4> <first second> <last second> <out.json> [anchor frame]
A film taken from a tripod by a camera that pans with the bowler: where the stumps are in every frame, and how far the
picture has drifted up or down. The stumps are found by their colour where they stand clear; the pan is measured by
following corners in the top of the picture (far trees) from each frame to the next and summing, the stumps' own movement
checks it, and the two together place the stumps while the bowler stands in front of them. Also printed, for the scale
and the angle of view: how tall the stumps stand in the picture (0.711 m out of the ground, 0.724 m with the bails) and
how far apart the outer two are seen (0.192 m between their centres when seen along the pitch, nothing from square).
Needs OpenCV and numpy. The colour limits and the band of trees suit one film; change them for another."""
import sys, json, cv2, numpy as np
clip, first, last, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]; anchor = int(sys.argv[5]) if len(sys.argv) > 5 else 60
cap = cv2.VideoCapture(clip); fps = cap.get(cv2.CAP_PROP_FPS); cap.set(cv2.CAP_PROP_POS_FRAMES, round(first * fps)); frames = []
while len(frames) <= round((last - first) * fps):
    ok, im = cap.read()
    if not ok: break
    frames.append(im)
WOOD = ((14, 80, 110), (36, 255, 255)); TREES = 108   # the stumps' colour in HSV; rows of the picture that hold only far trees
stumps = []
for n, im in enumerate(frames):
    mask = cv2.inRange(cv2.cvtColor(im, cv2.COLOR_BGR2HSV), *WOOD) > 0; H, W = mask.shape; tall = []
    for x in range(W):
        run = 0; top = None; longest = (0, 0, 0)
        for y in range(H):
            if mask[y, x]:
                if run == 0: top = y
                run += 1
                if run > longest[0]: longest = (run, top, y)
            else: run = 0
        if longest[0] >= 60: tall.append((x, longest[1], longest[2]))
    groups = []; cur = []
    for b in tall:
        if cur and b[0] - cur[-1][0] > 14: groups.append(cur); cur = []
        cur.append(b)
    if cur: groups.append(cur)
    groups = [g for g in groups if 12 <= len(g) <= 40]
    if not groups: stumps.append(None); continue
    g = max(groups, key=lambda g: np.median([b[2] - b[1] for b in g])); xs = [b[0] for b in g]
    stumps.append({'x': (min(xs) + max(xs)) / 2, 'wide': max(xs) - min(xs) + 1, 'top': float(np.median([b[1] for b in g])), 'foot': float(np.median([b[2] for b in g]))})
gray = [cv2.cvtColor(im, cv2.COLOR_BGR2GRAY) for im in frames]; shift = [(0.0, 0.0)]
for a, b in zip(gray, gray[1:]):
    pts = cv2.goodFeaturesToTrack(a[:TREES], 400, .01, 6)
    if pts is None: shift.append(shift[-1]); continue
    nxt, st, err = cv2.calcOpticalFlowPyrLK(a, b, pts, None, winSize=(21, 21), maxLevel=3); d = (nxt - pts)[st.ravel() == 1].reshape(-1, 2)
    shift.append((float(np.median(d[:, 0])), float(np.median(d[:, 1]))) if len(d) > 20 else shift[-1])
cum = np.cumsum(np.array(shift), axis=0)
# The stumps where they stand clear of the bowler: before he reaches them.
clear = [n for n, s in enumerate(stumps) if s and n <= anchor + 26]
A = np.array([[cum[n, 0], 1] for n in clear]); x = np.array([stumps[n]['x'] for n in clear]); k, c = np.linalg.lstsq(A, x, rcond=None)[0]; res = x - A @ [k, c]
print('stumps x = %.4f * background + %.1f over %d frames; rms %.2f px' % (k, c, len(clear), float(np.sqrt((res ** 2).mean()))))
print('colour run of the stumps: median height %.1f px, width of the set %.1f px (read the true top and foot from an enlarged frame: the colour stops at the makers\' marks and runs into a dry pitch)' % (float(np.median([stumps[n]['foot'] - stumps[n]['top'] for n in clear])), float(np.median([stumps[n]['wide'] for n in clear]))))
json.dump({'clip': clip.split('/')[-1], 'fps': fps, 'first': first, 'anchor': anchor, 'frames': [{'frame': n, 'stumpsX': round(float(k * cum[n, 0] + c), 2), 'dy': round(float(cum[n, 1] - cum[anchor, 1]), 2)} for n in range(len(frames))]}, open(out, 'w'), separators=(',', ':'))
print(len(frames), 'frames; the picture drifts %.1f px vertically over them' % float(cum[-1, 1] - cum[0, 1]))
