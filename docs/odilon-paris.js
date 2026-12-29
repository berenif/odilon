// Saison et temps civil locaux. Vue fixe sur Montmartre, sans GPS ni requête.
import {clamp,ease,mix,smooth} from './odilon-stage.js';

export const hash=n=>{
  const v=Math.sin(n*134.351+1.482)*48103.219;
  return v-Math.floor(v);
};
const fraction=x=>x-Math.floor(x);
const noise=t=>mix(hash(Math.floor(t)),hash(Math.floor(t)+1),ease(fraction(t)));

// Le front d’air progresse le long de la façade. Les objets souples
// échantillonnent ce même signal avec leur propre inertie.
export function gustAt(t,wind=0){
  const slow=noise(.243*t+.64);
  const surge=smooth(.14,.79,noise(t*.355+11.17));
  const swirl=2*noise(.91*t+4.94)-1;
  return clamp(.4*wind+.74*(slow-.48)+(.22+.39*surge)*swirl+
    .13*Math.sin(2.07*t+.8*Math.cos(.58*t))+.074*Math.sin(5.4*t+slow*4),-1,1);
}

export function sun(now){
  const d=new Date(now),m=d.getMonth(),day=d.getDate();
  const season=Math.cos(((m+(day-1)/30.44)-5.67)*2*Math.PI/12);
  const h=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600+d.getMilliseconds()/3600000;
  // Deux crépuscules en heure locale, y compris les très longues journées d'été.
  const dawn=7.21-1.42*season, dusk=19.46+2.01*season;
  const phase=h<dawn-.46||h>=dusk+.75?'nuit':h<12?'matin':h<dusk-1.72?'après-midi':'soir';
  return {d,season,h,dawn,dusk,phase,yearDay:d.getFullYear()*372+m*31+day};
}
// Une brève histoire du front de pluie, en heure civile. L'eau ne
// s'évapore pas à l'arrêt des gouttes, même après fermeture de la page.
const humidity=m=>noise(m/68+.265)*.7+noise(m/31)*.3;
export function timeOutside(now){
  const {h,season,dawn,dusk,phase}=sun(now);
  const high=Math.min(h-dawn,dusk-h);
  const day=smooth(.44,2.38,high);
  const night=1-smooth(-1.04,-.24,high);
  const soleil=smooth(-.32,.48,high)*(1-day);
  const blue=clamp(1-night-soleil-day);
  const minute=now/60000;
  const rain=smooth(.53,.81,humidity(minute)+.06*blue-.045*day);
  let wet=rain;
  for(let i=1;i<=16;i++){
    const m=minute-i*3;
    wet=Math.max(wet,smooth(.53,.81,humidity(m)+.06*blue-.045*day)*Math.exp(-i*(.087+.049*day)));
  }
  const wind=noise(minute/8.2+86)*2-1;
  const clouds=clamp(.17+.51*noise(minute/18)+rain*.45);
  const sky=(1.03*day+.82*soleil+.54*blue+.32*night)*(1-.13*rain);
  const sunlit=(.63*day+soleil+.07*blue)*(1-rain)*(1-.26*clouds);
  const warm=soleil*.81+blue*.12+.09*night;
  const street=.42+.64*day+.53*soleil+.51*blue;
  const wetDay=(day+.43*soleil+.045*blue)*rain;
  const key=[day,soleil,night,wetDay,rain,wet].map(x=>Math.round(x*255)).join('/');
  return {h,dawn,dusk,season,phase,day,night,soleil,blue,sky,sunlit,warm,rain,wet,wetDay,wind,clouds,street,key};
}

// Même occultation pour les reflets du ciel, les ombres et le plumage.
// L'horloge de l'action se fige pendant la pause, donc le nuage aussi.
export function illumination(light,t){
  const drift=noise(.034*t+1.61)+.5*noise(.073*t+11.15);
  const shade=smooth(.21,1.31,drift)*light.clouds*(1-light.night);
  return {...light,shade,sky:light.sky*(1-.12*shade),sunlit:light.sunlit*(1-.72*shade),
    warm:light.warm*(1-.43*shade)};
}

