# Measures the homepage hero at many widths and zoom levels: name vs its column vs the portrait.
import sys, json
from playwright.sync_api import sync_playwright
base, out, tag = sys.argv[1], sys.argv[2], sys.argv[3]
WIDTHS=[641,700,768,820,900,960,1024,1100,1180,1280,1366,1440,1536,1600,1680,1760,1920,2048,2240,2560,3200,3840]
SHOTS=[1024,1280,1440,1600,1920,2560]
JS='''()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const h=document.querySelector('.k-hero h1');
const r=document.createRange();r.selectNodeContents(h);const t=r.getBoundingClientRect();const id=q('.k-hero-id'),p=q('.k-hero-photo'),tx=q('.k-hero-text');
return {vw:innerWidth,font:parseFloat(getComputedStyle(h).fontSize),nameL:Math.round(t.left),nameR:Math.round(t.right),colR:Math.round(id.right),photoL:Math.round(p.left),photoR:Math.round(p.right),photoW:Math.round(p.width),
gap:Math.round(p.left-t.right),over:Math.round(t.right-id.right),sideways:document.documentElement.scrollWidth>innerWidth,nameLines:Math.round(t.height/parseFloat(getComputedStyle(h).lineHeight)),heroH:Math.round(q('.k-hero').height),textR:Math.round(tx.right)}}'''
res={}
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in WIDTHS:
        pg=b.new_page(viewport={'width':w,'height':900}); pg.goto(base+'/'); pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready')
        res[str(w)]=pg.evaluate(JS)
        if w in SHOTS: pg.screenshot(path=f'{out}/hero-{tag}-{w}.png',clip={'x':0,'y':0,'width':w,'height':min(900,res[str(w)]['heroH']+70)})
        pg.close()
    # browser zoom: a zoomed window is a narrower layout viewport at a higher device scale
    for w,z in [(1440,0.67),(1440,0.8),(1440,1.1),(1440,1.25),(1440,1.5),(1440,2),(1920,0.5),(1920,0.75),(1920,1.25),(1920,1.5),(1920,2),(2560,0.5),(2560,1.5),(2560,2),(1280,1.5),(1280,2),(1280,3)]:
        lw=round(w/z); pg=b.new_page(viewport={'width':lw,'height':round(900/z)},device_scale_factor=z); pg.goto(base+'/'); pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready')
        res[f'{w}@{int(z*100)}%']=pg.evaluate(JS); pg.close()
    # mobile, unchanged composition
    for w in [320,360,390,430,520,600,640]:
        pg=b.new_page(viewport={'width':w,'height':844}); pg.goto(base+'/'); pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready')
        res[f'm{w}']=pg.evaluate(JS)
        if w==390: pg.screenshot(path=f'{out}/hero-{tag}-m390.png',clip={'x':0,'y':0,'width':w,'height':min(844,res[f"m{w}"]['heroH'])})
        pg.close()
    b.close()
json.dump(res,open(f'{out}/hero-{tag}.json','w'),indent=1)
for k,v in res.items(): print(f"{k:>10} font {v['font']:6.1f} name {v['nameL']}-{v['nameR']} col→{v['colR']} photo {v['photoL']}-{v['photoR']} gap {v['gap']:4} over {v['over']:4} lines {v['nameLines']} sideways {v['sideways']}")
