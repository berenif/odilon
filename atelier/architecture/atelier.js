import {Balcony,balconyImages} from '../../docs/odilon-scene.js';
import {Odilon} from '../../docs/odilon-life.js';
import {createWorld,landingSpot} from '../../docs/odilon-world.js';
import {randomSource} from '../../docs/odilon-feathers.js';
import {timeOutside} from '../../docs/odilon-paris.js';
import {frameOf} from '../../docs/odilon-stage.js';
import {vue,cadrage} from '../cadrage/optique.js';
import checks from './mesures.json' with {type:'json'};
import {loupe} from './details.js';
import {$,bind,buttons,loader,select,suns} from './vues.js';

const canvas=$('presence'),stage=$('stage'),notes=$('notes');
const sizes={desktop:[1600,900],phone:[390,844]};
const layers=['material','clay','photo','outline'];
let size=matchMedia('(orientation: portrait)').matches?'phone':'desktop';
let layer='material',sky='jour',bird='perched',scene,frame,life,panorama;
let last,request,walkTime,paused=false;
const stamp=+new Date(2026,4,22,9,5);
const light=timeOutside(Date.UTC(2026,4,22,7,5));
const day={...timeOutside(stamp),wind:light.wind,clouds:light.clouds,rain:0,wet:0,wetDay:0,
  sky:1.03,sunlit:.63*(1-.26*light.clouds),key:'255/0/0/0/0/0'};
function error(err){
  $('status').hidden=false;
  $('status').textContent='Impossible de charger cette vue. Rouvrez Architecture.html.';
  console.error(err);
}
const load=loader(stage,error);

function fit(){
  const [w,h]=sizes[size],k=Math.min(stage.clientWidth/w,stage.clientHeight/h);
  canvas.style.width=w*k+'px';
  canvas.style.height=h*k+'px';
}
function paint(){
  if(life&&panorama)scene.draw(life,{reduced:bird!=='cross',panorama});
}
function show(next,light){
  layer=next;
  sky=layer==='clay'&&light==='brume'?'jour':light;
  const photo=next==='photo'||next==='outline';
  const base=photo?'jour':layer==='clay'?'platre-'+sky:sky;
  select('layer',layer);
  select('sky',photo?null:sky);
  for(const button of buttons('sky'))
    button.disabled=photo||layer==='clay'&&button.dataset.sky==='brume';
  const names=[base];
  if(photo)names.push('photo');
  if(layer==='outline')names.push('contours');
  return load(names,(model,reference,outline)=>{
    panorama=vue({model,reference,outline},photo?1:0,!!outline);
    $('caption').textContent=({
      material:'Matières · '+suns[sky],
      clay:'Plâtre · '+suns[sky],
      photo:'Photographie de 2010, prolongée par le modèle sur les côtés.',
      outline:'Contours du modèle sur la photographie de 2010.'
    })[next];
    paint();
    if(scene)$('status').hidden=true;
  });
}

// Traversée volontaire et reproductible, indépendante du carnet enregistré.
function stop(label){
  cancelAnimationFrame(request);
  request=last=undefined;
  paused=label==='Reprendre';
  $('play').setAttribute('aria-label',label);
  $('play').title=label+' · Espace';
  $('playpath').setAttribute('d','M7 4.5v15l12-7.5Z');
}
function play(){
  paused=false;
  $('play').setAttribute('aria-label','Pause');
  $('play').title='Pause · Espace';
  $('playpath').setAttribute('d','M6 4h3.5v16H6ZM14.5 4H18v16h-3.5Z');
  request=requestAnimationFrame(tick);
}
function tick(time){
  const dt=last==null?0:Math.min(.1,(time-last)/1000);
  last=time;
  life.update(Math.min(dt,walkTime-life.t));
  paint();
  if(life.t<walkTime)request=requestAnimationFrame(tick);
  else stop('Rejouer');
}
function pose(next,{fraction=0,stopped=false,finished=false}={}){
  stop('Faire marcher Odilon');
  $('bird').value=bird=next;
  const world=createWorld(stamp);
  world.seed=71129;
  world.mode=bird==='away'?'absent':bird==='rest'?'repos':'balcon';
  world.bird=bird==='rest'?landingSpot(world,stamp,true):{x:-.54,z:0,site:'fer',face:1};
  life=new Odilon(world,frame,{now:()=>stamp,random:randomSource(world.seed),observe:false});
  life.check=Infinity;
  life.weather=day;
  if(bird==='cross'){
    life.task={kind:'marche',at:stamp};
    life.sequence=[{go:{x:.59,z:0},pose:{}},{time:1,pose:{}}];
    life.advance();
    walkTime=life.current.time+.4;
    life.update(finished?walkTime:fraction*life.current.time);
    if(finished)stop('Rejouer');
    else if(stopped)stop('Reprendre');
    else play();
  }else life.update(.39);
  paint();
}
function toggle(){
  if(request!=null)stop('Reprendre');
  else if(paused)play();
  else pose('cross');
}
function format(next){
  if(frame&&size===next)return;
  const state=bird==='cross'?{fraction:Math.min(1,life.t/(walkTime-.4)),
    stopped:paused,finished:!paused&&request==null}:undefined;
  size=next;
  select('size',size);
  frame=frameOf(...sizes[size]);
  scene.resize(frame);
  fit();
  pose(bird,state);
}
function focus(on){
  document.body.classList.toggle('focus',on);
  (on?canvas:$('full')).focus({preventScroll:true});
  fit();
}

