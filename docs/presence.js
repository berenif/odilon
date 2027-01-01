import {carnetVoisins} from './odilon-carnet.js';
import {Balcony,balconyImages} from './odilon-scene.js';
import {parisView} from './odilon-lumiere.js';
import {illumination} from './odilon-paris.js';
import {Station} from './odilon-station.js';
import {bulletin} from './odilon-bulletin.js';
import {Odilon} from './odilon-life.js';
import {BalconyMemory,createWorld,worldKey,absence} from './odilon-world.js';
import {frameOf} from './odilon-stage.js';
import {Foley} from './odilon-sound.js';
import {paysage} from './odilon-echo.js';
import {oublierRue} from './odilon-souvenirs.js';
import {shortcuts} from './odilon-input.js';
import {planRue,porche} from './odilon-regard.js';

const $=id=>document.getElementById(id);
const canvas=$('presence'),panel=$('reglages'),button=$('fixture');
const binoculars=$('regard'),balconyLabel=canvas.getAttribute('aria-label');
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
const audio=new Foley($('bruits'),$('rue'),$('averse'));
const sonsDeRue=paysage();
const size=()=>frameOf(canvas.clientWidth||innerWidth||1,canvas.clientHeight||innerHeight||1);
let f=size(),scene,life;
let target=null,view=null,nextLook=0;
const memory=new BalconyMemory(Date.now());
const voisins=carnetVoisins(memory);
const autonome=document.documentElement.hasAttribute('data-autonome');
if(autonome)$('direct').parentElement.hidden=true;
const settings=()=>memory.world.settings;
const reduced=()=>settings().motion==='oui'||settings().motion==='auto'&&prefers.matches;
let paused=false,away=false,failed=false,ready=false;
let request,previous,painted=0,lastSave=0,observed=false;
const running=()=>ready&&!failed&&!away&&!paused&&!panel.open;
const standardMemory=$('memoire').textContent;
const station=new Station({enabled:!autonome&&!settings().localWeather,online:navigator.onLine!==false,
  change:showWeather});
function showWeather(){
  if(!panel.open)return;
  for(const [id,value] of Object.entries(bulletin(station,Date.now()))){
    if($(id).textContent!==value)$(id).textContent=value;
  }
}
function connect(){
  station.connect(navigator.onLine!==false);
  if(ready&&!away&&!failed)station.poll();
}
for(const event of ['online','offline'])window.addEventListener(event,connect);

// Le bouton reste joignable au clavier et au toucher. Aucun événement
// de pointeur n'est transmis à la corneille.
let dimTimer,bulletinClock;
function revealControls(){
  button.classList.remove('idle');
  binoculars.classList.remove('idle');
  clearTimeout(dimTimer);
  dimTimer=setTimeout(()=>{
    button.classList.add('idle');
    binoculars.classList.add('idle');
  },4200);
}
for(const name of ['pointermove','pointerdown','keydown','focusin'])
  window.addEventListener(name,revealControls,{passive:true});

