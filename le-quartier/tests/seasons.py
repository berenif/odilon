"""Paired winter foliage and entrance checks at the live site's viewport.

Run once on the baseline with --edition before and again on the current
build. The same fixture and date control lighting, season and visitor mix.
"""
from streetscape import *
import argparse,datetime,gzip
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as ndi
import numpy as np

OUT=ROOT/'review/03-light/glazing/season'
DAY=int(datetime.datetime.fromisoformat('2027-01-01T11:37:00+00:00').timestamp()*1000)
WIDTH,HEIGHT=1008,650
REGIONS={'forecourt':[799,288,1003,477],'side':[60,54,264,243]}
def measure(path,info):
    src=np.array(Image.open(path).convert('RGB')).astype(int)
    h,w=src.shape[:2]
    assert [w,h]==[WIDTH,HEIGHT]
    x,y,a,b=info['rect']
    def fetch():
        path=ROOT/'assets/bakes/surface-s.gz'
        if not path.exists():path=ROOT.parent/'docs/le-quartier/assets/bakes'/path.name
        return np.frombuffer(gzip.decompress(path.read_bytes()),np.uint8).reshape((900,1600,4))
    m=fetch()[...,3]>=150
    outside=ndi.maximum_filter(m,size=3)
    v=((y+b*(np.arange(h)+.5)/h)*900).astype(int)
    u=((x+a*(np.arange(w)+.5)/w)*1600).astype(int)
    fringe=outside[v[:,None],u]
    leaf=m[v[:,None],u]
    regions={}
    for name,(x0,y0,x1,y1) in REGIONS.items():
        xp=np.s_[y0:y1,x0:x1]
        r,g,b=src[xp].transpose(2,0,1)
        green=(g-r>1)&(g-b>14)
        regions[name]=dict(crop=REGIONS[name],green=int(green.sum()),direct=int((green&leaf[xp]).sum()),
                        withinOneTexel=int((green&fringe[xp]).sum()))
    return regions
def compare(base):
    records=[json.loads((base/k/'data.json').read_text()) for k in ('before','after')]
    a,b=records
    for name,d in a['views'].items():
        e=b['views'][name]
        for k in ['rect','ms','resolution','mode','quality']:
            assert e[k]==d[k],(name,k,d[k],e[k])
    page=Image.new('RGB',(1690,1548),'#f4f1ea')
    draw=ImageDraw.Draw(page)
    def face(size,serif=False):
        name='Liberation'+('Serif' if serif else 'Sans')+'-Regular.ttf'
        return ImageFont.truetype('/usr/share/fonts/truetype/liberation/'+name,size)
    for i,rec in enumerate(records):
        x=42+i*817
        key=rec['edition']
        draw.text((x,28),('First pass','Revised')[i],font=face(40,True),fill='#242824')
        for j,(name,region) in enumerate(REGIONS.items()):
            y=99+440*j
            # Exact screen pixels, doubled with no smoothing to expose fringe samples.
            shot=Image.open(base/key/'winter.png').convert('RGB')
            tile=shot.crop(region).resize((408,378),Image.Resampling.NEAREST)
            page.paste(tile,(x,y))
            k=rec['regions'][name]
            draw.text((x+431,y+20),('Near pavement','Side street')[j],font=face(29,True),fill='#242824')
            draw.text((x+431,y+79),str(k['withinOneTexel']),font=face(64,True),fill='#833942')
            draw.multiline_text((x+431,y+171),'green pixels within one\nsample of the summer\nfoliage mask',font=face(23),fill='#242824',spacing=7)
            draw.text((x+431,y+328),'1 January 2027',font=face(22),fill='#833942')
        cover=Image.open(base/key/'bakery.png').convert('RGB')
        page.paste(cover.crop((112,21,897,501)),(x,981))
        draw.text((x,1483),'Bakery     ·     17 June 2026     ·     12.42 CEST     ·     3×',font=face(22),fill='#242824')
    page.save(base/'paired.png')
    for name in REGIONS:
        d=a['regions'][name]['withinOneTexel'];e=b['regions'][name]['withinOneTexel']
        print(name,d,e,flush=True)
        assert e<=max(8,d*.17),(name,d,e)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--edition',choices=('before','after'),default='after')
    p.add_argument('--out',type=Path,default=OUT)
    p.add_argument('--pair',action='store_true')
    opt=p.parse_args()
    if not opt.pair:
        d=opt.out/opt.edition
        d.mkdir(exist_ok=True,parents=True)
        with chromium() as browser:
            s=Seat(browser,WIDTH,HEIGHT,query='review&match&still&quality=light')
            shots={}
            for key,ms,focus in [('winter',DAY,None),('bakery',MATCH,[.45,.556,3])]:
                info=s.capture(d/(key+'.png'),ms=ms,mode='clear',focus=focus,reset=True,reduced=True,full=True)
                shots[key]=slim(info)
                print(key,info['local'],shots[key]['rect'],flush=True)
            assert not s.errors and not s.responses,(s.errors,s.responses)
            s.close()
            regions=measure(d/'winter.png',shots['winter'])
            print(regions,flush=True)
            write(d/'data.json',dict(edition=opt.edition,browser=browser.version,regions=regions,views=shots))
    if opt.pair or (opt.edition=='after' and (opt.out/'before/data.json').exists()):
        compare(opt.out)

