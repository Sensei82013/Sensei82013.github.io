"""Build the About page from Tobi's GitHub profile README (Sensei82013/Sensei82013).

Called by tools/sync_project_pages.py for the config's "about" entry. The words
and pictures come from GitHub's own rendering of the README; this file only
maps them onto the About page's layout (about/about.css):

- The README's first table (the one with the h1) becomes the intro: the text
  cell on the left, its picture on the right.
- Any other table before the first h2 becomes a two-column block (text beside
  a picture), such as the interests list beside the koi.
- Each h2 starts a section. A table in it becomes that section's figures: every
  paragraph holding a picture is one figure, and the rest of the paragraph is
  its caption. The config's "layouts" names the About layout for each section
  by its heading's anchor: "columns" keeps each table cell as a stacked column
  (the photo masonry), any other value lays the figures out in one row with that
  class. A section with no entry gets "columns" when a cell holds more than one
  picture and a plain row otherwise.
- Anything else in the README (paragraphs, lists) is kept as it is.

Repo pictures are copied to about/repo/ (WebP stays as it is). Pictures named in
"live_images", like the koi that a workflow redraws every day, are shown straight
from GitHub so the page doesn't need a commit each time they change. The page is
only rewritten when the README or its pictures change.
"""
import hashlib
import html
import os
import re
import shutil
from html.parser import HTMLParser

from sync_project_pages import SITE, MAX_EDGE, Image, git, readme_html, ensure_clone, check_clone, slug_name

VOID = {'br', 'img', 'hr', 'wbr'}
KEEP_ATTRS = {'a': ('href',), 'img': ('src', 'alt'), 'td': (), 'th': ()}
DROP_TAGS = {'markdown-accessiblity-table', 'tbody', 'thead'}


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs or {}), parent, []

    def find_all(self, tag):
        for c in self.children:
            if isinstance(c, Node):
                if c.tag == tag:
                    yield c
                yield from c.find_all(tag)

    def find(self, tag):
        return next(self.find_all(tag), None)


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node('root')

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def parse(text):
    t = Tree()
    t.feed(text)
    t.close()
    return t.root


class Writer:
    """Serialises README nodes for the page, rewriting pictures and links."""

    def __init__(self, cfg, repo_dir, branch, page_dir):
        self.cfg, self.repo_dir, self.branch, self.page_dir = cfg, repo_dir, branch, page_dir
        self.img_dir = os.path.join(page_dir, 'repo')
        self.first = True
        self.live = set(cfg.get('live_images', []))

    def picture(self, node):
        src = html.unescape(node.attrs.get('src', ''))
        alt = html.escape(node.attrs.get('alt', '') or '')
        if re.match(r'^[a-z]+:', src):
            href, size = src, ''
        else:
            rel = os.path.normpath(src.split('#')[0].split('?')[0]).replace(os.sep, '/')
            path = os.path.join(self.repo_dir, rel)
            if not os.path.isfile(path) or rel.startswith('..'):
                return ''
            w, h = self.size(path)
            size = f' width="{w}" height="{h}"' if w else ''
            if rel in self.live:
                href = f"https://raw.githubusercontent.com/{self.cfg['repo']}/{self.branch}/{rel}"
            else:
                href = self.copy(path, rel)
        load = ' fetchpriority="high"' if self.first else ' loading="lazy"'
        self.first = False
        return f'<img src="{html.escape(href)}"{size} alt="{alt}"{load} decoding="async">'

    @staticmethod
    def size(path):
        if Image is None or path.lower().endswith('.svg'):
            return None, None
        with Image.open(path) as im:
            return im.size

    def copy(self, path, rel):
        os.makedirs(self.img_dir, exist_ok=True)
        ext = os.path.splitext(path)[1].lower()
        small = Image is None or max(self.size(path) or (0,)) <= MAX_EDGE
        if ext in ('.webp', '.svg', '.gif') and small:
            name = slug_name(os.path.basename(rel)) + ext
            shutil.copyfile(path, os.path.join(self.img_dir, name))
        else:
            name = slug_name(os.path.basename(rel)) + '.webp'
            with Image.open(path) as im:
                im.load()
                if im.mode not in ('RGB', 'RGBA'):
                    im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
                scale = min(1.0, MAX_EDGE / max(im.size))
                if scale < 1:
                    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
                im.save(os.path.join(self.img_dir, name), 'WEBP', quality=86, method=6)
        return 'repo/' + name

    def link(self, href):
        href = html.unescape(href)
        if re.match(r'^(?:[a-z]+:|#|//)', href):
            return href
        path, _, frag = href.partition('#')
        path = os.path.normpath(path.split('?')[0]).replace(os.sep, '/')
        kind = 'tree' if os.path.isdir(os.path.join(self.repo_dir, path)) else 'blob'
        return f"https://github.com/{self.cfg['repo']}/{kind}/{self.branch}/{path}" + (('#' + frag) if frag else '')

    def html(self, items):
        out = []
        for c in items:
            if isinstance(c, str):
                out.append(html.escape(c, quote=False))
            elif c.tag == 'img':
                out.append(self.picture(c))
            elif c.tag == 'a' and c.find('img') is not None and all(isinstance(k, Node) and k.tag == 'img' for k in c.children):
                out.append(self.html(c.children))  # GitHub's link around a picture
            elif c.tag in DROP_TAGS:
                out.append(self.html(c.children))
            elif c.tag in VOID:
                out.append(f'<{c.tag}>')
            else:
                attrs = ''
                if c.tag == 'a' and 'href' in c.attrs:
                    attrs = f' href="{html.escape(self.link(c.attrs["href"]))}"'
                out.append(f'<{c.tag}{attrs}>{self.html(c.children)}</{c.tag}>')
        return ''.join(out)


