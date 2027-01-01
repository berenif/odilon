"""Shared black-box Playwright controls for the ordinary production page.

The review query exposes a clock and a lossless canvas capture. Input tests
dispatch actual Chromium pointer, wheel, pinch and keyboard events.
"""
import base64, json, os, sys, time, math, hashlib
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from browser_tools import chromium, monitor, ROOT
MATCH=1781692920000
BASE=os.environ.get('SITE','http://127.0.0.1:4173/').rstrip('/')+'/'
HINTS=os.environ.get('QUERY','')
TIMEOUT=int(os.environ.get('PLAY_TIMEOUT','480000'))
def note(*args):print(*args,flush=True)
def write(path,data):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
def slim(d):
    return {k:d[k] for k in ('ms','local','weather','mode','source','preset','quality','gpu','resolution',
        'zoom','rect','low','scale','coverage','samples','worker','reduced','frames','triangles','tileErrors',
        'tiles','stats','live','hosted','memoryBytes') if k in d}
def forecast(age=0):
    return {'current':dict(time=int(time.time()-age),interval=900,weather_code=61,
        temperature_2m=14.75,wind_speed_10m=4.2,cloud_cover=74,precipitation=.61)}
def anchor(page):
    return page.evaluate("""() => {
        let v=quartier.session.view, [x,y]=v.screen([0,0,0]);
        return [x/v.width,y/v.height]
    }""")
def assert_anchor(page):
    x,y=anchor(page)
    assert abs(x-.45)<.00025 and abs(y-439/720)<.00025,[x,y]
    return [x,y]
def in_bounds(view):
    x,y,w,h=view
    assert min(x,y)>=-1e-6 and x+w<=1.000001 and y+h<=1.000001 and min(w,h)>0,view
class Seat:
    def __init__(self,browser,w=1280,h=720,dpr=1,mobile=False,reduced=True,query='review',meteo='fresh',url=BASE):
        self.w=w;self.h=h;self.mobile=mobile;self.version=browser.version
        self.responses=[];self.meteo=meteo;self.requests=[]
        self.context=browser.new_context(viewport=dict(width=w,height=h),device_scale_factor=dpr,
           has_touch=mobile,is_mobile=mobile,timezone_id='America/Los_Angeles',
           reduced_motion='reduce' if reduced else 'no-preference')
        p=self.page=self.context.new_page()
        p.set_default_timeout(TIMEOUT)
        p.set_default_navigation_timeout(TIMEOUT)
        self.errors=monitor(p,verbose=False)
        self.cdp=self.context.new_cdp_session(p)
        p.route('https://api.open-meteo.com/**',self.intercept)
        p.on('response',lambda r:self.responses.append([r.status,r.url]) if r.status>=400 else None)
        self.url=url+'?'+query+('&'+HINTS if HINTS else '')
        self.boot=time.monotonic()
        p.goto(self.url,wait_until='domcontentloaded')
        p.wait_for_function("window.quartier||document.body.dataset.ready==='error'")
        assert p.evaluate('!!window.quartier'),self.errors[:4]
        self.ready()
        self.init=time.monotonic()-self.boot
        note('Ready',browser.version,w,h,'DPR',dpr,self.now()['quality'],round(self.init,2),'s')
    def intercept(self,r):
        query=parse_qs(urlparse(r.request.url).query)
        self.requests.append([self.meteo,query])
        if self.meteo=='timeout':
            self.suspended=r
            return
        data=forecast(4*3600 if self.meteo=='stale' else 0)
        if self.meteo=='bad':data={}
        r.fulfill(status=200,content_type='application/json',body=json.dumps(data),
           headers={'access-control-allow-origin':'*'})
    def now(self):
        return self.page.evaluate('quartier.report()')
    def ready(self):
        self.page.wait_for_function("quartier.session.ready && !quartier.session.refreshing")
    def capture(self,path=None,**params):
        self.ready()
        out=self.page.evaluate('q=>quartier.capture(q)',dict(save=path is not None,**params))
        d=out['info'];in_bounds(d['rect'])
        assert not d['tileErrors'],d
        if path is not None:
            path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
            data=base64.b64decode(out['png'])
            assert data[:8]==b'\x89PNG\r\n\x1a\n'
            path.write_bytes(data)
        return d
    def size(self,w,h):
        self.page.set_viewport_size(dict(width=w,height=h))
        self.w=w;self.h=h
        self.page.wait_for_function('q=>quartier.session.view.width===q[0]&&quartier.session.view.height===q[1]',arg=[w,h])
    def view(self):
        return self.page.evaluate('''() => {
          const v=quartier.session.view
          return {rect:v.uv,zoom:v.zoom,bakery:v.screen([0,0,0]),reset:v.isReset}
        }''')
    def touches(self,type,*points):
        self.cdp.send('Input.dispatchTouchEvent',dict(type='touch'+type,touchPoints=[
            dict(id=i+1,x=x,y=y,radiusX=3,radiusY=3,force=.83) for i,(x,y) in enumerate(points)
        ]))
    def pinch(self):
        x,y=self.w//2,self.h//2
        self.touches('Start',(x-42,y),(x+42,y))
        self.touches('Move',(x-84,y),(x+84,y))
        self.touches('End')
        self.page.wait_for_function('quartier.session.view.zoom>1.92')
        state=self.view()
        assert abs(state['zoom']-2)<.036,state
        return state
    def drag(self):
        x,y=self.w//2,self.h//2
        before=self.view()
        if self.mobile:
            self.touches('Start',(x,y))
            self.touches('Move',(x-72,y-54))
            self.touches('End')
        else:
            m=self.page.mouse
            m.move(x,y);m.down();m.move(x-72,y-54);m.up()
        self.page.wait_for_function('x=>quartier.session.view.uv[0]>x+.0001',arg=before['rect'][0])
        after=self.view()
        in_bounds(after['rect'])
        return after
    def close(self):
        self.context.close()
        assert not self.errors,self.errors[:4]
        assert not self.responses,self.responses[:4]

