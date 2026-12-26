import sys
from playwright.sync_api import sync_playwright
M=sys.argv[1]; W,H={'land':(844,390),'rot':(390,844),'se':(667,375),'port':(390,844),'big':(932,430)}[M]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},has_touch=True,is_mobile=True,device_scale_factor=2); pg=c.new_page(); er=[]
    pg.on('pageerror',lambda e: er.append('PE '+str(e)[:500]))
    if M=='rot': pg.add_init_script("Element.prototype.requestFullscreen=()=>Promise.reject(new Error('no'));")
    pg.goto((__import__('pathlib').Path(__file__).resolve().parents[1]/'index.html').as_uri()); pg.wait_for_selector('#load.off',state='attached'); pg.wait_for_timeout(900); ev=pg.evaluate; cdp=c.new_cdp_session(pg); sh=lambda n: pg.screenshot(path=f'out/h_{M}_{n}.png')
    if M=='rot': pg.tap('#acts [data-a=full]'); pg.wait_for_timeout(1500)
    raw=lambda k,q=None: cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':q[0],'y':q[1]}] if q else []})
    mv=(lambda q,dx,dy:(q[0]-dy,q[1]+dx)) if M=='rot' else (lambda q,dx,dy:(q[0]+dx,q[1]+dy))
    ctr=lambda s: ev(f'(()=>{{const r=document.querySelector("{s}").getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()')
    ev('__app.setDay(2)'); pg.wait_for_timeout(1500); q=ctr('#cur'); print('hit',ev(f'(()=>{{const e=document.elementFromPoint({q[0]},{q[1]});return e.id+"."+e.className}})()'))
    raw('touchStart',q); 
    for i in range(1,9): raw('touchMove',mv(q,14*i,0)); pg.wait_for_timeout(16)
    raw('touchEnd'); print('scrub 540 ->',round(ev('__app.st.clock')))
    ev('__app.setDay(4)'); pg.wait_for_timeout(1500); sh('d4')
    ev('__app.goLeg(3)'); pg.wait_for_timeout(1300); sh('leg')
    # marker add + drag by touch
    pg.tap('#tools [data-a=add]'); pg.wait_for_timeout(300); sh('add'); m=ctr('#map'); raw('touchStart',m); raw('touchEnd'); pg.wait_for_timeout(500); sh('form'); pg.fill('[name=n]','好吃'); pg.tap('dialog button:has-text("保存")'); pg.wait_for_timeout(400)
    a=ctr('.pin i'); raw('touchStart',a)
    for i in range(1,9): raw('touchMove',mv(a,8*i,-3*i)); pg.wait_for_timeout(10)
    raw('touchEnd'); pg.wait_for_timeout(300); z=ctr('.pin i'); w=mv(a,64,-24); print('pin follows finger err',round(z[0]-w[0]),round(z[1]-w[1]))
    if M in('land','rot','se','big'):
        pg.tap('#acts [data-a=side]'); pg.wait_for_timeout(700); sh('drawer'); pg.tap('#tabs .xx'); pg.wait_for_timeout(400); print('drawer closed',not ev('__app.st.dr')); pg.tap('#acts [data-a=board]'); pg.wait_for_timeout(400); sh('board'); pg.tap('dialog [data-x]')
    pg.tap('#acts [data-a=show]'); pg.wait_for_timeout(400); sh('opt')
    if M=='land': # physical rotate back to portrait, then again
        pg.set_viewport_size({'width':390,'height':844}); pg.wait_for_timeout(1500); print('turned',ev('document.body.className')); sh('turned'); pg.set_viewport_size({'width':844,'height':390}); pg.wait_for_timeout(1500); print('again',ev('document.body.className'))
    print('ERR',er); b.close()
