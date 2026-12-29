#!/usr/bin/env python3
"""Rebuild project pages from each project's own GitHub README.

By default, each page listed in tools/project-sync.json is regenerated from the README of
its repository, exactly as GitHub renders it, inside the site's shared header,
footer and project styling. Images in the repo are copied next to the page as
WebP; links to other repo files point at GitHub. The last synced commit of each
repo is kept in tools/project-sync-state.json, so a page is only rewritten when
its repo changed (pass --force to rebuild anyway). Pages with "embed_readme"
set to false are rebuilt from their site-only showcase instead.

The About page is built the same way from the GitHub profile README
(Sensei82013/Sensei82013), named by the config's "about" entry: its tables
become the page's intro, photo columns and figure rows (see build_about).

Usage, from the site's root:
  python3 tools/sync_project_pages.py --repos-dir /home/claude [--only chess] [--force]

--repos-dir holds a clone of each repo, named as in the config's "clone" field
(a missing clone is fetched, shallow). Pass --only about for the About page alone.
The rendered README comes from `gh api repos/OWNER/REPO/readme` (GitHub's own
HTML), so `gh` must be able to read the repos.
"""
import argparse
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import urllib.parse

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(SITE, 'tools', 'project-sync.json')
STATE = os.path.join(SITE, 'tools', 'project-sync-state.json')
MERMAID = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs'
MAX_EDGE = 2000

try:
    from PIL import Image
except ImportError:  # pragma: no cover - copies originals when Pillow is missing
    Image = None


def git(repo_dir, *args):
    return subprocess.run(['git', '-C', repo_dir, *args], check=True, capture_output=True, text=True).stdout.strip()


def readme_html(full_name):
    out = subprocess.run(['gh', 'api', '-H', 'Accept: application/vnd.github.html+json', f'repos/{full_name}/readme'],
                         check=True, capture_output=True, text=True).stdout
    return out


def readme_source_urls(repo_dir):
    """Absolute image URLs in the README source, in order (for GitHub attachments)."""
    src = open(os.path.join(repo_dir, 'README.md'), encoding='utf-8').read()
    urls = re.findall(r'(?:!\[[^\]]*\]\(\s*|<img[^>]*?src\s*=\s*["\']?\s*)(https?://[^\s)"\'>]+)', src)
    return [u for u in urls if 'user-attachments' in u or 'githubusercontent.com' in u]


def slug_name(path):
    stem, _ = os.path.splitext(path)
    name = re.sub(r'[^a-z0-9]+', '-', stem.lower()).strip('-')
    return name or 'image'


def copy_image(repo_dir, rel_path, out_dir, page_dir):
    """Copy a repo image beside the page as WebP. Returns (href, width, height)."""
    src = os.path.normpath(os.path.join(repo_dir, rel_path))
    if not src.startswith(os.path.normpath(repo_dir) + os.sep) or not os.path.isfile(src):
        return None
    os.makedirs(out_dir, exist_ok=True)
    ext = os.path.splitext(src)[1].lower()
    if Image is None or ext == '.svg' or ext == '.gif':
        name = slug_name(rel_path) + ext
        dest = os.path.join(out_dir, name)
        with open(src, 'rb') as f, open(dest, 'wb') as g:
            g.write(f.read())
        w = h = None
        if Image is not None and ext == '.gif':
            with Image.open(src) as im:
                w, h = im.size
    else:
        name = slug_name(rel_path) + '.webp'
        dest = os.path.join(out_dir, name)
        with Image.open(src) as im:
            im.load()
            if im.mode not in ('RGB', 'RGBA'):
                im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
            scale = min(1.0, MAX_EDGE / max(im.size))
            if scale < 1:
                im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
            w, h = im.size
            im.save(dest, 'WEBP', quality=86, method=6)
    return os.path.relpath(dest, page_dir).replace(os.sep, '/'), w, h


def repo_link(full_name, branch, repo_dir, rel_path, fragment):
    path = os.path.normpath(rel_path).replace(os.sep, '/')
    kind = 'tree' if os.path.isdir(os.path.join(repo_dir, path)) else 'blob'
    url = f'https://github.com/{full_name}/{kind}/{branch}/' + urllib.parse.quote(path)
    return url + (('#' + fragment) if fragment else '')


