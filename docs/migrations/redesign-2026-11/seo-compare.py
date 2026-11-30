#!/usr/bin/env python3
"""Before/after SEO comparison of two builds of the site (same machine, same toolchain).
   python3 compare.py <before.json> <after.json> <before-dist> <after-dist> <out-dir>"""
import json, sys, os, re, hashlib
from collections import Counter, deque, defaultdict
A = json.load(open(sys.argv[1])); B = json.load(open(sys.argv[2])); DA, DB, OUT = sys.argv[3:6]
os.makedirs(OUT, exist_ok=True)
pages = lambda d: {p: v for p, v in d.items() if not p.endswith('.html')}
A, B = pages(A), pages(B)
group = lambda p: ('Digest article' if re.match(r'^/blog/\d{4}-', p) else 'Digest tag page' if p.startswith('/blog/tags/') else 'Digest index' if p == '/blog/' else
                   'Topic hub' if p.startswith('/topics/') else 'Project page' if re.match(r'^/building/.+', p) else 'Essay' if re.match(r'^/writing/.+', p) else 'Main page')
rep = {'pages_before': len(A), 'pages_after': len(B), 'added': sorted(set(B) - set(A)), 'removed': sorted(set(A) - set(B))}

FIELDS = ['title', 'description', 'canonical', 'robots', 'og', 'twitter', 'alternate', 'me', 'verification', 'analytics', 'ld', 'h1', 'lang', 'article_text_sha']
changes = defaultdict(lambda: defaultdict(list)); detail = {}
for p in sorted(set(A) & set(B)):
    for f in FIELDS:
        if A[p].get(f) != B[p].get(f):
            changes[f][group(p)].append(p); detail.setdefault(p, {})[f] = {'before': A[p].get(f), 'after': B[p].get(f)}
rep['changed_counts'] = {f: {g: len(v) for g, v in gs.items()} for f, gs in changes.items()}
rep['unchanged_counts'] = {f: sum(1 for p in set(A) & set(B) if A[p].get(f) == B[p].get(f)) for f in FIELDS}
rep['compared'] = len(set(A) & set(B))

# robots / indexability
idx = lambda d: {p for p, v in d.items() if 'noindex' not in (v.get('robots') or '')}
rep['indexable_before'] = len(idx(A)); rep['indexable_after'] = len(idx(B))
rep['noindex_before'] = sorted(set(A) - idx(A)); rep['noindex_after'] = sorted(set(B) - idx(B))
rep['noindex_same'] = rep['noindex_before'] == rep['noindex_after']
rep['canonical_self'] = {'before': sum(1 for p, v in A.items() if v.get('canonical') == 'https://kenashe.ai' + p), 'after': sum(1 for p, v in B.items() if v.get('canonical') == 'https://kenashe.ai' + p)}

# sitemap
def sitemap(d):
    out = []
    for f in sorted(os.listdir(d)):
        if re.match(r'sitemap-\d+\.xml$', f): out += re.findall(r'<loc>([^<]+)</loc>', open(os.path.join(d, f)).read())
    return out
SA, SB = sitemap(DA), sitemap(DB)
rep['sitemap'] = {'before': len(SA), 'after': len(SB), 'added': sorted(set(SB) - set(SA)), 'removed': sorted(set(SA) - set(SB)),
                  'digest_articles_before': sum(1 for u in SA if re.search(r'/blog/\d{4}-', u)), 'digest_articles_after': sum(1 for u in SB if re.search(r'/blog/\d{4}-', u)),
                  'tag_pages_before': sum(1 for u in SA if '/blog/tags/' in u), 'tag_pages_after': sum(1 for u in SB if '/blog/tags/' in u)}
# other machine-readable endpoints
sha = lambda f: hashlib.sha1(open(f, 'rb').read()).hexdigest() if os.path.exists(f) else None
rep['endpoints'] = {}
for f in ['robots.txt', 'sitemap-index.xml', 'rss.xml', 'writing/rss.xml', 'llms.txt', 'llms-full.txt', 'connect/ken-ashe.vcf', 'favicon.svg', 'og-default.png', '5b1830e9bdd555a19ea4e49cd174dcad.txt']:
    rep['endpoints'][f] = 'identical' if sha(os.path.join(DA, f)) == sha(os.path.join(DB, f)) else 'different' if sha(os.path.join(DB, f)) else 'MISSING after'

# internal links: inbound counts and click depth from the homepage
def graph(d):
    inbound = Counter(); out = {}
    for p, v in d.items():
        ls = {l if l.endswith('/') or '.' in l.rsplit('/', 1)[-1] else l + '/' for l in v.get('links', [])}
        out[p] = ls
        for l in ls:
            if l != p: inbound[l] += 1
    depth = {'/': 0}; q = deque(['/'])
    while q:
        x = q.popleft()
        for l in out.get(x, ()):
            if l in d and l not in depth: depth[l] = depth[x] + 1; q.append(l)
    return inbound, depth, out
