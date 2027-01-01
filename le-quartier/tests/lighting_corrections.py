"""Paired crops and constrained lighting experiments at the 4K pixel scale."""
from pathlib import Path
import numpy as np
import json
from PIL import Image,ImageFilter,ImageFont,ImageDraw
ROOT=Path(__file__).absolute().parents[1]
OUT=ROOT/'review/03-light/glazing'

def im(k):
    return Image.open(OUT/(k+'.png')).convert('RGB')
def luma(x):
    return np.asarray(x)@np.array([.2126,.7152,.0722])
def count(image):
    part=image.crop((136,65,258,162))
    lum=luma(part)
    delta=lum-luma(part.filter(ImageFilter.MedianFilter(5)))
    return {'x2065y94':list(part.getpixel((99,29))),'maxContrast':round(float(delta.max()),2),
            'above100':int(np.sum(delta>100))}
def font(size,serif=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/liberation/Liberation'+('Serif' if serif else 'Sans')+'-Regular.ttf',size)
def main():
    pic=Image.open(OUT.parent/'midnight.png').convert('RGB').crop((1830,0,2224,200))
    before=count(im('previous-roof'))
    after=count(pic)
    data={'bounds3840':[1966,65,2088,162],'day':'2026-06-17','localTime':'00:00',
          'measure':'Rec.709 luma excess over local channel median, 5 × 5 pixels',
          'before':before,'after':after}
    print(data)
    (OUT/'roof.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    assert after['above100']<before['above100']*.2
    checks=json.loads((OUT/'readings.json').read_text())
    canvas=Image.new('RGB',(1740,1722),'#f4f0e8')
    dr=ImageDraw.Draw(canvas)
    ink='#242e31';wine='#843a2b'
    dr.text((44,26),'What changed in the glazing',font=font(54,True),fill=ink)
    dr.text((1698,58),'03   /   17 June 2026   ·   Paris',font=font(26),anchor='rm',fill=wine)
    dr.line((44,110,1698,110),fill=ink,width=2)
    for i,name in enumerate(('Previous','Corrected')):
        dr.text((44+i*836,124),name,font=font(23),fill=ink)
    for j,(name,xy,label) in enumerate((
        ('dawn',(570,133,964,333),'Florist at dawn    /    The illuminated bakery now changes no pixel in the 100 × 130 px control window.'),
        ('midnight',(386,183,780,383),'Unlit flat at midnight    /    Median pane value '+str(round(checks['midnightMedian'],1))+' out of 255. The glass retains a faint reflection.'),
        ('roof',None,'Olive against the pavilion    /    Local amber outliers above 100 fell from '+str(before['above100'])+' to '+str(after['above100'])+'.'))):
        top=172+j*510
        for i,k in enumerate(('previous-'+name,name)):
            x=44+i*836
            a=pic if k=='roof' else im(k)
            if xy:a=a.crop(xy)
            canvas.paste(a.resize((816,414),Image.Resampling.LANCZOS),(x,top))
        dr.text((44,top+430),label,font=font(27),fill=wine)
    canvas.save(OUT/'paired.jpg',quality=97,subsampling=0)
if __name__=='__main__':main()

