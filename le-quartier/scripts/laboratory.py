"""Create a temporary folder for headless lighting checks. Nothing is published."""
from pathlib import Path
import shutil,json,os,sys,math
from plan import ROOT,SITE,WEB_ASSETS
folder=ROOT/'work/lab';assets=folder/'assets';bakes=assets/'bakes'
for p in (folder,assets,bakes):p.mkdir(exist_ok=True,parents=True)
def place(path,link):
    if link.is_symlink() and link.readlink()==path:return
    if link.is_symlink():link.unlink()
    if not link.exists():link.symlink_to(path)
place(SITE/'app',folder/'app')
place(SITE.parent/'shared',folder/'shared')
for item in ['light-lab.html','light-lab.js']:
    place(ROOT/'tests'/item,folder/('index.html' if item.endswith('.html') else item))
for item in ['scene.json','calendar.json','elements.json','elements.gz']:
    place(WEB_ASSETS/item,assets/item)
for name in ['probe.json','probe.gz']:place(ROOT/'work/portable'/name,assets/name)
for name in ['actors.json','actors.gz']:
    if (WEB_ASSETS/name).exists():place(WEB_ASSETS/name,assets/name)
for p in (WEB_ASSETS/'bakes').glob('*.gz'):place(p,bakes/p.name)
full='--full' in sys.argv
layer=(WEB_ASSETS/'bakes' if full else ROOT/'work/probe-layers/bakes')
for p in layer.glob('*.webp'):place(p,bakes/p.name)
place(layer/'lights.json',bakes/'lights.json')
if (WEB_ASSETS/'bakes/sun.json').exists():
    shutil.copyfile(WEB_ASSETS/'bakes/sun.json',bakes/'sun.json')
else:
    (bakes/'sun.json').write_text(json.dumps(dict(width=1600,height=900,declinations=[round(-23.44+i*(46.88/12),8) for i in range(13)],hourAngles=[-120.65,120.65,128])))
if (layer/'tiles.json').exists():place(layer/'tiles.json',bakes/'tiles.json')
if (layer/'detail').exists():place(layer/'detail',bakes/'detail')
print('Lab',folder,'full' if full else 'probe')
# A second entry point exercises the unbundled site with current production
# files. It contains only symbolic links in the disposable loopback test lab.
window=folder/'window'
window.mkdir(exist_ok=True)
for item in ['index.html','app','assets']:
    place(SITE/item,window/item)
