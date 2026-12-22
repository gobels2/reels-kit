#!/usr/bin/env python
"""breakdown.py: the rhythm of a video, in numbers. For a reference video, and for your own draft beside it.

  python breakdown.py reel.mp4 [other.mp4 ...] [--sheet] [--json out.json]

It needs ffmpeg and ffprobe on PATH (`source kit/env.sh` finds them). It reads only the picture, small and grey.
For each file it prints:
  - the length, and every hard cut (more than 35 % of the picture changes in one frame) with the shot lengths
  - the hard changes that are not cuts (a thing that lands, a flash): a frame that changes 3 times more than its neighbours
  - for each second, how much of the picture changes from frame to frame (the mean share, in percent)
  - the half seconds in which almost nothing moves (under 0.5 % of the picture)
  - one line that sums up the first 3 seconds, where a viewer decides to stay
--sheet writes <name>-cuts.png beside the file: the frame after each of the first 18 cuts.

The numbers say how a video moves. They do not say if it is good: read the hook, the words and the topic yourself.
A reference video is material. Take its rhythm, never its words, pictures, music or brand.
"""
import json, os, shutil, subprocess, sys

W, H = 108, 192


def probe(path):
    if not os.path.isfile(path): sys.exit('breakdown.py: no such file: %s' % path)
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height:format=duration', '-of', 'json', path], capture_output=True, text=True).stdout
    j = json.loads(out or '{}')
    if not j.get('streams') or 'duration' not in j.get('format', {}): sys.exit('breakdown.py: this file has no video that ffprobe can read: %s' % path)
    st = j['streams'][0]; a, b = st['r_frame_rate'].split('/')
    return float(j['format']['duration']), float(a) / float(b), st['width'], st['height']


def measure(path):
    dur, fps, w, h = probe(path)
    rate = 30 if fps > 30.5 else fps                       # a 60 fps file is read at 30, so that files compare
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'fps=%s,scale=%d:%d,format=gray' % (rate, W, H), '-f', 'rawvideo', '-'], capture_output=True).stdout
    n, size = len(raw) // (W * H), W * H
    if n < 2: sys.exit('breakdown.py: this file has fewer than 2 frames: %s' % path)
    changed, mean = [0.0], [0.0]                           # per frame: share of pixels that changed by more than 4/255, and the mean change
    prev = raw[:size]
    for i in range(1, n):
        cur = raw[i * size:(i + 1) * size]
        c = s = 0
        for a, b in zip(cur, prev):
            d = a - b if a > b else b - a
            s += d
            if d > 4: c += 1
        changed.append(c / size); mean.append(s / size); prev = cur
    cuts = [i for i in range(1, n) if changed[i] > 0.35 and mean[i] > 12]
    cuts = [c for k, c in enumerate(cuts) if k == 0 or c - cuts[k - 1] > 2]                      # a flash is one cut, not two
    pops = []
    for i in range(3, n - 3):
        if i in cuts: continue
        near = sorted(mean[i - 3:i] + mean[i + 1:i + 4]); med = (near[2] + near[3]) / 2
        if mean[i] > 2 and mean[i] > 3 * max(med, 0.05) and not any(abs(i - c) <= 2 for c in cuts) and not (pops and i - pops[-1] <= 2): pops.append(i)
    secs = []
    for s in range(int(n / rate) + (1 if n % rate else 0)):
        part = changed[int(s * rate) + (1 if s == 0 else 0):int((s + 1) * rate)]
        secs.append(round(100 * sum(part) / len(part), 1) if part else 0.0)
    half = int(rate / 2); quiet = []
    for i in range(1, n - half):
        if max(changed[i:i + half]) < 0.005:
            if quiet and i / rate - quiet[-1][1] < 0.6: quiet[-1][1] = round((i + half) / rate, 2)
            else: quiet.append([round(i / rate, 2), round((i + half) / rate, 2)])
    t = lambda i: round(i / rate, 2)
    edges = [0] + cuts + [n]
    shots = [round((edges[k + 1] - edges[k]) / rate, 2) for k in range(len(edges) - 1)]
    first3 = [c for c in cuts if c / rate <= 3] + [p for p in pops if p / rate <= 3]
    return {'file': path, 'seconds': round(n / rate, 2), 'size': '%dx%d' % (w, h), 'fps': round(fps, 2),
            'cuts': [t(c) for c in cuts], 'shots': shots, 'hits': [t(p) for p in pops], 'moves_by_second': secs, 'quiet': quiet,
            'first3': {'hard_changes': len(first3), 'moves': secs[:3]}}


def sheet(path, cuts):
    if not cuts: return None
    out = os.path.splitext(path)[0] + '-cuts.png'; cuts = cuts[:18]
    sel = '+'.join('gte(t\\,%.3f)*lt(t\\,%.3f)' % (c + 0.05, c + 0.05 + 1 / 25) for c in cuts)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-vf', "select='%s',scale=216:-1,tile=6x%d:padding=4" % (sel, (len(cuts) + 5) // 6), '-frames:v', '1', '-fps_mode', 'passthrough', out])
    return out


def show(r):
    med = sorted(r['shots'])[len(r['shots']) // 2]
    print('\n== %s   %s s, %s, %s fps' % (os.path.basename(r['file']), r['seconds'], r['size'], r['fps']))
    print('cuts: %d   (%s)' % (len(r['cuts']), ', '.join('%.2f' % c for c in r['cuts'][:40]) or 'none'))
    print('shots: %d, the middle one lasts %.2f s, the longest %.2f s' % (len(r['shots']), med, max(r['shots'])))
    print('hits that are not cuts: %d   (%s)' % (len(r['hits']), ', '.join('%.2f' % c for c in r['hits'][:40]) or 'none'))
    print('picture that changes, by second (%%): %s' % ' '.join('%g' % v for v in r['moves_by_second']))
    print('half seconds with almost no motion: %s' % (', '.join('%.2f-%.2f' % (a, b) for a, b in r['quiet']) or 'none'))
    print('the first 3 s: %d hard change(s), and %s %% of the picture changes in seconds 1, 2 and 3' % (r['first3']['hard_changes'], ', '.join('%g' % v for v in r['first3']['moves'])))


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args: sys.exit(__doc__)
    want_sheet = '--sheet' in args; args = [a for a in args if a != '--sheet']
    out_json = None
    if '--json' in args:
        i = args.index('--json')
        if i + 1 == len(args): sys.exit('breakdown.py: --json needs a file name after it')
        out_json = args[i + 1]; del args[i:i + 2]
    if not args: sys.exit('breakdown.py: give at least one video file')
    if not (shutil.which('ffmpeg') and shutil.which('ffprobe')): sys.exit('breakdown.py: ffmpeg and ffprobe are not on PATH. In bash, `source kit/env.sh` looks for them')
    sys.stdout.reconfigure(encoding='utf-8')
    results = []
    for f in args:
        r = measure(f); results.append(r); show(r)
        if want_sheet:
            s = sheet(f, r['cuts']); print('sheet: %s' % (s or 'no cut, no sheet'))
    if out_json: json.dump(results, open(out_json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
