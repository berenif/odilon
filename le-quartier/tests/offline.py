"""Launch a fresh context on the single local document with no HTTP access."""
import argparse,base64,json,time,hashlib
from pathlib import Path
from browser_tools import chromium,monitor,ROOT

def compact(info):
    return {k:info[k] for k in ('ms','local','hosted','source','mode','live','reduced',
        'gpu','frames','ready','worker','zoom','rect','stats','quality','resolution','tiles','tileErrors')}

def test(browser,path,out):
    log={'browser':'Chromium '+browser.version,'bytes':path.stat().st_size,
      'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'offline':True,'steps':{}}
    out.mkdir(exist_ok=True,parents=True)
    t0=time.monotonic()
    ctx=browser.new_context(viewport={'width':1056,'height':660},offline=True,
        reduced_motion='no-preference',service_workers='block',timezone_id='Pacific/Honolulu')
    page=ctx.new_page()
    page.set_default_timeout(300000)
    # The current Chromium protocol separates disabled network requests
    # (offline=True above) from the offline flag exposed to page JavaScript.
    session=ctx.new_cdp_session(page)
    session.send('Network.enable')
    session.send('Network.overrideNetworkState',dict(offline=True,latency=0,
        downloadThroughput=0,uploadThroughput=0,connectionType='none'))
    ctx.route('http://**',lambda route:route.abort('internetdisconnected'))
    ctx.route('https://**',lambda route:route.abort('internetdisconnected'))
    errors=monitor(page)
    forbidden=[]
    ctx.on('request',lambda r:forbidden.append(r.url[:255]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    def note(s):
        print(f'{time.monotonic()-t0:7.1f}',s,flush=True)
    def report(key):
        row=page.evaluate('()=>quartier.report()')
        log['steps'][key]=compact(row)
        note([key,row['local']['time'],row['mode'],row['frames'],row['zoom']])
        return row
    def ready():
        page.wait_for_function('window.quartier?.session.ready && !window.quartier.session.refreshing')
    def key(k):page.keyboard.press(k)
    def click(i):page.locator('#'+i).click()
    def capture(k):
        shot=page.evaluate('()=>quartier.capture({reduced:quartier.session.reduced})')
        (out/(k+'.png')).write_bytes(base64.b64decode(shot['png']))
        log['steps'][k]=compact(shot['info'])
        return shot['info']
    page.goto(path.as_uri()+'?review',wait_until='domcontentloaded')
    # The file document has a different frame from the initial about:blank.
    session.send('Network.overrideNetworkState',dict(offline=True,latency=0,
        downloadThroughput=0,uploadThroughput=0,connectionType='none'))
    note('Local DOM')
    page.wait_for_function("window.quartier||document.body.dataset.ready==='error'")
    assert page.evaluate('!!window.quartier'),errors[:2]
    first=report('live')
    assert first['hosted']==False and first['live'] and not first['reduced']
    assert first['mode']=='auto'
    assert first['worker'],'Deferred worker failed on file:'
    log['navigatorOnline']=page.evaluate('navigator.onLine')
    note('Worker responding, navigator.onLine '+str(log['navigatorOnline']))
    assert not log['navigatorOnline']
    assert not page.locator('#settings').is_visible() and not page.locator('#quick').is_visible()
    page.wait_for_function('(n)=>quartier.report().frames>n+1',arg=first['frames'])
    page.evaluate('quartier.stop()')
    second=report('motion')
    assert second['ms']>first['ms'] and not second['hosted']
    key('g')
    page.wait_for_selector('#settings')
    assert page.locator('#autoWeather').inner_text()=='Local'
    click('manual')
    click('daylight')
    ready()
    day=report('june')
    assert not day['live'] and day['local']['date']=='2026-06-17' and day['local']['time'].startswith('12:42')
    key('g')
    # Watch the cast at a given instant from a fresh context, with no server.
    snap=capture('start-walk')
    page.evaluate('quartier.play()')
    page.wait_for_function('(n)=>quartier.report().frames>n+1',arg=snap['frames'])
    page.evaluate('quartier.stop()')
    ending=capture('after-walk')
    prev={a['id']:a['p'] for a in snap['active']}
    moved=sum(1 for a in ending['active'] if a['id'] in prev and a['p']!=prev[a['id']])
    log['moved']=moved
    assert moved>1
    key('=')
    key('ArrowRight')
    page.wait_for_function('quartier.report().zoom>1')
    zoom=report('zoom')
    assert zoom['rect'][0]>.1
    key('0')
    page.wait_for_function('quartier.report().zoom===1')
    assert report('reset')['rect']==day['rect']
    key('g')
    page.locator('#date').fill('2026-11-18')
    page.locator('#time').fill('22:16')
    click('setTime')
    ready()
    page.locator('#weather').select_option('rain')
    ready()
    key('Escape')
    night=capture('manual-night')
    assert night['local']['time']=='22:16' and night['local']['date']=='2026-11-18'
    assert night['mode']=='rain' and not night['live']
    log['externalRequests']=forbidden;log['errors']=errors
    log['elapsed']=round(time.monotonic()-t0,2)
    assert not forbidden and not errors,(forbidden,errors)
    ctx.close()
    (out/'results.json').write_text(json.dumps(log,indent=2))
    note('PASS local startup, movement, settings, time, rain, keys and reset')
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--html',type=Path,default=ROOT/'dist/Le-Quartier.html')
    args.add_argument('--out',type=Path,default=ROOT/'review/07-release/offline')
    a=args.parse_args()
    with chromium() as browser:test(browser,a.html.resolve(),a.out)
