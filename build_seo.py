#!/usr/bin/env python3
"""Generate crawlable, pre-rendered chapter pages, sitemap.xml and robots.txt."""
import json, html, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = json.loads((ROOT / 'data/book.json').read_text(encoding='utf-8'))
CONFIG_PATH = ROOT / 'data/site-config.json'
CONFIG = json.loads(CONFIG_PATH.read_text(encoding='utf-8')) if CONFIG_PATH.exists() else {}
SITE_URL = (CONFIG.get('siteUrl') or '').strip().rstrip('/')
TITLE = DATA.get('title', 'Online Book')
SUBTITLE = DATA.get('subtitle', '')

def esc(value): return html.escape(str(value or ''), quote=True)
def slug(text): return re.sub(r'[^a-z0-9]+', '-', str(text).lower()).strip('-')
def render_blocks(blocks):
    out=[]
    for b in blocks or []:
        typ=b.get('type')
        if typ=='p': out.append(f'<p>{esc(b.get("text"))}</p>')
        elif typ=='h2': out.append(f'<h2>{esc(b.get("text"))}</h2>')
        elif typ=='h3': out.append(f'<h3>{esc(b.get("text"))}</h3>')
        elif typ in ('ul','ol'):
            tag=typ; out.append(f'<{tag}>'+''.join(f'<li>{esc(x)}</li>' for x in b.get('items',[]))+f'</{tag}>')
        elif typ=='callout': out.append(f'<aside class="callout"><strong>{esc(b.get("label") or "Note")}</strong><p>{esc(b.get("text"))}</p></aside>')
        elif typ=='exercise': out.append(f'<section class="exercise"><h2>{esc(b.get("title"))}</h2><p>{esc(b.get("text"))}</p></section>')
    return '\n'.join(out)

chapters=[]
for group in DATA.get('groups',[]):
    for ch in group.get('chapters',[]): chapters.append((group.get('title',''),ch))

nav='\n'.join(f'<li><a href="../{esc(ch["id"])}/">{esc(ch.get("title") or ch.get("label"))}</a></li>' for _,ch in chapters)
for i,(group,ch) in enumerate(chapters):
    cid=ch.get('id') or slug(ch.get('title','chapter'))
    title=ch.get('title') or ch.get('label') or TITLE
    description=ch.get('seoDescription') or ch.get('lead') or f'Explore {title} in {TITLE}.'
    canonical=f'{SITE_URL}/chapters/{cid}/' if SITE_URL else ''
    image=ch.get('image','')
    image_alt=ch.get('imageAlt') or title
    prev=chapters[i-1][1] if i else None
    nxt=chapters[i+1][1] if i+1<len(chapters) else None
    prev_link=f'<a rel="prev" href="../{esc(prev["id"])}/">← {esc(prev.get("title"))}</a>' if prev else ''
    next_link=f'<a rel="next" href="../{esc(nxt["id"])}/">{esc(nxt.get("title"))} →</a>' if nxt else ''
    canonical_tag=f'<link rel="canonical" href="{esc(canonical)}">' if canonical else ''
    schema={"@context":"https://schema.org","@type":"Chapter","name":title,"description":description,"isPartOf":{"@type":"Book","name":TITLE,"description":SUBTITLE}}
    gallery=ch.get('gallery') or []
    if image or gallery:
        schema['image']=[x for x in ([image] if image else []) + [g.get('src','') for g in gallery] if x]
    page=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} | {esc(TITLE)}</title>
<meta name="description" content="{esc(description[:300])}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:title" content="{esc(title)} | {esc(TITLE)}">
<meta property="og:description" content="{esc(description[:300])}"><meta property="og:site_name" content="{esc(TITLE)}">
{f'<meta property="og:image" content="{esc(SITE_URL + "/" + image)}">' if SITE_URL and image else ''}
{canonical_tag}
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False).replace('</','<\\/')}</script>
<link rel="stylesheet" href="../../css/style.css">
<style>body{{display:block}}.seo-page{{max-width:850px;margin:0 auto;padding:48px 24px}}.seo-nav{{display:flex;justify-content:space-between;gap:20px;margin:36px 0}}.seo-nav a,.back-reader{{color:var(--accent,#8b6845)}}.seo-toc{{columns:2;padding-left:22px}}.seo-toc li{{margin:8px 0}}.seo-image{{max-width:100%;height:auto;border-radius:12px}}.seo-gallery{{margin:34px 0 38px}}.seo-gallery-grid{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}}.seo-gallery-grid figure{{margin:0}}.seo-gallery-grid img{{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}}.seo-gallery-grid figcaption{{margin:8px 2px 0;color:var(--muted);font-size:13px;line-height:1.5}}.seo-top{{margin-bottom:32px}}@media(max-width:600px){{.seo-toc{{columns:1}}.seo-nav{{flex-direction:column}}.seo-gallery-grid{{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}}}</style>
</head>
<body><main class="seo-page">
<header class="seo-top"><a class="back-reader" href="../../index.html#{esc(cid)}">← Open interactive book reader</a><p class="chapter-kicker">{esc(group)}</p><h1>{esc(title)}</h1><p class="lead">{esc(ch.get('lead',''))}</p></header>
<article class="article">
{f'<figure><img class="seo-image" src="../../{esc(image)}" alt="{esc(image_alt)}" loading="eager"><figcaption>{esc(ch.get("imageCaption",""))}</figcaption></figure>' if image else ''}
{f'<section class="seo-gallery" aria-label="Additional chapter images"><h2>Image gallery</h2><div class="seo-gallery-grid">'+''.join(f'<figure><img src="../../{esc(g.get("src"))}" alt="{esc(g.get("alt"))}" loading="lazy" decoding="async"><figcaption>{esc(g.get("caption"))}</figcaption></figure>' for g in gallery if g.get('src'))+'</div></section>' if gallery else ''}
{render_blocks(ch.get('content',[]))}
</article>
<nav class="seo-nav" aria-label="Chapter navigation"><span>{prev_link}</span><span>{next_link}</span></nav>
<section><h2>Explore the book</h2><ol class="seo-toc">{nav}</ol></section>
<p><a class="back-reader" href="../../index.html#{esc(cid)}">Continue in the interactive book reader</a></p>
</main></body></html>'''
    folder=ROOT/'chapters'/cid
    folder.mkdir(parents=True,exist_ok=True)
    (folder/'index.html').write_text(page,encoding='utf-8')

if SITE_URL:
    urls='\n'.join(f'<url><loc>{esc(SITE_URL)}/chapters/{esc(ch["id"])}/</loc></url>' for _,ch in chapters)
    urls+=f'\n<url><loc>{esc(SITE_URL)}/</loc></url>'
    (ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls+'</urlset>',encoding='utf-8')
    (ROOT/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+SITE_URL+'/sitemap.xml\n',encoding='utf-8')
else:
    (ROOT/'SITEMAP-SETUP.txt').write_text('Set data/site-config.json siteUrl to your final public website URL, then run python3 build_seo.py to generate sitemap.xml and robots.txt.\n',encoding='utf-8')
print(f'Generated {len(chapters)} SEO chapter pages.')
