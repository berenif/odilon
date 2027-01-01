"""Print key from ray hits and native pixels. No upsampling in the four details."""
from plan import *
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import json,sys
from compare import font,report
def proof(directory):
    base=Path(directory)
    source=Image.open(base/'warm-daylight.png').convert('RGB')
    assert source.size==(3840,2160)
    rays=json.loads((base/'rays.json').read_text())['sightlines']
    assert len({k['id'] for k in rays})==16
    paper='#f6f1e7';ink='#202c30';accent='#88352b';ochre='#ffda8b'
    # The upper row needs leader space because the roof is close to the lintel.
    img=Image.new('RGB',(3160,2212),paper)
    img.paste(source.resize((2880,1620),Image.Resampling.LANCZOS),(140,261))
    d=ImageDraw.Draw(img)
    d.text((136,58),'Le Quartier',font=font(78,True),fill=ink)
    d.text((546,89),'16 SIGHTLINES     /     ONE PER HOME',font=font(35),fill=accent)
    d.text((3020,102),'02     ·     35.26° × 45°',font=font(33),fill=ink,anchor='rm')
    d.line([(140,183),(3020,183)],fill=ink,width=2)
    d.line([(140,1938),(3020,1938)],fill=ink,width=2)
    d.text((139,1977),'Each gold point marks the first intersection with the glazing of a different apartment.',font=font(42,True),fill=ink)
    d.text((139,2050),'The second intersection lies inside that home. The adjoining detail sheet identifies the object. Full-precision positions and distances are in rays.json.',font=font(31),fill=ink)
    d.text((139,2133),'L1–L3    /    Limestone street façades             L4    /    Recessed pavilion              A–D    /    Dwellings on each level',font=font(31),fill=accent)
    detail=Image.new('RGB',(2600,1990),paper);dd=ImageDraw.Draw(detail)
    dd.text((75,49),'Windows into the residence',font=font(63,True),fill=ink)
    dd.text((2525,81),'02     ·     Interior hit distance along the camera ray',font=font(32),fill=accent,anchor='rm')
    dd.line((75,154,2525,154),fill=ink,width=2)
    labels=[]
    for i,k in enumerate(rays):
        ident=k['id'];x,y=k['pixel']
        px,py=round(140+x*2.25),round(261+y*2.25)
        n=int(ident[1]);letter=ord(ident[2])-65
        dx=[-109,-92,109,119][letter]
        dy=[-59,78,56,-61][letter]
        if n==4:
            dx=[-98,-60,32,109][letter]
            dy=225-py
        end=(px+dx,py+dy)
        for width,c in ((7,ink),(3,ochre)):d.line([(px,py),end],width=width,fill=c)
        labels.append((end,ident,px,py))
        u,v=75+letter*619,200+(4-n)*439
        xx=int(round(x*3));yy=max(125,int(round(y*3)))
        crop=source.crop((xx-185,yy-125,xx+185,yy+125)).resize((588,397),Image.Resampling.LANCZOS)
        detail.paste(crop,(u,v))
        pp=(u+294,round(v+(y*3-yy+125)*397/250))
        dd.ellipse((pp[0]-12,pp[1]-12,pp[0]+12,pp[1]+12),outline=ink,width=6)
        dd.ellipse((pp[0]-10,pp[1]-10,pp[0]+10,pp[1]+10),outline=ochre,width=3)
        info=k['object'].replace('Sol / '+ident,'floor').replace(ident+' · ','')
        dd.rectangle((u,v+345,u+587,v+396),fill=ink)
        dd.text((u+15,v+371),ident,font=font(31),fill=ochre,anchor='lm')
        dd.text((u+117,v+370),info,font=font(27),fill=paper,anchor='lm')
        dd.text((u+566,v+370),f"{k['distance']:.2f} m",font=font(28),fill=paper,anchor='rm')
    for (x,y),ident,px,py in labels:
        d.ellipse((px-11,py-11,px+11,py+11),fill=ochre,outline=ink,width=4)
        d.rounded_rectangle((x-47,y-27,x+47,y+27),radius=5,fill=ink,outline=ochre,width=2)
        d.text((x,y),ident,font=font(31),fill=paper,anchor='mm')
    img.save(base/'home-sightlines.jpg',quality=96,subsampling=0)
    detail.save(base/'home-details.jpg',quality=96,subsampling=0)
    for name,(x,y,w,h) in {'bakery':(395,274,360,219),'windows':(356,82,536,277),'roof':(321,0,609,192),'crossings':(240,419,746,227)}.items():
        source.crop((3*x,3*y,3*(x+w),3*(y+h))).save(base/(name+'-3x.png'))
    report(base/'warm-daylight.png',base)
if __name__=='__main__':proof(ROOT/'review/02-architecture')
