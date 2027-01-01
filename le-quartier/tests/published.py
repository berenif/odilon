"""Follow the two real links on GitHub Pages. Use only after publication."""
from browser_tools import *
from urllib.parse import urlparse
import argparse, time

def inspect(root,out,page_url,from_new_york,visit):
    with chromium() as b:
        tab=b.new_page(viewport={'width':1008,'height':650},
            service_workers='block',reduced_motion='reduce')
        tab.set_default_timeout(390000)
        # No audio or cached service-worker data is needed for navigation.
        tab.route('**/*.mp3*',lambda route:route.abort())
        errors=[];notes=[];requests=[]
        tab.on('pageerror',lambda e:(errors.append(str(e)),print('Page error',str(e)[:165],flush=True)))
        tab.on('console',lambda m:print(m.type,m.text[:190],flush=True) if m.type=='error' else None)
        tab.on('requestfailed',lambda r:notes.append([r.url,r.failure]) if '/le-quartier/' in r.url else None)
        def response(r):
            u=urlparse(r.url)
            if '/le-quartier/' in u.path:
                requests.append([r.status,u.path])
                if r.status>=400:notes.append([r.status,u.path])
        tab.on('response',response)
        clicked='new-york' if from_new_york else 'paris'
        reply=tab.goto(page_url,wait_until='domcontentloaded')
        print(clicked,reply.status,tab.title(),flush=True)
        assert reply.ok
        link=tab.locator('#quartier')
        link.wait_for(state='attached',timeout=20000)
        href=link.evaluate('a=>a.href')
        assert href==root+'le-quartier/',href
        if from_new_york:
            tab.wait_for_function("document.getElementById('options').onclick!==null",timeout=170000)
        else:
            tab.wait_for_selector('#fixture:enabled',state='attached',timeout=170000)
        tab.keyboard.press('g')
        link.wait_for(state='visible',timeout=30000)
        print(clicked,'link',href,flush=True)
        tab.locator('#reglages header').screenshot(path=out/(clicked+'-link.png'))
        result=dict(source=page_url,destination=href,visible=True,clicked=visit,
                    browser=b.version,failures=notes,errors=errors)
        if visit:
            start=time.monotonic()
            link.click(timeout=360000)
            tab.wait_for_url(href,wait_until='domcontentloaded')
            tab.wait_for_function("['true','error'].includes(document.body.dataset.ready)")
            status=tab.evaluate('document.body.dataset.ready')
            print('Scene',status,tab.title(),len(requests),notes[:3],errors[:3],flush=True)
            result.update(status=status,title=tab.title(),loaded=len(requests),
                          seconds=round(time.monotonic()-start,2))
            if status!='true':
                print(tab.locator('body').inner_text()[:250])
            else:
                tab.screenshot(path=out/'published.png')
                tab.keyboard.press('g')
                tab.locator('#settings').wait_for(state='visible')
                result.update(settings=True)
        (out/(clicked+'.json')).write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
        assert not notes and not errors,result
        if visit:assert result.get('settings'),result

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--root',default='https://berenif.github.io/odilon/')
    a.add_argument('--out',type=Path,default=ROOT/'review/07-release/pages')
    a.add_argument('--only',choices=['paris','new-york'])
    a.add_argument('--refresh',action='store_true')
    a.add_argument('--both',action='store_true')
    p=a.parse_args()
    p.out.mkdir(parents=True,exist_ok=True)
    for name in ['paris','new-york']:
        if p.only and name!=p.only:continue
        ny=name=='new-york'
        url=p.root+('new-york/' if ny else '')
        if p.refresh:url+='?v='+str(int(time.time()))
        inspect(p.root,p.out,url,ny,p.both or not ny)