function announce(line,force=false){
  if(!force&&(!settings().descriptions||away||paused))return;
  if($('annonce').textContent!==line)$('annonce').textContent=line;
}
const neighbours={
  pigeon:'Un groupe de pigeons bisets passe au-dessus des toits.',
  martinet:'Un martinet noir vire au-dessus de la rue.',
  crecerelle:'Un faucon crécerelle s’arrête en vol face au vent.',
  pipistrelle:'Une pipistrelle commune zigzague devant les toits.'
};
const effects=(name,x,gain)=>audio.play(name,x,gain);
// Une actualisation ou un bref changement d’onglet prolonge la même observation.
const arrival=gap=>gap==null||gap>=4;
function visit(observe){
  nextLook=0;
  const next=new Odilon(memory.world,f,{observe,station,sound:effects,notify:announce});
  // En rentrant, le balcon peut être vide ou endormi sans qu'aucune
  // nouvelle action ne déclenche la description de la scène.
  if(settings().descriptions)announce(next.summary);
  else $('annonce').textContent='';
  return next;
}
function syncControls(){
  const cfg=settings();
  station.setEnabled(!autonome&&!cfg.localWeather);
  $('direct').checked=station.enabled;
  showWeather();
  document.body.classList.toggle('paused',paused);
  document.body.classList.toggle('contrast',cfg.contrast);
  document.body.classList.toggle('reduced',reduced());
  $('pause').querySelector('span').textContent=paused?'Reprendre':'Pause';
  button.setAttribute('aria-label',paused?'Reprendre l’observation':'Réglages');
  for(const name of ['motion','quality'])$(name).value=cfg[name];
  if(scene?.f&&scene.quality.mode!==cfg.quality)resize(true);
  $('niveau').textContent=$('quality').selectedOptions[0].textContent;
  $('secours').textContent=scene?.fallback?
    'Mode de secours Canvas 2D. Votre choix est conservé. Les détails reviendront dès que WebGL sera disponible.':
    scene?.quality.software?'Standard utilise temporairement Canvas 2D pour préserver le mouvement.':'';
  for(const name of ['contrast','descriptions'])$(name).checked=cfg[name];
  audio.enabled=cfg.sound;
  audio.mute(!running());
  if(!running()||!audio.enabled||reduced())sonsDeRue.silence();
  $('sound').setAttribute('aria-pressed',String(cfg.sound));
  $('sound').querySelector('span').textContent=cfg.sound?'Son actif':'Son coupé';
  $('memoire').textContent=memory.persistent?standardMemory:
    'Le stockage local est indisponible. Odilon gardera ses souvenirs le temps de cette séance.';
  const full=document.fullscreenElement||document.webkitFullscreenElement;
  $('fullscreen').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
  $('fullscreen').querySelector('span').textContent=full?'Quitter l’écran':'Plein écran';
  $('statut').textContent=audio.failed&&cfg.sound?'Son indisponible dans ce navigateur.':'';
}
function fail(error){
  if(failed)return;
  failed=true;
  station.cancel();
  scene?.stop();
  cancelAnimationFrame(request);
  audio.mute(true);
  sonsDeRue.silence();
  button.disabled=true;
  binoculars.disabled=true;
  $('error').hidden=false;
  $('reload').focus();
  console.error(error);
}
const watch=cue=>life.watchStreet(cue);
function repaint(interval=0){
  if(!scene||!life||failed||away)return;
  try{
    const previous=scene.passage;
    const still=reduced();
    view=target?planRue(f,target):null;
    scene.draw(life,{reduced:still,paused:paused||panel.open,interval,view});
    if(scene.passage&&previous!==scene.passage)announce(neighbours[scene.passage]);
    if(running()&&!document.hidden){
      if(life.attention?.cue)life.followStreet(scene.street?.visible??[]);
      const available=!view&&!still&&life.t>=nextLook;
      if(voisins.sample(scene.street,f,view,available?watch:null))nextLook=life.t+24;
    }
    binoculars.classList.toggle('attentif',!view&&!still&&!!life.attention?.cue);
    audio.outside(scene.weather);
    sonsDeRue.ecouter(audio,scene.street,running()&&!reduced());
  }catch(e){fail(e)}
}
function save(){
  if(voisins.importing)return;
  voisins.flush();
  if(!life||failed)return;
  const now=Date.now();
  // Un onglet masqué ne fait pas repartir la date de départ.
  if(!memory.save(now,paused)&&memory.persistent&&memory.refresh(now,{playing:running()})){
    life=visit(false);
    syncControls();
    repaint();
  }
  if(away||now-station.saved>=30000)station.remember(now);
  lastSave=now;
}
function tick(time){
  request=null;
  if(!running())return;
  try{
    if(previous!=null){
      const seconds=(time-previous)/1000;
      life.update(Math.min(.55,Math.max(0,seconds)),reduced());
    }
    previous=time;
    // Tolérer l'arrondi du timestamp pour ne pas sauter une image sur
    // deux lorsque la fréquence de l'écran est exactement de 60 Hz.
    const interval=1000/(reduced()?15:60)-.9;
    if(time-painted>=interval){
      repaint(painted?time-painted:0);
      painted=time;
    }
    const now=Date.now();
    if(now-lastSave>=5000)save();
    station.poll(now);
    if(running())request=requestAnimationFrame(tick);
  }catch(e){fail(e)}
}
function clock(){
  cancelAnimationFrame(request);
  previous=null;
  painted=0;
  syncControls();
  if(running())request=requestAnimationFrame(tick);
}
function resize(force=false){
  const next=size();
  if(force!==true&&scene?.f&&next.w===f.w&&next.h===f.h&&scene.density===devicePixelRatio){
    repaint();
    return;
  }
  f=next;
  life?.setFrame(f);
  scene?.resize(f,settings().quality);
  repaint();
}
function togglePause(){
  if(!ready||failed)return;
  paused=!paused;
  if(panel.open)panel.close();
  save();
  clock();
  repaint();
  announce(paused?'Observation en pause.':'L’observation reprend.',true);
}
function toggleView(){
  if(!ready||failed||away)return;
  // Le cadrage reste fixe, même si le passant tourne au coin de la rue.
  const gaze=life.attention;
  target=target?null:gaze?.cue&&!reduced()?{x:gaze.x,y:gaze.y}:porche;
  const label=target?'Revenir au balcon':'Regarder la rue';
  document.body.classList.toggle('rapproche',!!target);
  binoculars.setAttribute('aria-label',label);
  binoculars.querySelector('span').textContent=label;
  canvas.setAttribute('aria-label',target?'Rue Laffitte depuis le balcon, vue rapprochée':balconyLabel);
  if(panel.open)panel.close();
  revealControls();
  repaint();
  announce(target?'Vue rapprochée de la rue Laffitte. R ou Échap pour revenir au balcon.':'Retour au balcon.',true);
}
function toggleSound(){
  const cfg=settings();
  cfg.sound=!cfg.sound;
  syncControls();
  if(cfg.sound)audio.unlock().then(syncControls);
  announce(cfg.sound?'Son actif.':'Son coupé.',true);
  save();
}
async function fullscreen(){
  try{
    const root=document.documentElement;
    if(document.fullscreenElement||document.webkitFullscreenElement)
      await (document.exitFullscreen??document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen??root.webkitRequestFullscreen).call(root);
    syncControls();
  }catch{$('statut').textContent='Plein écran indisponible.'}
}
function open(){
  if(!ready||failed||panel.open)return;
  $('confirm').hidden=true;$('forget').hidden=false;
  panel.showModal();
  bulletinClock=setInterval(()=>{
    if(away)return;
    station.poll();
    showWeather();
  },15000);
  clock();
  repaint();
}
function shortcut(key){
  if(key==='r'||key==='escape'&&target)toggleView();
  if(key==='p'||key===' ')togglePause();
  if(key==='s')toggleSound();
  if(key==='f')fullscreen();
  if(key==='g'||key==='?')open();
}
$('pause').onclick=togglePause;
$('sound').onclick=toggleSound;
$('fullscreen').onclick=fullscreen;
$('reload').onclick=()=>location.reload();
button.onclick=()=>paused?togglePause():open();
binoculars.onclick=toggleView;
$('close').onclick=()=>panel.close();
panel.addEventListener('click',e=>{
  if(e.target!==panel)return;
  const r=panel.getBoundingClientRect();
  if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)panel.close();
});
panel.addEventListener('close',()=>{
  clearInterval(bulletinClock);
  if(!away){clock();repaint()}
});
for(const key of ['motion','quality','contrast','descriptions']){
  $(key).onchange=()=>{
    settings()[key]=$(key).tagName==='SELECT'?$(key).value:$(key).checked;
    if(key==='descriptions')announce(settings().descriptions?life.summary:'',true);
    syncControls();
    save();
    if(key!=='quality')repaint();
  };
}
$('direct').onchange=()=>{
  if($('direct').checked)delete settings().localWeather;
  else settings().localWeather=true;
  syncControls();
  connect();
  save();
};
$('forget').onclick=()=>{
  $('confirm').hidden=false;$('forget').hidden=true;$('cancel').focus();
};
$('cancel').onclick=()=>{
  $('confirm').hidden=true;$('forget').hidden=false;$('forget').focus();
};
$('erase').onclick=()=>{
  voisins.erase();
  oublierRue(memory.world);
  memory.world=createWorld(Date.now());
  life=visit(false);
  save();syncControls();
  $('cancel').click();
  $('statut').textContent=memory.persistent?'Souvenirs d’Odilon effacés.':'Les souvenirs de cette séance ont été effacés.';
  repaint();
};
for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,syncControls);
for(const name of ['pointerdown','keydown'])window.addEventListener(name,()=>{
  if(!away&&settings().sound)audio.unlock();
},{capture:true,passive:true});
prefers.addEventListener('change',()=>{syncControls();repaint()});
window.addEventListener('resize',resize);
window.addEventListener('storage',e=>{
  if(!ready||away||e.key!==worldKey&&e.key!==null)return;
  const now=Date.now();
  // L’autre fenêtre assure déjà la sauvegarde périodique. Reprendre le
  // relais à notre prochain geste ou si elle cesse d'écrire.
  lastSave=now+2000;
  if(memory.refresh(now,{playing:running()})){
    life=visit(false);
    syncControls();repaint();
  }
});

