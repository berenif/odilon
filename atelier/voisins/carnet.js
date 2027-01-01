import {registre} from "./registre.js";
import {prises,portraits,chroniques,allures,quotidien,seed,since} from './prises.js';
import {quartier} from '../../docs/odilon-quartier.js';
import {paysage} from '../../docs/odilon-echo.js';
import {parisView} from '../../docs/odilon-lumiere.js';
import {cadrage} from '../../docs/odilon-optique.js';
import {illumination,timeOutside} from '../../docs/odilon-paris.js';

const $=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false});
const fond=document.createElement('canvas'),fixe=fond.getContext('2d',{alpha:false});
fond.width=canvas.width;fond.height=canvas.height;
const jour=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'});
const heure=new Intl.DateTimeFormat('fr-FR',{timeStyle:'medium',timeZone:'Europe/Paris'});
const cadre={left:0,right:640,seam:1440},offset=cadrage(cadre).x-1728;
const zooms=[[1686,1260],[1638,1194],[1610,1117],[1706,1186],[1694,1229]];
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let liste=prises,index=0,scene,light,vue,temps=0,precedent,prochain,preparation=false;
let tourne=!preference.matches,large=false,boucle=false;
const vitesses={ordinaire:'1',allures:'.5',quartier:'1'};
const gamme=()=>liste===allures?'allures':liste===quotidien?'quartier':'ordinaire';
const sons=paysage(),audio={enabled:false};
const temoignages=new Map();
let events;
function souvenirs(i){
  if(i==null)return;
  if(!temoignages.has(i)){
    const source=typeof i==='string'?chroniques.find(c=>c.titre===i):prises[i];
    const instant=source.at+source.duree;
    temoignages.set(i,quartier(seed,undefined,since)(instant,timeOutside(instant*1000)).events);
  }
  return temoignages.get(i);
}

function cadrer(){
  // Le recadrage des allures est fixe pendant toute la prise. Le regard
  // peut ainsi suivre le pied qui prend appui sur le même pavé.
  const [x,y,k=2]=large?[1492,1080,1]:scene.cadre??zooms[scene.haut];
  for(const ctx of [g,fixe])ctx.setTransform(k,0,0,k,-(offset+x)*k,-y*k);
  vue.draw(fixe,cadre,light,0,true);
  $('vue').textContent=large?'Voir le détail':'Toute la rue';
}

