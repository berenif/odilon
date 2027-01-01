"""Paired, reproducible Playwright photographs of the distributed street.

All times are UTC. Each view is an actual frame from the site. No actor is
inserted, moved or removed. Read the camera crop and the inventory of
resident texture pages back from WebGL after loading has settled.
"""
from streetscape import *
import argparse,datetime as dt
from PIL import Image,ImageDraw,ImageFont
from film import episodes
sys.path.insert(0,str(ROOT/'scripts'))
from compare import report as registration

BASE_DIR=ROOT/'review/07-release'
STAGES={'framing':'01-framing','craft':'02-craft','access':'03-access',
        'life':'04-life','conditions':'05-conditions'}
def at(utc):
    return int(dt.datetime.fromisoformat(utc.replace('Z','+00:00')).timestamp()*1000)
def view(name,focus=None,ms=MATCH,mode='clear'):
    return (name,dict(ms=ms,focus=focus,mode=mode))
def rows():
    e=episodes()
    def take(name,at_s=0,title=None,focus=None):
        d=e[name]
        return view(title or name,d['focus'] if focus is None else focus,d['ms']+round(at_s*1000),d['mode'])
    def place(x,y,z=3):return [x/1280,y/720,z]
    return {
     'framing':[
        view('corner'),
        view('west',[-.08,.47,1.215]),
        view('east',[1.08,.43,1.215]),
        view('roofs',[.53,-.01,1.51]),
        view('avenue',[.57,1.07,1.35])],
     'craft':[
        view('bakery',place(580,396)),view('florist',place(897,320)),
        view('apartments',place(646,210)),view('garden',place(620,54)),
        view('mansard',place(227,74)),view('pavement',place(816,539)),
        view('cafe',place(176,534)),view('cyclist',place(934,381)),
        view('stride',place(806.4,458.4),MATCH+1325),
        view('pedestrian',place(848,483),MATCH+1792),
        view('courtesy',place(811,464),MATCH+4125),
        view('bodywork',place(601,594))],
     'access':[
        take('turns',7),take('parking',12),take('merge',17),
        take('loading',23),take('parcel',12),take('queue',3),
        take('family',8),take('pram',5),take('cafe',9),
        take('shower'),take('rain',9),take('crossing',8.25)],
     'life':[
        take('baking',9),take('opening',12),take('flowers',12),
        take('fruit',9),take('coffee',13),take('mist',11),
        take('reading',9),take('relief',7),take('exchange',7),take('watering',12),
        take('shower',7),take('dinner',20),take('closing',8),take('evening',11),take('quiet',14)],
     'conditions':[
        view('daylight'),view('rain',mode='rain'),
        view('dawn',ms=at('2026-06-17T03:46:04Z')),
        view('sunset',ms=at('2026-06-17T19:56:00Z')),
        view('blue',ms=at('2026-06-17T20:33:00Z')),
        view('midnight',ms=at('2026-06-16T22:00:00Z')),
        view('cloud',ms=at('2026-07-14T09:00:00Z'),mode='cloud'),
        view('autumn',ms=at('2026-10-24T11:28:00Z'),mode='wind'),
        view('mist',ms=at('2026-11-03T08:18:00Z'),mode='fog'),
        view('winter',ms=at('2026-12-20T13:08:00Z')),
        view('morning',ms=at('2026-03-29T08:45:00Z')),
        view('wet-bakery',place(577,356),at('2026-05-01T10:16:00Z'),'rain')]
    }
def sheet(base,images,out):
    step=817;h=510
    page=Image.new('RGB',(2*step+28,28+h*((len(images)+1)//2)),(242,240,234))
    pen=ImageDraw.Draw(page)
    face=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',29)
    small=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',16)
    for i,(name,r) in enumerate(images.items()):
        x=24+(i%2)*step;y=21+(i//2)*h
        im=Image.open(base/r['file']).convert('RGB')
        im.thumbnail((794,450),Image.Resampling.LANCZOS)
        page.paste(im,(x+(794-im.width)//2,y+(450-im.height)//2))
        pen.text((x,y+460),name.replace('-',' ').capitalize(),font=face,fill='#252e2e')
        p=r['local'];z=r['zoom']
        pen.text((x+790,y+478),p['date']+'    '+p['time']+'     ·     '+r['mode']+'     ·     '+str(round(z,2))+'×',
           font=small,fill='#6f4235',anchor='rm')
    page.save(out,quality=94,subsampling=0)
def run(s,base,stage,views,spec):
    source=s.page.evaluate('''() => {
        const r=quartier.session.render,t=r.tiles;
        return {shader:r.gl.getParameter(r.gl.SHADING_LANGUAGE_VERSION),browser:navigator.userAgent,
          detail:t.meta?.pages?.length||0,preview:!!t.preview}
    }''')
    source.update(site=s.url,viewport=[s.w,s.h],chromium=s.version)
    base.mkdir(exist_ok=True,parents=True)
    records={};summary=dict(source=source,views=records)
    last=None
    for name,q in views:
        if spec.only and name not in spec.only.split(','):continue
        file=base/(name+'.png')
        now=time.monotonic()
        key=(q["ms"],q["mode"])
        r=s.capture(file,reset=True,full=key!=last,**q)
        last=key
        assert not s.errors,s.errors[:2]
        detail=s.page.evaluate('''() => {
          const t=quartier.session.render.tiles;
          return {wanted:t.wanted||[],keys:[...(t.keys||[])],errors:[...t.failures]}
        }''')
        assert not detail['errors'] and all(i in detail['keys'] for i in detail['wanted'])
        if r['zoom']==3 and not spec.study:
            assert source['detail']==40 and len(detail['wanted'])>0,detail
        d=slim(r)
        d.update(file=file.name,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
                 visiblePages=detail['wanted'],actors=r['active'],shops=r['shop'],openings=r['doors'],rooms=r['rooms'])
        records[name]=d
        note(stage,name,r['local']['time'],r['resolution'],len(detail['wanted']),'pages',
             len(r['active']),'actors',round(time.monotonic()-now,2),'s')
        write(base/'captures.json',summary)
        if name=='corner':
            registration(file,base)
            pic=Image.open(file).convert('RGB')
            pic.thumbnail((1600,900),Image.Resampling.LANCZOS)
            pic.save(base/'reset.jpg',quality=97,subsampling=0)
    if records:sheet(base,records,base/'overview.jpg')
    s.close()
def main():
    c=argparse.ArgumentParser()
    c.add_argument('stage',choices=STAGES)
    c.add_argument('--edition',default='')
    c.add_argument('--out',type=Path,default=BASE_DIR)
    c.add_argument('--width',type=int)
    c.add_argument('--height',type=int)
    c.add_argument('--mobile',action='store_true')
    c.add_argument('--dpr',type=float,default=1.)
    c.add_argument('--quality',choices=['auto','high','light'],default='high')
    c.add_argument('--study',action='store_true')
    c.add_argument('--only')
    spec=c.parse_args()
    w=spec.width or (3840 if spec.stage in ('framing','craft') else 1920)
    h=spec.height or round(w*9/16)
    req=rows()[spec.stage]
    with chromium() as b:
        s=Seat(b,w,h,mobile=spec.mobile,dpr=spec.dpr,query='review&match&still&quality='+spec.quality)
        run(s,spec.out/STAGES[spec.stage]/spec.edition,spec.stage,req,spec)
if __name__=='__main__':main()