function visibility(leaving=false){
  const hidden=leaving||document.hidden;
  if(hidden===away)return;
  away=hidden;
  if(away){
    station.cancel();
    save();
  }else if(ready){
    const now=Date.now(),fresh=memory.refresh(now);
    const mode=memory.world.mode;
    const gap=absence(memory.world,now);
    const returned=arrival(gap)||(!observed&&arrival(memory.absent));
    if(!observed||fresh||gap>=60||mode!==memory.world.mode)life=visit(!paused&&returned);
    else if(!paused&&returned)life.windowOpened();
    observed=true;
    station.setEnabled(!autonome&&!settings().localWeather);
    resize(scene?.fallback);
    save();
    connect();
  }
  clock();
}
window.addEventListener('pagehide',()=>visibility(true));
window.addEventListener('pageshow',()=>visibility());
document.addEventListener('visibilitychange',()=>visibility());
visibility();

// Copie publique en lecture seule. Pas de coordonnées du visiteur, de
// commande de l'oiseau ni d'accès à son horloge ou à son générateur.
window.__odilon={get state(){
  if(!ready||failed)return {ready:false,failed};
  const {w,t,phase,task,current,carry,contacts,finished,summary,steps,trip,site,sleeping,absent}=life;
  const body=scene.pose;
  return structuredClone({ready,failed,paused,away,reading:panel.open,t,phase,renderer:scene.crow.renderer,
    description:summary,passage:scene.passage,pigeon:scene.pigeon,intention:trip?.kind??task?.kind??null,automatic:true,
    view,regard:life.attention?.cue?.kind??null,
    action:trip?.kind??(current?.jump?'jump':current?.go?'walk':current?.reach?current.mode:current?.sound??'pose'),
    site,sleeping,absent,waking:!!life.waking,mode:w.mode,
    bird:absent?null:w.bird,head:body?.head??null,feet:body?.feet??null,tip:body?.tip??null,
    eye:body?.eye??null,steps,weather:scene.weather,station:station.status(),light:scene.paris.status,
    direct:scene.foreground?.direct,bounce:scene.foreground?.bounce,
    ambience:audio.room.map(track=>!!track.voice),
    ambienceReady:audio.room.every(track=>!!track.buffer),
    contacts,finished,carry,items:w.items,bond:w.bond,unfinished:w.pending,cache:w.cache,
    settings:settings(),quality:scene.status,reduced:reduced(),storage:memory.persistent,street:scene.street,
    audio:audio.failed?'indisponible':audio.buffer?'prêt':'silencieux'});
}};

try{
  const redraw=()=>{if(ready&&!running())requestAnimationFrame(()=>repaint())};
  const graphics=()=>{
    if(!ready)return;
    resize(true);
    syncControls();
  };
  const [pictures,paris]=await Promise.all([balconyImages(),parisView({redraw,animate:true})]);
  $('button-face').getContext('2d').drawImage(pictures.bits.bouton,0,0,160,160);
  $('regard-face').getContext('2d').drawImage(pictures.bits.bouton,0,0,160,160);
  observed=!away;
  life=visit(observed&&arrival(memory.absent));
  // Lancer les premières couches de la ville pendant la construction du plumage.
  const first=paris.request(f,illumination(life.weather,0),{instant:true});
  scene=new Balcony(canvas,pictures,graphics,paris);
  await first;
  shortcuts(panel,()=>ready&&!failed&&!away,shortcut);
  resize();
  if(!failed){
    ready=true;
    button.disabled=false;
    binoculars.disabled=false;
    revealControls();
    if(!away)save();
    clock();
    // Le premier dessin reconstitue aussi les trajets commencés avant
    // l'ouverture. Garder les neuf secondes de la station pour le réseau.
    connect();
  }
}catch(e){fail(e)}
