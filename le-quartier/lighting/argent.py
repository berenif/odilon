"""Directional colour seen by enamel, bright trim and glass.

Render the surrounding streets in Blender first with scripts/reflections.sh.
The sky, daylight key and artificial sources are stored separately.
"""
from pathlib import Path
from PIL import Image,ImageDraw
from plan import ROOT,WEB_ASSETS
from reflections import configuration
from develop import read,guides,clean,develop
import numpy as np
import json,sys,hashlib
book=configuration()
folder=ROOT/'work/argent'
dest=WEB_ASSETS/'bakes'
proof=ROOT/'review/03-light'
def encode(rgb,curve):
    v=np.maximum(rgb,0.)
    return np.uint8(np.minimum(254,255*np.sqrt(v/(curve+v))+.5))
def process(ids):
    reports=[]
    for i in ids:
        path=folder/('%02d.exr'%i)
        p=read(path)
        g=guides(p)
        values=[np.float32(p['Combined_'+k]) for k in ('Ciel','Soleil')]
        lamp=np.float32(p['Combined_Boutiques'])+.28*np.float32(p['Combined_Foyers'])+.2*np.float32(p['Combined_Chambres'])+np.float32(p['Combined_Rue'])
        values.append(lamp)
        pixels=[]
        for k,rgb in enumerate(values):
            rgb=clean(rgb,g)
            assert np.isfinite(rgb).all(),(i,k)
            pixels.append(rgb)
            Image.fromarray(encode(rgb,book['curves'][k])).save(folder/('%02d-%d.png'%(i,k)))
        day=Image.fromarray(develop(pixels[0]+pixels[1]+.3*pixels[2],.86,1.045,.94))
        day.save(folder/('%02d-day.png'%i))
        report=dict(id=i,position=book['centres'][i],pixels=day.size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        (folder/('%02d.json'%i)).write_text(json.dumps(report,indent=2))
        reports.append(report)
        print('Processed reflection station',i,day.size,flush=True)
    return reports
def pack():
    count=len(book['centres'])
    records=[]
    for i in range(count):
        records.append(json.loads((folder/('%02d.json'%i)).read_text()))
    cache={}
    for width,suffix in zip(book['widths'],['','-s']):
        height=width//2
        for k,f in enumerate(book['files']):
            path=dest/(f+suffix+'.webp')
            atlas=Image.new('RGB',(width,height*count))
            for i in range(count):
                with Image.open(folder/('%02d-%d.png'%(i,k))) as layer:
                    assert layer.width>=width and layer.width==2*layer.height
                    atlas.paste(layer.resize((width,height),Image.Resampling.LANCZOS),(0,i*height))
            atlas.save(path,quality=95,method=6)
            cache[path.name]=dict(size=atlas.size,bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    # Eight inspection frames. These are reflection captures only.
    width=682;height=341
    contact=Image.new('RGB',(width*2+16,height*4+33*4+16),'#e0dbd2')
    draw=ImageDraw.Draw(contact)
    for i in range(count):
        with Image.open(folder/('%02d-day.png'%i)) as im:
            x=(i%2)*(width+4)+6;y=(i//2)*(height+33)+8
            contact.paste(im.resize((width,height),Image.Resampling.LANCZOS),(x,y))
            draw.text((x+5,y+height+6),'%02d    |    x %5.2f    y %5.2f    z %.3f m'%(i+1,*book['centres'][i]),'#3c3830',font_size=14)
    proof.mkdir(exist_ok=True,parents=True)
    contact.save(proof/'reflections.jpg',quality=94)
    (proof/'reflections.json').write_text(json.dumps(dict(**book,filesByName=cache,frames=records),indent=2,ensure_ascii=False)+'\n')
    print('Packed',sum(s['bytes'] for s in cache.values()),'bytes')
if __name__=='__main__':
    subset=[int(i) for i in sys.argv[1:] if i.isdecimal()]
    if '--pack' not in sys.argv:process(subset or range(len(book['centres'])))
    if not subset:pack()
