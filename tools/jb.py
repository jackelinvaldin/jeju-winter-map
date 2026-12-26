import json
def ints(s):
    out=[];o=u=c=0
    for ch in s:
        n=ord(ch)-63; u|=(n&31)<<c
        if n>=32: c+=5; continue
        o+=(u>>1)^-(u&1); out.append(o); u=0;c=0
    return out
def poly(s):
    i=[];r=[0,0];c=o=e=0
    for ch in s:
        n=ord(ch)-63; o|=(n&31)<<e
        if n>=32: e+=5; continue
        r[c]+=(o>>1)^-(o&1)
        if c==1: i.append((r[0]/1e6,r[1]/1e6))
        c=1-c;o=e=0
    return i
def seq(s): return s if isinstance(s,list) else [str(x).zfill(9) for x in ints(s)]
stops={x[0]:x for x in json.load(open('stops.json',encoding='utf-8'))}
