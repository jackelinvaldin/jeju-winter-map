import subprocess,sys,re,glob,base64,json,os
def main():
    r=subprocess.run(['node','node_modules/esbuild/bin/esbuild','src/ui.js','--bundle','--minify','--format=iife','--target=es2020','--charset=utf8','--outfile=out.js','--log-level=warning'],capture_output=True,text=True,encoding='utf-8'); print(r.stderr); assert r.returncode==0
    js=open('out.js',encoding='utf-8').read().replace('</script','<\\/script'); css=subprocess.run(['node','node_modules/esbuild/bin/esbuild','src/style.css','--target=chrome90,safari14','--charset=utf8','--minify'],capture_output=True,text=True,encoding='utf-8').stdout; assert len(css)>9000; html=open('src/index.html',encoding='utf-8').read()
    txt=''.join(open(f,encoding='utf-8').read() for f in ['src/ui.js','src/data.js','src/index.html'])
    need={ord(c) for c in txt if ord(c)>0x7f and ord(c)<0x1f000 and c not in '，。、：；？！（）“”《》…·'}|set(range(0x20,0x7f))
    tag=str(sorted(need))
    if not(os.path.exists('font.tag') and open('font.tag').read()==tag):
        import fontbuild; fontbuild.run(need); open('font.tag','w').write(tag)
    html=html.replace('/*CSS*/',open('font.css').read()+css).replace('/*JS*/',js)
    O=sys.argv[1] if len(sys.argv)>1 else 'index.html'; open(O,'w',encoding='utf-8').write(html); print(O,round(os.path.getsize(O)/1e6,2),'MB')
    
if __name__=='__main__': main()