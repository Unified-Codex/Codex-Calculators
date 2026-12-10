"""Read-only PC patch monitor. Only version numbers, links and digests leave this job."""
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from bs4 import BeautifulSoup
from catalog_io import download

INDEX = 'https://www.warframe.com/en/patch-notes/pc'
STATE = Path('.patch-watch/pc.json')


def versions(html):
    found = set()
    for link in BeautifulSoup(html, 'html.parser').select('a[href]'):
        url = urlsplit(link['href'])
        if url.netloc not in ('', 'www.warframe.com', 'warframe.com'):
            continue
        match = re.fullmatch(r'/(?:en/)?patch-notes/pc/(\d{1,4}(?:-\d{1,4}){1,4})/?', url.path, re.ASCII)
        if match:
            found.add(match[1])
    if not found:
        raise ValueError('No PC patch links found. Check the index layout.')
    return sorted(found, key=lambda key: tuple(map(int, key.split('-'))), reverse=True)


def digest(html):
    body = BeautifulSoup(html, 'html.parser').select_one('.record .content')
    if not body or len(body.get_text(strip=True)) < 40:
        raise ValueError('No readable PC patch body')
    plain = ' '.join(body.get_text(' ', strip=True).split())
    return hashlib.sha256(plain.encode()).hexdigest()


def scan(previous):
    latest = versions(download(INDEX, 30, 2_000_000).decode())
    if previous and latest[0] not in previous and not set(previous).intersection(latest):
        raise ValueError('No overlap with the last successful scan. Review the PC index.')
    if previous and tuple(map(int, latest[0].split('-'))) < max(tuple(map(int, v.split('-'))) for v in previous):
        raise ValueError('PC patch index went backwards')
    # Include intervening hotfixes after downtime. Recheck the two latest for edits.
    count = next((i for i, v in enumerate(latest) if v in previous), 0)
    current, report = {}, []
    for version in latest[:max(2, count + 1)]:
        url = INDEX + '/' + version
        fingerprint = digest(download(url, 45, 8_000_000).decode())
        current[version] = fingerprint
        label = ('Baseline' if not previous else 'New' if version not in previous else
                 'Edited' if fingerprint != previous[version] else 'Unchanged')
        report.append(f"- {label} [{version.replace('-', '.')}]({url}) ({fingerprint[:16]})")
    return current, report


if __name__ == '__main__':
    old = json.loads(STATE.read_text()) if STATE.exists() else {}
    new, lines = scan(old)
    summary = '## Warframe PC notes\n\n' + '\n'.join(lines) + '\n'
    print(summary)
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8') as out:
            out.write(summary)
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(new), encoding='utf8')
