import sys,os; sys.path.insert(0,'..'); from jb import *
def find(o,key,path=''):
    if isinstance(o,dict):
        for k,v in o.items():
            if k==key: yield path,v
            yield from find(v,key,path+'/'+k)
    elif isinstance(o,list):
        for i,v in enumerate(o[:50]): yield from find(v,key,path+f'/{i}')
def get(r,pid):
    d=json.load(open(f'r_{r}.json',encoding='utf-8'))
    P=[poly(s) for s in d['polylines']]
    p=[p for p in d['route']['patterns'] if p['id']==pid][0]
    line=None
    for path,v in find(d,'verifiedLines'):
        for i,a in v:
            if i==pid: line=[P[k] for k in a]
    return line,seq(p['stops']),ints(p['routeDistances']) if isinstance(p['routeDistances'],str) else p['routeDistances']
