"""Production page input, Paris clock, responsive layout and weather fallback."""
from streetscape import *
import argparse, io, platform
from PIL import Image,ImageStat
def check_image(path,size):
    with Image.open(path) as im:
        assert im.size==tuple(size),(path,im.size,size)
        image=im.convert('RGB')
        stat=ImageStat.Stat(image)
        assert max(stat.stddev)>10 and min(stat.mean)>3,(path,stat.stddev,stat.mean)
        assert image.getbbox()==(0,0,*im.size),(path,image.getbbox())
        w,h=im.size
        for a,b in [(0,0),(w-12,0),(0,h-12),(w-12,h-12)]:
            assert max(ImageStat.Stat(image.crop((a,b,a+12,b+12))).mean)>2,path
        return hashlib.sha256(path.read_bytes()).hexdigest()
def gallery(s,out,log,w,h):
    s.size(w,h)
    p=s.page
    p.keyboard.press('0')
    p.wait_for_function('quartier.session.view.zoom===1')
    s.ready()
    marks=assert_anchor(p)
    key=('mobile' if s.mobile else 'desktop')+('-portrait' if h>w else '-landscape')
    rows=log['views'][key]=[]
    for z in range(1,4):
        path=out/(key+'-'+str(z)+'x.png')
        args=dict(reset=z==1,ms=MATCH,mode='clear',reduced=True,full=z==1)
        if z>1:args['focus']=[.45,.559,z]
        q=s.capture(path,**args)
        assert q['zoom']==z and q['reduced'] and not q['live']
        assert q['local']['date']=='2026-06-17' and q['local']['time']=='12:42'
        assert q['mode']=='clear' and q['worker']
        if z>1 and 'no-tiles' not in s.url:assert q['tiles']>0
        data=slim(q)
        data.update(name=path.name,css=[w,h],sha256=check_image(path,q['resolution']))
        if z==1:data['thresholdFraction']=marks
        rows.append(data);note(path.name,q['resolution'],'tiles',q['tiles'])
    p.keyboard.press('0')
    p.wait_for_function('quartier.session.view.zoom===1')
def keyboard(s,out):
    p=s.page;log={}
    p.keyboard.press('0')
    original=s.view()
    assert original['zoom']==1 and original['reset']
    assert_anchor(p)
    p.mouse.move(s.w*.45,s.h*.61)
    p.mouse.wheel(0,-383)
    p.wait_for_function('quartier.session.view.zoom>1.92')
    wheel=s.view()
    assert abs(wheel['zoom']-2)<.017,wheel
    log['wheel']=wheel
    move=s.drag()
    log['drag']=move
    p.keyboard.press('ArrowLeft')
    left=s.view()
    assert left['rect'][0]<move['rect'][0]
    p.keyboard.press('ArrowUp')
    up=s.view();assert up['rect'][1]<left['rect'][1]
    p.keyboard.press('ArrowRight')
    right=s.view();assert right['rect'][0]>up['rect'][0]
    p.keyboard.press('ArrowDown')
    down=s.view();assert down['rect'][1]>right['rect'][1]
    log['panKeys']=[left,up,right,down]
    p.mouse.wheel(0,-1940)
    p.wait_for_function('quartier.session.view.zoom===3')
    high=s.view()
    p.mouse.wheel(0,2100)
    p.wait_for_function('quartier.session.view.zoom===1')
    log['wheelLimits']=[high,s.view()]
    p.keyboard.press('0')
    p.keyboard.press('=');p.keyboard.press('ArrowRight')
    log['plus']=s.view();assert log['plus']['zoom']==1.25
    p.keyboard.press('-');assert s.view()['zoom']==1
    p.keyboard.press('0')
    log['reset']=s.view()
    assert original==s.view()
    note('Wheel, drag, arrows, zoom clamps, reset')
    return log