IA, DPA, OA = graph(A); IB, DPB, OB = graph(B)
rep['links'] = {'unreachable_before': sorted(set(A) - set(DPA)), 'unreachable_after': sorted(set(B) - set(DPB)),
                'no_inbound_before': sorted(p for p in A if IA[p] == 0 and p != '/'), 'no_inbound_after': sorted(p for p in B if IB[p] == 0 and p != '/')}
def depth_table(d, depth):
    t = defaultdict(Counter)
    for p in d: t[group(p)][depth.get(p, 'unreachable')] += 1
    return {g: dict(sorted(c.items(), key=lambda kv: str(kv[0]))) for g, c in t.items()}
rep['depth_before'] = depth_table(A, DPA); rep['depth_after'] = depth_table(B, DPB)
deeper = [(p, DPA[p], DPB.get(p)) for p in A if p in DPA and (p not in DPB or DPB[p] > DPA[p])]
rep['deeper'] = {'count': len(deeper), 'by_group': dict(Counter(group(p) for p, _, _ in deeper)), 'examples': deeper[:12]}
shallower = [(p, DPA[p], DPB[p]) for p in A if p in DPA and p in DPB and DPB[p] < DPA[p]]
rep['shallower'] = {'count': len(shallower), 'by_group': dict(Counter(group(p) for p, _, _ in shallower))}
key = ['/', '/blog/', '/topics/', '/newsroom/', '/building/', '/writing/', '/about/', '/videos/', '/work/', '/connect/', '/disclosure/', '/privacy/', '/terms/', '/blog/tags/', '/news/site-launch/']
rep['inbound_key'] = {p: {'before': IA.get(p, 0), 'after': IB.get(p, 0), 'depth_before': DPA.get(p), 'depth_after': DPB.get(p)} for p in key}
# links that pages lost / gained (sitewide vs page-specific)
lost = Counter(); gained = Counter()
for p in set(A) & set(B):
    for l in OA[p] - OB[p]: lost[l] += 1
    for l in OB[p] - OA[p]: gained[l] += 1
rep['links_lost_top'] = lost.most_common(25); rep['links_gained_top'] = gained.most_common(25)
home_lost = sorted(OA['/'] - OB['/']); home_gained = sorted(OB['/'] - OA['/'])
rep['home_links'] = {'before': len(OA['/']), 'after': len(OB['/']), 'lost': home_lost, 'gained': home_gained}
# broken internal links after
exists = lambda l: l in B or os.path.exists(os.path.join(DB, l.lstrip('/'))) or os.path.exists(os.path.join(DB, l.lstrip('/'), 'index.html'))
red = {r['source'].rstrip('/') for r in json.load(open(sys.argv[6]))['redirects']} if len(sys.argv) > 6 else set()
broken = defaultdict(list)
for p in B:
    for l in OB[p]:
        if not exists(l) and l.rstrip('/') not in red: broken[l].append(p)
rep['broken_internal_after'] = {l: len(ps) for l, ps in broken.items()}
brokenA = defaultdict(list)
for p in A:
    for l in OA[p]:
        if not (l in A or os.path.exists(os.path.join(DA, l.lstrip('/'))) or os.path.exists(os.path.join(DA, l.lstrip('/'), 'index.html'))) and l.rstrip('/') not in red: brokenA[l].append(p)
rep['broken_internal_before'] = {l: len(ps) for l, ps in brokenA.items()}
rep['images_without_alt'] = {'before': sum(v.get('images_without_alt', 0) for v in A.values()), 'after': sum(v.get('images_without_alt', 0) for v in B.values())}
json.dump(rep, open(OUT + '/seo-comparison.json', 'w'), indent=1)
json.dump(detail, open(OUT + '/seo-changes-by-page.json', 'w'), indent=1)
print(json.dumps({k: rep[k] for k in ['pages_before', 'pages_after', 'added', 'removed', 'changed_counts', 'indexable_before', 'indexable_after', 'noindex_same', 'canonical_self', 'sitemap', 'endpoints', 'inbound_key', 'deeper', 'shallower', 'home_links', 'broken_internal_after', 'broken_internal_before', 'images_without_alt']}, indent=1)[:6000])
print('unreachable after', rep['links']['unreachable_after'][:10], 'no inbound after', rep['links']['no_inbound_after'][:10], 'before', rep['links']['no_inbound_before'][:10])
print('depth before', rep['depth_before']); print('depth after', rep['depth_after'])
print('lost', rep['links_lost_top'][:12]); print('gained', rep['links_gained_top'][:12])
