"""Light-leak regression. Change only the bakery circuit in the browser."""
from optics import *
from datetime import datetime
import argparse
REPORT=ROOT/'review/03-light/glazing'
BBOX=[2440,805,2540,935]
def weighted(a):
    x=np.float32(a)
    return .2126*x[:,:,0]+.7152*x[:,:,1]+.0722*x[:,:,2]
def plate(p,folder,ms,xy,name,control=None,config=None):
    if control:
        p.evaluate('v=>review.lockShop=v',control)
    else:p.evaluate('review.lockShop=null')
    x,y=xy
    img,meta=capture(p,dict(time=ms,weather="clear",centre=[x/3840,y/2160,3],
        config=config or dict(cafe=[False]*3,display=dict(florist=[False]*2,market=[False]*2),roof=False)))
    img.save(folder/(name+'.png'))
    return img
def main():
    a=argparse.ArgumentParser()
    a.add_argument('--out',type=Path,default=REPORT)
    a.add_argument('--quick',action='store_true')
    arg=a.parse_args();d=arg.out;d.mkdir(exist_ok=True,parents=True)
    with chromium() as browser:
        p,errors=openLab(browser,'meshes&aa&'+('field=1920' if arg.quick else 'full&field=4800'),1280,720)
        dawn,night,day=p.evaluate("""()=>{
          const d='2026-06-17';return [review.sunDates(d).rise,review.fromParis(d,'00:00'),review.fromParis(d,'12:42')]
        }""")
        xy=(2360,960)
        on=plate(p,d,dawn,xy,'dawn',[1,.046,.046,.046])
        off=plate(p,d,dawn,xy,'unlit',[.046]*4)
        control=[key-xy[j%2]+(640 if j%2==0 else 360) for j,key in enumerate(BBOX)]
        diff=np.abs(weighted(on.crop(control))-weighted(off.crop(control)))
        # Control window over the same bakery, matched to the 4K full frame.
        nightpane=plate(p,d,night,(1760,780),'midnight')
        x=weighted(nightpane.crop([515,276,635,325]))
        daybase=plate(p,d,day,(1760,780),'midday',config={'roof':False})
        y=weighted(daybase.crop([515,276,635,325]))
        result=dict(chromium=browser.version,utcMs=dawn,roi3840=BBOX,
                medianDawnChange=float(np.median(diff)),peakDawnChange=float(diff.max()),
                over25=int((diff>25).sum()),over50=int((diff>50).sum()),
                midnightMedian=float(np.median(x)),midnightUnder5=float((x<5).mean()),dayMedian=float(np.median(y)))
        (d/'readings.json').write_text(json.dumps(result,indent=2)+'\n')
        print(result,flush=True)
        assert not errors,errors
        assert result['over50']<=5 and result['over25']<20
        if not arg.quick:assert 4<=result['midnightMedian']<=18 and 33<=result['dayMedian']<=60
if __name__=='__main__':main()

