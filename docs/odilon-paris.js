// Une vue immobile. Horloge de Paris, estimation de la météo et mouvements locaux.
import {clamp,clipOpening,clipStreet,mix,smooth} from './odilon-stage.js';
import {fraction,hash,noise} from './odilon-vent.js';
import {bank,shadeAt} from './odilon-eclaircies.js';
import {flock} from './odilon-faune.js';
import {basin,exposure} from './odilon-abri.js';
export {gustAt,hash} from './odilon-vent.js';
export {passage} from './odilon-faune.js';

export {sun} from './odilon-soleil.js';
export {conditions as timeOutside} from './odilon-meteo.js';

// Même occultation pour les reflets du ciel, les ombres et le plumage.
// L'horloge de l'action se fige pendant la pause, donc le nuage aussi.
export function illumination(light,t,displacement){
  const drift=noise(.034*t+1.61)+.5*noise(.073*t+11.15);
  const passage=smooth(.41,1.19,drift);
  const uniform=passage*light.clouds*(1-light.night);
  const cloudsAbove=bank(light,t,uniform,displacement);
  const shade=cloudsAbove?shadeAt(cloudsAbove):uniform;
  const wind=clamp(light.wind+(noise(.38*t+.16)-.5)*.8*(light.gustiness??0),-1,1);
  const sunlit=light.sunlit*(1-.91*shade);
  return {...light,meanWind:light.wind,wind,shade,cloudsAbove,sky:light.sky*(1-.145*shade),sunlit,
    warm:light.warm*(1-.46*shade)};
}

// Les cinq rendus Cycles partagent la même caméra et la même géométrie.
// Mélanger lumière et brume avant le recadrage de la fenêtre.
const exposures=new WeakMap();
// Le grain du calcaire et les petites plages qui retiennent l'eau
// restent au même endroit à chaque visite, même après redimensionnement.
function limestone(){
  const surface=document.createElement('canvas');
  surface.width=1672;surface.height=38;
  const g=surface.getContext('2d'),texture=g.createImageData(1672,38);
  const p=texture.data;
  for(let y=0;y<38;y++)for(let x=0;x<1672;x++){
    const i=1672*y+x;
    const grain=(hash(i)-.5)*.49+(hash(i+1)-.5)*.23+(noise(x/3.3+y*93)-.5)*.26;
    const pit=hash(Math.floor(x*.5)+y*2308)>.974;
    const value=grain>0&&!pit?238:26;
    p[4*i]=value;p[4*i+1]=value-1;p[4*i+2]=value-3;
    p[4*i+3]=255*smooth(4,17,y)*(Math.abs(grain)*.56+(pit?.3:0));
  }
  g.putImageData(texture,0,0);
  return surface;
}