function sources(){
  if(request!=null)stop('Reprendre');
  const scale=frame.seam/4416;
  const px=n=>(n*scale).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' px';
  $('marks').replaceChildren(...checks.bounds.map(({label,error})=>{
    const row=document.createElement('tr');
    row.insertCell().textContent=label;
    row.insertCell().textContent=px(error);
    return row;
  }));
  const worst=Math.max(...checks.bounds.map(mark=>mark.error));
  const {est,ouest}=checks.shadows;
  const {roof,tower,survey}=checks.shadows.church;
  const metres=n=>n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
  $('levels').textContent='La couverture de la nef atteint '+metres(roof)+' d’altitude. La boule de cuivre '+
    'du clocher atteint '+metres(tower)+', soit '+metres(tower-roof)+' au-dessus du toit. '+
    'Le modèle suit ici le nuage de points LiDAR de 2023. Le relevé du modèle numérique de surface de l’IGN donne '+
    metres(survey)+', dix centimètres plus bas.';
  const percentage=({fraction})=>fraction.toLocaleString('fr-FR',{style:'percent',maximumFractionDigits:1});
  const numbers=side=>side.entrance.map(p=>p.column).join(', ');
  $('rays').textContent='Devant les portes de Lorette, à 40,31 m d’altitude, les colonnes '+numbers(est)+
    ' portent ombre au soleil de sud-est. Au sud-ouest, ce sont les colonnes '+numbers(ouest)+
    '. Sur les deux vitres de la lucarne, la part des points qui voient le soleil passe de '+
    percentage(est.glass)+' à '+percentage(ouest.glass)+'. Sur le mur sous le balcon, elle passe de '+
    percentage(est.belowBalcony)+' à '+percentage(ouest.belowBalcony)+'.';
  const error=checks.maxDiffuseError.toFixed(8).replace('.',',');
  $('proof').textContent='Pour les deux soleils bas, les distances à la caméra et les pièces visibles sont identiques. '+
    'La couleur diffuse varie au maximum de '+error+' sur les surfaces mesurées, avant affichage. '+
    'Sur les '+checks.bounds.length+' repères de la photographie, l’écart le plus grand est de '+px(worst)+
    ' au format '+frame.w+' × '+frame.h+'. Les '+checks.road.count+' points testés le long de la chaussée restent visibles dans le modèle.';
  notes.showModal();
  notes.scrollTop=0;
}

async function start(){
  const [art]=await Promise.all([balconyImages(),show(layer,sky)]);
  scene=new Balcony(canvas,art,()=>requestAnimationFrame(paint));
  new ResizeObserver(fit).observe(stage);
  format(size);
  if(panorama)$('status').hidden=true;
  const inspect=loupe();
  function compare(point){
    if(request!=null)stop('Reprendre');
    inspect(sky,layer==='clay'?'model':layer==='photo'||layer==='outline'?'photo':
      sky==='brume'?'air':'light',point);
  }
  bind('layer',key=>show(key,sky));
  bind('sky',key=>show(layer,key));
  bind('size',format);
  $('full').onclick=()=>focus(true);
  $('back').onclick=()=>focus(false);
  $('bird').onchange=()=>pose($('bird').value);
  $('play').onclick=toggle;
  $('info').onclick=sources;
  $('close-notes').onclick=()=>notes.close();
  $('compare').onclick=()=>compare();
  canvas.onclick=e=>{
    const {x,y,width,height}=canvas.getBoundingClientRect();
    const u=(e.clientX-x)*frame.w/width,v=(e.clientY-y)*frame.h/height;
    if(u<frame.left||u>frame.right||v>frame.seam){compare();return}
    const view=cadrage(frame);
    compare([1656+(u-view.x)*4416/view.height,v*4416/view.height]);
  };
  document.addEventListener('visibilitychange',()=>{last=undefined});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||notes.open||$('detail').open||e.target.matches('select'))return;
    const k=e.key.toLowerCase(),full=document.body.classList.contains('focus');
    if(k===' '&&e.target.matches('button'))return;
    if(k==='f'||k==='escape'&&full)focus(!full);
    else if(k==='d'||k==='enter'&&e.target===canvas)compare();
    else if(k===' ')toggle();
    else if(['a','p','r'].includes(k))pose(({a:'away',p:'perched',r:'rest'})[k]);
    else if(['1','2','3','4'].includes(k))show(layers[Number(k)-1],sky);
    else return;
    e.preventDefault();
  });
}
start().catch(error);
