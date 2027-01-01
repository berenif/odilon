import {Balcony,balconyImages} from '../../docs/odilon-scene.js';
import {Odilon} from '../../docs/odilon-life.js';
import {createWorld} from '../../docs/odilon-world.js';
import {randomSource} from '../../docs/odilon-feathers.js';
import {frameOf,clamp} from '../../docs/odilon-stage.js';
import {illumination} from '../../docs/odilon-paris.js';
import {parisView} from '../../docs/odilon-lumiere.js';
import {zone} from '../../docs/odilon-soleil.js';
import {transmission} from '../../docs/odilon-eclairement.js';
import {ledgeLight} from '../../docs/odilon-fenetre.js';
import {description,visibilityLabel} from '../../docs/odilon-bulletin.js';
import {openings,sceneAt,sequences} from './sequences.js';

const $=id=>document.getElementById(id);
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
const seconds=new Intl.DateTimeFormat('fr-FR',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit'});
const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
const metres=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
const percent=n=>n>0&&n<.005?'< 1 %':Math.round(n*100)+' %';
const deg=x=>number.format(x)+'°';
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
const sizes={desktop:[1600,900],phone:[390,844]};
const stage=$('stage'),canvas=$('presence'),notes=$('notes'),range=$('position');
const select=(key,value)=>{
  for(const b of document.querySelectorAll('[data-'+key+']'))
    b.setAttribute('aria-pressed',String(b.dataset[key]===value));
};
let format=matchMedia('(orientation: portrait)').matches?'phone':'desktop';
let frame,life,paris,scene,loadedFormat,standing,visible=true;
let name=location.hash==='#rue'?'rue':location.hash==='#eclaircies'?'eclaircies':'pluie';
let at=0,playing=false,request,last,previous;
let busy=false,pending,version=0,ready=false;

function fit(){
  if(!frame)return;
  const k=Math.min(stage.clientWidth/frame.w,stage.clientHeight/frame.h);
  canvas.style.width=frame.w*k+'px';
  canvas.style.height=frame.h*k+'px';
}
function isolate(on){
  document.body.classList.toggle('focus',on);
  fit();
  $(on?'back':'full').focus({preventScroll:true});
}
function setFrame(){
  loadedFormat=format;
  frame=frameOf(...sizes[format]);
  if(scene)scene.resize(frame);
  life?.setFrame(frame);
  fit();
  select('format',format);
}
function perch(){
  // Un seul endroit pour comparer la lumière sur le plumage. Aucun carnet.
  const stamp=Date.UTC(2026,4,22,7,5),world=createWorld(stamp);
  world.seed=71129;
  world.mode=visible?'balcon':'absent';
  world.bird={x:-.54,z:0,site:'fer',face:1};
  life=new Odilon(world,frame,{now:()=>stamp,random:randomSource(world.seed),observe:false});
  life.check=Infinity;
  life.update(.39);
  standing=visible;
}
const fields=['first','second','third','last'];
function label(row,...values){
  for(const [i,id] of fields.entries()){
    const item=$(id+row);
    if(item.textContent!==values[i])item.textContent=values[i];
  }
}
function controls(){
  const data=sequences[name],fog=name==='brume';
  document.body.dataset.sequence=name;
  select('seq',name);
  $('date').textContent=data.date+' 2026';
  if(fog)label('Label','Visibilité','À 100 m','À 640 m','À 1,8 km');
  else if(name==='eclaircies')label('Label','Terrasse','Rue','Lorette','Sacré-Cœur');
  else if(name==='rue')label('Label','Premier feu','Lorette','Visibilité','Chaussée');
  else if(name==='pluie')label('Label','Soleil','Visibilité','Zinc mouillé','Chaussée');
  else label('Label','Hauteur','Azimut','Ombre de 1 m','Appui');
  range.setAttribute('aria-label',fog?'Visibilité dans la rue':'Heure de Paris');
  $('stops').replaceChildren(...data.stops.map(([k,text])=>{
    const b=document.createElement('button');
    b.textContent=text;
    b.dataset.k=k;
    b.style.setProperty('--at',k);
    b.onclick=()=>seek(k);
    return b;
  }));
  fit();
}
function describe(state,light){
  const {altitude:h,azimuth,visibility:v,zinc,road}=light;
  const street=name==='rue',breaks=name==='eclaircies',fog=name==='brume';
  const time=(street||breaks?seconds:clock).format(state.at);
  $('hour').textContent=time;
  $('hour').dateTime=new Date(state.at).toISOString();
  $('condition').textContent=fog?'Contraste conservé':breaks?'Soleil transmis':street?'Pluie au crépuscule':name==='pluie'?
    description(light)+(light.rate>.05?' · '+number.format(light.rate)+' mm/h':''):
    'Ombre sur un toit horizontal';
  $('link').textContent=state.link;
  if(fog)label('',visibilityLabel(v),...[100,640,1800].map(d=>percent(transmission(d,v))));
  else if(breaks)label('',...openings(light).map(percent));
  else if(street){
    const signals=scene.street?.signals??['—','—'];
    label('',...signals.map(s=>s[0].toUpperCase()+s.slice(1)),visibilityLabel(v),percent(road));
  }
  else if(name==='pluie')label('',deg(h),visibilityLabel(v),percent(zinc),percent(road));
  else{
    const goal=frame.at({x:-.54,z:0,site:'fer'});
    const direct=ledgeLight(light,frame,goal).direct;
    label('',deg(h),deg(azimuth),h<.6?'—':metres.format(1/Math.tan(h*Math.PI/180))+' m',
      h<0?'Nuit':direct>.83?'Au soleil':direct>.03?'Pénombre':'À l’ombre');
  }
  range.value=at;
  range.setAttribute('aria-valuetext',fog?visibilityLabel(v):time);
  const buttons=Array.from($('stops').children);
  const closest=buttons.reduce((a,b)=>Math.abs(+a.dataset.k-at)<Math.abs(+b.dataset.k-at)?a:b);
  for(const b of buttons)b.setAttribute('aria-current',String(b===closest));
}

function pose(state){
  if(loadedFormat!==format)setFrame();
  if(standing!==visible)perch();
  life.t=state.t;
  life.weather=state.light;
  scene.draw(life,{reduced:prefers.matches,managed:true,cityTime:at*sequences[name].duration});
  describe(state,scene.weather);
}
function fail(error){
  ready=false;
  stop();
  $('play').disabled=true;
  $('status').hidden=false;
  $('status').textContent='Impossible de préparer la lumière. Rouvrez Lumiere.html.';
  console.error(error);
}

// Une seule passe en vol, la dernière position du curseur est prioritaire.
async function process(){
  busy=true;
  try{
    while(pending){
      const job=pending;
      pending=null;
      const {state,instant,stamp,view,t}=job;
      const light=illumination(state.light,prefers.matches?0:state.t);
      await paris.request(view,light,{t,instant,fade:.43});
      if(paris.status.error)throw Error(paris.status.error);
      if(stamp!==version)continue;
      if(instant)pose(state);
      else if(playing)pose(sceneAt(name,at));
    }
    $('status').hidden=true;
    stage.setAttribute('aria-busy','false');
    $('play').disabled=false;
    ready=true;
  }catch(error){fail(error)}
  finally{busy=false}
}

function develop(state,instant){
  if(instant){
    version++;
    stage.setAttribute('aria-busy','true');
  }
  const view=loadedFormat===format?frame:frameOf(...sizes[format]);
  pending={state,instant,view,stamp:version,t:at*sequences[name].duration};
  if(!busy)return process();
}
function seek(k){
  stop();
  at=clamp(k);
  range.value=at;
  const state=sceneAt(name,at);
  describe(state,illumination(state.light,prefers.matches?0:state.t));
  develop(state,true);
}
function tick(time){
  if(!playing)return;
  request=requestAnimationFrame(tick);
  if(document.hidden||notes.open){last=undefined;return}
  if(last!=null&&time-last<1000/(prefers.matches?12:30)-1)return;
  const dt=last==null?0:Math.min(.33,(time-last)/1000);
  last=time;
  const {duration}=sequences[name];
  at=clamp(at+dt/duration);
  if(at===1)return seek(1);
  const current=sceneAt(name,at);
  pose(current);
  if(!busy&&time-previous>(name==='rue'?7400:435)){
    previous=time;
    const ahead=Math.min(1,at+.41/duration);
    develop(sceneAt(name,ahead),prefers.matches);
  }
}
function stop(){
  playing=false;
  last=undefined;
  cancelAnimationFrame(request);
  $('play').setAttribute('aria-label','Lire la séquence');
  $('play').title='Lecture · Espace';
  $('play').querySelector('use').setAttribute('href','#start');
}
async function toggle(){
  if(!ready)return;
  if(playing)return seek(at);
  if(at>=.9999){
    at=0;
    await develop(sceneAt(name,at),true);
  }
  if(busy)return;
  playing=true;
  last=undefined;
  previous=-Infinity;
  $('play').setAttribute('aria-label','Pause');
  $('play').title='Pause · Espace';
  $('play').querySelector('use').setAttribute('href','#hold');
  request=requestAnimationFrame(tick);
}
function bird(){
  visible=!visible;
  $('bird').setAttribute('aria-pressed',String(visible));
  if(!busy&&!playing)pose(sceneAt(name,at));
}

async function start(){
  const path='../../docs/lumiere/';
  const [images,view]=await Promise.all([balconyImages(),parisView({path})]);
  paris=view;
  scene=new Balcony(canvas,images,()=>{if(ready)seek(at)},paris);
  new ResizeObserver(fit).observe(stage);
  setFrame();
  perch();
  controls();
  await develop(sceneAt(name,at),true);
  for(const btn of document.querySelectorAll('[data-seq]'))btn.onclick=()=>{
    name=btn.dataset.seq;
    controls();
    seek(sequences[name].initial);
  };
  for(const btn of document.querySelectorAll('[data-format]'))btn.onclick=()=>{
    format=btn.dataset.format;
    select('format',format);
    seek(at);
  };
  $('bird').onclick=bird;
  $('play').onclick=toggle;
  $('full').onclick=()=>isolate(true);
  $('back').onclick=()=>isolate(false);
  $('info').onclick=()=>notes.showModal();
  $('close').onclick=()=>notes.close();
  notes.addEventListener('click',e=>{
    if(e.target!==notes)return;
    const r=notes.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)notes.close();
  });
  for(const a of document.querySelectorAll('a')){a.target='_blank';a.rel='noopener noreferrer'}
  range.oninput=()=>seek(Number(range.value));
  prefers.addEventListener('change',()=>seek(at));
  window.addEventListener('resize',fit);
  document.addEventListener('visibilitychange',()=>{last=undefined});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||notes.open)return;
    const key=e.key.toLowerCase(),full=document.body.classList.contains('focus');
    if(key==='o'&&!e.repeat)bird();
    else if(key==='f'&&!e.repeat||key==='escape'&&full)isolate(!full);
    else if(key===' '&&!e.repeat&&!e.target.matches('button'))toggle();
    else if(key==='arrowleft'||key==='arrowright'){
      const direction=key==='arrowleft'?-1:1;
      if(e.target===range)seek(at+.003*direction);
      else{
        const list=sequences[name].stops.map(s=>s[0]);
        if(direction<0)list.reverse();
        seek(list.find(k=>(k-at)*direction>.0001)??at);
      }
    }else return;
    e.preventDefault();
  });
}
start().catch(fail);
