#!/usr/bin/env python3
"""Baseline of the live production site: every sitemap URL, every internal link found on those pages,
every redirect source in vercel.json, plus the non-HTML endpoints. Read-only GET requests."""
import json, re, sys, os, hashlib, time, urllib.request, urllib.error, gzip
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
BASE='https://kenashe.ai'; OUT=sys.argv[1]; os.makedirs(OUT+'/html',exist_ok=True)
UA='Mozilla/5.0 (compatible; kenashe-migration-baseline/1.0)'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k): return None
opener=urllib.request.build_opener(NoRedirect)
def get(url,tries=3):
    for i in range(tries):
        try:
            r=opener.open(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=30)
            return r.status,dict(r.headers),r.read()
        except urllib.error.HTTPError as e:
            if e.code in(301,302,307,308,404,410): return e.code,dict(e.headers),b''
            err=str(e.code)
        except Exception as e: err=repr(e)
        time.sleep(1.5*(i+1))
    return 0,{'error':err},b''
def fname(path): return hashlib.sha1(path.encode()).hexdigest()[:16]+'.html'
sm=get(BASE+'/sitemap-0.xml')[2].decode(); open(OUT+'/sitemap-0.xml','w').write(sm)
urls=re.findall(r'<loc>([^<]+)</loc>',sm); paths=[u.replace(BASE,'') or '/' for u in urls]
print('sitemap urls',len(paths),flush=True)
res={}
def page(path):
    st,h,b=get(BASE+path)
    rec={'status':st,'location':h.get('Location') or h.get('location'),'xrobots':h.get('X-Robots-Tag') or h.get('x-robots-tag'),'ctype':h.get('Content-Type','')}
    if st==200 and 'html' in rec['ctype']:
        open(f'{OUT}/html/{fname(path)}','wb').write(b); rec['file']=fname(path)
    elif st==200: rec['sha']=hashlib.sha1(b).hexdigest(); rec['bytes']=len(b)
    return path,rec
def run(ps):
    with ThreadPoolExecutor(8) as ex:
        for i,(p,rec) in enumerate(ex.map(page,ps)):
            res[p]=rec
            if i%300==0: print(i,len(ps),flush=True)
run(paths)
# second level: internal links found on crawled pages that are not in the sitemap
found=set()
for p,rec in list(res.items()):
    if 'file' not in rec: continue
    html=open(f"{OUT}/html/{rec['file']}",encoding='utf8',errors='replace').read()
    for m in re.findall(r'<a\b[^>]*\bhref="([^"#?]+)',html):
        if m.startswith(BASE): m=m[len(BASE):] or '/'
        if m.startswith('/') and not m.startswith('//') and not m.startswith('/_astro/') and m not in res: found.add(m)
print('linked but not in sitemap',len(found),flush=True); run(sorted(found))
extra=['/robots.txt','/sitemap-index.xml','/rss.xml','/writing/rss.xml','/llms.txt','/llms-full.txt','/connect/ken-ashe.vcf','/favicon.svg','/og-default.png','/404-does-not-exist/','/videos/','/work/','/connect/']
run([e for e in extra if e not in res])
red=json.load(open('vercel.json')).get('redirects',[])
srcs=[r['source'] for r in red if not re.search(r'[:(*]',r['source'])]
print('redirect sources',len(srcs),'of',len(red),flush=True)
rr={}
def rd(s):
    st,h,_=get(BASE+s); return s,{'status':st,'location':h.get('Location') or h.get('location')}
with ThreadPoolExecutor(8) as ex:
    for s,v in ex.map(rd,srcs): rr[s]=v
json.dump({'when':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'sitemap':paths,'pages':res,'redirects':rr},open(OUT+'/live.json','w'),indent=0)
print('done',len(res),len(rr))