def touch(s,out):
    p=s.page;key=p.keyboard.press
    key('0')
    before=s.view()
    pinch=s.pinch()
    drag=s.drag()
    assert not p.locator('#quick').is_visible()
    p.touchscreen.tap(s.w//2,s.h//2)
    p.locator('#reset').tap()
    p.wait_for_function('quartier.session.view.zoom===1')
    assert before==s.view()
    p.wait_for_timeout(360)
    p.touchscreen.tap(s.w//2,s.h//2)
    p.locator('#open').tap()
    p.wait_for_selector('#settings[open]')
    p.locator('#close').tap()
    assert not p.locator('#settings').is_visible()
    note('Touch pinch, drag, reset, settings and dismissal')
    return dict(pinch=pinch,drag=drag,reset=s.view(),tapSettings=True)
def weather(s):
    p=s.page
    def poll(mode):
        s.meteo=mode
        return p.evaluate('''async () => {
          const s=quartier.session;await s.poll()
          const w=s.weather,e=w.events.at(-1)
          return [w.status,e?.value?.rain,w.version,w.events.length,w.fresh()]
        }''')
    p.wait_for_function('!quartier.session.weather.pending')
    first=s.now()
    assert first['hosted'] and first['live'] and first['mode']=='auto' and first['source']=='local',first['source']
    assert len(s.requests)>=1
    q=s.requests[0][1]
    assert [float(q[k][0]) for k in ('latitude','longitude')]==[48.87323,2.33745]
    logs={}
    for mode in ('stale','fresh','timeout','bad','fresh'):
        if mode=='timeout':p.evaluate('quartier.session.weather.timeout=400')
        before=time.monotonic();state=poll(mode);secs=time.monotonic()-before
        if mode=='timeout':
            assert secs>=.34,secs
            # The fetch was aborted by Weather.poll(). Release the CDP route.
            try:s.suspended.abort()
            except Exception:pass
            p.evaluate('quartier.session.weather.timeout=4300')
        expected={'stale':'local','fresh':'live','timeout':'cached','bad':'cached'}
        assert state[0]==expected[mode],(mode,state)
        if mode!='stale':assert abs(state[1]-2.44)<.001
        logs[len(logs)]=dict(input=mode,status=state[0],rain=state[1],revision=state[2],fresh=state[4],seconds=secs)
    assert p.evaluate("Object.keys(localStorage).some(k=>k.toLowerCase().includes('quartier'))")
    note('Malformed, stale, fresh, timeout, cached and recovery')
    return logs
def ui(s,out,extensive):
    p=s.page;key=p.keyboard.press;log={}
    def tab(i):return p.locator('#'+i)
    def click(i):tab(i).click();s.ready()
    assert not tab('quick').is_visible() and not tab('settings').is_visible()
    key('g')
    p.wait_for_selector('#settings[open]')
    assert tab('reduced').is_checked()
    assert tab('attribution').is_visible()
    assert tab('live').get_attribute('aria-pressed')=='true'
    assert not tab('timing').is_visible()
    click('manual')
    assert tab('timing').is_visible()
    click('daylight')
    log['june']=slim(s.now())
    assert log['june']['mode']=='clear' and not log['june']['live']
    assert log['june']['local']['time']=='12:42'
    box=tab('settings').bounding_box()
    assert box['x']>=-1 and box['x']+box['width']<=s.w+1
    assert box['y']>=-1 and box['y']+box['height']<=s.h+1
    p.screenshot(path=str(out/'preferences.png'))
    # A still reduced-motion view never consumes additional time in the image.
    frozen=s.now()
    p.wait_for_timeout(1275)
    current=s.now()
    assert frozen['ms']==current['ms'] and current['reduced']
    log['honoursReducedMotion']=True
    if extensive:
        for date,value in [('2026-03-29','earlier'),('2026-10-25','earlier'),('2026-10-25','later')]:
            tab('date').fill(date);tab('time').fill('02:31')
            autumn='10-25' in date
            assert tab('repeated').is_visible()==autumn
            if autumn:tab('fold').select_option(value)
            click('setTime')
            report=s.now()
            assert report['local']['time']==('02:31' if autumn else '03:31')
            log[date+value]=slim(report)
        assert log['2026-10-25later']['ms']-log['2026-10-25earlier']['ms']==3600000
        tab('weather').select_option('rain');s.ready()
        log['chosenRain']=slim(s.now())
        assert log['chosenRain']['mode']=='rain' and log['chosenRain']['weather']['rain']>0
        tab('weather').select_option('auto');s.ready()
        tab('quality').select_option('light');s.ready()
        assert s.now()['preset']=='light'
        tab('quality').select_option('auto');s.ready()
        assert s.now()['preset']=='auto'
        log['qualityChanges']=True
    click('live')
    log['live']=slim(s.now());assert log['live']['live']
    key('g')
    assert not tab('settings').is_visible()
    note('Paris time, reduced motion and options',extensive)
    return log

def run(browser,folder,mobile=False,skip_long=False):
    sizes=[(390,844),(844,390)] if mobile else [(1280,720),(720,1080)]
    w,h=sizes[0];dpr=2 if mobile else 1
    out=folder/('mobile' if mobile else 'desktop')
    out.mkdir(parents=True,exist_ok=True)
    s=Seat(browser,w,h,mobile=mobile,dpr=dpr,meteo='bad')
    p=s.page
    log={'version':browser.version,'platform':platform.platform(),'css':sizes,'emulatedHandset':mobile,
         'deviceScale':dpr,'loadedInSeconds':round(s.init,3),'views':{},'first':slim(s.now()),'url':s.url}
    assert log['first']['reduced'] and log['first']['live'] and log['first']['worker']
    assert p.evaluate("document.getElementById('quick').hidden && !document.getElementById('settings').open")
    if not mobile:log['meteo']=weather(s)
    log['ui']=ui(s,out,not skip_long and not mobile)
    if mobile:log['touch']=touch(s,out)
    else:log['keyboard']=keyboard(s,out)
    for w,h in sizes:
        gallery(s,out,log,w,h)
        write(out/'results.json',log)
    # Panning into the model margins must never expose an unrendered edge.
    for x,y in [(-1,-1),(2,2)]:
        row=s.capture(out/('edge-nw.png' if x<0 else 'edge-se.png'),
            ms=MATCH,mode='clear',focus=[x,y,1],reduced=True)
        check_image(out/('edge-nw.png' if x<0 else 'edge-se.png'),row['resolution'])
    s.close()
    log['errors']=s.errors;log['failedRequests']=s.responses;log['reports']=s.requests
    log['passed']=True
    write(out/'results.json',log)
    note('PASS',out)
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--out',type=Path,default=ROOT/'review/07-release/controls')
    args.add_argument('--format',choices=('desktop','mobile','both'),default='both')
    args.add_argument('--short',action='store_true')
    a=args.parse_args()
    with chromium() as browser:
        if a.format!='mobile':run(browser,a.out,False,a.short)
        if a.format!='desktop':run(browser,a.out,True,a.short)

