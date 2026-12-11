"""Stage Gnosi below /gnosi without changing existing public entry points."""
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
CANONICAL = 'https://ismigar.github.io'
ENTRY_POINTS = tuple(sorted(
    [*ROOT.glob('index*.html'), *ROOT.glob('changelog*.html'), ROOT/'privacy.html']
    + [p for d in ('learn', 'engineering', 'download') for p in (ROOT/d).rglob('*.html')]
))
PAGES = {p.relative_to(ROOT).as_posix() for p in ENTRY_POINTS}
ATTR = re.compile(r'''((?:href|src|poster|content)=)(["'])([^"']+)\2''')

def url_for(url):
    parts = urlsplit(url)
    path = parts.path
    if path == '/':
        path = '/gnosi/'
    elif path.lstrip('/') in PAGES or (path.lstrip('/') + 'index.html') in PAGES:
        path = '/gnosi' + path
    return parts._replace(path=path).geturl()

def relocate(value, source):
    if value.startswith('https://gnosi.temenosismael.org/'):
        return CANONICAL + url_for(value.removeprefix('https://gnosi.temenosismael.org'))
    if value.startswith(('#','//')) or urlsplit(value).scheme or not value:
        return value
    return url_for(urljoin('/' + source, value))

def render(path):
    source = path.relative_to(ROOT).as_posix()
    html = path.read_text()
    def replace(match):
        attr, quote, value = match.groups()
        if attr == 'content=' and not value.startswith('https://gnosi.temenosismael.org/'):
            return match.group(0)
        return attr + quote + relocate(value, source) + quote
    html = ATTR.sub(replace, html)
    return re.sub(r'https://gnosi\.temenosismael\.org(/[^"\s<]*)',
                  lambda m: CANONICAL + url_for(m[1]), html)

def main():
    check = '--check' in sys.argv
    dirty = []
    for path in ENTRY_POINTS:
        target = ROOT/'gnosi'/path.relative_to(ROOT)
        html = render(path)
        if check:
            if not target.is_file() or target.read_text() != html:
                dirty.append(str(target.relative_to(ROOT)))
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(html)
    if dirty:
        raise SystemExit('Regenerate staged Gnosi pages: ' + ', '.join(dirty))

if __name__ == '__main__':
    main()
