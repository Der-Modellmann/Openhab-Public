"""Build the tutorial website and navigation from guides/catalog.json."""
from html import escape
from pathlib import Path
import json
import re
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

import markdown

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = 'https://der-modellmann.github.io/Openhab-Public/'
REPO = 'https://github.com/Der-Modellmann/Openhab-Public/blob/main/guides/'
CATALOG = json.loads((ROOT / 'guides/catalog.json').read_text(encoding='utf-8'))
REFERENCES = [{'slug': 'begriffe', 'title': 'Begriffe einfach erklärt',
               'description': 'Deutsche Erklärungen zu openHAB und MQTT mit Beispielen und Links zum Nachlesen.',
               'group': 'Nachschlagen', 'requirement': 'Ohne Vorkenntnisse'}]
PAGES = CATALOG + REFERENCES
SLUGS = {guide['slug'] for guide in PAGES}
STYLE = '20261130-3'


def listing(prefix='', heading='h2'):
    parts = []
    for group in dict.fromkeys(guide['group'] for guide in CATALOG):
        parts.append(f'<div class="tutorial-group"><{heading}>{escape(group)}</{heading}><ul class="tutorial-list">')
        for guide in CATALOG:
            if guide['group'] != group:
                continue
            parts.append(
                f'<li><a href="{prefix}{guide["slug"]}.html">{escape(guide["title"])}</a>'
                f'<p>{escape(guide["description"])}</p>'
                f'<span class="small-note">{escape(guide["requirement"])}</span></li>'
            )
        parts.append('</ul></div>')
    return '\n'.join(parts)


def source_link(match, slug):
    target = match[1]
    url = urlsplit(target)
    if url.scheme or url.netloc or target.startswith('#'):
        return match[0]
    if url.path == 'README.md':
        dest = 'index.html'
    elif url.path.endswith('.md') and url.path[:-3] in SLUGS:
        dest = url.path[:-3] + '.html'
    else:
        dest = urljoin(REPO + slug + '.md', target)
        return 'href="' + escape(dest, quote=True) + '"'
    if url.fragment:
        dest += '#' + url.fragment
    return 'href="' + escape(dest, quote=True) + '"'


def shell(title, description, canonical, body, footer):
    page_title = title + (' · Der-Modellmann' if 'openHAB 5' in title else ' | openHAB 5 · Der-Modellmann')
    return f'''<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(page_title)}</title>
  <meta name="description" content="{escape(description, quote=True)}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="{escape(title, quote=True)}">
  <meta property="og:description" content="{escape(description, quote=True)}">
  <meta property="og:url" content="{canonical}">
  <meta name="twitter:card" content="summary">
  <link rel="stylesheet" href="../guides.css?v={STYLE}">
</head>
<body>
  <a class="skip-link" href="#inhalt">Zum Inhalt</a>
  <header><nav aria-label="Navigation"><a class="brand" href="../index.html">openHAB<span class="brand-divider">/</span><span class="brand-author">Der-Modellmann</span></a><div class="nav-links"><a href="index.html">Anleitungen</a><a href="begriffe.html">Begriffe</a></div></nav></header>
  <main id="inhalt">{body}</main>
  <footer>{footer}</footer>
</body>
</html>
'''