export function photograph(c,f,images,light,trimOnly=false){
  const {unit:u,x0,y0,left,right,seam,w,h}=f;
  let cache=exposures.get(images);
  if(!cache){
    const sheet=document.createElement('canvas');
    sheet.width=1672;sheet.height=941;
    cache={sheet,b:sheet.getContext('2d',{alpha:false}),grit:limestone()};
    exposures.set(images,cache);
  }
  const {sheet,b}=cache;
  if(cache.key!==light.key){
    let weight=0;
    // Réduire la superposition des deux perspectives au moment où les
    // éclairages de la butte prennent le relais de la lumière du jour.
    const transition=light.soleil>0&&light.blue>0;
    const lamps=transition?(light.soleil+light.blue)*smooth(.045,.51,light.blue):light.blue;
    const sunset=transition?light.soleil+light.blue-lamps:light.soleil;
    for(const [name,k] of [['jour',light.day],['soleil',sunset],
      ['aurore',lamps],['nuit',light.night],['pluie',light.wetDay]]){
      if(k<=0)continue;
      weight+=k;
      b.globalAlpha=name==='pluie'?k:k/weight;
      b.drawImage(images[name],0,0,1672,941);
    }
    b.globalAlpha=1;
    cache.key=light.key;
  }
  c.save();
  // Recadrer la ville sans la comprimer sur les écrans très larges.
  // Seul le calcaire au bas de la fenêtre garde une hauteur proportionnelle.
  const sourceHeight=Math.min(904,(seam-y0)/u);
  if(!trimOnly)c.drawImage(sheet,0,0,1672,sourceHeight,x0,y0,1672*u,seam-y0+.5);
  c.drawImage(sheet,0,904,1672,37,x0,seam,1672*u,h-seam+.5);
  c.globalAlpha=.26*light.sky;
  c.drawImage(cache.grit,x0,seam,1672*u,h-seam);
  c.globalAlpha=1;
  // Le montant reste au premier plan quand le recadrage coupe la pièce.
  c.drawImage(sheet,0,0,196,941,left-196*u,y0,196*u,941*u);
  c.drawImage(sheet,1599,0,73,941,right,y0,73*u,941*u);
  // Le contre-jour laisse les boiseries et le lin en retrait.
  c.fillStyle='rgba(12,10,9,.17)';
  c.fillRect(0,0,left,h);
  c.fillRect(right,0,w-right,h);
  clipOpening(c,f);
  if(!trimOnly&&light.rain>.001){
    const fog=c.createLinearGradient(0,0,0,h);
    fog.addColorStop(0,'#1c2a43');fog.addColorStop(.52,'#556775');
    fog.addColorStop(.76,'#17202b');fog.addColorStop(1,'#17232d');
    c.globalAlpha=light.rain*(.16-.09*light.night);
    c.fillStyle=fog;c.fillRect(0,0,w,h);
  }
  if(light.wet>.001){
    // L'humidité assombrit les creux même lorsque le ciel se dégage.
    c.globalAlpha=.23*light.wet;
    c.fillStyle='#18212c';c.fillRect(0,seam,w,h-seam);
    c.fillStyle='#d2dbe4';
    for(let i=0;i<380;i++){
      const x=f.px(197+1396*hash(i+211)),y=mix(seam+3,h,hash(i+643));
      const sky=light.sky*light.wet;
      c.globalAlpha=sky*.29*hash(i+451);
      c.fillRect(x,y,(1+hash(i+844)**3*13)*u,1.19*u);
    }
  }
  c.restore();
}

// Les aspérités du calcaire retiennent un peu de pluie jusqu'au séchage.
function beads(c,f,light,t){
  const u=f.sy;
  c.save();
  const sip=f.floor(basin);
  for(let i=0;i<76;i++){
    const wet=i===0&&light.basinWater!=null?light.basinWater:clamp(1.43*light.wet-hash(i+671));
    if(wet<.04)continue;
    const x=i===0?sip.x:mix(f.left,f.right,hash(i+412));
    const y=i===0?sip.y:mix(f.seam+3*u,f.apron-2*u,hash(i+555));
    const size=u*(i===0?3.4*Math.sqrt(wet):(.7+2.35*hash(i+354))*wet);
    const k=1+.09*light.rain*Math.sin(t*.61+i);
    c.globalAlpha=wet*.29;
    c.fillStyle='#0c131d';
    c.beginPath();c.ellipse(x,y,size*1.6,size*.52,0,0,Math.PI*2);c.fill();
    c.globalAlpha=wet*light.sky*.71*k;
    c.fillStyle='#dae5f1';
    c.beginPath();c.ellipse(x+.27*size,y-.19*size,size*.88,size*.22,-.07,0,Math.PI*2);c.fill();
  }
  c.restore();
}

export function city(c,f,light,t,reduced,airTime=t){
  if(light.wet>.01||light.basinWater>.04)beads(c,f,light,airTime);
  // Odilon suit les oiseaux à l'heure de l'action.
  if(!reduced)return flock(c,f,light,t);
}

export function clouds(c,f,light,t){
  const {w,h}=f;
  const x=w*(.5+.81*Math.sin(.024*t+3.1*light.wind));
  const shade=c.createRadialGradient(x,0,5,x,0,h*.93);
  shade.addColorStop(0,'#46546b24');
  shade.addColorStop(1,'#697c9e00');
  c.save();
  clipOpening(c,f);
  c.globalAlpha=light.clouds*light.sky;
  c.fillStyle=shade;
  c.fillRect(0,0,w,h);
  c.globalAlpha=light.shade*.16;
  c.fillStyle='#222a38';
  c.fillRect(0,0,w,h);
  c.restore();
}