def convert(body, cfg, repo_dir, branch, page_dir):
    full = cfg['repo']
    img_dir = os.path.join(page_dir, 'repo')
    attach = iter(readme_source_urls(repo_dir))
    first_image = [True]

    # Outer GitHub wrappers.
    body = re.sub(r'^\s*<div id="readme"[^>]*>\s*<article[^>]*>', '', body)
    body = re.sub(r'</article>\s*</div>\s*$', '', body)

    # Headings: keep GitHub's anchor id on the heading itself, drop the link icon.
    def heading(m):
        level, inner, anchor = m.group(1), m.group(2), m.group(3)
        return f'<h{level} id="{anchor}">{inner}</h{level}>'
    body = re.sub(r'<div class="markdown-heading"[^>]*><h([1-6])[^>]*>(.*?)</h\1><a id="user-content-[^"]*" class="anchor"[^>]*href="#([^"]+)"[^>]*>.*?</a></div>',
                  heading, body, flags=re.S)

    # Mermaid diagrams: GitHub's own source, rendered in the browser.
    def mermaid(m):
        code = re.search(r'<pre lang="mermaid"[^>]*>(.*?)</pre>', m.group(0), re.S)
        return f'<pre class="mermaid">{code.group(1) if code else ""}</pre>'
    body = re.sub(r'<section class="js-render-needs-enrichment[^"]*"[^>]*data-type="mermaid".*?</section>', mermaid, body, flags=re.S)

    # Code blocks: drop GitHub's copy-button attributes and wrappers.
    body = re.sub(r'<div class="(?:highlight|snippet-clipboard-content)[^"]*"[^>]*?data-snippet-clipboard-copy-content="[^"]*"[^>]*>', '<div class="code-block">', body, flags=re.S)
    body = re.sub(r'<div class="(?:highlight|snippet-clipboard-content)[^"]*"[^>]*>', '<div class="code-block">', body)
    body = body.replace('<markdown-accessiblity-table>', '<div class="table-wrap">').replace('</markdown-accessiblity-table>', '</div>')

    # Images (with GitHub's wrapping link).
    def image(m):
        link_open, img = m.group(1) or '', m.group(2)
        src = html.unescape(re.search(r'src="([^"]*)"', img).group(1))
        alt = re.search(r'alt="([^"]*)"', img)
        alt = alt.group(1) if alt else ''
        keep = ' '.join(re.findall(r'\b(?:width|height)="[^"]*%"', img))
        if src.startswith('https://private-user-images.githubusercontent.com/') or src.startswith('https://camo.githubusercontent.com/'):
            # Signed, short-lived URLs: use the README's own permanent address instead.
            href = next(attach, None)
            if not href:
                return ''
            return f'<a href="{html.escape(href)}"><img src="{html.escape(href)}" alt="{alt}" {keep} loading="lazy" decoding="async"></a>'
        if re.match(r'^[a-z]+:', src):
            return f'<a href="{html.escape(src)}"><img src="{html.escape(src)}" alt="{alt}" {keep} loading="lazy" decoding="async"></a>'
        rel = urllib.parse.unquote(src.split('#')[0].split('?')[0])
        swap = cfg.get('image_overrides', {}).get(rel)
        if swap:
            # Site-side picture Tobi asked for in place of the repo's (e.g. the blue board renders).
            w = h = None
            if Image is not None:
                with Image.open(os.path.join(SITE, swap)) as im:
                    w, h = im.size
            got = (os.path.relpath(os.path.join(SITE, swap), page_dir).replace(os.sep, '/'), w, h)
        else:
            got = copy_image(repo_dir, rel, img_dir, page_dir)
        if not got:
            return ''
        href, w, h = got
        size = f' width="{w}" height="{h}"' if w else ''
        load = ' fetchpriority="high"' if first_image[0] else ' loading="lazy"'
        first_image[0] = False
        return f'<a class="repo-image" href="{href}"><img src="{href}" alt="{alt}"{size}{load} decoding="async"></a>'
    body = re.sub(r'(<a target="_blank" rel="noopener noreferrer[^"]*" href="[^"]*">)?(<img [^>]*>)(?(1)</a>)', image, body)

    # Other links: repo-relative paths go to GitHub.
    def link(m):
        before, href, after = m.group(1), html.unescape(m.group(2)), m.group(3)
        if re.match(r'^(?:[a-z]+:|#|//)', href):
            return f'{before}{html.escape(href)}{after}'
        path, _, frag = href.partition('#')
        path = urllib.parse.unquote(path.split('?')[0])
        return f'{before}{html.escape(repo_link(full, branch, repo_dir, path, frag))}{after}'
    body = re.sub(r'(<a (?![^>]*class="repo-image")[^>]*?href=")([^"]*)(")', link, body)
    body = body.replace('https://github.com/' + full + '/blob/main/#', '#')

    body = re.sub(r' dir="auto"', '', body)
    body = re.sub(r' style="max-width: 100%;"', '', body)
    body = re.sub(r' rel="nofollow"', '', body)
    # A paragraph that is only a YouTube link becomes a playable embed (the link stays as its caption).
    def youtube(m):
        url, text = html.unescape(m.group(1)), m.group(2)
        vid = re.search(r'(?:v=|youtu\.be/)([A-Za-z0-9_-]{6,})', url)
        if not vid:
            return m.group(0)
        return (f'<figure class="video"><iframe src="https://www.youtube-nocookie.com/embed/{vid.group(1)}" title="{text}" loading="lazy" '
                'allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" '
                'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>'
                f'<figcaption><a href="{html.escape(url)}">{text}</a></figcaption></figure>')
    body = re.sub(r'<p>(?:<strong>)?<a href="(https://(?:www\.)?(?:youtube\.com/watch\?[^"]*|youtu\.be/[^"]*))">([^<]*)</a>(?:</strong>)?</p>', youtube, body)
    # A video followed straight away by a lone image sits beside it, stacked on phones.
    body = re.sub(r'(<figure class="video">.*?</figure>)\s*<p>(<a class="repo-image"[^>]*><img [^>]*></a>)</p>',
                  r'<div class="video-pair">\1\2</div>', body, flags=re.S)

    # The README's first h1 becomes the page title.
    title = None
    m = re.search(r'<h1 id="[^"]*">(.*?)</h1>', body, re.S)
    if m:
        title = m.group(1)
        body = body[:m.start()] + body[m.end():]
    return body.strip(), title


