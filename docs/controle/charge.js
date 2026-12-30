// Exercice isolé, sans carnet, sans accès météo et sans commande dans le jeu.
// Les prises suivent la même horloge en secondes, y compris les poses en vol.
import {Balcony,balconyImages} from '../odilon-scene.js';
import {Odilon} from '../odilon-life.js';
import {frameOf} from '../odilon-stage.js';
import {randomSource} from '../odilon-feathers.js';
import {createWorld} from '../odilon-world.js';
import {illumination} from '../odilon-paris.js';
import {parisView} from '../odilon-lumiere.js';
import {rushHour,rushSeed,rushStart,rushStation} from './pointe.js';

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const ms=n=>Math.round(n*10)/10;
const heap=()=>performance.memory?.usedJSHeapSize??null;
const first=4,period=24;
export function exercise(frame,secondPass=false){
  const w=createWorld(rushStart);
  w.mode='balcon';w.seed=rushSeed;
  w.bird={x:-.54,z:0,site:'fer',face:1};
  // La rue du carnet suit l'heure civile. Elle doit avancer avec le vol,
  // même si l'horloge de l'appareil est différente ou si le rendu saute un pas.
  let at=rushStart;
  const life=new Odilon(w,frame,{now:()=>at,random:randomSource(w.seed),observe:false,station:rushStation()});
  life.weather=rushHour(0).light;
  life.streetAt=Infinity;
  let step=0;
  const rate=50;
  function advance(time){
    while(step<Math.floor(time*rate)){
      const moment=step%(period*rate);
      life.delay=life.check=Infinity;
      life.t=step/rate;
      at=rushStart+life.t*1000;
      if(moment===first*rate||moment===(first+8)*rate){
        life.weather=rushHour(life.t).light;
        if(moment===first*rate)life.startTrip('depart');
        else{
          // La prise de charge est au crépuscule. Exercer aussi le cas
          // diurne sans altérer la lumière de la prise de comparaison.
          if(secondPass)life.weather.h=12;
          life.startTrip('retour',secondPass?{drift:1.5}:{});
        }
      }
      life.update(1/rate);
      step++;
    }
    life.t=time;
    at=rushStart+time*1000;
    life.weather=rushHour(time).light;
    return life;
  }
  return advance;
}

export async function setup(canvas,mode,{path='../lumiere/',signal=()=>{},secondPass=false}={}){
  const stamp=performance.now();
  const frame=frameOf(innerWidth,innerHeight),advance=exercise(frame,secondPass);
  const [pictures,paris]=await Promise.all([balconyImages(),parisView({path,animate:true})]);
  const life=advance(0);
  const city=paris.request(frame,illumination(life.weather,0),{instant:true});
  let scene;
  const graphics=()=>{
    scene.resize(frame);
    scene.draw(life);
    signal(scene.status);
  };
  scene=new Balcony(canvas,pictures,graphics,paris);
  scene.resize(frame,mode);
  await city;
  scene.draw(life);
  const gl=scene.fallback?null:scene.crow.target.getContext('webgl2');
  const gpu=gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer=gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):scene.crow.renderer;
  const fault=gl?.getExtension('WEBGL_lose_context');
  await nextFrame();
  await nextFrame();
  const initial={renderer,secondPass,screen:[frame.w,frame.h,devicePixelRatio],quality:scene.status,
    load:ms(performance.now()-stamp),navigation:ms(performance.now()),heap:heap()};
  function instant(){
    return {t:life.t,kind:life.trip?.kind,feet:scene.pose?.feet,head:scene.pose?.head,
      beat:scene.pose?.a.beat,street:scene.street.time,signals:scene.street.signals,quality:scene.status};
  }
  const session={
    initial,instant,
    get status(){return scene.status},
    change(mode){
      scene.resize(frame,mode);
      scene.draw(life);
      signal(scene.status);
    },
    fault,
    draw(t,interval=0){
      scene.draw(advance(t),{interval});
      if(paris.status.error)throw Error(paris.status.error);
      return {pose:life.trip?.kind??(life.absent?'absent':'appui'),street:scene.street,
        beat:scene.pose?.a.beat,detour:!!life.trip?.missed,serial:paris.serial};
    },
    stop(){scene.stop()}
  };
  return session;
}

function distribution(values){
  if(!values.length)return null;
  const a=values.slice().sort((x,y)=>x-y);
  const pct=k=>ms(a[Math.ceil(k*a.length)-1]);
  return {n:a.length,p50:pct(.50),p95:pct(.95),p99:pct(.99),max:pct(1),
    over50:a.filter(t=>t>50).length,over100:a.filter(t=>t>100).length,
    over250:a.filter(t=>t>250).length};
}