def strip(text):
    return re.sub(r'^(?:\s|<br>)+|(?:\s|<br>)+$', '', text)


def cells(table):
    return [td for td in table.find_all('td')]


def figures(cell, w):
    """Each paragraph (or loose run) holding a picture is a figure: (picture, caption)."""
    out = []
    for p in cell.children:
        if isinstance(p, Node) and p.find('img') is not None:
            pics = [k for k in p.children if isinstance(k, Node) and (k.tag == 'img' or (k.tag == 'a' and k.find('img') is not None))]
            rest = [k for k in p.children if k not in pics]
            if p.tag == 'img' or (p.tag == 'a'):
                pics, rest = [p], []
            out.append((w.html(pics), strip(w.html(rest))))
    return out


def figure_html(pic, caption, indent):
    cap = f'<figcaption>{caption}</figcaption>' if caption else ''
    return f'{indent}<figure>{pic}{cap}</figure>'


def body_nodes(root):
    article = root.find('article') or root
    return [c for c in article.children if not (isinstance(c, str) and not c.strip())]


def heading_of(node):
    """(level, anchor, inner html) for GitHub's heading wrapper, or None."""
    if not isinstance(node, Node):
        return None
    if node.tag == 'div' and 'markdown-heading' in node.attrs.get('class', ''):
        h = next((k for k in node.children if isinstance(k, Node) and re.fullmatch(r'h[1-6]', k.tag)), None)
        a = next((k for k in node.find_all('a') if 'anchor' in k.attrs.get('class', '')), None)
        if h is not None:
            anchor = (a.attrs.get('href', '#')[1:] if a is not None else '') or slug_name(''.join(text_of(h)))
            return int(h.tag[1]), anchor, h
    if re.fullmatch(r'h[1-6]', node.tag):
        return int(node.tag[1]), node.attrs.get('id') or slug_name(''.join(text_of(node))), node
    return None


def text_of(node):
    for c in node.children:
        if isinstance(c, str):
            yield c
        else:
            yield from text_of(c)


