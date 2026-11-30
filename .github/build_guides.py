"""Render the Markdown tutorials for GitHub Pages; Markdown remains the source."""
from html import escape
from pathlib import Path
import re
from urllib.parse import urljoin

import markdown

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = 'https://der-modellmann.github.io/Openhab-Public/'
REPO = 'https://github.com/Der-Modellmann/Openhab-Public/blob/main/guides/'
GUIDES = {
    'mqtt-tasmota': ('openHAB 5: Tasmota über MQTT schalten', 'Ein Tasmota-Relais mit openHAB 5 verbinden: Broker, MQTT-Topics, Thing, Item und Rückmeldung Schritt für Schritt.'),
    'wled': ('openHAB 5: WLED-Farbe und Helligkeit steuern', 'Ein WLED-Segment in openHAB 5 einbinden: minimale Thing- und Item-Konfiguration für Farbe und Helligkeit.'),
}


def build():
    output = ROOT / 'docs' / 'guides'
    output.mkdir(exist_ok=True)
    for slug, (title, description) in GUIDES.items():
        source = (ROOT / 'guides' / f'{slug}.md').read_text(encoding='utf-8')
        body = markdown.markdown(source, extensions=['fenced_code', 'tables'])
        # Relative source links must point to the repository, not the Pages tree.
        body = re.sub(r'href="([^"#][^"]*)"', lambda m: 'href="' + escape(urljoin(REPO + slug + '.md', m[1]), quote=True) + '"', body)
        canonical = PUBLIC + 'guides/' + slug + '.html'
        page = f'''<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(description, quote=True)}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="{escape(title, quote=True)}">
  <meta property="og:description" content="{escape(description, quote=True)}">
  <meta property="og:url" content="{canonical}">
  <meta name="twitter:card" content="summary">
  <link rel="stylesheet" href="../guides.css?v=20261130-2">
</head>
<body>
  <a class="skip-link" href="#inhalt">Zum Inhalt</a>
  <header><nav aria-label="Navigation"><a class="brand" href="../index.html">openHAB<span class="brand-divider">/</span><span class="brand-author">Der-Modellmann</span></a><a href="https://github.com/Der-Modellmann/Openhab-Public">GitHub</a></nav></header>
  <main id="inhalt"><article>{body}</article>
  <aside aria-label="Weitere Anleitungen"><h2>Weiterlesen</h2><ul><li><a href="mqtt-tasmota.html">Tasmota über MQTT</a></li><li><a href="wled.html">WLED steuern</a></li><li><a href="{REPO}README.md">Alle Beispiele und Dateiverweise</a></li></ul></aside></main>
  <footer><a href="{REPO}{slug}.md">Markdown-Quelle auf GitHub</a> · Konfiguration unter MIT-Lizenz</footer>
</body>
</html>
'''
        (output / f'{slug}.html').write_text(page, encoding='utf-8')
        print(f'Rendered {slug}.html')


if __name__ == '__main__':
    build()
