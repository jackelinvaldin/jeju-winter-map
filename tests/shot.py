# usage: shot.py out_prefix WxH "js;;name" ...
import sys,time
from playwright.sync_api import sync_playwright
pre,sz=sys.argv[1:3]; w,h=map(int,sz.split('x'))
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<900,device_scale_factor=2 if w<900 else 1)
    pg=c.new_page(); errs=[]
    pg.on('console',lambda m: errs.append(m.text[:400]) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:600]))
    t=time.time(); pg.goto((__import__('pathlib').Path(__file__).resolve().parents[1]/'index.html').as_uri()); pg.wait_for_selector('#load.off',state='attached',timeout=30000); print('load',round(time.time()-t,1))
    pg.wait_for_timeout(900)
    for a in sys.argv[3:]:
        js,n=a.split(';;')
        if js:
            r=pg.evaluate(js); 
            if r is not None: print(n,r)
        pg.wait_for_timeout(1700); pg.screenshot(path=f'out/{pre}_{n}.png')
    print(pg.evaluate("()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}"))
    print('ERRS',errs[:12]); b.close()
