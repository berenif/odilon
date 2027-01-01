"""Measure completed application frames, with observer-free warm-up.

Normal drawing under requestAnimationFrame. No screenshots, synchronous GPU
queries, fixed framerate clock, forced LOD or empty scene during a sample.
"""
from streetscape import *
import argparse, platform, statistics, subprocess, collections
HERE=ROOT/'review/07-release/performance'
CASES={
    'desktop':(1920,1080,1,False),
    'phone':(390,844,3,True),
    'landscape':(844,390,3,True),
    'laptop':(1280,720,1,False),
    'small':(768,432,1,False),
}
def device():
    d={'system':platform.system(),'release':platform.release(),'architecture':platform.machine()}
    for key,path in [('cpu','/proc/cpuinfo'),('quota','/sys/fs/cgroup/cpu.max'),('memoryLimit','/sys/fs/cgroup/memory.max')]:
        try:
            s=Path(path).read_text()
            if key=='cpu':
                s=next(line.split(':',1)[1] for line in s.splitlines() if line.startswith('model name'))
            d[key]=s.strip()
        except (OSError,StopIteration):pass
    return d

# Watch calls accepted by the application's scheduler, including browser
# frame skips, stalls, uploads, new solar directions and any lighting updates.
SAMPLER="""async q=>{
  const k=quartier,s=k.session,r=s.render
  const toStart=async()=>{
    await k.capture({ms:q.start,reset:true,mode:q.mode,save:false,full:true,reduced:false})
    while(!r.idle())await new Promise(requestAnimationFrame)
  }
  await toStart()
  function run(limit,min,record){
    return new Promise((ok,fail)=>{
      const original=s.paint
      let n=0,samples=[],first,watch=setTimeout(()=>{
        k.stop();s.paint=original;fail(Error('Not enough frames after '+n))
      },q.timeout)
      s.paint=function(ms){
        const t=performance.now()
        if(!n)first=t
        const packet=original.call(this,ms)
        if(record)samples.push([t-first,ms-q.start,r.gl.drawingBufferWidth,r.gl.drawingBufferHeight,
          r.meshes.triangles,r.meshes.draws,r.meshes.count,r.field.tick,r.governor.scale,
          r.meshes.coverage?.ms||0])
        if(++n>=min&&t-first>=limit){
          clearTimeout(watch)
          s.paint=original
          k.stop()
          ok({n,ms:t-first,samples})
        }
        return packet
      }
      k.play()
    })
  }
  const warm=await run(q.warm,q.skip,false)
  await toStart()
  const before=r.info()
  const sample=await run(q.ms,q.n+1,true)
  while(!r.idle())await new Promise(requestAnimationFrame)
  return {warm,sample,before,after:r.info(),report:k.report().local}
}"""
def percentile(items,p):return sorted(items)[max(0,math.ceil(p*len(items))-1)]
def measure(browser,case,args):
    w,h,dpr,mobile=CASES[case]
    start=datetime_ms(args.start)
    query='review&still&take=shower&quality='+args.quality
    s=Seat(browser,w,h,dpr,mobile,False,query)
    sw=s.now()['device']['software']
    warm=args.warm_frames if args.warm_frames else (36 if sw else 135)
    count=args.intervals or (64 if sw else 400)
    test=dict(start=start,mode=args.mode,warm=args.warm*1000,skip=warm,
        timeout=TIMEOUT,ms=1000*args.seconds,n=count)
    note('Sampling',case,'after at least',warm,'frames.')
    result=s.page.evaluate(SAMPLER,test)
    samples=result['sample'].pop('samples')
    elapsed=[b[0]-a[0] for a,b in zip(samples,samples[1:])]
    assert all(x>0 for x in elapsed) and len(elapsed)>=count
    rate=1000/statistics.median(elapsed)
    p95=percentile(elapsed,.95)
    histogram=collections.Counter(str(v[2])+'×'+str(v[3]) for v in samples)
    device_type='Mobile viewport emulation' if mobile else 'Desktop viewport'
    measurement={
        'case':case,'description':device_type+' in headless Chromium',
        'hardwareMobileTest':False,'targetFPS':30 if mobile else 60,
        'graphics':'CPU software rasterization' if sw else 'Browser GPU output, inspect adapter',
        'system':device(),'engine':browser.version,'view':dict(width=w,height=h,dpr=dpr),
        'controls':dict(test,utc=args.start,quality=args.quality,opts=HINTS),
        'observer':'Monotonic starts of frames admitted by the animation loop, with natural RAF and simulation time. First frame excluded. Ceiling order statistic for p95.',
        'resolutionFrames':histogram,'coldReadySeconds':s.init,
        'medianFPS':round(rate,3),'meanFPS':round(1000/statistics.mean(elapsed),3),
        'medianFrameMs':round(statistics.median(elapsed),3),'p95FrameMs':round(p95,3),
        'sampleIntervals':len(elapsed),'drawsMedian':statistics.median(v[5] for v in samples),
        'trianglesMedian':statistics.median(v[4] for v in samples),
        'metMedianInThisEnvironment':rate>=(30 if mobile else 60),
        'errors':s.errors,'httpErrors':s.responses,**result,
        'fields':['wallMs','clockMs','width','height','triangles','calls','instances','relights','scale','coverageMs'],
        'frames':[[round(t,4) for t in s] for s in samples]
    }
    note(case,'median FPS',round(rate,2),'p95',round(p95,1),'ms',dict(histogram))
    write(Path(args.out)/(case+'.json'),measurement)
    assert not s.errors and not s.responses and not result['after']['tileErrors']
    s.close()
def datetime_ms(text):
    from datetime import datetime
    return round(datetime.fromisoformat(text.replace('Z','+00:00')).timestamp()*1000)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cases',nargs='+',choices=CASES,default=['desktop','phone','landscape'])
    p.add_argument('--start',default='2026-06-16T08:25:30Z')
    p.add_argument('--mode',default='rain')
    p.add_argument('--warm',type=float,default=5)
    p.add_argument('--warm-frames',type=int,default=0)
    p.add_argument('--intervals',type=int,default=0)
    p.add_argument('--seconds',type=float,default=22)
    p.add_argument('--quality',default='auto')
    p.add_argument('--out',default=HERE,type=Path)
    args=p.parse_args()
    with chromium() as b:
        for case in args.cases:measure(b,case,args)