// Tous les instants de vol sont communs au regard de la corneille et au
// ciel. Une volée s'estompe dans la brume avant le passage de la suivante.
export function passage(t){
  const cycle=Math.floor((t+32)/71),sign=cycle%2?1:-1;
  const at=(t+32-71*cycle-36-14*hash(cycle))/(6.5+3*hash(cycle+10));
  // La dérive de la trajectoire concerne aussi le regard d'Odilon.
  const u=clamp(at);
  const along=at+.021*Math.sin(Math.PI*u)**2*Math.sin(5.2*u+cycle*2.39);
  return {at,cycle,sign,x:sign>0?along:1-along,visible:at>0&&at<1.17};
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

export function photograph(c,f,images,light){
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
  c.drawImage(sheet,0,0,1672,sourceHeight,x0,y0,1672*u,seam-y0+.5);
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
  c.beginPath();c.rect(left,0,right-left,h);c.clip();
  if(light.rain>.001){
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

// Au-dessus des cheminées, les voisins suivent la même courbe avec un
// décalage. Leurs écarts et leurs reprises de battue restent individuels.
function flock(c,f,light,t){
  const {cycle,at,x,sign,visible}=passage(t);
  if(!visible||light.night>.7)return;
  const wind=sign*light.wind,wet=light.rain;
  const mist=(1-light.night)*(.98-.44*wet)*smooth(.03,.24,at)*(1-smooth(.94,1.1,at));
  const level=.22+.13*hash(72+cycle)+.026*wet;
  const count=2+Math.floor(hash(107+cycle)*4);
  // Garder les oiseaux en retrait sur les écrans étroits.
  const unit=Math.min(.68*f.sy,.31*f.sy+f.w/3750);
  let gap=0;
  c.save();
  c.fillStyle='#192532';
  for(let i=0;i<count;i++){
    const seed=cycle*17+i,depth=hash(seed+77);
    if(i)gap+=(i%2?.009:.024)+.017*hash(seed+5)+.014*noise(seed*13+t*.37);
    const u=at-gap,course=5.62*u+cycle*1.23;
    const size=unit*(.54+.42*depth+.046*Math.sin(course));
    const rise=(noise(seed*31+t*.42)-.5)*.021;
    const y=level+.032*Math.sin(course)+.051*hash(seed+11)+rise;
    // La phase continue de courir pendant les courts planés. Les
    // rémiges fléchissent après le carpe, surtout pendant la remontée.
    const pulse=t*(22.7+hash(seed)*3.1)+seed*2.4+.46*Math.sin(t*1.8+seed);
    const glide=smooth(.69,.88,noise(seed*23+t*.71)+wind*.061-wet*.071);
    const flap=1-glide;
    const recovery=Math.max(0,Math.cos(pulse))*flap;
    const wrist=5.4*Math.sin(pulse+.19)*flap+1.6;
    const tips=11.8*Math.sin(pulse-.29)*flap+1.65;
    const bank=.13*Math.sin(course)+.16*wind+.22*(noise(seed*11+t*.83)-.5);
    const yaw=.27+.11*Math.cos(course)+.13*(depth-.5);
    c.save();
    c.translate(f.w*(x-sign*gap),f.h*y+size*.7*Math.sin(pulse)*flap);
    c.scale(sign*size,size);
    c.rotate(.106*Math.cos(course)+.027*Math.cos(pulse)*flap);
    // Un seul aplat dans la brume. Parcourir chaque contour dans le
    // même sens pour que les deux ailes restent opaques en se croisant.
    c.globalAlpha=mist*(.42+.2*depth);
    c.beginPath();
    for(const side of [-1,1]){
      const span=side*(15-4*recovery);
      const tx=span*yaw-1.84-2.59*recovery,ty=-tips+span*bank;
      const wx=span*yaw*.45,edge=smooth(1.3,6,Math.abs(ty));
      const wy=mix((ty-.42)*.5,-wrist+span*bank*.45,edge);
      const d=ty<-.42?-1:1;
      c.moveTo(2.65*d,-.42);
      c.quadraticCurveTo(wx+3.46*d,wy*.67,wx+3.08*d,wy);
      c.quadraticCurveTo(mix(wx,tx,.36)+2.96*d,wy*.38+ty*.62,tx+1.82*d,ty-1.25*d*edge);
      c.quadraticCurveTo(tx+.24*d,ty+1.44*d*edge,tx-1.94*d,ty-.98*d*edge);
      c.quadraticCurveTo(mix(wx,tx,.48)-3.36*d,wy*.46+ty*.54,wx-3.21*d,wy);
      c.quadraticCurveTo(-3.41*d,wy*.51,-2.61*d,.15);
      c.closePath();
    }
    // Queue courte et légèrement ouverte, ventre arrondi et bec dans
    // l'axe de la tête. Un seul profil reste lisible même en vol plané.
    c.moveTo(-8.8,.24);
    c.lineTo(-4,-.44);
    c.quadraticCurveTo(-1,-2.36,3.8,-1.47);
    c.quadraticCurveTo(5.73,-2.32,6.83,-.96);
    c.lineTo(9,-.31);
    c.lineTo(6.7,.02);
    c.quadraticCurveTo(2.2,2.95,-3.9,.95);
    c.lineTo(-8.6,2.23+Math.abs(bank));
    c.quadraticCurveTo(-9.28,1.5,-8.8,.24);
    c.closePath();
    c.fill();c.restore();
  }
  c.restore();
}

// Les aspérités du calcaire retiennent un peu de pluie jusqu'au séchage.
function beads(c,f,light,t){
  const u=f.sy;
  c.save();
  for(let i=0;i<76;i++){
    const wet=clamp(1.43*light.wet-hash(i+671));
    if(wet<.04)continue;
    const x=mix(f.left,f.right,hash(i+412));
    const y=mix(f.seam+3*u,f.apron-2*u,hash(i+555));
    const size=u*(.7+2.35*hash(i+354))*wet;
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

export function city(c,f,light,t,reduced){
  const seconds=reduced?0:t;
  if(light.wet>.01)beads(c,f,light,seconds);
  if(!reduced)flock(c,f,light,t);
}

export function clouds(c,f,light,t){
  const {w,h}=f;
  const x=w*(.5+.81*Math.sin(.024*t+3.1*light.wind));
  const shade=c.createRadialGradient(x,0,5,x,0,h*.93);
  shade.addColorStop(0,'#46546b24');
  shade.addColorStop(1,'#697c9e00');
  c.save();
  c.beginPath();c.rect(f.left,0,f.right-f.left,h);c.clip();
  c.globalAlpha=light.clouds*light.sky;
  c.fillStyle=shade;
  c.fillRect(0,0,w,h);
  c.globalAlpha=light.shade*.16;
  c.fillStyle='#222a38';
  c.fillRect(0,0,w,h);
  c.restore();
}

export function showers(c,f,light,t,front){
  const {rain,wind,sky,night}=light;
  if(rain<.005)return;
  const {w,h,sy}=f;
  const n=Math.ceil(Math.min(1.48,w/h)*(front?29:149)*rain);
  const drift=wind*.14-.044;
  c.save();
  c.strokeStyle=night>.5?'#b5c8de':'#f0f7ff';
  c.lineCap='round';
  for(let i=0;i<n;i++){
    const k=i+(front?476:21);
    const r=hash(k);
    const z=front?1+r*.43:.29+.54*r;
    const t0=t*(1.73+.39*z)+hash(k+935);
    const step=Math.floor(t0);
    const v=fraction(t0);
    const y=v*(front?h:f.seam);
    const x=(hash(k*91+87*step)*1.36-.18)*w+drift*y;
    const len=(16+12*r)*sy*z;
    c.globalAlpha=(front?.13:.245)*Math.min(1,rain*4)*(.25+.75*sky)*(.44+.51*r);
    c.lineWidth=Math.max(.45,sy*z);
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len*drift,y+len);c.stroke();
  }
  // Impacts brefs sur la pierre.
  if(!front){
    for(let i=0;i<rain*39;i++){
      const n=t*(.87+.34*hash(i))+hash(i+121),p=fraction(n)*4;
      if(p>1)continue;
      const seed=i*837+Math.floor(n)*37;
      const x=w*hash(seed);
      const y=mix(f.seam+3*sy,f.apron-4*sy,hash(seed+1));
      const r=sy*(.83+7.61*p);
      c.globalAlpha=(1-p)*(.39+.32*hash(seed+8))*(.15+.85*sky)*Math.min(1,rain*8);
      c.lineWidth=sy*.95;
      c.beginPath();c.ellipse(x,y,r,Math.max(.24,.23*r),0,0,2*Math.PI);c.stroke();
      if(p>.59)continue;
      c.fillStyle='#d5e0ea';
      c.fillRect(x+4*sy*p,y-7*sy*Math.sin(4*p),sy*1.5,sy*1.7);
    }
  }
  c.restore();
}
