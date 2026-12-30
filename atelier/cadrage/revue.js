import {Balcony,balconyImages} from '../../docs/odilon-scene.js';
import {Odilon} from '../../docs/odilon-life.js';
import {createWorld,landingSpot} from '../../docs/odilon-world.js';
import {randomSource} from '../../docs/odilon-feathers.js';
import {timeOutside} from '../../docs/odilon-paris.js';
import {frameOf} from '../../docs/odilon-stage.js';
import {vue,cadrage} from './optique.js';
import {loupe} from './loupe.js';

const $=id=>document.getElementById(id);
const canvas=$('presence'),stage=$('stage'),slider=$('mix'),notes=$('notes');
const sizes={desktop:[1600,900],phone:[390,844]};
const plates={model:$('model'),reference:$('reference'),outline:$('outline')};
const layers=['before','model','photo','trace'];
const stamp=+new Date(2026,4,22,9,5);
const light=timeOutside(Date.UTC(2026,4,22,7,5));
const day={...timeOutside(stamp),wind:light.wind,clouds:light.clouds,rain:0,wet:0,wetDay:0,
  sky:1.03,sunlit:.63*(1-.26*light.clouds),key:'255/0/0/0/0/0'};
const portrait=matchMedia('(orientation: portrait)');
let size=portrait.matches?'phone':'desktop',bird='perched',layer='model';
let scene,frame,life,panorama,walkTime=0,request,last,paused=false,centered=false;
const selected=(key,value)=>document.querySelectorAll('[data-'+key+']').forEach(button=>{
  button.setAttribute('aria-pressed',String(button.dataset[key]===value));
});