// Le sommet de l'aile suit une courbe oscillante. Rechercher les remontées
// dans le champ à 100 Hz, puis vérifier qu'au moins une pose réellement
// dessinée se trouve dans chaque passage haut. Exclure les planés.
function highStrokes(initial,samples,seconds){
  const frame=frameOf(...initial.screen),advance=exercise(frame,initial.secondPass);
  const peaks=[];
  for(let turn=first;turn<seconds;turn+=period)for(const start of [turn,turn+8]){
    let peak;
    for(let i=0;i<800&&start+i/100<=seconds;i++){
      const t=start+i/100,life=advance(t),trip=life.trip;
      const p=trip&&life.flightPose((life.t-trip.start)/trip.duration);
      if(!p||p.x<frame.left||p.x>frame.right||p.more.flight<.6||p.more.beat<.23){
        peak=null;
        continue;
      }
      if(!peak)peaks.push(peak={start:ms(1000*t),top:0});
      peak.top=Math.max(peak.top,p.more.beat);
      peak.end=ms(1000*t);
    }
  }
  const visible=peaks.filter(r=>r.top>.44&&r.end-r.start>=30);
  const missed=visible.filter(r=>!samples.some(s=>s.t>=r.start-5&&s.t<=r.end+5&&s.beat>.2));
  return {expected:visible.length,missed:missed.map(r=>r.start)};
}

export async function measure(session,{seconds=120,update=()=>{},action=()=>{}}={}){
  const samples=[],memory=[],changes=[],passages=[];
  const origin=session.instant().street;
  let detail,signal,street=origin,next=0;
  const start=await nextFrame(),clock=performance.now();
  let stamp=start,wall=clock,lastStreet=clock;
  while((wall-clock)<seconds*1000){
    if(document.hidden)throw Error('Épreuve interrompue en arrière-plan.');
    const now=await nextFrame(),begin=performance.now(),dt=now-stamp;
    if(dt<1000/60-.9)continue;
    const t=(now-start)/1000;
    action(t,session);
    const {pose,street:layer,beat,detour,serial}=session.draw(t,dt);
    const draw=performance.now()-begin;
    if(layer.time<street)throw Error('Retour en arrière de la rue');
    if(layer.time>street){
      passages.push(begin-lastStreet);
      lastStreet=begin;
    }
    const lights=layer.signals.join('/');
    const q=session.status;
    const state=[q.mode,q.compact,q.software,q.fallback,q.detail===1?'fin':q.detail===0?'doux':'fondu'].join('/');
    if(state!==detail||lights!==signal)changes.push({t:ms(t*1000),state,lights});
    detail=state;signal=lights;
    samples.push({t:ms(t*1000),interval:ms(dt),wall:ms(begin-wall),draw:ms(draw),pose,detour,
      beat:beat==null?null:Math.round(beat*1000)/1000,street:ms(1000*(layer.time-street)),
      lag:ms(1000*(origin+t-layer.time)),
      compact:q.compact,software:q.software,detail:ms(q.detail),serial,worker:layer.mode==='worker'});
    if(t>=next){
      memory.push({t:ms(t),heap:heap()});
      update({t,seconds,quality:q,pose});
      next=Math.floor(t)+1;
    }
    street=layer.time;stamp=now;wall=begin;
  }
  const elapsed=wall-clock;
  const air=samples.filter(k=>k.pose==='depart'||k.pose==='retour');
  const summary={elapsed:ms(elapsed),fps:ms(samples.length*1000/elapsed),
    frame:distribution(samples.map(k=>k.wall)),flight:distribution(air.map(k=>k.wall)),
    street:distribution(passages),lag:distribution(samples.map(k=>k.lag)),
    work:distribution(samples.map(k=>k.draw)),maxHeap:Math.max(...memory.map(k=>k.heap))||null,
    compact:samples.filter(k=>k.compact).length,worker:samples.filter(k=>k.worker).length,
    takeoffs:samples.filter((k,i)=>k.pose==='depart'&&samples[i-1]?.pose!=='depart').length,
    returns:samples.filter((k,i)=>k.pose==='retour'&&samples[i-1]?.pose!=='retour').length};
  const strokes=highStrokes(session.initial,samples,seconds);
  summary.highStrokes=strokes.expected;
  summary.missed=strokes.missed.length;
  return {initial:session.initial,summary,changes,memory,missedAt:strokes.missed,samples};
}
