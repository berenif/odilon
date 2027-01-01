"""Comparison drawings only. No path from these annotations to the 3D assets or site."""
from plan import *
from PIL import Image,ImageDraw,ImageFont
import json,sys,base64,os
from pathlib import Path
TRACES={
'terrace':[(371,80),(587,151),(605,153),(924,52)],
'cornice':[(371,264),(516,321),(606,337),(924,236)],
'corner':[(371,80),(371,360),(446,402),(518,436),(575,439),(628,442),(926,341),(925,54)],
'upper frame':[(445,305),(446,402),(521,438),(521,340),(446,319),(446,305)],
'awning':[(445,311),(520,334),(625,339),(694,318),(703,336),(626,359),(515,357),(445,334),(445,311)],
'door':[(541,439),(541,358),(604,359),(604,440),(541,439)],
'timber':[(736,399),(736,323),(794,304),(794,381)],
'flowers':[(804,380),(804,299),(925,256),(925,338)],
'market':[(939,253),(1018,227),(1037,245),(958,277),(939,253)],
'roof':[(502,103),(502,45),(632,11),(759,10),(756,68),(654,110),(573,121),(502,103)],
'side curb':[(3,92),(336,425),(368,453),(429,486),(470,505),(499,517),(530,525),(565,527),(624,523),(665,514),(695,503),(1282,248)],
'near curb':[(562,724),(1279,413)],
'west curb':[(0,222),(173,400),(305,529),(379,571),(393,584),(390,602),(378,612),(131,720)],
'avenue zebra':[(713,515),(792,482),(929,557),(850,594),(713,515)],
'rue zebra':[(320,537),(409,495),(498,539),(406,583),(320,537)],
'cafe':[(127,503),(227,460),(251,485),(135,527),(136,617),(248,557),(251,485)],
'west roof':[(4,266),(108,235),(130,304),(0,344)],
'near roof':[(1036,720),(1055,675),(1278,560)],
'bench':[(942,625),(1034,580),(1026,616),(951,648),(942,625)],
'flank roof':[(136,-4),(365,96),(386,13)],
'avenue roof':[(929,130),(1278,0)]
}
MARKERS=[('Threshold',(576,439),(0,0,0)),('Terrace',(602,151),(.65,-.65,TERRACE)),('Main east return',(925,338),(E_END,-CH,0)),('Main west return',(371,360),(-CH,N_END,0)),('Avenue crossing',(819,538),(AV_X,(FAR+NEAR)/2,ROAD)),('Side crossing',(409,539),((WEST+EAST)/2,SIDE_Y,ROAD)),('Tree',(1079,607),(*TREES[17][:2],0)),('Bench',(992,628),(*BENCHES[0],.42))]
def font(sz,serif=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/liberation/Liberation'+('Serif' if serif else 'Sans')+'-Regular.ttf',sz)
def report(path,target):
    target=Path(target);target.mkdir(exist_ok=True,parents=True)
    view=Image.open(path).convert('RGB').resize((2560,1440),Image.Resampling.LANCZOS)
    line=Image.new('RGBA',view.size)
    d=ImageDraw.Draw(line)
    for k,pathline in TRACES.items():
        d.line([(2*x,2*y) for x,y in pathline],fill=(248,176,77,222),width=4,joint='curve')
    data=[]
    for name,p,q in MARKERS:
        q=project(q)
        d.line([tuple(2*np.array(p)),tuple(q*2)],fill='#fdf7ef',width=3)
        for ((x,y),c) in [(p,'#ffb84c'),(q,'#16d4db')]:
            d.ellipse((2*x-9,2*y-9,2*x+9,2*y+9),fill=c,outline='#192834',width=2)
        data.append(dict(name=name,reference=list(p),render=np.round(q,2).tolist(),delta=np.round(q-np.array(p),2).tolist()))
    (target/'landmarks.json').write_text(json.dumps(data,indent=2))
    bg=Image.new('RGB',(2560,1540),'#1c2a32')
    bg.paste(view,(0,0));bg.paste(line,(0,0),line)
    d=ImageDraw.Draw(bg)
    d.text((40,1468),f'Le Quartier   /   {target.name[:2]}      Registration at reset',font=font(41,True),fill='#f0eee9')
    d.text((1125,1474),'●  Fifth view, hand-traced at 1280 × 720',font=font(32),fill='#ffb84c')
    d.text((1864,1474),'●  Model projection',font=font(32),fill='#16d4db')
    bg.save(target/'overlay.png')
    line.save(target/'trace.png')
    # Optional paired comparison with original pixels when a review file is supplied.
    ref=ROOT/'work/reference.png'
    comparison=Image.new('RGB',(2560,798),'#192831')
    if ref.exists():left=Image.open(ref).convert('RGB').resize((1280,720),Image.Resampling.LANCZOS)
    else:
        left=Image.new('RGB',(1280,720),'#21333b')
        tr=line.resize(left.size,Image.Resampling.LANCZOS)
        left.paste(tr,(0,0),tr)
    comparison.paste(left);comparison.paste(view.resize((1280,720),Image.Resampling.LANCZOS),(1280,0))
    d=ImageDraw.Draw(comparison)
    d.text((33,742),'Reference 05    /    '+('Original' if ref.exists() else 'Hand-traced landmarks'),font=font(28),fill='#ffcb95')
    d.text((1312,742),'Le Quartier    /    '+Path(path).stem.replace('-',' ').title()+'     ·     35.26°   ×   45°',font=font(28),fill='white')
    comparison.save(target/'comparison.jpg',quality=95,subsampling=0)
    rel=os.path.relpath(path,target)
    (target/'compare.html').write_text("""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Le Quartier · alignement</title>
<style>body{margin:0;color:#e5e3df;background:#18262d;font:16px system-ui}main{width:min(100vw,158vh);margin:auto}header{display:flex;align-items:center;justify-content:space-between;padding:1em;gap:8px;flex-wrap:wrap}strong{font:26px Georgia}label{cursor:pointer}input{vertical-align:middle;accent-color:#e4b570}figure{position:relative;margin:0}img{width:100%;display:block}#a{position:absolute;inset:0;opacity:.8}</style>
<main><header><strong>Le Quartier</strong><label>Choose the original locally &nbsp;<input id="ref" type="file" accept="image/*"></label><label>Opacity <input id="fade" type="range" min="0" max="1" value=".8" step=".01"></label><button id="reset">Show traced lines</button></header><figure><img alt="Blender render" src="RENDER"><img alt="Reference" id="a" src="trace.png"></figure></main>
<script>
{const byId=id=>document.getElementById(id)
const layer=byId('a'),ref=byId('ref'),fade=byId('fade')
let url=''
fade.oninput=()=>layer.style.opacity=fade.value
ref.onchange=()=>{if(ref.files[0]){
 if(url)URL.revokeObjectURL(url)
 url=URL.createObjectURL(ref.files[0])
 layer.src=url
}}
byId('reset').onclick=()=>{layer.src='trace.png';ref.value='';if(url)URL.revokeObjectURL(url);url=''}
}
</script>""".replace("RENDER",rel))
if __name__=="__main__":
    report(*sys.argv[1:])