// La taille de contrôle reste exacte. Un redimensionnement de l'atelier
// redimensionne seulement sa présentation, même au milieu de la traversée.
function fit(){
  const [w,h]=sizes[size];
  const k=Math.min(stage.clientWidth/w,stage.clientHeight/h);
  canvas.style.width=w*k+'px';
  canvas.style.height=h*k+'px';
}
function paint(){
  if(!scene||!life)return;
  scene.draw(life,{reduced:bird!=='cross',panorama});
}
function caption(){
  const phone=size==='phone';
  const labels={
    before:'Vue précédente · Le cadrage serré s’arrête au-dessus de la chaussée.',
    model:'Maquette 3D · De la rue Laffitte au Sacré-Cœur.',
    photo:phone?'Photographie de Tangopaso · 25 novembre 2010.':'Photographie de Tangopaso au centre · Les côtés restent en 3D.',
    trace:'Tracé du modèle · Orange pour les plans des églises, bleu pour les autres reliefs.',
    blend:'Fondu entre la maquette et la photographie de 2010.'
  };
  $('caption').textContent=labels[layer];
}
function view(next,alpha){
  layer=next;
  slider.disabled=next==='before';
  $('center').disabled=slider.disabled;
  slider.value=alpha??(next==='trace'||next==='photo'?100:0);
  $('amount').value=slider.disabled?'—':slider.value+' %';
  selected('layer',layer);
  panorama=next==='before'?null:vue(plates,Number(slider.value)/100,layer==='trace',centered);
  caption();
  paint();
}
function cancel(){
  cancelAnimationFrame(request);
  request=last=undefined;
}
function tick(time){
  const dt=last==null?0:Math.min(.1,(time-last)/1000);
  last=time;
  life.update(Math.min(dt,walkTime-life.t));
  paint();
  if(life.t<walkTime)request=requestAnimationFrame(tick);
  else{
    cancel();
    $('action').textContent='Rejouer';
  }
}
function play(){
  paused=false;
  $('action').textContent='Pause';
  request=requestAnimationFrame(tick);
}
function pause(){
  cancel();
  paused=true;
  $('action').textContent='Reprendre';
}
function pose(next,{fraction=0,stopped=false,finished=false}={}){
  cancel();
  bird=next;
  paused=false;
  selected('bird',bird);
  $('action').textContent='Traversée';
  // Même graine à chaque comparaison. Aucune lecture du carnet du visiteur.
  const world=createWorld(stamp);
  world.seed=71129;
  world.mode=bird==='away'?'absent':bird==='rest'?'repos':'balcon';
  world.bird=bird==='rest'?landingSpot(world,stamp,true):{x:-.54,z:0,site:'fer',face:1};
  life=new Odilon(world,frame,{now:()=>stamp,random:randomSource(world.seed),observe:false});
  life.check=Infinity;
  life.weather=day;
  if(bird==='cross'){
    // Le trajet est prescrit. L'appui, la foulée, la vitesse et les angles
    // viennent intégralement du moteur de marche du balcon.
    life.task={kind:'marche',at:stamp};
    life.sequence=[{go:{x:.59,z:0},pose:{}},{time:1,pose:{}}];
    life.advance();
    walkTime=life.current.time+.4;
    life.update(finished?walkTime:fraction*life.current.time);
    if(finished)$('action').textContent='Rejouer';
    else if(stopped)pause();
    else play();
  }else life.update(.39);
  paint();
}
function choose(next){
  if(bird==='cross'&&next===bird){
    if(request!=null){pause();return}
    if(paused){play();return}
  }
  pose(next);
}
function format(next){
  if(frame&&size===next)return;
  // La foulée dépend de la place sur l’appui. Retrouver la même phase du
  // trajet en conservant la pause ou l’image de fin lors de la comparaison.
  const state=bird==='cross'?{fraction:Math.min(1,life.t/(walkTime-.4)),
    stopped:paused,finished:!paused&&request==null}:undefined;
  size=next;
  selected('size',size);
  frame=frameOf(...sizes[size]);
  scene.resize(frame);
  fit();
  caption();
  pose(bird,state);
}
function focus(on){
  document.body.classList.toggle('focus',on);
  (on?canvas:$('focus')).focus({preventScroll:true});
  fit();
}
async function load(){
  const [art]=await Promise.all([balconyImages(),...Object.values(plates).map(img=>img.decode())]);
  scene=new Balcony(canvas,art,()=>requestAnimationFrame(paint));
  new ResizeObserver(fit).observe(stage);
  view('model');
  format(size);
  $('status').hidden=true;
  for(const key of ['layer','size','bird']){
    const select={layer:view,size:format,bird:choose}[key];
    for(const button of document.querySelectorAll('[data-'+key+']'))
      button.addEventListener('click',()=>select(button.dataset[key]));
  }
  slider.oninput=()=>{
    const alpha=Number(slider.value);
    view(layer==='trace'?'trace':alpha===100?'photo':alpha===0?'model':'blend',alpha);
  };
  $('focus').onclick=()=>focus(true);
  $('back').onclick=()=>focus(false);
  $('center').onclick=()=>{
    centered=!centered;
    $('center').setAttribute('aria-pressed',String(centered));
    view(layer,slider.value);
  };
  const inspect=loupe(plates);
  $('info').onclick=()=>{
    if(request!=null)pause();
    inspect(frame);
    $('shift').textContent=layer==='before'?'—':Math.round(cadrage(frame,centered).shift)+' px';
    notes.showModal();
    notes.scrollTop=0;
  };
  document.addEventListener('visibilitychange',()=>{last=undefined});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||notes.open)return;
    const k=e.key.toLowerCase();
    if(k===' '&&e.target.matches('button,input'))return;
    if(k==='f'||k==='escape'&&document.body.classList.contains('focus'))focus(!document.body.classList.contains('focus'));
    else if(k==='c')$('center').click();
    else if(['a','b','r',' '].includes(k))choose(({a:'away',b:'perched',r:'rest',' ':'cross'})[k]);
    else if(['1','2','3','4'].includes(k))view(layers[Number(k)-1]);
    else return;
    e.preventDefault();
  });
}
load().catch(error=>{
  $('status').textContent='Impossible de charger la vue. Rouvrez le fichier Cadrage.html.';
  console.error(error);
});
