"""Move a Blender calibration post on four measured tracks, before rigging.
Run the temporary lighting server as described in README. The ID camera uses
the same depth discard, glass check, camera uniform and hinges as the beauty.
"""
from pathlib import Path
import math,sys,io,json,base64,os,datetime
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from browser_tools import chromium,openLab,ROOT
from plan import project,bydoor,AV_X,ROAD,walk_z
from lanes import routes,foot_height
DEST=ROOT/('work/optical' if '--quick' in sys.argv else 'review/03-light/probes')
DEST.mkdir(parents=True,exist_ok=True)
PAPER='#f6f1e7';INK='#1d2b32';RED='#8b321f'
def font(size,serif=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/liberation/Liberation'+('Serif' if serif else 'Sans')+'-Regular.ttf',size)
def at(p,u):
    return [float(np.interp(u*p['length'],p['s'],q)) for q in zip(*p['points'])]
def seq():
    table={r['id']:r for r in routes()}
    win=table['roomL2B']
    yield 'window','L2B   /   from behind the jamb to the glazing',[at(win,t) for t in (0,.204,.355,.482,.684)],(570,223)
    yield 'door','Bakery   /   from the pavement to the counter',[bydoor('bakery',0,t,z) for t,z in ((-1.6,.01),(-.604,.01),(.091,.036),(.73,.046),(1.552,.046))],(576,418)
    yield 'tree','Promenade   /   behind the trunk and leaves',[[x,-15.971,.012] for x in (6.636,8.243,9.183,10.869,12.747)],(1082,497)
    yield 'crossing','Avenue   /   south ramp, road and north ramp',[at(table['zebraAvenue'],t) for t in (.064,.277,.489,.718,.94)],(818,515)
def capture(page,opts):
    obj=page.evaluate('p=>review.grab(p)',opts)
    url=obj.pop('url')
    img=Image.open(io.BytesIO(base64.b64decode(url.split(',',1)[1]))).convert('RGB') if url else None
    return img,obj
def main():
    quick='--quick' in sys.argv
    w=768 if quick else 1280
    h=w*9//16
    report={'method':'Visible ID pixels after the full depth and glass checks. Opaque samples are magenta, static glass samples cyan and moving panes preserve only the blue ID channel. Counts exclude antialiased edge fragments.','width':w,'height':h,'paths':{}}
    with chromium() as browser:
        page,errors=openLab(browser,'meshes&aa&'+('field=1280' if quick else 'full&field=4800'),w,h)
        report['device']=page.evaluate('review.info')
        sheet=Image.new('RGB',(2020,1515),PAPER)
        d=ImageDraw.Draw(sheet)
        d.text((54,30),'Le Quartier     /     Moving depth checks',fill=INK,font=font(46,True))
        d.text((1966,51),'03     ·     3×     ·     Five positions along each path',fill=RED,font=font(25),anchor='rm')
        d.line((54,99,1966,99),INK,2)
        for row,(name,subtitle,stops,centre) in enumerate(seq()):
            y=117+row*331
            d.text((54,y),subtitle,fill=INK,font=font(29,True))
            records=[]
            for j,p in enumerate(stops):
                opts={'centre':[centre[0]/1280,centre[1]/720,3.0]}
                if name=='door':
                    opts['config']={'doors':{'bakery':[0,.711,1,1,.051][j]}}
                entity=dict(p=p,room=(1 if name=='window' else (.012,.047,.438,.86,1.)[j] if name=='door' else 0),circuit=.82 if name=='door' else 0)
                opts['probes']=[entity]
                frame,metadata=capture(page,opts)
                frame.save(DEST/(name+'-'+str(j)+'.jpg'),quality=96,subsampling=0)
                mask,maskInfo=capture(page,{**opts,'inspect':True,'save':False})
                counts=maskInfo['coverage']
                point=project(np.array(p)+[0,0,.94])
                aim=np.array([w/2,h/2])+(point-centre)*(w*3/1280)
                rx,ry=round(w*.142),round(w*.086)
                x0=max(0,min(w-2*rx,round(aim[0])-rx));y0=max(0,min(h-2*ry,round(aim[1])-ry))
                crop=frame.crop((x0,y0,x0+2*rx,y0+2*ry)).resize((373,226),Image.Resampling.LANCZOS)
                px=54+j*384
                sheet.paste(crop,(px,y+48))
                cap=f"{j+1}     {counts['total']:,} px"
                if counts['pane']+counts['door']:cap+=f"    {counts['pane']+counts['door']:,} behind glass"
                d.text((px,y+283),cap,font=font(19),fill=RED)
                records.append(dict(step=j+1,world=p,centre=aim.tolist(),visible=counts,door=opts.get('config'),stats=metadata['stats'],rect=metadata['rect']))
                print(name,j,'visible',counts,flush=True)
            report['paths'][name]=records
        d.line((54,1443,1966,1443),INK,2)
        d.text((54,1463),'Each row uses the same camera. These extracts follow the marker. The uncropped frames in this folder keep the camera fixed.',fill=INK,font=font(22))
        sheet.save(DEST/'contacts.jpg',quality=97,subsampling=0)
        report['errors']=errors
        pts=report['paths']
        hit=lambda k:[r['visible']['total'] for r in pts[k]]
        check={
          'windowBehindGlass':max(r['visible']['pane'] for r in pts['window'])>130,
          'windowOccludes':min(hit('window'))<.32*max(hit('window')),
          'treeOccludes':min(hit('tree'))<.66*max(hit('tree')),
          'crossingFree':min(hit('crossing'))>.35*max(hit('crossing'))>140,
          'doorOpens':min(hit('door')[:3])>130 and pts['door'][2]['visible']['clear']>.65*hit('door')[0],
          'doorCloses':pts['door'][-1]['visible']['door']>180 and pts['door'][-1]['visible']['clear']<.18*hit('door')[0],
          'noGraphicsErrors':len(errors)==0}
        report['checks']=check
        (DEST/'depth-test.json').write_text(json.dumps(report,indent=2))
        print(check,flush=True)
        assert all(check.values())
if __name__=='__main__':main()
