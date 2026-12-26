# usage g.py mode  (port|land|rot)
import sys,math
from playwright.sync_api import sync_playwright
M=sys.argv[1]; W,H=(844,390) if M=='land' else (390,844)
U=(__import__('pathlib').Path(__file__).resolve().parents[1]/'index.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=True,device_scale_factor=2); pg=c.new_page(); er=[]
    pg.on('console',lambda m: er.append(m.text[:300]) if m.type in('error','warning') else None); pg.on('pageerror',lambda e: er.append('PE '+str(e)[:500]))
    if M=='rot': pg.add_init_script("Element.prototype.requestFullscreen=()=>Promise.reject(new Error('no'));")
    pg.goto(U); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(1300); ev=pg.evaluate; cdp=c.new_cdp_session(pg)
    sh=lambda n: pg.screenshot(path=f'out/g_{M}_{n}.png'); sh('0')
    if M=='rot': pg.tap('#acts [data-a=full]'); pg.wait_for_timeout(1800); sh('1'); print('rot',ev('[__app.st.rot,__app.st.im]'))
    # local->screen
    top=ev('document.querySelector("#map").getBoundingClientRect().top') if M=='port' else 0
    LW,LH=ev('__app.S.size')
    scr=(lambda x,y:(W-y,x)) if M=='rot' else (lambda x,y:(x,y+top))
    def T(k,pts): cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':scr(*q)[0],'y':scr(*q)[1],'id':i} for i,q in enumerate(pts)]})
    def ges(A,B,n=14,hold=0):
        T('touchStart',[A[0]]); 
        if len(A)>1: T('touchStart',A)
        for i in range(1,n+1): f=i/n; T('touchMove',[(a[0]+(z[0]-a[0])*f,a[1]+(z[1]-a[1])*f) for a,z in zip(A,B)]); pg.wait_for_timeout(12)
        pg.wait_for_timeout(hold)
    def end(): T('touchEnd',[]); 
    pk=lambda q: ev(f'__app.S.pick({q[0]},{q[1]})'); pj=lambda w: ev(f'__app.S.project(__app.S.vec([{w[0]},{w[1]}])).slice(0,2)') if w else None
    st=lambda: ev('(()=>{const s=__app.S.state();return [s.D,s.az,s.pol].map(v=>+v.toFixed(3))})()')
    err=lambda a,q: round(math.dist(a,q),1)
    def reset(d=2): ev(f'__app.setDay({d})'); pg.wait_for_timeout(1500)
    cx,cy=LW*.45,LH*.55
    reset(); a=(cx,cy); w=pk(a); z=(cx-90,cy+40); ges([a],[z],hold=150); print('pan stick px',err(pj(w),z)); end(); s0=st()
    reset(); s0=st(); A=[(cx-40,cy),(cx+40,cy)]; Z=[(cx-100,cy),(cx+100,cy)]; w=pk((cx,cy)); ges(A,Z); s1=st(); print('pinch out: D',s0[0],'->',s1[0],'mid stick',err(pj(w),(cx,cy)),'az',s1[1]); end()
    reset(); s0=st(); r=70; A=[(cx-r,cy),(cx+r,cy)]; t=math.radians(50)
    T('touchStart',[A[0]]); T('touchStart',A)
    for i in range(1,21):
        q=t*i/20; T('touchMove',[(cx-r*math.cos(q),cy-r*math.sin(q)),(cx+r*math.cos(q),cy+r*math.sin(q))]); pg.wait_for_timeout(12)
    s1=st(); print('twist clockwise 50deg: az',s0[1],'->',s1[1],'(want + ~.7-.87) D',s0[0],s1[0]); sh('twist'); end()
    pg.tap('#tools [data-a=north]'); pg.wait_for_timeout(700); print('north ->',st()[1])
    # north direction on screen vs az
    reset(); s0=st(); ges([(cx-40,cy+30),(cx+40,cy+30)],[(cx-40,cy-50),(cx+40,cy-50)]); s1=st(); print('two up = tilt more: pol',s0[2],'->',s1[2],'D same',s0[0]==s1[0]); end()
    ges([(cx-40,cy-50),(cx+40,cy-50)],[(cx-40,cy+100),(cx+40,cy+100)]); print('two down = top: pol',st()[2]); end(); pg.wait_for_timeout(300); print('btn',pg.inner_text('#tools [data-a=top]'))
    reset(); 
    def tap(q): T('touchStart',[q]); pg.wait_for_timeout(30); T('touchEnd',[])
    e0=(LW*.3,LH*.42); w=pk(e0); s0=st(); tap(e0); pg.wait_for_timeout(90); tap(e0); pg.wait_for_timeout(700); print('double tap D',s0[0],'->',st()[0],'stick',err(pj(w),e0),'bare',ev('document.body.classList.contains("bare")'))
    s0=st(); tap(e0); pg.wait_for_timeout(90); ges([e0],[(e0[0],e0[1]+60)]); print('dbl-tap-drag down D',s0[0],'->',st()[0]); end(); pg.wait_for_timeout(200)
    s0=st(); T('touchStart',[(cx-40,cy)]); T('touchStart',[(cx-40,cy),(cx+40,cy)]); pg.wait_for_timeout(50); T('touchEnd',[]); pg.wait_for_timeout(600); print('two-finger tap D',s0[0],'->',st()[0])
    # drag starting on a label; must pan and not open sheet; then tap label must open it
    reset(); lb=ev('''(()=>{const r=__app.L.filter(q=>q.show&&q.on&&q.type==='place').map(q=>{const [x,y]=__app.S.project(q.p);return [x+q.cx,y+q.cy]});return r[0]})()'''); c0=ev('__app.S.state().c.x'); ges([lb],[(lb[0]+60,lb[1]+30)],hold=120); end(); pg.wait_for_timeout(300); print('drag on label moved',abs(ev('__app.S.state().c.x')-c0)>.5,'sheet hidden',ev('document.querySelector("#sheet").hidden'))
    reset(); tap(lb); pg.wait_for_timeout(300); print('tap label opens',not ev('document.querySelector("#sheet").hidden')); sh('sheet'); tap((LW*.55,LH*.35)); pg.wait_for_timeout(500); print('tap map closes',ev('document.querySelector("#sheet").hidden'))
    reset(); x0=ev('__app.S.state().c.x'); ges([(cx,cy)],[(cx-120,cy)],n=6); T('touchEnd',[]); x1=ev('__app.S.state().c.x'); pg.wait_for_timeout(900); print('inertia',round(x1-x0,1),'+',round(ev('__app.S.state().c.x')-x1,1))
    if M!='port':
        reset(4); sh('d4'); tap((LW*.42,LH*.3)); pg.wait_for_timeout(800); print('bare',ev('document.body.className')); sh('bare'); tap((LW*.42,LH*.3)); pg.wait_for_timeout(700); print('back',ev('document.body.className'))
        pg.tap('#acts [data-a=side]'); pg.wait_for_timeout(1200); sh('drawer'); tap((LW*.3,LH*.5)); pg.wait_for_timeout(700)
    pg.tap('#acts [data-a=show]'); pg.wait_for_timeout(500); sh('opt')
    pg.tap('.chp[data-k=cost]'); pg.tap('.chp[data-k=pass]'); pg.wait_for_timeout(200); print('chips',ev('[document.querySelector(".chp[data-k=cost]").getAttribute("aria-pressed"),__app.L.filter(q=>q.type=="pass").length,document.querySelector("#map").className]'))
    pg.tap('[data-q=bare]'); pg.wait_for_timeout(400); sh('only'); print('labels',ev('__app.L.length')); pg.tap('[data-q=all]'); pg.wait_for_timeout(300); tap((LW*.8,LH*.45)); pg.wait_for_timeout(500)
    if M=='rot':
        pg.tap('#acts [data-a=board]'); pg.wait_for_timeout(400); sh('board'); pg.tap('dialog [data-x]'); pg.tap('#acts [data-a=full]'); pg.wait_for_timeout(1500); print('exit',ev('document.body.className')); sh('exit')
    else: reset(3); sh('d3'); reset(0); sh('over')
    print('ERR',er[:8]); b.close()
