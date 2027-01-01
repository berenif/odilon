"""Lay out matched patches of the fixed architectural camera and the fittings."""
from plan import ROOT
from compare import font
from PIL import Image,ImageDraw
from pathlib import Path
import json,shutil
import argparse
paper='#f6f1e7';ink='#202c30';accent='#88352b'
def layout(rows,out,width=2100,title='The street corner',subtitle='Matched camera   /   3840 × 2160',header=('Earlier study','Revised geometry')):
    w=width//2-82;left=56;right=width//2+26
    dims=[int(w*r[2].height/r[2].width) for r in rows]
    H=224+sum(h+116 for h in dims)+49
    page=Image.new('RGB',(width,H),paper)
    d=ImageDraw.Draw(page)
    d.text((left,37),title,font=font(58,True),fill=ink)
    d.text((width-left,68),subtitle,font=font(29),fill=accent,anchor='rm')
    d.line([(left,132),(width-left,132)],fill=ink,width=2)
    for x,label in zip((left,right),header):d.text((x,169),label,font=font(29),fill=accent)
    y=224
    for (name,caption,a,b),h in zip(rows,dims):
        for x,source in zip((left,right),(a,b)):
            page.paste(source.resize((w,h),Image.Resampling.LANCZOS),(x,y))
        d.text((left,y+h+24),name,font=font(31,True),fill=ink)
        d.text((left+326,y+h+28),caption,font=font(26),fill=ink)
        y+=h+116
    page.save(out,quality=95,subsampling=0)
def architecture():
    p=ROOT/'review/02-architecture'
    archive=p/'studies'
    old=archive/'earlier-daylight.png'
    if not old.exists():shutil.copyfile(ROOT/'work/phase2-old/warm-daylight.png',old)
    A=Image.open(old).convert('RGB');B=Image.open(p/'warm-daylight.png').convert('RGB')
    assert A.size==B.size==(3840,2160)
    rows=[]
    for title,caption,rect in [
        ('Crossing','The sign has moved clear of the tactile paving and now sits at pavement level.',(249,433,540,601)),
        ('Roof terrace','The cushions now rest on the outdoor sofa. The seat backs have rounded edges.',(416,0,707,139)),
        ('Boulangerie','The bakery entrance, timber doors and sign are framed by finer leaves.',(383,288,739,464)),
        ('Boutiques','The florist and produce stand leave more space for a customer to approach the counter.',(721,190,1066,383)),
        ('Linden','Folded leaf blades replace the angular clusters near the bench.',(889,322,1185,506))]:
        a,b=[img.crop(tuple(3*v for v in rect)) for img in (A,B)]
        rows.append((title,caption,a,b))
    layout(rows,p/'revisions.jpg')
def people():
    p=ROOT/'review/02-architecture/studies'
    def read(name):return Image.open(p/(name+'.png')).convert('RGB')
    rows=[('Fitting','The new version corrects the hands, shoulder seams, trouser waistband and coat collar.',read('fitting'),read('fitting-revised'))]
    layout(rows,p.parent/'fittings.jpg',2660,'Thomas and Yvette','Blender 4.3   /   neutral studio')
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--people',action='store_true')
    if args.parse_args().people:people()
    else:architecture()

