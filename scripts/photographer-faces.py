"""Where the face is in each photographer's picture, so that the Photographers page can stand them side by side with their heads level.

    python scripts/photographer-faces.py yunet.onnx app/user/photographers/faces.json

Needs opencv-python-headless and the YuNet model (github.com/opencv/opencv_zoo, face_detection_yunet_2023mar.onnx). It finds that there is
a face and where, nothing about whose. Written per picture name: [across, down, height of the face] in 0 to 1, the picture's size,
and how light the face is, 0 to 255.
A picture without a face (a logo) gets the colour of its edge instead. Run it again now and then: somebody who is missing from the file
is shown too, only cut by a general rule.
"""
import concurrent.futures as cf, json, sys, urllib.parse, urllib.request
import cv2, numpy as np

cv2.utils.logging.setLogLevel(cv2.utils.logging.LOG_LEVEL_ERROR)

API = 'https://backend.connekyt.com/api/remote/public/photographers/cards?size=50&sort=newest&page='


def get(url):
    url = urllib.parse.quote(url, safe=':/?&=%')
    for _ in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        except Exception as e:
            last = e
    print('not read', url[-60:], last)


def look(url):
    raw = get(url)
    img = None if not raw else cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return None
    h, w = img.shape[:2]
    k = 640 / max(w, h)
    small = cv2.resize(img, (max(1, round(w * k)), max(1, round(h * k))), interpolation=cv2.INTER_AREA)
    found = cv2.FaceDetectorYN_create(sys.argv[1], '', (small.shape[1], small.shape[0]), 0.72).detect(small)[1]
    faces = [] if found is None else [f for f in found if f[3] > 0.06 * small.shape[0]]
    # Several people: which of them is the photographer cannot be known.
    if len(faces) == 1 or (len(faces) > 1 and sorted(f[2] * f[3] for f in faces)[-1] > 3 * sorted(f[2] * f[3] for f in faces)[-2]):
        x, y, fw, fh = max(faces, key=lambda f: f[2] * f[3])[:4]
        skin = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)[max(0, int(y)):int(y + fh), max(0, int(x)):int(x + fw)]
        return [round(float((x + fw / 2) / small.shape[1]), 3), round(float((y + fh / 2) / small.shape[0]), 3), round(float(fh / small.shape[0]), 3), w, h, round(float(skin.mean()))]
    if faces:
        return [w, h]
    edge = np.concatenate([small[:4].reshape(-1, 3), small[-4:].reshape(-1, 3), small[:, :4].reshape(-1, 3), small[:, -4:].reshape(-1, 3)])
    b, g, r = np.median(edge, axis=0).astype(int)
    # An even edge is the ground of a logo; anything else is a photo without a face.
    return [w, h, f'#{r:02x}{g:02x}{b:02x}'] if np.mean(np.abs(edge - np.median(edge, axis=0))) < 9 else [w, h]


people, page = [], 0
while True:
    data = json.loads(get(API + str(page)))['data']
    people += data['content']
    page += 1
    if page >= data['totalPages']:
        break
urls = sorted({p['avatar'] for p in people if p.get('avatar')})
with cf.ThreadPoolExecutor(6) as pool:
    out = {u.rsplit('/', 1)[-1]: v for u, v in zip(urls, pool.map(look, urls)) if v}
with open(sys.argv[2], 'w', encoding='utf-8', newline='\n') as f:
    f.write('{\n' + ',\n'.join(f'{json.dumps(k)}:{json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + '\n}\n')
print(len(people), 'people,', sum(len(v) == 6 for v in out.values()), 'faces,', sum(len(v) == 3 for v in out.values()), 'logos')
