#!/usr/bin/env python
"""transcribe.py: what a listener with no script writes down. The one check of a voice that needs no ears.

  uv run --no-project --with faster-whisper python transcribe.py small vo/L1.mp3 vo/L2.mp3 ../out/reel.mp4 [--language pt]

Run it after `source kit/env.sh`: ffmpeg decodes the files, so sound files and video files both work. The language
comes from config.json, or from --language.
No prompt and no script go in: the model hears only the sound. Under a row it lists the words it was unsure of.
`small` is the judge. `base` is a weaker listener: a word that `small` gets and `base` loses is a word for your
ear. Read every row against the script. The model writes numbers as digits and a brand name by its sound.
The first run downloads the model into the user's cache. Run it when the PC has free memory.
"""
import os, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

args = sys.argv[1:]; language = os.environ.get('REELS_LANG', 'en')
if '--language' in args: i = args.index('--language'); language = args[i + 1]; del args[i:i + 2]
if len(args) < 2: sys.exit(__doc__)
sys.stdout.reconfigure(encoding='utf-8')
model = WhisperModel(args[0], device='cpu', compute_type='int8', cpu_threads=4)
for f in args[1:]:
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
    audio = np.frombuffer(pcm, dtype=np.float32)          # ffmpeg reads the file, so PyAV's version does not matter
    segments, info = model.transcribe(audio, language=language[:2], beam_size=5, condition_on_previous_text=False, word_timestamps=True)
    print('==', f, '(%.1f s)' % (len(audio) / 16000))
    for s in segments:
        print('%6.2f-%6.2f  %s' % (s.start, s.end, s.text.strip()))
        weak = ['%s(%.2f at %.2f)' % (w.word.strip(), w.probability, w.start) for w in s.words if w.probability < 0.6]
        if weak: print('        unsure:', ' '.join(weak))
