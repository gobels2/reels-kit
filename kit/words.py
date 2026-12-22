#!/usr/bin/env python
"""words.py: when each word of the narrator is said, for captions that follow the voice (M.captions in kit/moves.js).

  uv run --no-project --with faster-whisper python words.py [small] [vo/vo.json] [--language pt]

Run it in the reel's audio folder after `voice.py lines`, and after `source kit/env.sh` (ffmpeg decodes the files,
and the language comes from config.json).
A speech model hears each line (vo/L1.mp3 ...) and gives a time to each word that it hears. The words that go on screen are
the words of the script, not the words the model wrote: each word of the script takes the time of the heard word it matches,
and a word with no match gets a time between its neighbours. It writes vo/words.json:

  { "lines": [ { "line": 1, "seconds": 3.42, "words": [["Many", 0.06, 0.31], ["hours", 0.31, 0.62], ...] }, ... ] }

Times are seconds from the start of the line's file: add the line's start in the film. A line whose words matched badly
is printed with CHECK: look at a frame of its captions against the sound's times before you trust it.
The script's commas that are only for the voice are still in the words: take them out in film.js where they are wrong.
"""
import difflib, io, json, os, subprocess, sys, unicodedata

import numpy as np
from faster_whisper import WhisperModel

args = sys.argv[1:]; language = os.environ.get('REELS_LANG', 'en')
if '--language' in args: i = args.index('--language'); language = args[i + 1]; del args[i:i + 2]
size = args[0] if args and not args[0].endswith('.json') else 'small'
vo_json = next((a for a in args if a.endswith('.json')), 'vo/vo.json')
sys.stdout.reconfigure(encoding='utf-8')
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum())      # no accents, no punctuation, any alphabet

vo = json.load(io.open(vo_json, encoding='utf-8'))
folder = vo_json.rsplit('/', 1)[0] if '/' in vo_json else '.'
model = WhisperModel(size, device='cpu', compute_type='int8', cpu_threads=4)
out = []
for row in vo['lines']:
    f = '%s/L%d.mp3' % (folder, row['line'])
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
    audio = np.frombuffer(pcm, dtype=np.float32); length = len(audio) / 16000
    segments, _ = model.transcribe(audio, language=language[:2], beam_size=5, condition_on_previous_text=False, word_timestamps=True)
    heard = [(w.word.strip(), w.start, w.end) for s in segments for w in s.words if norm(w.word)]
    script = [w for w in row['text'].split() if norm(w)]
    times = [None] * len(script)
    sm = difflib.SequenceMatcher(None, [norm(w) for w in script], [norm(h[0]) for h in heard], autojunk=False)
    for a, b, n in sm.get_matching_blocks():
        for k in range(n): times[a + k] = (heard[b + k][1], heard[b + k][2])
    matched = sum(1 for t in times if t)
    i = 0
    while i < len(script):                                   # a run of words with no match shares the time between its neighbours, by length
        if times[i]: i += 1; continue
        j = i
        while j < len(script) and not times[j]: j += 1
        t0 = times[i - 1][1] if i else (heard[0][1] if heard else 0.0)
        t1 = times[j][0] if j < len(script) else (heard[-1][2] if heard else length)
        if t1 <= t0: t1 = t0 + 0.12 * (j - i)
        total = sum(len(norm(script[k])) for k in range(i, j)) or 1; t = t0
        for k in range(i, j):
            d = (t1 - t0) * len(norm(script[k])) / total; times[k] = (t, t + d); t += d
        i = j
    words = [[w, round(a, 2), round(b, 2)] for w, (a, b) in zip(script, times)]
    out.append({'line': row['line'], 'seconds': round(length, 2), 'words': words})
    flag = '' if matched >= len(script) - 1 else '   CHECK: %d of %d words matched what the model heard (%s)' % (matched, len(script), ' '.join(h[0] for h in heard))
    print('L%d  %s%s' % (row['line'], ' '.join('%s@%.2f' % (w, a) for w, a, _ in words), flag))
json.dump({'voice': vo.get('voice'), 'rate': vo.get('rate'), 'model': size, 'lines': out}, io.open('%s/words.json' % folder, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('wrote %s/words.json' % folder)
