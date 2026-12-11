"""track.py <clip> <out.json> [t0 t1 x0 y0 x1 y1 maxside]: pose landmarks for one person through a clip.
Crop is given as fractions of the frame. Image landmarks are stored in whole-frame fractions, world landmarks in metres about the hips."""
import sys, json, cv2, mediapipe as mp
clip, out = sys.argv[1], sys.argv[2]
a = [float(v) for v in sys.argv[3:]]; t0, t1 = (a[0], a[1]) if len(a) >= 2 else (0, 1e9)
x0, y0, x1, y1 = a[2:6] if len(a) >= 6 else (0, 0, 1, 1); maxside = int(a[6]) if len(a) >= 7 else 1280
cap = cv2.VideoCapture(clip); fps = cap.get(cv2.CAP_PROP_FPS); W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
frames = []; n = -1
with mp.solutions.pose.Pose(static_image_mode=False, model_complexity=2, smooth_landmarks=True, min_detection_confidence=.5, min_tracking_confidence=.5) as pose:
    while True:
        ok, img = cap.read()
        if not ok: break
        n += 1; t = n / fps
        if t < t0: continue
        if t > t1: break
        h, w = img.shape[:2]; cx0, cy0, cx1, cy1 = int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h); crop = img[cy0:cy1, cx0:cx1]
        s = maxside / max(crop.shape[:2])
        if s < 1: crop = cv2.resize(crop, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        r = pose.process(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
        if not r.pose_landmarks: frames.append({'t': round(t, 4)}); continue
        frames.append({'t': round(t, 4),
                       'image': [[round(x0 + p.x * (x1 - x0), 5), round(y0 + p.y * (y1 - y0), 5), round(p.z * (x1 - x0), 5), round(p.visibility, 3)] for p in r.pose_landmarks.landmark],
                       'world': [[round(p.x, 4), round(p.y, 4), round(p.z, 4)] for p in r.pose_world_landmarks.landmark]})
json.dump({'clip': clip.split('/')[-1], 'fps': fps, 'width': W, 'height': H, 'crop': [x0, y0, x1, y1], 'frames': frames}, open(out, 'w'))
print(clip.split('/')[-1], len(frames), 'frames,', sum('world' in f for f in frames), 'with a pose')
