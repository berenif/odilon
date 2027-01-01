"""Verify the screen-space cache against the unsplit WebGL expression.
A moving branch must be composited again even when its background is reused.
"""
from streetscape import *
import numpy as np
from PIL import Image
from io import BytesIO

def samples(browser,enable):
    mode='cache' if enable else 'no-cache'
    s=Seat(browser,672,378,query='review&match&still&no-tiles&field=944&quality=light&'+mode)
    frames=[];log=[]
    def shoot(m,dt,full=False,focus=None):
        d=s.page.evaluate('q=>quartier.capture(q)',dict(ms=MATCH+dt,mode=m,full=full,focus=focus,reduced=False))
        im=Image.open(BytesIO(base64.b64decode(d['png']))).convert('RGB')
        frames.append(np.array(im).astype(np.int16))
        row=s.page.evaluate('''() => {
            const r=quartier.session.render
            return {copies:r.field.copies,tick:r.field.tick,cache:!!r.field.still,error:r.gl.getError()}
        }''')
        assert row['cache']==enable and not row['error'],row
        row.update(dt=dt,mode=m,rect=d['info']['rect'])
        log.append(row)
    shoot('clear',0,True)
    shoot('clear',35)
    shoot('rain',0,True)
    shoot('rain',85)
    shoot('rain',285,False,[.55,.61,2.4])
    shoot('rain',611)
    shoot('rain',1066,True)
    assert not s.errors,s.errors
    if enable:
        assert [x['copies']-log[0]['copies'] for x in log]==[0,0,1,1,2,2,3],log
        assert np.mean(np.abs(frames[5]-frames[4]))>.025
    s.close()
    return frames,log

def run():
    with chromium() as b:
        a,A=samples(b,False)
        c,C=samples(b,True)
        rows=[]
        for i,(before,after) in enumerate(zip(a,c)):
            delta=np.abs(before-after)
            row=dict(C[i],maxError=int(delta.max()),meanError=round(float(delta.mean()),6),
                     largeErrors=int((delta.max(axis=2)>3).sum()))
            rows.append(row)
            note(i,row['copies'],row['maxError'],row['meanError'],row['largeErrors'])
        write(ROOT/'review/07-release/performance/cache.json',dict(
            chromium=b.version,unit='One RGB code value on an eight-bit channel',size=[672,378],rows=rows))
        assert all(r['meanError']<=.14 and r['largeErrors']<24 for r in rows),rows
if __name__=='__main__':run()

