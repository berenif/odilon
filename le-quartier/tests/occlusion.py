"""One skinned person measured through five WebGL visibility passes.
The beauty frame is captured before touching any draw lists. This test
does not remove subjects from the simulation or move the camera outside
the same bounds used in the ordinary browser.
"""
from streetscape import *
import argparse,io,datetime,zoneinfo
from PIL import Image,ImageDraw,ImageFont
HERE=Path(__file__).absolute().parent
paris=zoneinfo.ZoneInfo("Europe/Paris")
ID="( "+(HERE/'visibility.js').read_text()+" )"
tests={
  'house':('Rachel emerges behind the zinc roof','walk/7423720/pass43',[.074,.271,3],MATCH,[1.8,2.95,3.8,5.25]),
  'tree':('Blanche passes the tree beside the bench','walk/7423720/pass59',[.874,.65,3],MATCH,[51.2,53.9,55.25,57.9]),
  'door':('Jun leaves with bread','dejeuner/20621/0',[.45,.584,3],MATCH,[3.06,4.14,4.62,5.95]),
  'vehicle':('The courier gets out beside the van','unload/20621/florist',[.174,.508,3],1781679825000,[14.756,15.78,20.43,30.308])
}
def font(s):
    try:return ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',s)
    except OSError:return ImageFont.load_default(size=s)
def plot(folder,items,title):
    width=380
    plate=Image.new('RGB',(16+len(items)*(width+12),552),'#efede7')
    d=ImageDraw.Draw(plate)
    d.text((14,11),title,fill='#38291f',font=font(22))
    for j,item in enumerate(items):
        x1,y1,x2,y2=item['bounds']
        ax=(x1+x2)//2;ay=(y1+y2)//2
        scene=Image.open(folder/item['file']).convert('RGB')
        s=min(284,*scene.size)
        l=max(0,min(scene.width-s,ax-s//2))
        t=max(0,min(scene.height-s,ay-s//2))
        crop=(l,t,l+s,t+s)
        x=14+j*(width+12)
        d.text((x,46),item['time']+'     '+str(item['percent'])+'% visible',fill='#504335',font=font(16))
        img=scene.crop(crop).resize((width,width),Image.Resampling.LANCZOS)
        plate.paste(img,(x,71))
        mask=Image.open(folder/item['mask'])
        a=mask.crop((x1-9,y1-9,x2+10,y2+10))
        a.thumbnail((width,174),Image.Resampling.LANCZOS)
        r=x+(width-a.width)//2
        plate.paste('#253032',(r-6,434-a.height,r+a.width+6,446))
        plate.paste(a,(r,440-a.height),a)
    for i,(tag,col) in enumerate([('Visible','#fce9a5'),('Behind glass','#2497c2'),('Behind leaves','#659751'),('Behind vehicle or door','#bb532a'),('Other occlusion','#877382')]):
        x=14+i*245
        d.rectangle([x,480,x+16,496],fill=col,outline='#c0bbae')
        d.text((x+24,478),tag,fill='#38291f',font=font(16))
    d.text((14,514),'The inset shows the same pose rendered as a visibility mask. Percentages use the isolated silhouette as the denominator.',fill='#625a4f',font=font(15))
    plate.save(folder/'sequence.jpg',quality=96,subsampling=0)
def measure(s,root,k,token):
    title,owner,focus,t,seconds=tests[k]
    dest=root/k
    dest.mkdir(exist_ok=True,parents=True)
    records=[]
    for j,dt in enumerate(seconds):
        ms=t+round(dt*1000)
        data=s.page.evaluate(ID,dict(ms=ms,owner=owner,focus=focus,mode='clear',full=j==0,kind=k))
        mask=data['masks'];frame=data['capture']
        c=mask['counts']
        base=f'{j+1:02d}.png'
        stamp=datetime.datetime.fromtimestamp(ms/1000,paris).strftime('%H:%M:%S.%f')[:-3]
        note(k,stamp,mask['keys'],c)
        visible=round(100*c['visible']/c['alone'],1)
        record=dict(file=base,mask='id-'+base,ms=ms,time=stamp,dt=dt,bounds=mask['xy'],
                    meshes=mask['keys'],counts=c,percent=visible,view=slim(frame['info']))
        if k=='door':record['doors']=frame['info']['doors']
        (dest/base).write_bytes(base64.b64decode(frame['png']))
        (dest/('id-'+base)).write_bytes(base64.b64decode(mask['png']))
        records.append(record)
    plot(dest,records,title)
    c=[r['counts'] for r in records]
    # Some obscured samples, with a second pose becoming more visible.
    fractions=[r['percent'] for r in records]
    check={
      'house':min(fractions)<20 and max(fractions)>65,
      'tree':max((q['bare']-q['fixed'])/q['alone'] for q in c)>.15 and max(fractions)>80,
      'door':min(fractions)<60 and fractions[-1]>80 and max(q['glass'] for q in c)>5,
      'vehicle':max((q['fixed']-q['layer'])/q['alone'] for q in c)>.15 and max(fractions)>65
    }[k]
    report=dict(id=k,subject=owner,title=title,focus=focus,passed=check,browser=s.version,query=token,frames=records)
    write(dest/'visibility.json',report)
    return check
def run():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,default=ROOT/'review/07-release/occlusion')
    p.add_argument('--width',type=int,default=1152)
    p.add_argument('--quality',default='high')
    p.add_argument('cases',nargs='*')
    a=p.parse_args()
    with chromium() as browser:
        query='review&fine&no-aa&quality='+a.quality
        s=Seat(browser,w=a.width,h=round(a.width*9/16),query=query)
        results={k:measure(s,a.out,k,query) for k in (a.cases or list(tests))}
        note(results)
        s.close()
    assert all(results.values()),results
if __name__=='__main__':run()

