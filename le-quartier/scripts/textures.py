"""Download non-architectural scan inputs from Poly Haven, with provenance."""
import json,sys,hashlib,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageStat
root=Path(__file__).resolve().parents[1]
dst=root/'model/textures'
dst.mkdir(exist_ok=True,parents=True)
def fetch(url):
    return subprocess.check_output(['curl','-A','Le-Quartier-Blender-reference/1.0','-fsSL','--retry','2','--max-time','60',url])
def download(key):
    try:
        info=json.loads(fetch('https://api.polyhaven.com/files/'+key))
        record={'creator':list(catalogue[key]['authors']),'dimensionsMM':catalogue[key].get('dimensions'),'page':'https://polyhaven.com/a/'+key,'license':'CC0-1.0'}
        for mode,tag in [('Diffuse','color'),('Displacement','height')]:
            meta=info[mode]['1k']['jpg']
            out=dst/(key+'-'+tag+'.jpg')
            if not out.exists():out.write_bytes(fetch(meta['url']))
            assert hashlib.md5(out.read_bytes()).hexdigest()==meta['md5']
            im=Image.open(out).convert('RGB')
            record[tag]={**meta,'mean':ImageStat.Stat(im).mean,'sd':ImageStat.Stat(im).stddev}
        print('ok',key,flush=True)
        return key,record
    except Exception as e:
        print(key,repr(e),flush=True)
        return key,None
if __name__=='__main__':
    cache=root/'work/materials.json'
    if not cache.exists():cache.write_bytes(fetch('https://api.polyhaven.com/assets?t=textures'))
    catalogue=json.loads(cache.read_text())
    keys=sys.argv[1:] or ['clean_asphalt','asphalt_02','bark_platanus','plastered_wall','grey_plaster_02','white_plaster_02','smooth_concrete_floor','concrete_floor','rosewood_veneer_02']
    path=dst/'sources.json'
    data=json.loads(path.read_text()) if path.exists() else {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for k,r in pool.map(download,keys):
            if r:
                data[k]=r
                path.write_text(json.dumps(data,indent=2,ensure_ascii=False))

