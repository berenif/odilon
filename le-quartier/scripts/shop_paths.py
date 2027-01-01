"""Body-clearance distances in metres for the manoeuvres at the shops."""
from plan import *
from lanes import routes
from atlas import source
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import distance_transform_edt
from pathlib import Path
import json
L=-22;B=-21;R=25;T=25;S=50
N=(R-L)*S+1;M=(T-B)*S+1
def xy(v):return (round((v[0]-L)*S),round((T-v[1])*S))
def floor():
    t,attr,meta=source()
    occ=Image.new('L',(N,M))
    draw=ImageDraw.Draw(occ)
    for start in range(0,len(t),131072):
        q=t[start:start+131072];a=attr[start:start+131072]
        valid=(q[:,:,2].max(1)>.134)&(q[:,:,2].min(1)<1.852)&(a[:,0]!=6)
        q=q[valid]
        if len(q)==0:continue
        valid=(q[:,:,0].max(1)>=L)&(q[:,:,0].min(1)<=R)&(q[:,:,1].max(1)>=B)&(q[:,:,1].min(1)<=T)
        p=np.int32(np.rint((q[valid,:,:2]-[L,T])*[S,-S]))
        for tri in p.reshape(-1,6).tolist():draw.polygon(tri,fill=1)
    dist=distance_transform_edt(np.asarray(occ)==0)/S
    np.save(ROOT/'work/shop-clearances.npy',np.float32(dist))
    return dist
def picture(dist,show=True):
    fill=np.asarray([[50,52,55],[176,122,103],[223,186,148],[238,218,191],[247,240,226]])
    color=fill[np.searchsorted([.001,.174,.259,.414],dist)]
    img=Image.fromarray(np.uint8(color));draw=ImageDraw.Draw(img)
    font=ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',16)
    for i in range(-21,25):
        x=xy((i,0))[0]
        draw.line((x,0,x,M),'#98877b',1)
        for k in (-5,6,16):draw.text((x+3,xy((i,k))[1]+1),str(i),font=font,fill='#692330')
    for j in range(-5,18):
        y=xy((0,j))[1]
        draw.line((0,y,N,y),'#98877b',1)
        for k in (-21,-9,6,24):draw.text((xy((k,j))[0]+3,y-17),str(j),font=font,fill='#692330')
    for tbl in cafe_tables():
        for p,r in [(tbl['p'],.364)]+[(s['p'],.253) for s in tbl['seats']]:
            x,y=xy(p);r*=S
            draw.ellipse((x-r,y-r,x+r,y+r),fill='#897a6b')
    for pts,w,h in [(FLOWER_TRAYS,.5,.3),(FRUIT_CARTS,.932,.45)]:
        for p in pts:
            x,y=xy(p)
            draw.rectangle((x-w*S,y-h*S,x+w*S,y+h*S),fill='#897a6b')
    result={}
    if show:
        for r in routes():
            if r['kind'] not in ['inside','threshold','service','queue','seating','access','walk']:continue
            pts=[xy(p) for p in r['points']]
            draw.line(pts,fill='#147c76' if r['kind']!='service' else '#365d96',width=3)
            if r['kind']=='walk':continue
            test=[]
            for a,b in zip(pts,pts[1:]):
                for x,y in np.linspace(a,b,max(2,round(math.dist(a,b)))).astype(int):
                    if 0<=x<N and 0<=y<M:test.append([dist[y,x],x/S+L,T-y/S])
            if not test:continue
            closest=min(test)
            x,y=pts[-1]
            draw.ellipse((x-5,y-5,x+5,y+5),fill='#a74a36' if closest[0]<.194 else '#3f6347')
            result[r['id']]=[round(float(k),3) for k in closest]
    return img,result
if __name__=='__main__':
    import sys
    cache=ROOT/'work/shop-clearances.npy'
    dist=floor() if not cache.is_file() or '--force' in sys.argv else np.load(cache)
    img,report=picture(dist)
    img.save(ROOT/'work/ground-routes.png')
    img.crop((0,820,2350,1550)).resize((1762,548),Image.Resampling.LANCZOS).save(ROOT/'work/counters.png')
    folder=ROOT/'review/02-architecture'
    img.crop((0,820,2350,1550)).save(folder/'services.png')
    summary={'method':'2 cm raster of evaluated solid obstacles between .134 and 1.852 m above pavement. Excludes soft leaves, moving displays and door swings. Distances are radii to nearest painted pixel. Last two numbers are X,Y in metres at closest approach.','gridMetres':1/S,'routes':report}
    if min(v[0] for v in report.values())<.21:raise ValueError({k:v for k,v in report.items() if v[0]<.21})
    (folder/'services.json').write_text(json.dumps(summary,indent=2))
    print(len(report),'entries. Closest three',sorted((v,k) for k,v in report.items())[:3])

