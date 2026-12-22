#!/usr/bin/env python
"""voice.py: the narrator of a reel. Two routes: your own recorded voice, or Microsoft Edge's neural voices.

Run it in the reel's audio folder, after `source kit/env.sh` (it needs ffmpeg and ffprobe on PATH).
script.txt has one spoken line per row.

  python voice.py own script.txt take1.m4a take2.m4a ...
      Your own voice: one recording for each row, in order. Writes vo/L1.mp3 ... and vo/vo.json, the length of
      each line. The film takes its times from that file. Nothing leaves the computer.

  python voice.py lines script.txt [--voice en-US-AriaNeural] [--rate +0%]
      Optional, through `uvx edge-tts`. It sends the text to Edge's read-aloud service from outside Edge: this is
      not an official use, and the service can change or stop. Writes the same files, and in vo.json also the
      start and end of each sentence. It needs uv (docs.astral.sh/uv). The voice and the rate come from config.json, or from the two options.

  python voice.py mix 0.2,4.6,9.1 music.wav final.wav [--seconds 14] [--music-db -4.5]
      Puts line k at the k-th start (seconds). The voice goes to -16 LUFS, the music is lowered and dips while
      the voice speaks, the whole goes to -14 LUFS. It prints how far the voice is over the music while it
      speaks: keep that between 10 and 17 dB (change --music-db).
"""
import array, io, json, math, os, re, shutil, subprocess, sys, time


def opt(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def lufs(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])


def length_of(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip())


def seconds(stamp):
    h, m, s = stamp.replace(',', '.').split(':')
    return int(h) * 3600 + int(m) * 60 + float(s)


def rows_of(text_file):
    return [r.strip() for r in io.open(text_file, encoding='utf-8-sig').read().splitlines() if r.strip()]   # -sig: Notepad's mark is not a word


