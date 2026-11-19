#!/usr/bin/env python3
"""Fetch the CC0 animal recordings listed in SOUNDS from freesound.org, verify each one is
Creative Commons 0 on its own page, cut the loudest short window, encode to a small mono mp3
and write assets/sounds/SOURCES.json (used to build the table in ASSETS.md).
Usage: python3 tools/fetch-sounds.py   (needs ffmpeg + requests + bs4; only run by a maintainer)"""
import json, os, subprocess, sys, time, array, requests
from bs4 import BeautifulSoup

H = {'User-Agent': 'Mozilla/5.0'}
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
# name: (freesound user, sound id, max seconds to keep, start hint seconds or None, loudness trim)
SOUNDS = {
  'cow': ('Mystikuum', 401636, 2.6, None), 'pig': ('qubodup', 442906, 1.2, None), 'sheep': ('michaelperfect', 710300, 1.8, None),
  'goat': ('Kinoton', 581240, 2.4, None), 'horse': ('dontwanttobehere', 656661, 2.6, None), 'dog': ('aunrea', 495658, 1.6, None),
  'cat': ('tuberatanka', 110011, 1.6, None), 'rooster': ('jsbarrett', 200339, 2.6, None), 'duck': ('DigPro120', 558858, 1.7, None),
  'chick': ('TheKingOfGeeks360', 826677, 1.8, None), 'goose': ('jahjahjahjah', 805297, 1.0, None), 'donkey': ('StarNinjas37', 560692, 1.9, None),
  'frog': ('egomassive', 536759, 0.8, None), 'owl': ('Gerent', 558396, 2.4, None), 'fox': ('Setzilla', 173208, 1.6, None),
  'bird': ('alegemaate', 233254, 1.2, None), 'whale': ('muri_kuri', 684188, 2.8, None), 'bee': ('DrDufus', 462875, 1.6, None),
  'elephant': ('D.jones', 527845, 2.2, None), 'lion': ('iut_Paris8', 567803, 2.1, None), 'monkey': ('wilika2', 588625, 2.2, None),
  'parrot': ('Breviceps', 535815, 2.0, None), 'penguin': ('Breviceps', 705839, 1.0, None), 'seal': ('Diim_1', 849186, 2.0, None),
  'wolf': ('JoseAgudelo', 472402, 3.0, None), 'deer': ('msantoro11', 351113, 2.4, None), 'zebra': ('TheKingOfGeeks360', 850661, 2.4, None),
  'hippo': ('cmp1', 759858, 2.4, None), 'crocodile': ('iwanPlays', 511430, 2.0, None), 'swan': ('TheKingOfGeeks360', 879963, 1.5, None),
  'flamingo': ('Breviceps', 535778, 2.2, None), 'eagle': ('GrayEpic', 697363, 2.1, None), 'mouse': ('Breviceps', 445958, 0.6, None),
  'tiger': ('Vaporpup', 571288, 1.4, None), 'toucan': ('TheKingOfGeeks360', 845715, 1.8, None), 'crow': ('Jofae', 361470, 0.7, None),
  'cricket': ('Breviceps', 583074, 1.6, None),
}

def page(user, sid):
    for i in range(5):
        r = requests.get(f'https://freesound.org/people/{user}/sounds/{sid}/', headers=H, timeout=30)
        if r.status_code == 200: break
        time.sleep(3)
    r.raise_for_status()
    s = BeautifulSoup(r.text, 'html.parser')
    lic = next((a.text.strip() for a in s.find_all('a', href=True) if 'creativecommons.org' in a['href']), '')
    lic_url = next((a['href'] for a in s.find_all('a', href=True) if 'creativecommons.org' in a['href']), '')
    p = s.select_one('.bw-player')
    return dict(title=p['data-title'], user=p['data-username'] or user, mp3=p['data-mp3'].replace('-lq.', '-hq.'), license=lic, license_url=lic_url)

def best_window(pcm, rate, keep):
    n = int(rate * keep)
    if len(pcm) <= n: return 0, len(pcm)
    step = int(rate * 0.05); env = [sum(abs(x) for x in pcm[i:i + step]) / step for i in range(0, len(pcm) - step, step)]
    w = max(1, int(keep / 0.05)); best, bi = -1, 0
    acc = sum(env[:w])
    for i in range(0, len(env) - w + 1):
        if i: acc += env[i + w - 1] - env[i - 1]
        if acc > best: best, bi = acc, i
    start = max(0, bi * step - int(rate * 0.05))
    return start, min(len(pcm), start + n)

def main():
    os.makedirs(OUT, exist_ok=True); meta = {}
    for name, (user, sid, keep, _) in SOUNDS.items():
        info = page(user, sid)
        assert info['license'] == 'Creative Commons 0', (name, info['license'])   # CC0 only, checked on the sound's own page
        raw = requests.get(info['mp3'], headers=H, timeout=60).content
        src = f'/tmp/_fs_{sid}.mp3'; open(src, 'wb').write(raw)
        pcm_b = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
        pcm = array.array('h'); pcm.frombytes(pcm_b)
        a, b = best_window(pcm, 16000, keep)
        # trim leading/trailing near-silence inside the window
        thr = max(300, max(abs(x) for x in pcm[a:b]) * 0.04)
        while a < b and abs(pcm[a]) < thr: a += 1
        while b > a and abs(pcm[b - 1]) < thr: b -= 1
        a = max(0, a - 400); b = min(len(pcm), b + 800)
        out = os.path.join(OUT, name + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a/16000:.3f}', '-t', f'{(b-a)/16000:.3f}', '-i', src, '-ac', '1', '-ar', '22050',
                        '-af', 'afade=t=in:d=0.01,afade=t=out:st=%.3f:d=0.08' % max(0, (b - a) / 16000 - 0.08), '-codec:a', 'libmp3lame', '-b:a', '40k', out], check=True)
        meta[name] = dict(file=f'assets/sounds/{name}.mp3', freesound_id=sid, title=info['title'], author=info['user'],
                          source=f'https://freesound.org/people/{user}/sounds/{sid}/', license=info['license'], license_url=info['license_url'],
                          bytes=os.path.getsize(out), seconds=round((b - a) / 16000, 2))
        print(name, meta[name]['bytes'], meta[name]['seconds'], info['title'][:40]); time.sleep(0.7)
    json.dump(meta, open(os.path.join(OUT, 'SOURCES.json'), 'w'), indent=1, ensure_ascii=False)

if __name__ == '__main__': main()
