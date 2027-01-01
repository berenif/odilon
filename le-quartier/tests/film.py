"""Playwright recording in presentation time using the production renderer.

Use --stills to render equally spaced observations without writing a movie.
Optional range (in seconds) after a take name, e.g. crossing/0/8.
Sampling takes place at UTC instants independent of capture throughput.
"""
from streetscape import *
import io, argparse, subprocess, shutil, datetime as dt, zoneinfo
from PIL import Image, ImageDraw, ImageFont
PARIS=zoneinfo.ZoneInfo("Europe/Paris")
SOURCES=('04-street','05-life')
def episodes():
    items={}
    for folder in SOURCES:
        record=json.loads((ROOT/'review'/folder/'replays.json').read_text())
        for name,ep in record['takes'].items():
            items[name]=dict(ep,phase=folder,seed=record['seed'])
    return items
def subsets(names,ep):
    for text in names:
        if text in SOURCES or text=='all':
            for e in ep.values():
                if e['phase']==text or text=='all':yield e,0,e['duration']
            continue
        key,*subset=text.split('/')
        e=ep[key];lo,hi=0,e['duration']
        if subset:
            lo,hi=map(float,subset)
            assert hi>lo>=0
        yield e,lo,hi
def timestamp(ms):
    return dt.datetime.fromtimestamp(ms/1000,PARIS).strftime('%H:%M:%S.%f')[:-3]
def headline(e):
    return e['paris'][:10]+'   /   '+e['mode']+'   /   Europe/Paris'
def sheet(e,stills,path,cols,px):
    h=round(px*9/16)
    n=len(stills)
    rows=math.ceil(n/cols)
    d=13;w=cols*(px+d)+d
    card=Image.new('RGB',(w,75+rows*(h+33)),'#edeae2')
    draw=ImageDraw.Draw(card)
    fontpath='/usr/share/fonts/truetype/liberation/LiberationSans'
    try:
        heading=ImageFont.truetype(fontpath+'-Regular.ttf',21)
        font=ImageFont.truetype(fontpath+'-Regular.ttf',15)
    except OSError:
        heading=ImageFont.load_default(size=20);font=ImageFont.load_default(size=15)
    draw.text((d,9),e['title'],fill='#35271d',font=heading)
    draw.text((d,35),headline(e)+'    ·    '+e['url'],fill='#6e655c',font=font)
    for i,(ms,frame) in enumerate(stills.items()):
        r,c=divmod(i,cols)
        x,y=d+c*(px+d),64+r*(h+33)
        img=Image.open(io.BytesIO(frame))
        card.paste(img.resize((px,h),Image.Resampling.LANCZOS),(x,y))
        draw.text((x,y+h+5),timestamp(ms),fill='#4e4b46',font=font)
    path.parent.mkdir(parents=True,exist_ok=True)
    card.save(path,quality=95,subsampling=0)
def encoder(dest,fps):
    return subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-threads','2',
        '-f','image2pipe','-framerate',str(fps),'-vcodec','png','-i','pipe:0','-an',
        '-c:v','libx264','-preset','medium','-threads','2','-crf','15','-vf',
        'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-movflags','+faststart',str(dest)],stdin=subprocess.PIPE)
def do_clip(s,e,lo,hi,a):
    base=(a.out/e['phase'] if a.out else ROOT/'review'/e['phase'])/'frames'/e['key']
    base.parent.mkdir(exist_ok=True,parents=True)
    path=base.with_suffix('.mp4')
    count=round((hi-lo)*a.fps)
    pick=sorted(set(round(k*(count-1)/(a.count-1)) for k in range(a.count)))
    assert len(pick)>=2
    frames=pick if a.stills else range(count)
    summary={k:e[k] for k in ('key','utc','mode','title','paris','seed','url','focus','fingerprint')}
    summary.update(durationSeconds=hi-lo,skipSeconds=lo,frames=len(frames),
        fps=None if a.stills else a.fps,source='Playwright and WebGL 2',
        caveat='Fixed presentation timestamps. This is not a frame-rate benchmark.',
        chromium=s.version,quality=a.quality,width=a.width,observations=[])
    note(e['key'],lo,'to',hi,'·',len(frames),'frames')
    start=time.monotonic();output=None
    chosen={}
    try:
        if not a.stills:output=encoder(path,a.fps)
        for k in frames:
            ms=e['ms']+round(1000*(lo+k/a.fps))
            q={'ms':ms,'mode':e['mode'],'full':k==0,'save':True,'reduced':False}
            if not k:q.update(reset=True,focus=e['focus'])
            data=s.page.evaluate('q=>quartier.capture(q)',q)
            info=data['info'];im=base64.b64decode(data['png'])
            assert info['ms']==ms and info['resolution']==[s.w,s.h] and not info['tileErrors'],slim(info)
            assert max(abs(u-v) for u,v in zip(info['rect'],e['view']))<.0005,(e['key'],info['rect'],e['view'])
            assert not s.errors,s.errors[:1]
            if output:output.stdin.write(im)
            if k in pick:
                chosen[ms]=im
                if a.save:
                    file=base.parent/e['key']/('%04d.png'%k)
                    file.parent.mkdir(exist_ok=True,parents=True)
                    file.write_bytes(im)
                record=slim(info)
                record.update(index=k,paris=timestamp(ms),sha256=hashlib.sha256(im).hexdigest(),
                    actors=[d for d in info['active'] if d['id'] in e['actors']])
                summary['observations'].append(record)
                note('  ',k,timestamp(ms),len(record['actors']),'tracked',round(time.monotonic()-start,1),'s')
    finally:
        if output:
            output.stdin.close()
            ok=output.wait()==0
    if output:
        assert ok
        summary['video']=dict(file=path.name,bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        decoded=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=nb_frames,avg_frame_rate,width,height','-of','json',str(path)]))['streams'][0]
        assert int(decoded['nb_frames'])==count,decoded
        summary['video']['stream']=decoded
    assert len(set(m['sha256'] for m in summary['observations']))>1 or e['key']=='quiet'
    sheet(e,chosen,base.with_suffix('.jpg'),a.cols,a.px)
    write(base.with_suffix('.json'),summary)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('clips',nargs='+')
    p.add_argument('--width',type=int,default=1280)
    p.add_argument('--fps',type=int,default=24)
    p.add_argument('--stills',action='store_true')
    p.add_argument('--save',action='store_true')
    p.add_argument('--count',type=int,default=8)
    p.add_argument('--cols',type=int,default=2)
    p.add_argument('--px',type=int,default=688)
    p.add_argument('--out',type=Path)
    p.add_argument('--quality',default='high')
    a=p.parse_args()
    clips=list(subsets(a.clips,episodes()))
    assert a.width%32==0 and a.fps>0
    with chromium() as b:
        s=Seat(b,a.width,a.width*9//16,query='review&still&take='+clips[0][0]['key']+'&quality='+a.quality)
        for e,lo,hi in clips:do_clip(s,e,lo,hi,a)
        s.close()