def build():
    if len(SLUGS) != len(PAGES):
        raise ValueError('Duplicate tutorial slug')
    output = ROOT / 'docs/guides'
    output.mkdir(exist_ok=True)
    for position, guide in enumerate(PAGES):
        slug = guide['slug']
        if not re.fullmatch(r'[a-z0-9-]+', slug):
            raise ValueError(f'Invalid slug: {slug}')
        source = (ROOT / 'guides' / f'{slug}.md').read_text(encoding='utf-8')
        md = markdown.Markdown(extensions=['fenced_code', 'tables', 'toc'],
                               extension_configs={'toc': {'toc_depth': '2-3'}})
        body = md.convert(source)
        body = re.sub(r'href="([^"]+)"', lambda match: source_link(match, slug), body)
        body = re.sub(r'(<table>.*?</table>)', r'<div class="table-scroll">\1</div>', body, flags=re.S)
        # Keep the heading above the optional table of contents.
        heading, remainder = body.split('</h1>', 1)
        contents = f'<details class="guide-contents"><summary>Inhalt dieser Anleitung</summary>{md.toc}</details>'
        intro = f'<p class="small-note guide-category">{escape(guide["group"])} · {escape(guide["requirement"])}</p>'
        article = f'<p class="breadcrumb"><a href="index.html">Alle Anleitungen</a></p><article>{intro}{heading}</h1>{contents}{remainder}</article>'
        note = '<p class="usage-note">Prüfstand: Anhand der Dokumentation geprüft. Die Beispiele dieser Sammlung wurden nicht in einer separaten openHAB-Testinstallation ausgeführt. Prüfe sie zunächst mit Test-Items und deiner Add-on-Version.</p>'
        if slug == 'begriffe':
            note = ''
        following = CATALOG[(position + 1) % len(CATALOG)] if slug != 'begriffe' else CATALOG[0]
        navigation = f'<nav class="guide-next" aria-label="Weitere Anleitungen"><a href="index.html">Zur Übersicht</a><a href="{following["slug"]}.html">Weiterlesen: {escape(following["title"])}</a></nav>'
        page = shell(guide['title'], guide['description'], PUBLIC + f'guides/{slug}.html',
                     article + note + navigation,
                     f'<a href="{REPO}{slug}.md">Markdown-Quelle auf GitHub</a> · Konfiguration unter MIT-Lizenz')
        (output / f'{slug}.html').write_text(page, encoding='utf-8')
        print(f'Rendered {slug}.html')

    description = 'Zwölf verständliche Anleitungen zu Items, MQTT, Tasmota, WLED, Regeln, Astro, JavaScript und Messwertverläufen.'
    body = ('<p class="breadcrumb"><a href="../index.html">Projektübersicht</a></p>'
            '<h1>Anleitungen für openHAB 5</h1>'
            '<p>Neu bei openHAB? Im <a href="begriffe.html">Begriffslexikon</a> findest du kurze deutsche Erklärungen. Verlinkte Fachwörter in den Anleitungen führen direkt zur passenden Stelle.</p>'
            '<p>Wenn du neu anfängst, starte mit dem ersten Item und der kleinen Bedienseite. Für die anderen Themen findest du die nötigen Voraussetzungen direkt bei der Anleitung.</p>'
            '<p>Mit <code>conf/</code> ist der Konfigurationsordner deiner eigenen openHAB-Installation gemeint. Test-Items haben eigene Namen und können neben den bestehenden Items angelegt werden.</p>'
            + listing()
            + '<p class="usage-note">Die Sammlung ist für textbasierte Konfiguration gedacht. Befehle und Updates werden Schritt für Schritt geprüft. Eine vollständige Laufzeitprüfung in einer separaten openHAB-Installation steht aus.</p>')
    (output / 'index.html').write_text(shell('Anleitungen für openHAB 5', description,
        PUBLIC + 'guides/index.html', body,
        '<a href="' + REPO + 'README.md">Übersicht auf GitHub</a> · Der-Modellmann'), encoding='utf-8')

    home = ROOT / 'docs/index.html'
    text = home.read_text(encoding='utf-8')
    content = ('<!-- tutorials:start -->\n'
               '<p class="section-description">Zwölf Anleitungen mit kleinen Beispielen und konkreten Prüfschritten. Beginne beim Einstieg oder wähle direkt ein Thema.</p>\n'
               '<p><a href="guides/begriffe.html">Fachbegriffe einfach erklärt</a> – zum Nachschlagen während des Lesens.</p>\n'
               + listing('guides/', 'h3')
               + '\n<p class="small-note"><a href="guides/index.html">Alle Anleitungen auf einer eigenen Seite</a></p>\n'
               '<!-- tutorials:end -->')
    text, replacements = re.subn(r'<!-- tutorials:start -->.*?<!-- tutorials:end -->', lambda _: content, text, flags=re.S)
    if replacements != 1:
        raise ValueError('Expected exactly one tutorial block in docs/index.html')
    home.write_text(text, encoding='utf-8')

    sitemap = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in ['', 'guides/index.html'] + [f'guides/{guide["slug"]}.html' for guide in PAGES]:
        ET.SubElement(ET.SubElement(sitemap, 'url'), 'loc').text = PUBLIC + path
    ET.indent(sitemap)
    ET.ElementTree(sitemap).write(ROOT / 'docs/sitemap.xml', encoding='utf-8', xml_declaration=True)


if __name__ == '__main__':
    build()