export function showers(c,f,light,t,front,cull=false){
  const {rain=0,wind,sky,night,snow=0}=light;
  const {w,h,sy}=f;
  if(snow<=.004&&rain<.005)return;
  c.save();
  // L'appui masque aussi la pointe des traits et le bas des flocons.
  if(!front)clipStreet(c,f);
  // Recycler hors du champ tout le trait ou tout le flocon, y compris
  // en vent de travers. L'enveloppe ne dépend pas de la rafale en cours.
  const bottom=front?h:f.seam;
  if(snow>.004){
    c.fillStyle='#f6fbff';
    const flakes=Math.ceil(Math.min(1.48,w/h)*(front?28:160)*snow);
    for(let i=0;i<flakes;i++){
      const n=i+(front?1753:906),k=hash(n),z=front?1.12+k*.44:.3+.51*k;
      const a=t*(.117+.206*z)+hash(4*n+3),v=fraction(a);
      const pad=1+1.17*Math.max(.56,sy*z*(1.64+.57));
      const y=mix(-pad,bottom+pad,v);
      const x=(w+2*pad)*fraction(hash(73*n+Math.floor(a))+.23*wind*v+.031*Math.sin(t*.86+9*n))-pad;
      const radius=Math.max(.56,sy*z*(1.64+.57*Math.sin(n+1.85*t)));
      if(cull&&(x+1.17*radius+1<f.left||x-1.17*radius-1>f.right))continue;
      c.globalAlpha=Math.min(1,snow*5)*(.17+.46*k)*(.69+.31*sky);
      c.beginPath();c.ellipse(x,y,radius,radius*1.17,.77,0,Math.PI*2);c.fill();
    }
  }
  if(rain<.005){c.restore();return}
  const n=Math.ceil(Math.min(1.48,w/h)*(front?29:149)*rain);
  const drift=wind*.26;
  const tint=night>.5?'#b5c8de':'#f0f7ff';
  c.strokeStyle=tint;
  c.lineCap='round';
  for(let i=0;i<n;i++){
    const k=i+(front?476:21);
    const r=hash(k);
    const z=front?1+r*.43:.29+.54*r;
    const t0=t*(1.73+.39*z)+hash(k+935);
    const step=Math.floor(t0);
    const v=fraction(t0);
    const len=(16+12*r)*sy*z;
    const pad=1+Math.max(.45,sy*z)/2;
    const side=pad+.26*len,span=w+2*side;
    const y=mix(-len-pad,bottom+pad,v);
    const x=span*fraction(hash(k*91+87*step)+drift*y/span)-side;
    if(cull&&(x+Math.max(0,len*drift)+pad<f.left||x+Math.min(0,len*drift)-pad>f.right))continue;
    c.globalAlpha=(front?.13:.245)*Math.min(1,rain*4)*(.25+.75*sky)*(.44+.51*r);
    c.lineWidth=Math.max(.45,sy*z);
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len*drift,y+len);c.stroke();
  }
  c.restore();
  // Impacts brefs sur la pierre, devant la limite du ciel.
  if(!front&&f.ground){
    c.save();
    c.strokeStyle=tint;
    for(let i=0;i<rain*39;i++){
      const n=t*(.87+.34*hash(i))+hash(i+121),p=fraction(n)*4;
      if(p>1)continue;
      const seed=i*837+Math.floor(n)*37;
      const x=w*hash(seed);
      const y=mix(f.seam+3*sy,f.apron-4*sy,hash(seed+1));
      if(hash(seed+23)>exposure(f.ground({x,y}),light))continue;
      const r=sy*(.83+7.61*p);
      c.globalAlpha=(1-p)*(.39+.32*hash(seed+8))*(.15+.85*sky)*Math.min(1,rain*8);
      c.lineWidth=sy*.95;
      c.beginPath();c.ellipse(x,y,r,Math.max(.24,.23*r),0,0,2*Math.PI);c.stroke();
      if(p>.59)continue;
      c.fillStyle='#d5e0ea';
      c.fillRect(x+4*sy*p,y-7*sy*Math.sin(4*p),sy*1.5,sy*1.7);
    }
    c.restore();
  }
}
