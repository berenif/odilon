"""Close Cycles studies of a purchase, using logged simulation poses.

    source env.sh
    python scripts/transactions.py
    python scripts/transactions.py bakery --spp 20

The public street camera does not move. These isolated supplementary
photos look across the till towards the customer's dominant hand.
"""
import argparse,json,os,subprocess
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from numpy import array
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'review/05-life/atelier'
WORK=ROOT/'work'
# Product key, frame time relative to collection, look direction, field width,
# target offset from the origin of the product (metres), printed title
SETUPS={
    'bakery':('paper',-2.59,[.47,-1,.277],.923,[-.069,0,-.071],'The handles'),
    'florist':('flowers',-3.77,[.28,-1,.244],.881,[0,0,.026],'The bouquet'),
    'market':('marketBag',-3.917,[-.12,-1,.457],.793,[0,0,-.071],'Two hands'),
    'cafe':('cup',-3.63,[.679,-1,.166],.594,[-.047,0,-.019],'Coffee')
}
def single(src,key,label):
    item,t,eye,width,delta,title=SETUPS[key]
    parts=src['parts']
    idx=list(SETUPS).index(key)
    parts=parts[3*idx:3*idx+3]
    assert len(parts)==3
    target=next(r['p'] for r in parts if r['key']==item)
    pos=array(target)
    shift=array([-pos[0],-pos[1],0])
    def centre(m):
        q=array(m).reshape(3,4)
        q[:,3]+=shift
        return q.ravel().tolist()
    packet=dict(aim=(pos+shift+delta).tolist(),width=width,eye=eye,parts=parts)
    if key=='bakery':packet['counter']=centre(src['counter'])
    for p in parts:
        p['p']=(array(p['p'])+shift).tolist()
        if 'pose' in p:p['pose']=[centre(m) for m in p['pose']]
        if 'matrix' in p:p['matrix']=centre(p['matrix'])
    path=WORK/(label+'.json')
    path.write_text(json.dumps(packet)+'\n')
    return path
def photo(src,key,args):
    label='hands-'+key+'-'+args.label
    path=single(src,key,label)
    env=dict(os.environ,NAME=label,CAST_SCENE=os.environ.get('CAST_SCENE','build/Population.blend'),
             POSES=str(path),W=str(args.size),H=str(args.size*3//4),
             THREADS=str(args.threads),SPP=str(args.spp))
    subprocess.run(['bash','scripts/studio.sh','alight'],check=True,cwd=ROOT,env=env)
    png=WORK/(label+'.png')
    (OUT/(key+'.png')).write_bytes(png.read_bytes())
def sheet():
    paper='#f4f1ea'
    ink='#242824'
    red='#833942'
    page=Image.new('RGB',(1740,1486),paper)
    draw=ImageDraw.Draw(page)
    def face(size,serif=False):
        f='Liberation'+('Serif' if serif else 'Sans')+'-Regular.ttf'
        return ImageFont.truetype('/usr/share/fonts/truetype/liberation/'+f,size)
    draw.text((45,21),'Across the counter',font=face(52,True),fill=ink)
    draw.text((1695,47),'05    /    Work studies     ·     Blender Cycles',anchor='rm',font=face(22),fill=red)
    draw.line((45,90,1695,90),fill=ink,width=1)
    for i,(name,details) in enumerate(SETUPS.items()):
        title=details[-1]
        x=45+(i%2)*838;y=108+(i//2)*681
        draw.text((x,y),title,font=face(29,True),fill=ink)
        label=name.capitalize()+'   ·   '+('%.2f'%(-details[1]))+' s before departure'
        draw.text((x+812,y+20),label,font=face(18),fill=red,anchor='rm')
        img=Image.open(OUT/(name+'.png')).convert('RGB')
        page.paste(img.resize((812,609),Image.Resampling.LANCZOS),(x,y+44))
    page.save(OUT/'sheet.jpg',quality=96,subsampling=0)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('scenes',nargs='*')
    p.add_argument('--size',type=int,default=976)
    p.add_argument('--spp',type=int,default=14)
    p.add_argument('--threads',type=int,default=2)
    p.add_argument('--label',default='cast')
    p.add_argument('--sheet-only',action='store_true')
    a=p.parse_args()
    OUT.mkdir(exist_ok=True,parents=True)
    if not a.sheet_only:
        original=WORK/'hands-together.json'
        instants=','.join(str(r[1]) for r in SETUPS.values())
        subprocess.run(['node','tests/orders.mjs','--fps=24','--study='+str(original),
            '--positions='+instants],cwd=ROOT,check=True)
        for key in a.scenes or SETUPS:
            photo(json.loads(original.read_text()),key,a)
    if all((OUT/(k+'.png')).is_file() for k in SETUPS):sheet()

