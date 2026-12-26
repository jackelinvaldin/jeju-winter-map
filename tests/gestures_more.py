import sys,re
s=open('gestures.py',encoding='utf8').read()
i=s.index("    reset(); \n    def tap(q)"); j=s.index("    # drag starting on a label"); 
head=s[:s.index("    a=(cx,cy); w=pk(a)") if "    a=(cx,cy); w=pk(a)" in s else s.index("    reset(); a=(cx,cy)")]
body=s[i:j].replace("e0=(LW*.3,LH*.42)","e0=ev('''(()=>{const [W,H]=__app.S.size,m=document.querySelector('#map').getBoundingClientRect();for(let y=H*.35;y<H*.8;y+=12)for(let x=W*.2;x<W*.7;x+=12){if([[0,0],[14,0],[-14,0],[0,14],[0,-14]].every(([a,b])=>{const X=x+a,Y=y+b,e=document.elementFromPoint(__app.st.rot?innerWidth-Y:X,__app.st.rot?X:Y+m.top);return e&&e.id==='gl'}))return [x,y]}})()'''); print('blank',e0)")
glide='''    reset(); T('touchStart',[(cx,cy)])
    for i in range(1,9): T('touchMove',[(cx-14*i,cy)])
    T('touchEnd',[]); x1=ev('__app.S.state().c.x'); pg.wait_for_timeout(900); print('inertia +',round(ev('__app.S.state().c.x')-x1,1))
    ev('__app.st.top=false'); reset(); ev("(()=>{window.F=0;const f=()=>{F++;requestAnimationFrame(f)};f()})()"); f0=ev('F'); pg.wait_for_timeout(1500); print('fps',round((ev('F')-f0)/1.5))
    cur=ev('(()=>{const r=document.querySelector("#cur").getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()'); 
    raw=lambda k,q: cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':q[0],'y':q[1]}] if q else []})
    t0=ev('__app.st.clock'); raw('touchStart',cur); 
    for i in range(1,8): raw('touchMove',(cur[0],cur[1]+15*i) if M=='rot' else (cur[0]+15*i,cur[1]))
    raw('touchEnd',None); print('scrub',t0,'->',round(ev('__app.st.clock')))
    print('ERR',er[:8]); b.close()
'''
exec(compile(head+body+glide,'g2','exec'))
