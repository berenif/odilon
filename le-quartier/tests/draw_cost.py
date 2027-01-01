"""Stage timings for development only. Fences make these intentionally pessimistic."""
from browser_tools import *
from time import perf_counter
def run():
  start=perf_counter()
  with chromium() as b:
    page=b.new_page(viewport=dict(width=int(os.environ.get('W',768)),height=int(os.environ.get('H',432))))
    page.set_default_timeout(300000)
    errors=monitor(page)
    page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=200,body='{}',content_type='application/json'))
    page.goto(os.environ.get('URL','http://127.0.0.1:4183/seat/')+'?review&match&still&no-tiles&quality='+os.environ.get('Q','light')+'&'+os.environ.get('ARGS',''))
    page.wait_for_function("window.quartier||document.body.dataset.ready==='error'")
    assert not errors,errors[:1]
    print('startup',perf_counter()-start,flush=True)
    stats=page.evaluate("""weather=>{
      const s=quartier.session,r=s.render,g=r.gl,m=r.meshes
      if(weather!=='clear'){
        s.weather.switch(weather,s.still,true)
      }
      const a=new Uint8Array(4)
      function drain(){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,a)}
      window.drain=drain
      window.r=r
      window.s=s
      window.work={}
      window.tag=(item,key,label=key)=>{
        const fn=item[key]
        item[key]=function(...args){
          const t=performance.now()
          const value=fn.apply(this,args)
          drain()
          work[label+(key==='render'?args[1]:'')]=Math.round(10*(performance.now()-t))/10
          return value
        }
      }
      drain()
      tag(s.booking,'frame')
      tag(r,'updateLight')
      tag(r.field,'draw','plate')
      tag(r.ensemble,'draw','pose')
      tag(m,'pack')
      tag(m,'shadows')
      tag(m,'draw','mesh')
      tag(m,'render')
      if(m.coverage){
        const c=m.coverage,old=c.draw
        c.draw=function(kind){
          const t=performance.now(),done=this.ms
          const ok=old.call(this,kind)
          const issued=performance.now()
          drain()
          work['tri'+kind]=Math.round(10*(this.ms-done))/10
          work['gpu'+kind]=Math.round(10*(performance.now()-issued))/10
          return ok
        }
      }
      tag(r.weatherPass,'draw','air')
      tag(r,'draw','total')
      return r.info()
    }""",os.environ.get('WEATHER','clear'))
    print(stats,'drain',perf_counter()-start,flush=True)
    for i in range(int(os.environ.get('N',3))):
      print(i,page.evaluate("""i=>{
        window.work={}
        s.paint(s.still+21*i)
        return work
      }""",i),flush=True)
    if os.environ.get('SHOTS'):
      import base64
      for key,when,focus in [('wide',0,None),('cross',3600,[.675,.726,3]),('pedal',0,[.691,.633,3]),('bread',0,[.455,.531,3])]:
        v=page.evaluate('q=>quartier.capture(q)',dict(ms=1781692920000+when,mode='clear',focus=focus))
        path=ROOT/'work'/(os.environ['SHOTS']+'-'+key+'.png')
        path.write_bytes(base64.b64decode(v['png']))
        print(key,'triangles',v['info']['triangles'],'coverage milliseconds',v['info'].get('coverageMs'),flush=True)
    print(errors[:2],flush=True)
if __name__=='__main__':run()
