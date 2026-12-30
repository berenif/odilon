import {prises,portraits,seed,since} from './prises.js';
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
const zooms=[[1686,1260],[1638,1194],[1610,1117]];
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let liste=prises,index=0,scene,light,vue,temps=0,precedent,prochain,preparation=false;
let tourne=!preference.matches,large=false;

function cadrer(){
  const [x,y]=large?[1492,1080]:zooms[scene.haut],k=large?1:2;
  for(const ctx of [g,fixe])ctx.setTransform(k,0,0,k,-(offset+x)*k,-y*k);
  vue.draw(fixe,cadre,light,0,true);
  $('vue').textContent=large?'Voir le détail':'Toute la rue';
}

function dessiner(){
  g.save();g.resetTransform();g.drawImage(fond,0,0);g.restore();
  vue.street(g,cadre,light,scene.at+temps,false,false,1,seed,undefined,since);
  $('position').value=temps;
  $('heure').textContent=heure.format((scene.at+temps)*1000);
}
function bouton(){
  const mot=tourne?'Pause':temps>=scene?.duree?'Rejouer':'Lecture';
  $('jouer').textContent=mot;
  $('jouer').setAttribute('aria-label',mot);
}
function jouer(active){
  if(active&&temps>=scene?.duree)temps=0;
  tourne=active;precedent=0;bouton();
}
function animer(t){
  if(tourne&&!preparation&&!document.hidden&&(!precedent||t-precedent>=32)){
    const delta=precedent?Math.min(.2,(t-precedent)/1000):0;
    precedent=t;
    temps=Math.min(scene.duree,temps+delta*Number($('vitesse').value));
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
function collection(group){
  liste=group;
  $('scenes').setAttribute('aria-pressed',group===prises);
  $('habitants').setAttribute('aria-pressed',group===portraits);
  $('choisir').replaceChildren(...liste.map((p,i)=>new Option(p.titre,i)));
  choisir(0);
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
$('avant').onclick=()=>autre(index-1);
$('apres').onclick=()=>autre(index+1);
$('choisir').onchange=e=>autre(+e.target.value);
$('vue').onclick=()=>{if(!preparation){large=!large;cadrer();dessiner()}};
preference.addEventListener('change',()=>{if(preference.matches)jouer(false)});
document.addEventListener('visibilitychange',()=>{precedent=0});
window.addEventListener('keydown',e=>{
  if(['SELECT','INPUT','BUTTON'].includes(e.target.tagName)||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Space'){e.preventDefault();jouer(!tourne)}
  if(e.key==='ArrowRight')autre(index+1);
  if(e.key==='ArrowLeft')autre(index-1);
});
collection(prises);
requestAnimationFrame(animer);
