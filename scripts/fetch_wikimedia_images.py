"""Download the Wikimedia Commons images listed in scripts/wikimedia-images.json
into public/flags/thematic/, so thematic flags are served from knowflags.com
instead of being hotlinked. Existing files are kept. Run by
.github/workflows/wikimedia-images.yml; afterwards, point thematic_flags.image_url
to the local path (the manifest's "local" value)."""
import json, os, time, requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'KnowflagsBot/1.0 (https://knowflags.com; knowflags.team@gmail.com)'}
manifest = json.load(open(os.path.join(ROOT, 'scripts', 'wikimedia-images.json'), encoding='utf-8'))

ok = skipped = failed = 0
for slug, item in manifest.items():
    dest = os.path.join(ROOT, 'public', item['local'].lstrip('/'))
    if os.path.exists(dest):
        skipped += 1
        continue
    for attempt in range(6):
        r = requests.get(item['url'], headers=UA, timeout=60)
        if r.status_code == 429:
            time.sleep(min(int(r.headers.get('retry-after', 30)), 120))
            continue
        break
    if r.status_code != 200:
        print(f'FAIL {slug} {r.status_code}')
        failed += 1
        continue
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, 'wb') as f:
        f.write(r.content)
    ok += 1
    time.sleep(1)
print(f'downloaded {ok}, already there {skipped}, failed {failed}')
