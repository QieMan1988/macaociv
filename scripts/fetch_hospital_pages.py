"""Fetch the two website documents for optional historical hospital verification."""
from pathlib import Path
from urllib.request import Request, urlopen

target = Path(__file__).resolve().parents[1] / 'research/hospital-land-20261128'
sources = {'hospital-contact.html': 'https://www.cmm-pumch.gov.mo/about/',
           'hospital-transport.html': 'https://www.cmm-pumch.gov.mo/transportation-guide/'}
for name, url in sources.items():
    dest = target / name
    if dest.exists():
        continue
    with urlopen(Request(url, headers={'User-Agent': 'MacaoCiv data verification'}), timeout=30) as response:
        page = response.read()
    if b'openstreetmap.org' not in page.lower():
        raise ValueError(f'{name}: the published page has changed; review it before rebuilding.')
    temp = dest.with_suffix('.tmp')
    temp.write_bytes(page)
    temp.replace(dest)
