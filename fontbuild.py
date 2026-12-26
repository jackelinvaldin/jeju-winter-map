import sys,glob,base64,json,os
from concurrent.futures import ProcessPoolExecutor
def cmap(f):
    from fontTools.ttLib import TTFont
    return f,sorted(TTFont(f,lazy=True).getBestCmap())
def cut(a):
    f,h=a
    from fontTools.ttLib import TTFont
    from fontTools import subset
    from fontTools.varLib import instancer
    o=subset.Options(); o.flavor='woff2'; o.layout_features=['kern','tnum']
    T=TTFont(f); s=subset.Subsetter(o); s.populate(unicodes=h); s.subset(T); T=instancer.instantiateVariableFont(T,{'wght':(500,900)}); T.flavor='woff2'
    t=f'_t{os.getpid()}.woff2'; T.save(t); b=base64.b64encode(open(t,'rb').read()).decode(); os.remove(t)
    return '@font-face{font-family:"Jeju Round";font-weight:500 900;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}'%(b,','.join('U+%X'%c for c in sorted(h)))
def run(need):
    with ProcessPoolExecutor(6) as ex:
        if os.path.exists('cmaps.json'): cm=json.load(open('cmaps.json'))
        else:
            cm=dict(ex.map(cmap,sorted(glob.glob('node_modules/@fontsource-variable/chiron-goround-tc/files/*wght-normal*.woff2')),chunksize=8)); json.dump(cm,open('cmaps.json','w'))
        left=set(need); jobs=[]
        for f,c in cm.items():
            h=left&set(c)
            if h: left-=h; jobs.append((f,h))
        out=list(ex.map(cut,jobs,chunksize=3))
    open('font.css','w').write(''.join(out)); print('font slices',len(out),'missing',[chr(c) for c in left])
