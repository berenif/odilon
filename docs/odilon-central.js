import {newYorkView} from './odilon-manhattan.js';
import {illumination,showers,timeOutside} from './odilon-paris.js';
import {Station} from './odilon-station.js';
import {bulletin} from './odilon-bulletin.js';
import {panCamera} from './odilon-camera.js';

const $=id=>document.getElementById(id);
const canvas=$('presence'),panel=$('reglages'),camera=panCamera(canvas);
const ctx=canvas.getContext('2d',{alpha:false});
const f={w:canvas.width,h:canvas.height,left:0,right:canvas.width,seam:canvas.height,sy:canvas.height/941};
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
const reduced=()=>$('motion').value==='oui'||$('motion').value==='auto'&&prefers.matches;
const offline=document.documentElement.hasAttribute('data-autonome');
const key='odilon-central-settings';
let paused=false,sound=false,ready=false,failed=false,view,street,weather;
const options=['motion','quality','contrast','direct'];
const property=el=>el.type==='checkbox'?'checked':'value';
try{
  const saved=JSON.parse(localStorage.getItem(key)??'{}');
  for(const id of options)if(id in saved)$(id)[property($(id))]=saved[id];
  sound=saved.sound===true;
}catch{}
function save(){
  const cfg={sound};
  for(const id of options)cfg[id]=$(id)[property($(id))];
  try{localStorage.setItem(key,JSON.stringify(cfg))}catch{}
}
$('direct').parentElement.hidden=offline;
const station=new Station({enabled:!offline&&$('direct').checked,online:navigator.onLine,change:report});
function report(){
  if(panel.open)for(const [id,value] of Object.entries(bulletin(station,Date.now())))$(id).textContent=value;
}
function audio(){
  $('sound').setAttribute('aria-pressed',String(sound));
  $('sound').querySelector('span').textContent=sound?'Son actif':'Son coupé';
  for(const el of [$('rue'),$('averse')]){
    el.volume=el===$('rue')?.32:(weather?.rain??0)*.58;
    if(sound&&!paused&&!document.hidden)el.play().catch(()=>{});
    else el.pause();
  }
}
function settings(){
  document.documentElement.classList.toggle('contrast',$('contrast').checked);
  station.setEnabled(!offline&&$('direct').checked);
}
for(const id of options)$(id).onchange=()=>{settings();save()};
settings();audio();
document.addEventListener('pointerdown',audio,{once:true});
$('options').onclick=()=>{panel.showModal();report()};
$('close').onclick=()=>panel.close();
$('sound').onclick=()=>{sound=!sound;audio();save()};
$('pause').onclick=()=>{
  paused=!paused;
  document.documentElement.classList.toggle('paused',paused);
  $('pause').querySelector('span').textContent=paused?'Reprendre':'Pause';
  audio();
};
$('fullscreen').hidden=!document.fullscreenEnabled;
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key.toLowerCase()==='g'){if(panel.open)panel.close();else $('options').click();return}
  if(panel.open||e.key===' '&&e.target.closest('button'))return;
  if(camera.key(e.key==='='?'+':e.key)){e.preventDefault();return}
  const action={s:'sound',p:'pause',' ':'pause',f:'fullscreen'}[e.key.toLowerCase()];
  if(action&&!e.repeat){e.preventDefault();$(action).click()}
});
for(const event of ['online','offline'])window.addEventListener(event,()=>station.connect(navigator.onLine));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){station.cancel();station.remember()}
  audio();
});

let start=performance.now(),last=-Infinity,cost=0,serial=0;
function draw(ms){
  const limited=reduced();
  if(ready&&(paused||ms-last<(limited?250:32)&&serial===view.serial))return;
  last=ms;
  const now=Date.now(),t=(ms-start)/1000;
  station.poll(now);
  if(now-station.saved>30000)station.remember(now);
  weather=illumination(timeOutside(now,station),limited?0:t);
  view.update(f,weather,t,limited);
  view.draw(ctx,f,weather,t,limited);
  const quality=$('quality').value;
  const detail=quality==='performance'||quality==='auto'&&cost>45?0:1;
  street=view.street(ctx,f,weather,now/1000,limited,false,detail);
  for(const front of [false,true])showers(ctx,f,weather,limited?0:t,front);
  serial=view.serial;
  $('averse').volume=.58*weather.rain;
  cost=cost*.9+.1*(performance.now()-ms);
}
function tick(ms){
  draw(ms);
  requestAnimationFrame(tick);
}
window.__odilon={get state(){return {ready,failed,paused,reduced:reduced(),weather,street,
  camera:camera.state,light:view?.status,station:station.status()}}};
async function init(){
  station.poll();
  view=await newYorkView();
  await view.request(f,illumination(timeOutside(Date.now(),station),0),{instant:true});
  start=performance.now();
  draw(start);
  ready=true;
  $('loading').hidden=true;
  requestAnimationFrame(tick);
}
init().catch(error=>{
  failed=true;
  $('loading').textContent='Impossible de charger la vue. Rechargez la page.';
  console.error(error);
});
