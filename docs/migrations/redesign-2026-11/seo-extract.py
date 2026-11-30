#!/usr/bin/env python3
"""Extract the SEO-relevant facts from every HTML page of a built site (an Astro dist folder) or of
the live crawl. Output: one JSON record per URL path."""
import json, re, sys, os, hashlib
from bs4 import BeautifulSoup
from concurrent.futures import ProcessPoolExecutor

def norm_ld(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=False)

def facts(html):
    s = BeautifulSoup(html, 'html.parser')
    head = s.head or s
    def meta(**kw):
        m = head.find('meta', attrs=kw); return m.get('content') if m else None
    link = lambda rel: [l.get('href') for l in head.find_all('link') if rel in (l.get('rel') or [])]
    ld = []
    for sc in s.find_all('script', attrs={'type': 'application/ld+json'}):
        try: ld.append(json.loads(sc.string or sc.get_text()))
        except Exception as e: ld.append({'_unparseable': str(e)})
    types = []
    def walk(o):
        if isinstance(o, dict):
            t = o.get('@type')
            if t: types.extend(t if isinstance(t, list) else [t])
            for v in o.values(): walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    walk(ld)
    main = s.find('main') or s.body or s
    # the page's own content: main without the site-wide follow prompt
    def text_of(node): return re.sub(r'\s+', ' ', node.get_text(' ', strip=True)).strip()
    art = main.find('article') or main
    links = []
    for a in s.find_all('a', href=True):
        h = a['href']
        if h.startswith('https://kenashe.ai'): h = h[len('https://kenashe.ai'):] or '/'
        if h.startswith('/') and not h.startswith('//'):
            links.append(h.split('#')[0].split('?')[0] or '/')
    area = lambda node: sorted({(a['href'].replace('https://kenashe.ai','') or '/').split('#')[0] for a in node.find_all('a', href=True) if a['href'].startswith(('/', 'https://kenashe.ai')) and not a['href'].startswith('//')}) if node else []
    h = s.find('header', recursive=True); f = s.find('footer', class_=re.compile('site-footer|k-foot')) or (s.find_all('footer') or [None])[-1]
    return {
        'title': s.title.get_text() if s.title else None,
        'description': meta(name='description'),
        'canonical': (link('canonical') or [None])[0],
        'robots': meta(name='robots'),
        'og': {m.get('property'): m.get('content') for m in head.find_all('meta') if (m.get('property') or '').startswith(('og:', 'article:'))},
        'twitter': {m.get('name'): m.get('content') for m in head.find_all('meta') if (m.get('name') or '').startswith('twitter:')},
        'alternate': sorted(link('alternate')), 'me': sorted(link('me')),
        'verification': {'google': meta(name='google-site-verification'), 'bing': meta(name='msvalidate.01')},
        'analytics': {'vercel_analytics': bool(s.find('vercel-analytics')), 'speed_insights': bool(s.find('script', src=re.compile('speed-insights')))},
        'ld': norm_ld(ld), 'ld_types': sorted(types),
        'h1': [text_of(x) for x in s.find_all('h1')],
        'lang': s.html.get('lang') if s.html else None,
        'main_text_sha': hashlib.sha1(text_of(main).encode()).hexdigest(), 'main_words': len(text_of(main).split()),
        'article_text_sha': hashlib.sha1(text_of(art).encode()).hexdigest(), 'article_words': len(text_of(art).split()),
        'links': sorted(set(links)), 'main_links': area(main), 'footer_links': area(f),
        'images': len(s.find_all('img')), 'images_without_alt': sum(1 for i in s.find_all('img') if i.get('alt') is None),
    }

def one(args):
    path, file = args
    try: return path, facts(open(file, encoding='utf8', errors='replace').read())
    except Exception as e: return path, {'error': repr(e)}

def main():
    mode, src, out = sys.argv[1:4]
    jobs = []
    if mode == 'dist':
        for root, _, files in os.walk(src):
            for f in files:
                if not f.endswith('.html'): continue
                full = os.path.join(root, f); rel = os.path.relpath(full, src)
                path = '/' + (rel[:-len('index.html')] if rel.endswith('index.html') else rel)
                jobs.append((path, full))
    else:  # live crawl
        d = json.load(open(src + '/live.json'))
        for path, rec in d['pages'].items():
            if 'file' in rec: jobs.append((path, f"{src}/html/{rec['file']}"))
    res = {}
    with ProcessPoolExecutor(2) as ex:
        for i, (p, r) in enumerate(ex.map(one, jobs, chunksize=40)):
            res[p] = r
    json.dump(res, open(out, 'w'))
    print(mode, src, len(res), 'pages')
main()
