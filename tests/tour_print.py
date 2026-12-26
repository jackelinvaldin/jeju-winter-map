import sys,pathlib
from playwright.sync_api import sync_playwright
f=(pathlib.Path(__file__).resolve().parents[1]/'index.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); c=b.new_context(viewport={'width':1440,'height':800},offline=True); pg=c.new_page(); er=[]; rq=[]
    pg.on('console',lambda m: er.append(m.text[:200]) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: er.append(str(e)[:300])); pg.on('request',lambda q: rq.append(q.url[:60]) if q.url.startswith('http') else None)
    pg.goto(f); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(800)
    for d in range(1,6):
        pg.evaluate(f'__app.setDay({d})')
        n=pg.evaluate('__app.DAYS[%d].legs.length'%(d-1))
        for i in range(n): pg.evaluate(f'__app.goLeg({i})'); pg.wait_for_timeout(30)
    # end-to-end tour hand-over: finish day 1 -> day 2, and day 5 stop
    pg.click('#days button:nth-child(1)'); pg.wait_for_timeout(300); pg.click('.go'); pg.wait_for_timeout(300); pg.evaluate('__app.setClock(1439)'); pg.wait_for_timeout(1800); print('tour day',pg.evaluate('__app.st.day'),pg.evaluate('__app.st.play'))
    pg.evaluate('__app.setDay(5)'); pg.evaluate('__app.play(true)'); pg.evaluate('__app.setClock(9999)'); pg.wait_for_timeout(1500); print('end play',pg.evaluate('__app.st.play'),'view',pg.evaluate('__app.st.view'))
    pg.click('#board'); pg.wait_for_timeout(300); pg.pdf(path='out/print.pdf',prefer_css_page_size=True,print_background=True)
    print('ERR',er,'NET',rq); b.close()
