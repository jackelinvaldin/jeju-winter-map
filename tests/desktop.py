import sys,time,json
from playwright.sync_api import sync_playwright
U=(__import__('pathlib').Path(__file__).resolve().parents[1]/'index.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':1366,'height':720},accept_downloads=True); pg=c.new_page(); pg.set_default_timeout(3000); er=[]
    pg.on('console',lambda m: er.append(m.text[:300]) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: er.append('PE '+str(e)[:500]))
    pg.goto(U); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(1300)
    def step(n,f):
        try: r=f(); print('ok' if r is not False else 'FAIL',n,r if r not in(None,True) else '')
        except Exception as e: print('FAIL',n,str(e)[:250])
    ev=pg.evaluate; sh=lambda n: pg.screenshot(path=f'out/t_{n}.png')
    marks=lambda: ev('__app.db.marks.length')
    def add():
        pg.click('[data-a=add]'); pg.wait_for_timeout(200); pg.mouse.click(520,420); pg.wait_for_timeout(300); sh('markdlg')
        pg.fill('dialog [name=n]','黑猪肉店'); pg.fill('dialog [name=t]','人均 25000'); pg.click('dialog button:has-text("保存")'); pg.wait_for_timeout(400); return marks()==1
    step('add',add)
    def drag():
        a=ev('JSON.stringify([__app.db.marks[0].x,__app.db.marks[0].z])'); r=ev('(()=>{const r=document.querySelector("#pins>*").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
        pg.mouse.move(*r); pg.mouse.down(); pg.mouse.move(r[0]+60,r[1]+30,steps=6); pg.mouse.up(); pg.wait_for_timeout(300); return ev('JSON.stringify([__app.db.marks[0].x,__app.db.marks[0].z])')!=a
    step('drag',drag)
    def markpanel(): pg.click('#tabs >> text=标记'); pg.wait_for_timeout(300); sh('marks'); return pg.inner_text('#panel')[:160].replace('\n',' | ')
    step('markpanel',markpanel)
    def ex():
        with pg.expect_download() as d: pg.click('#mO')
        d.value.save_as('out/bk.json')
        with pg.expect_download() as d: pg.click('#mG')
        d.value.save_as('out/m.gpx'); return open('out/m.gpx',encoding='utf8').read()[:330]
    step('export',ex)
    def pers(): pg.reload(); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(800); return marks()==1
    step('persist',pers)
    def imp():
        ev('localStorage.clear()'); pg.reload(); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(800); z=marks(); pg.click('#tabs >> text=标记'); pg.set_input_files('#mF','out/bk.json'); pg.wait_for_timeout(500); return z==0 and marks()==1
    step('import',imp)
    def money():
        pg.click('#tabs >> text=花费'); pg.wait_for_timeout(300); a=pg.inner_text('.big'); sh('money'); pg.click('.seg button:nth-child(2)'); pg.wait_for_timeout(200); t=pg.inner_text('#panel'); 
        return a.replace('\n',' ')+' // '+t.replace('\n',' ')[:500]
    step('money',money)
    def todo(): pg.click('#tabs >> text=准备'); pg.wait_for_timeout(300); sh('todo'); return pg.inner_text('#panel')[:200].replace('\n',' | ')
    step('todo',todo)
    def legend():
        pg.click('#days button:nth-child(1)'); pg.wait_for_timeout(1500); n=ev('__app.L.length'); pg.click('#legend [data-k=stops]'); pg.wait_for_timeout(1300); sh('stops'); return f"{n}->{ev('__app.L.length')}"
    step('stops toggle',legend)
    def hide(): pg.click('#days button:nth-child(3)'); pg.wait_for_timeout(1500); pg.click('#legend button:nth-child(1)'); pg.wait_for_timeout(500); sh('hide'); pg.click('#legend button:nth-child(1)')
    step('hide mode',hide)
    def top(): pg.click('#tools >> text=俯视'); pg.wait_for_timeout(1500); sh('top'); pg.click('[data-a=top]')
    step('top',top)
    def driver():
        pg.click('#days button:nth-child(4)'); pg.wait_for_timeout(1500); pg.click('#labels .lb:has-text("Kenny")'); pg.wait_for_timeout(300); pg.click('[data-a=drv]'); pg.wait_for_timeout(300); sh('driver'); pg.keyboard.press('Escape'); return True
    step('driver',driver)
    def key(): a=ev('__app.st.leg'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(300); return ev('__app.st.leg')==a+1
    step('arrow',key)
    def tour():
        pg.click('#days button:nth-child(1)'); pg.wait_for_timeout(1200); pg.click('.go'); o=[]
        for i in range(22): pg.wait_for_timeout(500); o.append(ev('__app.st.day+":"+Math.round(__app.st.clock)'))
        sh('tour'); return ' '.join(o[::3])
    step('tour',tour)
    print('ERR',er[:10]); b.close()