def ensure_clone(repo_dir, full_name):
    """Shallow-clone a repo that the repos folder doesn't hold yet."""
    if os.path.isdir(os.path.join(repo_dir, '.git')):
        return
    subprocess.run(['git', 'clone', '--quiet', '--depth', '1', f'https://github.com/{full_name}', repo_dir], check=True)


def check_clone(name, repo_dir, full_name, branch):
    sha = git(repo_dir, 'rev-parse', 'HEAD')
    remote = subprocess.run(['gh', 'api', f"repos/{full_name}/commits/{branch}", '--jq', '.sha'],
                            check=True, capture_output=True, text=True).stdout.strip()
    if remote != sha:
        # The README text comes from GitHub, the images from the clone: they must match.
        sys.exit(f"{name}: clone is at {sha[:7]} but {full_name} {branch} is at {remote[:7]}; pull the clone first")
    return sha


def build(cfg, repos_dir, state, force):
    slug = cfg['slug']
    embed_readme = cfg.get('embed_readme', True)
    if embed_readme:
        repo_dir = os.path.join(repos_dir, cfg['clone'])
        branch = cfg.get('branch', 'main')
        ensure_clone(repo_dir, cfg['repo'])
        sha = check_clone(slug, repo_dir, cfg['repo'], branch)
        if not force and state.get(slug, {}).get('commit') == sha:
            print(f'{slug}: unchanged at {sha[:7]}')
            return False
    page_dir = os.path.join(SITE, 'projects', slug)
    page = os.path.join(page_dir, 'index.html')
    old = open(page, encoding='utf-8').read()
    head_end = re.search(r'\s*<main\b', old)
    tail_start = old.index('</main>') + len('</main>')
    head, tail = old[:head_end.start()], old[tail_start:]

    # Refresh the page's own stylesheet and script lines.
    head = re.sub(r'\n\s*<link rel="stylesheet" href="\.\./reference\.css">', '', head)
    head = re.sub(r'\n\s*<script[^>]*data-repo-sync[^>]*>.*?</script>', '', head, flags=re.S)
    head = re.sub(r'\n\s*<link[^>]*data-repo-sync[^>]*>', '', head)
    # Clean up text an earlier version of this script could leave after a script tag.
    head = re.sub(r'(?<=</script>)(?:import mermaid from [^\n]*?</script>)+', '', head)
    # Version the page's own stylesheet and scripts by content, so a browser holding an old copy
    # (GitHub Pages lets it keep one for 10 minutes) never pairs it with new HTML.
    def stamp(m):
        path = os.path.join(page_dir, m.group(2))
        if not os.path.isfile(path):
            return m.group(0)
        with open(path, 'rb') as f:
            return f'{m.group(1)}./{m.group(2)}?v={hashlib.sha1(f.read()).hexdigest()[:8]}"'
    head = re.sub(r'((?:href|src)=")\./([^"?]+\.(?:css|js))(?:\?v=\w+)?"', stamp, head)
    showcase = open(os.path.join(SITE, cfg['showcase']), encoding='utf-8').read().rstrip() if cfg.get('showcase') else ''
    if not embed_readme:
        if not showcase:
            sys.exit(f'{slug}: a non-empty showcase is required when embed_readme is false')
        updated = f'{head.rstrip()}\n  <main id="main" class="repo-page has-showcase">\n{showcase}\n  </main>{tail}'
        state.pop(slug, None)
        if not force and updated == old:
            print(f'{slug}: showcase unchanged')
            return False
        with open(page, 'w', encoding='utf-8') as f:
            f.write(updated)
        print(f'{slug}: rebuilt from showcase')
        return True

    rendered = readme_html(cfg['repo'])

    # Rebuild images from scratch so files the README dropped go away.
    img_dir = os.path.join(page_dir, 'repo')
    if os.path.isdir(img_dir):
        for name in os.listdir(img_dir):
            os.remove(os.path.join(img_dir, name))
    body, title = convert(rendered, cfg, repo_dir, branch, page_dir)
    extra = '\n  <link rel="stylesheet" href="../repo-page.css" data-repo-sync>'
    if 'class="mermaid"' in body:
        extra += ('\n  <script type="module" data-repo-sync>import mermaid from "' + MERMAID + '";'
                  ' mermaid.initialize({ startOnLoad: true, theme: "' + cfg.get('mermaid_theme', 'neutral') + '", securityLevel: "strict" });</script>')
    head = head.replace('\n</head>', extra + '\n</head>', 1)

    if cfg.get('extra_top') and cfg.get('extra_top_until') and cfg['extra_top_until'] in body:
        # The repo's README now carries this content itself, so show it once, from the README.
        print(f"{slug}: README now has {cfg['extra_top_until']!r}; dropping {cfg['extra_top']} (remove it from the config)")
    elif cfg.get('extra_top'):
        # Site-only content Tobi asked to keep on the page, above the README.
        body = open(os.path.join(SITE, cfg['extra_top']), encoding='utf-8').read().strip() + '\n' + body
    date = git(repo_dir, 'log', '-1', '--format=%cs')
    full = cfg['repo']
    opening = (f'<main id="main" class="repo-page has-showcase">\n{showcase}\n    <div class="wrap project repo-notes">'
               if showcase else '<main id="main" class="wrap project repo-page">')
    closing = '\n    </div>' if showcase else ''
    h = 'h2' if showcase else 'h1'    # the showcase carries the page's h1
    heading = (f'''
  {opening}
    <div class="page-heading">
      <a class="breadcrumb" href="../../">← All projects</a>
      <{h}>{title or html.escape(cfg['title'])}</{h}>
      <div class="actions"><a class="button primary" href="https://github.com/{full}">View GitHub repository <span aria-hidden="true">↗</span></a></div>
      <p class="repo-source">From the <a href="https://github.com/{full}#readme">{full.split('/')[1]} README</a>, commit <a href="https://github.com/{full}/commit/{sha}"><code>{sha[:7]}</code></a> ({date}).</p>
    </div>
    <article class="content markdown-body">
{body}
    </article>{closing}
  </main>''')
    with open(page, 'w', encoding='utf-8') as f:
        f.write(head.rstrip() + heading + tail)
    state[slug] = {'repo': full, 'commit': sha, 'date': date}
    print(f'{slug}: rebuilt from {full} at {sha[:7]}')
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repos-dir', required=True)
    ap.add_argument('--only', action='append')
    ap.add_argument('--force', action='store_true')
    args = ap.parse_args()
    config = json.load(open(CONFIG, encoding='utf-8'))
    state = json.load(open(STATE, encoding='utf-8')) if os.path.exists(STATE) else {}
    changed = False
    for cfg in config['pages']:
        if args.only and cfg['slug'] not in args.only:
            continue
        changed |= build(cfg, args.repos_dir, state, args.force)
    if config.get('about') and (not args.only or 'about' in args.only):
        from sync_about_page import build_about
        changed |= build_about(config['about'], args.repos_dir, state, args.force)
    with open(STATE, 'w', encoding='utf-8') as f:
        json.dump(state, f, indent=2, sort_keys=True)
        f.write('\n')
    print('changed' if changed else 'no changes')
    return 0


if __name__ == '__main__':
    sys.exit(main())