def convert(rendered, cfg, repo_dir, branch, page_dir):
    w = Writer(cfg, repo_dir, branch, page_dir)
    layouts = cfg.get('layouts', {})
    blocks, section = [], None   # section: [anchor, heading html, parts]
    intro_done = False

    def flush():
        if section:
            anchor, head, parts = section
            blocks.append(f'    <section class="about-section content-block" aria-labelledby="{anchor}">\n'
                          f'      <h2 id="{anchor}">{head}</h2>\n' + '\n'.join(parts) + '\n    </section>')

    for node in body_nodes(parse(rendered)):
        head = heading_of(node)
        table = node.find('table') if isinstance(node, Node) and node.tag in ('markdown-accessiblity-table', 'table') else None
        if table is None and isinstance(node, Node) and node.tag == 'table':
            table = node
        if head and head[0] == 2:
            flush()
            section = [head[1], w.html(head[2].children), []]
            continue
        if section is None and table is not None:
            tds = cells(table)
            text_td = [td for td in tds if td.find('img') is None]
            pic_td = [td for td in tds if td.find('img') is not None]
            if not intro_done and any(heading_of(k) and heading_of(k)[0] == 1 for td in tds for k in td.children):
                intro_done = True
                copy = []
                for td in text_td:
                    for k in td.children:
                        hd = heading_of(k)
                        if hd and hd[0] == 1:
                            copy.append(f'        <h1 id="about-title">{w.html(hd[2].children)}</h1>')
                        elif isinstance(k, Node):
                            copy.append('        ' + w.html([k]))
                pics = ''.join(w.html(td.children).strip() for td in pic_td)
                blocks.append('    <section class="about-intro content-block" aria-labelledby="about-title">\n'
                              '      <div class="about-copy">\n' + '\n'.join(copy) + '\n      </div>\n'
                              f'      {strip(pics)}\n    </section>')
            else:
                parts = []
                for td in tds:
                    inner = '\n'.join('        ' + w.html([k]) for k in td.children if isinstance(k, Node))
                    kind = 'about-media' if td.find('img') is not None else 'about-text'
                    parts.append(f'      <div class="{kind}">\n{inner}\n      </div>')
                blocks.append('    <section class="about-pair content-block">\n' + '\n'.join(parts) + '\n    </section>')
            continue
        if section is not None and table is not None:
            tds = cells(table)
            per_cell = [figures(td, w) for td in tds]
            layout = layouts.get(section[0]) or ('columns' if any(len(f) > 1 for f in per_cell) else 'about-row')
            if layout == 'columns':
                cols = []
                for figs in per_cell:
                    cols.append('        <div>\n' + '\n'.join(figure_html(p, c, '          ') for p, c in figs) + '\n        </div>')
                section[2].append('      <div class="about-photos">\n' + '\n'.join(cols) + '\n      </div>')
            else:
                figs = [f for fs in per_cell for f in fs]
                section[2].append(f'      <div class="{layout}">\n' + '\n'.join(figure_html(p, c, '        ') for p, c in figs) + '\n      </div>')
            continue
        # Anything else stays as written.
        piece = w.html([node]) if isinstance(node, Node) else html.escape(node.strip(), quote=False)
        if head:
            level, anchor, h = head
            piece = f'<h{level} id="{anchor}">{w.html(h.children)}</h{level}>'
        if section is not None:
            section[2].append('      ' + piece)
        else:
            blocks.append(f'    <section class="about-more content-block">{piece}</section>')
    flush()
    return '\n'.join(blocks)


def fingerprint(repo_dir, cfg):
    """README and its pictures, leaving out the live ones."""
    h = hashlib.sha256()
    live = set(cfg.get('live_images', []))
    paths = ['README.md'] + sorted(
        os.path.relpath(os.path.join(d, f), repo_dir).replace(os.sep, '/')
        for d, _, fs in os.walk(repo_dir) if '.git' not in d.split(os.sep) for f in fs)
    for rel in paths:
        if rel in live or rel.startswith('.git/'):
            continue
        h.update(rel.encode())
        with open(os.path.join(repo_dir, rel), 'rb') as f:
            h.update(hashlib.sha256(f.read()).digest())
    return h.hexdigest()[:16]


def build_about(cfg, repos_dir, state, force):
    repo_dir = os.path.join(repos_dir, cfg['clone'])
    branch = cfg.get('branch', 'main')
    ensure_clone(repo_dir, cfg['repo'])
    sha = check_clone('about', repo_dir, cfg['repo'], branch)
    content = fingerprint(repo_dir, cfg)
    if not force and state.get('about', {}).get('content') == content:
        print(f'about: unchanged ({cfg["repo"]} at {sha[:7]})')
        return False
    page = os.path.join(SITE, cfg.get('page', 'about/index.html'))
    page_dir = os.path.dirname(page)
    old = open(page, encoding='utf-8').read()
    start = re.search(r'<main\b[^>]*>', old)
    # The site's own closing button stays below the README's content.
    back = re.search(r'\n\s*<section class="about-back[^>]*>.*?</section>', old, re.S)
    end = old.index('</main>')
    img_dir = os.path.join(page_dir, 'repo')
    if os.path.isdir(img_dir):
        shutil.rmtree(img_dir)
    body = convert(readme_html(cfg['repo']), cfg, repo_dir, branch, page_dir)
    note = (f'\n    <!-- Built from the {cfg["repo"]} README by tools/sync_project_pages.py.'
            ' Change the README there, not this page. -->\n')
    new = old[:start.end()] + note + body + (back.group(0) if back else '') + '\n  ' + old[end:]
    with open(page, 'w', encoding='utf-8') as f:
        f.write(new)
    state['about'] = {'repo': cfg['repo'], 'commit': sha, 'content': content, 'date': git(repo_dir, 'log', '-1', '--format=%cs')}
    print(f'about: rebuilt from {cfg["repo"]} at {sha[:7]}')
    return True