def save(voice, rate, rows, result):
    json.dump({'voice': voice, 'rate': rate, 'lines': result}, io.open('vo/vo.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    words = sum(len(r.split()) for r in rows)
    total = sum(x['seconds'] for x in result)
    print('%d lines, %d words, %.1f s of voice (%d words a minute). Add the pauses and the holds: that is the film.' % (len(rows), words, total, words / total * 60))


def own(text_file, takes):
    rows = rows_of(text_file)
    if len(takes) != len(rows): sys.exit('%s has %d lines, and you gave %d recordings. Give one recording for each line, in order.' % (text_file, len(rows), len(takes)))
    os.makedirs('vo', exist_ok=True)
    result = []
    for i, (text, take) in enumerate(zip(rows, takes), 1):
        mp3 = 'vo/L%d.mp3' % i
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', take, '-vn', '-ac', '1', '-ar', '48000', '-b:a', '192k', mp3], check=True)
        result.append({'line': i, 'text': text, 'seconds': round(length_of(mp3), 2), 'sentences': []})
        print(i, result[-1]['seconds'], text)
    save('own', None, rows, result)


def lines(text_file):
    if not shutil.which('uvx'): sys.exit('voice.py: uv is not installed, and `lines` needs its command uvx. On Windows: winget install --id astral-sh.uv -e. Then open a new window.')
    voice, rate = opt('--voice', os.environ.get('REELS_VOICE', 'en-US-AriaNeural')), opt('--rate', os.environ.get('REELS_RATE', '+0%'))
    rows = rows_of(text_file)
    os.makedirs('vo', exist_ok=True)
    result = []
    for i, text in enumerate(rows, 1):
        txt, mp3, vtt = 'vo/L%d.txt' % i, 'vo/L%d.mp3' % i, 'vo/L%d.vtt' % i
        io.open(txt, 'w', encoding='utf-8', newline='').write(text)
        for attempt in range(5):                       # the service sometimes answers with no audio: ask again
            for f in (mp3, vtt):
                if os.path.exists(f): os.remove(f)
            subprocess.run(['uvx', 'edge-tts', '--voice', voice, '--rate=' + rate, '--file', txt, '--write-media', mp3, '--write-subtitles', vtt], capture_output=True, text=True)
            if os.path.exists(mp3) and os.path.getsize(mp3) > 2000 and os.path.exists(vtt): break
            time.sleep(3)
        else:
            sys.exit('line %d: no audio after 5 tries: %s' % (i, text))
        dur = length_of(mp3)
        cues = [[round(seconds(a), 2), round(seconds(b), 2), t.strip()] for a, b, t in re.findall(r'(\d\d:\d\d:\d\d[,.]\d+) --> (\d\d:\d\d:\d\d[,.]\d+)\s*\n(.+)', io.open(vtt, encoding='utf-8').read())]
        spoken = ' '.join(c[2] for c in cues)
        if re.sub(r'\W+', '', spoken.lower()) != re.sub(r'\W+', '', text.lower()): print('  CHECK line %d: the service timed "%s"' % (i, spoken))
        result.append({'line': i, 'text': text, 'seconds': round(dur, 2), 'sentences': cues})
        print(i, round(dur, 2), cues)
    save(voice, rate, rows, result)


def mix(starts, music, out):
    starts = [float(x) for x in starts.split(',')]
    length, music_db = float(opt('--seconds', '0')) or None, float(opt('--music-db', '-4.5'))
    for i, t in enumerate(starts):                     # nobody hears two voices at once here: the numbers must say it
        end, limit = t + length_of('vo/L%d.mp3' % (i + 1)), (starts[i + 1] if i + 1 < len(starts) else length)
        if limit and end > limit: sys.exit('line %d ends at %.2f s, after %.2f s (the next line, or the end of the film). Move the starts.' % (i + 1, end, limit))
    ins = sum([['-i', 'vo/L%d.mp3' % (i + 1)] for i in range(len(starts))], [])
    graph = ';'.join('[%d:a]adelay=%d:all=1[a%d]' % (i, round(t * 1000), i) for i, t in enumerate(starts))
    graph += ';' + ''.join('[a%d]' % i for i in range(len(starts))) + 'amix=inputs=%d:normalize=0,apad[out]' % len(starts)
    cut = ['-t', str(length)] if length else ['-shortest']
    run = lambda args: subprocess.run(['ffmpeg', '-y', '-v', 'error'] + args, check=True)
    run(ins + ['-i', music, '-filter_complex', graph, '-map', '[out]'] + (['-t', str(length)] if length else ['-t', str(max(starts) + 30)]) + ['-ar', '48000', '-ac', '2', 'vo/vo-raw.wav'])
    run(['-i', 'vo/vo-raw.wav', '-af', 'volume=%.2fdB' % (-16.0 - lufs('vo/vo-raw.wav')), 'vo/vo.wav'])
    duck = '[0:a]volume=%.1fdB[bg];[1:a]asplit=2[v1][v2];[bg][v1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=350[duck]' % music_db
    run(['-i', music, '-i', 'vo/vo.wav', '-filter_complex', duck + ';[v2]anullsink', '-map', '[duck]'] + cut + ['-ar', '48000', 'vo/duck.wav'])
    run(['-i', music, '-i', 'vo/vo.wav', '-filter_complex', duck + ';[duck][v2]amix=inputs=2:normalize=0[out]', '-map', '[out]'] + cut + ['-ar', '48000', 'vo/pre.wav'])
    run(['-i', 'vo/pre.wav', '-af', 'volume=%.2fdB,alimiter=limit=0.82:attack=5:release=60:level=disabled' % (-14.0 - lufs('vo/pre.wav')), '-ar', '48000', out])
    mono = lambda f: array.array('f', subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], capture_output=True).stdout)
    v, d = mono('vo/vo.wav'), mono('vo/duck.wav')
    sv = sd = 0.0
    for i in range(min(len(v), len(d))):
        if abs(v[i]) > 0.02: sv += v[i] * v[i]; sd += d[i] * d[i]
    over = 10 * math.log10(sv / max(sd, 1e-12))
    print('%s: %.1f LUFS. The voice is %.1f dB over the music while it speaks (%s).' % (out, lufs(out), over, 'good' if 10 <= over <= 17 else 'change --music-db: it must be 10 to 17'))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) >= 4 and sys.argv[1] == 'own': own(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) >= 3 and sys.argv[1] == 'lines': lines(sys.argv[2])
    elif len(sys.argv) >= 5 and sys.argv[1] == 'mix': mix(sys.argv[2], sys.argv[3], sys.argv[4])
    else: sys.exit(__doc__)