function dessiner(){
  g.save();g.resetTransform();g.drawImage(fond,0,0);g.restore();
  const rue=vue.street(g,cadre,light,scene.at+temps,false,false,1,seed,undefined,since,events);
  sons.ecouter(audio,rue,tourne&&!document.hidden);
  $('position').value=temps;
  if(gamme()!=='ordinaire'){
    const instant=+$('position').value;
    $('temps').textContent=instant.toFixed(3).replace('.',',')+' s';
    $('reculer').disabled=instant===0;
    $('avancer').disabled=instant===scene.duree;
  }
  $('heure').textContent=heure.format((scene.at+temps)*1000);
}
function bouton(){
  const mot=tourne?'Pause':temps>=scene?.duree?'Rejouer':'Lecture';
  $('jouer').textContent=mot;
  $('jouer').setAttribute('aria-label',mot);
}
function jouer(active){
  if(!active)sons.silence();
  if(active&&temps>=scene?.duree)temps=0;
  tourne=active;precedent=0;bouton();
}
function animer(t){
  if(tourne&&!preparation&&!document.hidden&&(!precedent||t-precedent>=32)){
    const delta=precedent?Math.min(.2,(t-precedent)/1000):0;
    precedent=t;
    temps+=delta*Number($('vitesse').value);
    if(temps>=scene.duree)temps=gamme()!=='ordinaire'&&boucle?temps%scene.duree:scene.duree;
    dessiner();
    if(temps>=scene.duree)jouer(false);
  }
  requestAnimationFrame(animer);
}
function choisir(i){
  index=(i+liste.length)%liste.length;
  $('choisir').value=index;
  prochain=liste[index];
  if(!preparation)charger();
}
async function charger(){
  preparation=true;
  $('attente').hidden=false;
  $('image').setAttribute('aria-busy','true');
  try{
    vue??=await parisView({path:'../../docs/lumiere/'});
    while(prochain){
      scene=prochain;prochain=null;
      sons.silence();
      events=scene.expanded?Object.assign([],{expanded:true}):souvenirs(scene.apres);
      $('date').textContent=jour.format(scene.at*1000);
      $('numero').textContent=String(index+1).padStart(2,'0')+' / '+String(liste.length).padStart(2,'0');
      $('titre').textContent=scene.titre;
      $('texte').textContent=scene.texte;
      temps=0;precedent=0;
      $('position').max=scene.duree;
      light=illumination(timeOutside(scene.at*1000),0);
      await vue.request(cadre,light,{instant:true});
      if(vue.status.error)throw Error(vue.status.error);
      if(!prochain){cadrer();dessiner();bouton()}
    }
    $('attente').hidden=true;
  }catch(error){
    $('attente').textContent='Cette vue n’a pas pu être chargée.';
    tourne=false;
    console.error(error);
  }finally{preparation=false;$('image').setAttribute('aria-busy','false')}
}
function collection(group,i=0){
  vitesses[gamme()]=$('vitesse').value;
  liste=group;
  $('vitesse').value=vitesses[gamme()];
  $('scenes').setAttribute('aria-pressed',group===prises);
  $('habitants').setAttribute('aria-pressed',group===portraits);
  $('chroniques').setAttribute('aria-pressed',group===chroniques);
  $('allures').setAttribute('aria-pressed',group===allures);
  $('quartier').setAttribute('aria-pressed',group===quotidien);
  $('ralenti').hidden=gamme()==='ordinaire';
  $('choisir').replaceChildren(...liste.map((p,i)=>new Option(p.titre,i)));
  choisir(i);
}
function autre(i){
  if(temps>=scene?.duree&&!preference.matches)jouer(true);
  choisir(i);
}
$('jouer').onclick=()=>jouer(!tourne);
$('position').oninput=e=>{
  if(preparation)return;
  temps=+e.target.value;jouer(false);dessiner();
};
$('scenes').onclick=()=>collection(prises);
$('habitants').onclick=()=>collection(portraits);
$('chroniques').onclick=()=>collection(chroniques);
$('allures').onclick=()=>collection(allures);
$('quartier').onclick=()=>collection(quotidien);
function deplacer(pas){
  if(preparation)return;
  temps=Math.min(scene.duree,Math.max(0,+$('position').value+pas/8));
  jouer(false);dessiner();
}
$('reculer').onclick=()=>deplacer(-1);
$('avancer').onclick=()=>deplacer(1);
$('boucle').onclick=()=>{
  boucle=!boucle;
  $('boucle').setAttribute('aria-pressed',String(boucle));
};
$('ecouter').hidden=!globalThis.AudioContext;
$('ecouter').onclick=async()=>{
  try{
    audio.enabled=!audio.enabled;
    if(audio.enabled){
      audio.ctx??=new AudioContext();
      audio.master=audio.ctx.destination;
      await audio.ctx.resume();
      if(!tourne)jouer(true);
    }else sons.silence();
    $('ecouter').setAttribute('aria-pressed',String(audio.enabled));
    $('ecouter').textContent=audio.enabled?'Couper le son':'Écouter';
  }catch{audio.enabled=false;$('ecouter').textContent='Son indisponible'}
};
$('avant').onclick=()=>autre(index-1);
$('apres').onclick=()=>autre(index+1);
$('choisir').onchange=e=>autre(+e.target.value);
$('vue').onclick=()=>{if(!preparation){large=!large;cadrer();dessiner()}};
preference.addEventListener('change',()=>{if(preference.matches)jouer(false)});
document.addEventListener('visibilitychange',()=>{precedent=0;sons.silence()});
window.addEventListener('keydown',e=>{
  if(['SELECT','INPUT','BUTTON'].includes(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Space'){e.preventDefault();jouer(!tourne)}
  if(e.key==='ArrowRight')autre(index+1);
  if(e.key==='ArrowLeft')autre(index-1);
});
function ouvrir(){
  const lien=location.hash.match(/^#(allures|quartier)(?:\/(\d{1,2}))?$/);
  if(!lien)return collection(prises);
  const groupe=lien[1]==='quartier'?quotidien:allures;
  collection(groupe,Math.min(groupe.length,Number(lien[2])||1)-1);
}
window.addEventListener('hashchange',ouvrir);
ouvrir();
requestAnimationFrame(animer);
registre(collection);
