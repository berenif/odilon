"""Paired, registered lighting proofs from the WebGL composite."""
from browser_tools import chromium,openLab,ROOT
from optics import capture,font,INK,RED,PAPER
from PIL import Image,ImageDraw
from datetime import datetime,timezone
from pathlib import Path
import math,sys,json
sys.path.insert(0,str(ROOT/'scripts'))
from compare import report
quick='--quick' in sys.argv
folder=ROOT/('work/lighting-check' if quick else 'review/03-light')
folder.mkdir(exist_ok=True,parents=True)
def shoot(page):
    times=page.evaluate("""()=>{
      const d='2026-06-17',s=review.sunDates(d)
      return [
        ['Sunrise',s.rise,'clear'], ['Midday',review.fromParis(d,'12:42'),'clear'],
        ['Sunset',s.set,'clear'], ['Blue hour',s.blue,'clear'],
        ['Midnight',review.fromParis(d,'00:00'),'clear'], ['Rain',review.fromParis(d,'12:42'),'rain']
      ]
    }""")
    sheet=Image.new('RGB',(2676,2450),PAPER)
    d=ImageDraw.Draw(sheet)
    d.text((43,27),'Light on rue des Ormes',font=font(54,True),fill=INK)
    d.text((2633,48),'03      /     Paris IX     ·     17 June 2026     ·     CEST',font=font(31),fill=RED,anchor='rm')
    d.line((43,101,2633,101),INK,2)
    shots=[]
    for j,(title,time,weather) in enumerate(times):
        name=title.lower().replace(' ','-')
        night=name in ('midnight','blue-hour','sunset','sunrise')
        config=dict(cafe=[False]*3,display=dict(florist=[False]*2,market=[False]*2),roof=False) if night else {'roof':False}
        photo,meta=capture(page,{'time':time,'weather':weather,'config':config})
        filename=folder/(name+('.jpg' if quick else '.png'))
        photo.save(filename,quality=97,subsampling=0)
        x=43+(j%2)*1309;y=118+(j//2)*775
        clock=meta['clock']
        label=clock['time']['time']+'   ·   '+('%.2f°'%clock['altitude'])
        d.text((x,y),title,font=font(33,True),fill=INK)
        d.text((x+1280,y+8),label,font=font(25),fill=RED,anchor='rt')
        sheet.paste(photo.resize((1280,720),Image.Resampling.LANCZOS),(x,y+43))
        print(title,label,weather,flush=True)
        shots.append(dict(file=filename.name,utc=datetime.fromtimestamp(time/1000,timezone.utc).isoformat(),**meta))
        if name=='midday':report(filename,folder)
    sheet.save(folder/'hours.jpg',quality=95,subsampling=0)
    return shots
def main():
    with chromium() as browser:
        w=1280 if quick else 3840
        page,errors=openLab(browser,'meshes&aa&'+('field=1600' if quick else 'full&field=4800'),w,w*9//16)
        photos=shoot(page)
        assert not errors,errors
        assert all(m['rect']==photos[0]['rect'] for m in photos)
        data={'device':page.evaluate('review.info'),'width':w,'height':w*9//16,
            'lighting':'Interactive prior to population. Same projection, receiver atlas and local circuits as the web renderer. All locations projected from metre coordinates.','frames':photos,'errors':errors}
        (folder/'lighting-review.json').write_text(json.dumps(data,indent=2))
if __name__=='__main__':main()
