/**
 * Deterministic frame-by-frame checks. Run node tests/frames.mjs.
 * --quick runs daylight only. --canvas tests fallback.
 * --clips renders matching dry/wet takes and a return in a gust.
 * Camera, renderer, weather, articulation and intentions run in unmodified local modules.
 * The test harness owns life: for nocturnal animation tests it deliberately keeps
 * the bird awake, bypassing scheduling but retaining real date-derived exposure.
 */
import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {bulletinAt,shower} from './bulletins.mjs';
const quick=process.argv.includes('--quick'),software=process.argv.includes('--canvas');
const clips=process.argv.includes('--clips');
const root=process.env.ODILON_SOURCE?new URL(process.env.ODILON_SOURCE,import.meta.url):new URL('../docs/',import.meta.url);
const dir=new URL('../dist/inspection'+(software?'-canvas':'')+'/',import.meta.url);
await mkdir(dir,{recursive:true});
const save=(name,data)=>writeFile(new URL(name,dir),Buffer.from(data.split(',')[1],'base64'));
const browser=await chromium.launch();
const log=[],issues=[];
const sceneUrl='https://balcon.test/';
const views={desktop:{width:1600,height:900},phone:{width:390,height:844}};
const times={day:[9,5],rain:[15,5],evening:[21,5],night:[23,5]};
try{
for(const [view,viewport] of Object.entries(views)){
  const page=await browser.newPage({viewport,timezoneId:'Europe/Paris',deviceScaleFactor:1});
  page.on('pageerror',error=>issues.push(error.message));
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(sceneUrl))return route.abort();
    const name=url.slice(sceneUrl.length)||'index.html';
    if(name==='presence.js')return route.fulfill({contentType:'text/javascript',body:'// Loaded by inspection harness'});
    return route.fulfill({path:fileURLToPath(new URL(name,root))});
  });
  if(software)await page.addInitScript(()=>{
    const real=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:real.call(this,type,...args)};
  });
  await page.goto(sceneUrl);
  const config=await page.evaluate(async()=>{
    const {Balcony,balconyImages}=await import('./odilon-scene.js');
    const {parisView}=await import('./odilon-lumiere.js');
    const {illumination}=await import('./odilon-paris.js');
    const {Weather,readWeather}=await import('./odilon-meteo.js');
    const {Odilon}=await import('./odilon-life.js');
    const {createWorld}=await import('./odilon-world.js');
    const {randomSource}=await import('./odilon-feathers.js');
    const {frameOf,hideout}=await import('./odilon-stage.js');
    const {intention}=await import('./odilon-intentions.js');
    const {paintTraces}=await import('./odilon-props.js');
    const canvas=document.querySelector('#presence');
    const f=frameOf(innerWidth,innerHeight);
    const [art,paris]=await Promise.all([balconyImages(),parisView()]);
    const scene=new Balcony(canvas,art,()=>{},paris);
    scene.resize(f);
    const {w,h,left=0,right=w}=f;
    const apertureLeft=left,apertureRight=right;
    const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const crop=(x,y,width,height)=>({x:clamp(Math.round(x-width*.5),0,w-width),y:clamp(Math.round(y-height*.5),0,h-height),width,height});
    const buffer=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
    const meter=buffer(96,22),meterCtx=meter.getContext('2d',{willReadFrequently:true});
    // Trace the draw transform of the twig itself, excluding its tint, shadow
    // and reflections. A one-pixel target avoids rendering the city for the
    // extra walk samples taken between pickup and release.
    const sprite=art.bits.brindille;
    const trace=buffer(1,1).getContext('2d'),realDraw=trace.drawImage.bind(trace);
    const stamps=[];
    trace.drawImage=(img,...args)=>{
      if(img===sprite&&trace.globalAlpha>.9){
        const [x,y,dx=img.width,dy=img.height]=args.length===8?args.slice(-4):args;
        const t=trace.getTransform();
        const centre=t.transformPoint({x:x+dx/2,y:y+dy/2});
        stamps.push({x:centre.x,y:centre.y,tilt:Math.atan2(t.b,t.a)});
      }
      return realDraw(img,...args);
    };
    const carryStamp=(life,pose)=>{
      stamps.length=0;
      for(const front of [false,true])paintTraces(trace,f,life,art.bits,pose,front,false,scene.foreground);
      return stamps[0];
    };
    // At a quarter and half turn the wet sill must still mirror the
    // sprite vertically, even as the leaf rises away from its shadow.
    const wet=buffer(1,1).getContext('2d');
    for(const id of ['noisette','feuille']){
      const world=createWorld(Date.UTC(2026,4,22,10));
      const item=world.items[id];
      item.active=true;
      const loose={id,at:0,from:{...item,x:item.x-.134},duration:.64};
      const light={wet:1,night:0,blue:0,soleil:0,shade:0,sunlit:0};
      for(const fraction of [.25,.5,.75]){
        let reflection,object,shadow;
        wet.drawImage=img=>{
          const m=wet.getTransform();
          if(img===art.bits[id]&&m.a*m.d-m.b*m.c<0)reflection=m;
          else if(img===art.bits[id])object??=m;
          else if(img===art.bits.feuilleSoft)shadow??=m;
        };
        paintTraces(wet,f,{w:world,loose,t:loose.duration*fraction},art.bits,null,false,true,light);
        const floor=f.floor(item).y;
        if(Math.abs(reflection.e-object.e)>.01||reflection.f<=floor||object.f>=floor)
          throw Error(id+' reflection escaped the sill');
        if(id==='feuille'&&shadow.f<f.prop(id,item).cy-.01)throw Error('Airborne leaf shadow');
      }
    }
    // The beak is stationary at the instant ownership changes. Its prop
    // must keep its size, contact shadow and reflection on the same stone.
    for(const [id,hidden] of [['brindille',false],['noisette',false],['noisette',true]]){
      const world=createWorld(Date.UTC(2026,4,22,10));
      const dest=hidden?hideout:{x:-.32,z:-.4},item=world.items[id];
      Object.assign(item,{active:false,z:.5});
      const {cx,cy,y}=f.prop(id,dest);
      const bird={feet:{y},tip:{x:cx,y:cy},a:{nod:0,turn:0,roll:0,surge:0}};
      const kind=hidden?'cache':id==='noisette'?'reprise':'transport';
      const life={w:world,t:1,carry:id,reach:1,task:{kind,id,dest},current:{reach:'dest',mode:'put'}};
      const light={wet:1,night:0,blue:0,soleil:0,shade:0,sunlit:0};
      world.bird.z=dest.z;
      const ctx=buffer(96,64).getContext('2d',{willReadFrequently:true});
      const render=()=>{
        ctx.clearRect(0,0,96,64);
        ctx.save();ctx.translate(48-cx,32-y);
        paintTraces(ctx,f,life,art.bits,bird,false,true,light);
        ctx.fillRect(cx-1,cy-3,2,3); // Beak tip between the two prop layers.
        paintTraces(ctx,f,life,art.bits,bird,true,true,light);
        ctx.restore();
        return ctx.getImageData(0,0,96,64).data;
      };
      const held=render();
      life.carry=null;
      Object.assign(item,dest,{active:!hidden});
      if(hidden)world.cache=dest;
      const released=render();
      if(!held.some((v,i)=>i%4===0&&v>0)||held.some((v,i)=>v!==released[i]))
        throw Error(id+' changed at release'+(hidden?' under leaf':''));
    }
    // Isolate both birds' shadows on a wet slab. No shadow may fall
    // above its edge, and the mirror must stay put at the instant of release.
    {
      const stamp=Date.UTC(2026,5,15,12),world=createWorld(stamp);
      Object.assign(world,{seed:8,mode:'balcon',bird:{site:'pierre',x:-.27,z:.78,face:1}});
      const life=new Odilon(world,f,{now:()=>stamp,observe:false,random:()=>.18});
      const light=illumination({...life.weather,rain:0,wet:1},0);
      const {ctx}=scene,paint=ctx.drawImage.bind(ctx);
      canvas.width=w;canvas.height=h;
      const edge=Math.floor(f.seam);
      const take=draw=>{
        ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
        let mirror;
        ctx.drawImage=(image,...args)=>{
          if(image===scene.reflection)mirror=ctx.getTransform().f;
          if(image===scene.penumbra||image===scene.reflection)paint(image,...args);
        };
        try{draw()}finally{ctx.drawImage=paint}
        const strip=(y,n)=>ctx.getImageData(0,y,w,n).data.some(v=>v<255);
        if(strip(edge-50,50)||!strip(edge,h-edge))throw Error('Shadow outside the sill');
        return mirror;
      };
      life.guest={spot:{site:'fer',x:.1,z:0},touch:1,lift:5,seed:8,sign:1,close:0};
      life.t=life.guest.lift+.09;
      take(()=>scene.drawPigeon(life,light));
      life.guest=null;
      life.startTrip('depart',{launch:'low'});
      const floor=f.at(life.trip.bird).y;
      for(const dt of [0,.000001,.01]){
        life.t=life.trip.start+life.trip.release+dt;
        const pose=life.sample(scene.crow.bird);
        const skin=scene.crow.render(1,light,.5);
        const mirror=take(()=>scene.groundEffects(skin,pose,light));
        if(!(Math.abs(mirror+pose.feet.y-2*floor)<.01))throw Error('Reflection jumps on release');
      }
    }
    const fps=24,names=['landing','pickup','turn','empty'];
    // Paired takes use exactly one simulation. Only the amount of water
    // on Odilon changes between the two exposures of the same instant.
    window.study=async(stamp,bulletin,action)=>{
      const station=new Weather(stamp);
      station.report=readWeather(bulletin,stamp);
      station.water={at:stamp,stone:0,metal:0,road:0};
      const world=createWorld(stamp),landing=action==='landing',flight=action==='flight'||landing,walk=action==='walk';
      world.mode=flight?'absent':'balcon';
      world.bird={x:walk?-.32:0,z:0,site:'pierre',face:1};
      const life=new Odilon(world,f,{now:()=>stamp,station,observe:false,random:randomSource(71129)});
      life.check=life.delay=life.streetAt=Infinity;
      if(landing){
        life.startTrip('retour',{approach:'glide',site:'fer',drift:.12});
        // L'ancienne version ne publiait pas l'instant de contact.
        life.update((life.trip.touchdown??.78*life.trip.duration)-.75);
      }else if(flight)life.startTrip('retour',{approach:'powered',sign:1,site:'fer',drift:1.55});
      else if(walk){
        life.task={kind:'pas',alt:2};
        life.sequence=[{go:{x:.32,z:0},pose:{},slow:true,face:1}];
        life.advance();
      }else life.begin({...intention('guet',stamp,life.random,world),alt:0});
      await paris.request(f,illumination(life.weather,life.t),{instant:true,t:life.t});
      const box=flight?{x:0,y:0,width:w,height:h}:crop(f.at({x:0,z:0,site:'pierre'}).x,
        h-149,Math.min(w,walk?900:500),298);
      const scale=landing?Math.min(1,960/w):1;
      const out=buffer(Math.round(scale*box.width),Math.round(scale*box.height)),ctx=out.getContext('2d');
      window.studyFrame=()=>{
        const values=flight?[null]:[0,.93],pictures=[];
        const wet=life.wetness;
        for(const water of values){
          if(water!=null)life.wetness=water;
          scene.draw(life,{managed:true});
          ctx.drawImage(canvas,box.x,box.y,box.width,box.height,0,0,out.width,out.height);
          pictures.push(out.toDataURL('image/webp',flight?.82:.92));
        }
        life.wetness=wet;
        life.update(1/fps);
        return pictures;
      };
      return {box:{...box,width:out.width,height:out.height},fps,missed:life.trip?.missed,count:landing?36:flight?Math.ceil((life.trip.duration+.3)*fps):
        walk?Math.ceil((life.current.time+.4)*fps):72};
    };
    window.inspect=async(stamp,kind,bulletin)=>{
      const station=new Weather(stamp);
      station.report=readWeather(bulletin,stamp);
      const wet=station.report.rate>0?.95:0;
      station.water={at:stamp,stone:wet,metal:wet,road:wet};
      const world=createWorld(stamp),sounds=[];
      const lip={x:-.5,z:0,site:'fer',face:1};
      const landing=kind==='landing',pickup=kind==='pickup',turn=kind==='turn',empty=kind==='empty';
      if(!names.includes(kind))throw new Error('Bad scenario');
      world.mode=landing||empty?'absent':'balcon';
      world.bird=pickup?{x:-.05,z:-.05,site:'pierre',face:-1}:lip;
      Object.assign(world.items.noisette,{x:.296,z:-.18,active:true});
      Object.assign(world.items.brindille,{x:-.7,z:.05,active:true});
      let life;
      life=new Odilon(world,f,{now:()=>stamp,station,random:randomSource(71129),observe:false,sound:name=>sounds.push({name,t:life.t})});
      life.check=Infinity;
      const n=landing||pickup?24:12;
      if(landing){
        life.startTrip('retour',{site:'fer',drift:.2});
        life.update(life.trip.touchdown-7/fps+.00001);
      }else if(pickup||turn){
        const activity=pickup?'transport':'guet';
        life.begin({...intention(activity,stamp,life.random,world),alt:2,miss:false});
        if(pickup){
          while(life.current?.mode!=='take'&&life.t<28)life.update(.01);
          if(life.current?.mode!=='take')throw new Error('No pickup');
        }
      }else life.update(.39);
      const anchor=landing?f.at(life.trip.bird):pickup?f.prop('brindille',world.items.brindille):f.at(lip);
      const box=empty?{x:0,y:0,width:w,height:h}:landing?crop(anchor.x,anchor.y-94,Math.min(w,374),280):
        pickup?crop((anchor.x+life.feet.x)/2,anchor.y-103,Math.min(w,356),249):
        crop(anchor.x+36*anchor.s,anchor.y-201*anchor.s,Math.min(w,246),191);
      const tile=empty?(w>h?[416,234]:[130,281]):[box.width,box.height];
      const [tw,th]=tile,cols=n===24?6:4,rows=n/cols;
      const sheet=buffer((tw+2)*cols-2,(th+2)*rows-2);
      const mosaic=sheet.getContext('2d');mosaic.fillStyle='#181818';mosaic.fillRect(0,0,sheet.width,sheet.height);
      const records=[],captures={},events=[],carryRecords=[];
      const follow=(pose,prev)=>{
        const shown=carryStamp(life,pose);
        const contact=life.contacts[0];
        const held=life.carry==='brindille';
        const target=held?pose.tip:contact;
        let supportSlip=0,supportPairs=0;
        if(pose.a.feet&&prev?.a.feet){
          for(let j=0;j<2;j++)if(pose.a.feet[j].planted&&prev.a.feet[j].planted){
            supportSlip=Math.max(supportSlip,distance(pose.toes[j],prev.toes[j]));supportPairs++;
          }
        }
        carryRecords.push({stamp:shown,t:life.t,held,supportSlip,supportPairs,tip:pose.tip,active:world.items.brindille.active,
          error:shown?distance(shown,target):null,release:held?null:distance(target,pose.tip)});
      };
      let previous=null,slip=0,error=null,skylightStep=0,skyAbsStep=0,sky0=null,edge=Infinity,propEdge=Infinity,slips=0;
      let turning=0,guide=null,silhouetteEdge=Infinity;
      await paris.request(f,illumination(life.weather,life.t),{instant:true,t:life.t});
      if(paris.status.error)throw Error(paris.status.error);
      for(let i=0;i<n;i++){
        if(i){life.check=Infinity;life.update(1/fps)}
        scene.draw(life,{managed:true});
        const pose=scene.pose;
        const row={frame:i,t:life.t,carry:life.carry??null,traces:life.contacts.length,compact:scene.crow.compact};
        if(pose){
          row.air=pose.air;row.tip=pose.tip;row.eye=pose.eye;row.toes=pose.toes;row.scale=pose.s;row.perch=pose.a.perch;
          row.angle=pose.a.turn;row.grip=pose.a.grip;row.feet=pose.feet;
          row.look=pose.a.look;row.head=pose.head;row.body=pose.body;
          if(!guide)guide=pose.tip;
          turning=Math.max(turning,distance(guide,pose.tip));
          if(previous&&!pose.air&&!previous.air){
            for(let j=0;j<2;j++){
              if(pose.a.feet&&!pose.a.feet[j].planted||previous.a.feet&&!previous.a.feet[j].planted)continue;
              slip=Math.max(slip,distance(previous.toes[j],pose.toes[j]));slips++;
            }
          }
          if(!pose.air)for(const p of [pose.tip,pose.eye,pose.body,...pose.toes]){
            edge=Math.min(edge,p.x-apertureLeft,apertureRight-p.x,p.y,h-p.y);
          }
          if(!pose.air&&!scene.crow.bird.spread){
            let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
            scene.crow.bird.root.traverseVisible(mesh=>{
              if(!mesh.geometry)return;
              const v=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
              for(let j=0;j<v.length;j+=3){
                const x=pose.feet.x+pose.s*(m[0]*v[j]+m[4]*v[j+1]+m[8]*v[j+2]+m[12]);
                const y=pose.feet.y-pose.s*(m[1]*v[j]+m[5]*v[j+1]+m[9]*v[j+2]+m[13]);
                left=Math.min(left,x);right=Math.max(right,x);
                top=Math.min(top,y);bottom=Math.max(bottom,y);
              }
            });
            row.bounds={left,right,top,bottom};
            silhouetteEdge=Math.min(silhouetteEdge,left-apertureLeft,top,apertureRight-right,h-bottom);
          }
          if(pickup&&life.contacts[0]?.kind==='take'&&error==null){
            const contact=life.contacts[0];
            error=distance(pose.tip,contact);events.push({frame:i,error,type:'take'});
          }
          if(pickup&&life.carry)follow(pose,previous);
          if(landing&&!pose.air&&previous?.air)events.push({frame:i,type:'contact'});
        }
        for(const [id,p] of Object.entries(world.items)){
          if(!p.active&&life.carry!==id)continue;
          const item=f.prop(id,p),carried=life.carry===id;
          const x=carried?pose.tip.x:item.cx,y=carried?pose.tip.y:item.cy;
          const a=carried?(carryRecords.at(-1)?.stamp?.tilt??0):0;
          const dx=.5*(item.w*Math.cos(a)+item.h*Math.abs(Math.sin(a)));
          const dy=.5*(item.h*Math.cos(a)+item.w*Math.abs(Math.sin(a)));
          propEdge=Math.min(propEdge,x-dx-apertureLeft,apertureRight-x-dx,y-dy,h-y-dy);
        }
        // Measure the upper sky, away from moving silhouettes and the edges of the room.
        meterCtx.drawImage(scene.background??canvas,w*.32,h*.045,w*.48,h*.165,0,0,96,22);
        const rgba=meterCtx.getImageData(0,0,96,22).data;
        const lum=[];
        let abs=0,mean=0;
        for(let k=0;k<rgba.length;k+=4){
          const l=(rgba[k]*.2126+rgba[k+1]*.7152+rgba[k+2]*.0722);
          mean+=l;lum.push(l);if(sky0)abs+=Math.abs(l-sky0[k/4]);
        }
        row.sky=mean/lum.length;
        if(i){
          skylightStep=Math.max(skylightStep,Math.abs(row.sky-records[i-1].sky));
          skyAbsStep=Math.max(skyAbsStep,abs/lum.length);
        }
        sky0=lum;
        previous=pose;
        records.push(row);
        mosaic.drawImage(canvas,box.x,box.y,box.width,box.height,(i%cols)*(tw+2),Math.floor(i/cols)*(th+2),tw,th);
        if(i===(landing?7:pickup?11:turn?4:0))captures.still=canvas.toDataURL();
      }
      if(pickup)for(let k=0;k<fps*16&&life.carry;k++){
        life.update(1/fps);
        const pose=life.sample(scene.crow.bird);
        follow(pose,previous);
        if(!life.carry)events.push({type:'release',t:life.t});
        previous=pose;
      }
      const result={kind,frames:n,fps,events,box,sounds,slips,slip,skylightStep,skyAbsStep,error,edge,silhouetteEdge,propEdge,turning,weather:life.weather,carryRecords,
        renderer:scene.crow.renderer,compact:scene.crow.compact,records};
      return {data:result,captures,sheet:sheet.toDataURL()};
    };
    return {w,h,apertureLeft,apertureRight,lip:f.barY(.34*w)+3.6*f.sy,mid:f.mid,seam:f.seam,renderer:scene.crow.renderer};
  });
  assert(config.seam<config.lip&&config.lip<config.mid&&config.mid<config.h);
  console.log(view,config);
  if(clips){
    const {saveTake}=await import('./plumage.mjs');
    const stamp=Date.UTC(2026,4,22,10,5);
    for(const action of ['profile','walk','landing','flight']){
      if(action==='flight'&&process.env.ODILON_SOURCE)continue;
      const meta=await page.evaluate(args=>window.study(...args),[stamp,bulletinAt(stamp),action]);
      if(action==='flight'&&!process.env.ODILON_SOURCE)assert(meta.missed);
      await saveTake(page,view,action,meta,software);
    }
    await page.close();
    continue;
  }
  for(const [condition,[hour,minute]] of Object.entries(times)){
    if(quick&&condition!=='day')continue;
    for(const action of ['landing','pickup','turn','empty']){
      const prefix=view+'-'+condition+'-'+action;
      const stamp=Date.UTC(2026,4,22,hour-2,minute);
      const report=bulletinAt(stamp,condition==='rain'?shower:{});
      const {data,captures,sheet}=await page.evaluate(args=>window.inspect(...args),[stamp,action,report]);
      await save(prefix+'-sheet.png',sheet);
      for(const [key,png] of Object.entries(captures))await save(prefix+'-'+key+'.png',png);
      log.push({view,condition,hour,minute,config,...data});
      if(action==='empty'&&data.records.some(f=>f.tip))issues.push(prefix+' expected no bird');
      if(action==='turn'&&data.turning<3)issues.push(prefix+' did not turn');
      if(action==='landing'){
        const contacts=data.events.filter(event=>event.type==='contact');
        const steps=data.sounds.filter(sound=>sound.name==='step');
        const k=contacts[0]?.frame;
        if(contacts.length!==1||steps.length!==1||!(k>0&&k+5<data.frames)){
          issues.push(prefix+' expected one landing and one stone contact sound');
        }else{
          const before=data.records[k-1],on=data.records[k];
          const clearance=Math.min(...before.toes.map((toe,j)=>on.toes[j].y-toe.y));
          if(clearance<-.5)issues.push(prefix+' crosses sill early '+clearance.toFixed(2));
          if(steps[0].t<=before.t||steps[0].t>on.t)issues.push(prefix+' sound out of sync');
          if(data.records.slice(0,k).some(row=>!row.air||row.grip!==0||row.feet.y>=config.lip)){
            issues.push(prefix+' feet settle before contact');
          }
          if(data.records.slice(k).some(row=>row.air||Math.abs(row.feet.y-config.lip)>.01||
              Math.abs(row.feet.x-on.feet.x)>.01||Math.abs(row.scale-.91*Math.min(config.h/1190,config.w/675))>1e-6)){
            issues.push(prefix+' landing drifts off the outer stone lip');
          }
          if(!(on.grip<=.1&&data.records[k+5].grip>=.98))issues.push(prefix+' grip pressure mistimed');
        }
      }
      if(action==='pickup'&&(!(data.error<1e-4)||data.error==null||data.records.at(-1).carry!=='brindille'))issues.push(prefix+' pickup contact');
      if(action==='pickup'){
        const rows=data.carryRecords,end=rows.at(-1);
        if(!end||end.held||end.release>1e-4)issues.push(prefix+' release contact');
        if(rows.some(row=>row.held===row.active||row.error==null||row.error>.1))issues.push(prefix+' carried twig');
        if(rows.some(row=>row.supportSlip>.01))issues.push(prefix+' walking support drift');
      }
      if(data.slip>.01)issues.push(prefix+' foot drift');
      if(data.edge<0)issues.push(prefix+' cropped bird');
      if(data.silhouetteEdge<-.5)issues.push(prefix+' clipped silhouette '+data.silhouetteEdge.toFixed(2));
      if(data.propEdge<-.5)issues.push(prefix+' object bounds '+data.propEdge.toFixed(2));
      if(data.skylightStep>1)issues.push(prefix+' exposure excursion');
      console.log(prefix,data.frames,'frames • anchor drift',data.slip.toFixed(5),'• tip error',data.error?.toFixed(5)??'–','• prop margin',data.propEdge.toFixed(2),'• sky Δ',data.skylightStep.toFixed(3));
    }
  }
  await page.close();
}
}finally{
  await browser.close();
  if(!clips)await writeFile(new URL('results.json',dir),JSON.stringify({log,issues},null,2));
}
if(!clips)console.log('Frames:',log.reduce((n,x)=>n+x.frames,0),'• Output:',fileURLToPath(dir));
if(issues.length)console.warn('Review:',issues);
assert.equal(log.length,clips?0:quick?8:32);
if(issues.length)process.exitCode=1;
