// Saison et temps civil locaux. Paris est imaginaire, sans GPS ni requête.
import {clamp,ease,mix,smooth} from './odilon-stage.js';

export const hash=n=>{
  const v=Math.sin(n*134.351+1.482)*48103.219;
  return v-Math.floor(v);
};
const fraction=x=>x-Math.floor(x);
const noise=t=>mix(hash(Math.floor(t)),hash(Math.floor(t)+1),ease(fraction(t)));

export function sun(now){
  const d=new Date(now),m=d.getMonth(),day=d.getDate();
  const season=Math.cos(((m+(day-1)/30.44)-5.67)*2*Math.PI/12);
  const h=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600+d.getMilliseconds()/3600000;
  // Deux crépuscules en heure locale, y compris les très longues journées d'été.
  const dawn=7.21-1.42*season, dusk=19.46+2.01*season;
  const phase=h<dawn-.46||h>=dusk+.75?'nuit':h<12?'matin':h<dusk-1.72?'après-midi':'soir';
  return {d,season,h,dawn,dusk,phase,yearDay:d.getFullYear()*372+m*31+day};
}
export function timeOutside(now){
  const {h,season,dawn,dusk,phase}=sun(now);
  const high=Math.min(h-dawn,dusk-h);
  const day=smooth(.44,2.38,high);
  const night=1-smooth(-1.04,-.24,high);
  const soleil=smooth(-.32,.48,high)*(1-day);
  const blue=clamp(1-night-soleil-day);
  const minute=now/60000;
  const wet=noise(minute/68+.265)*.7+noise(minute/31)*.3;
  const rain=smooth(.53,.81,wet+.06*blue-.045*day);
  const wind=noise(minute/8.2+86)*2-1;
  const clouds=clamp(.17+.51*noise(minute/18)+rain*.45);
  const sky=(1.03*day+.91*soleil+.74*blue+.24*night)*(1-.09*rain);
  const sunlit=(.63*day+soleil+.07*blue)*(1-rain)*(1-.26*clouds);
  const warm=soleil*.92+blue*.31+.83*night;
  const street=.42+.64*day+.53*soleil+.51*blue;
  const wetDay=(day+.89*soleil+.26*blue)*rain;
  const key=[day,soleil,night,wetDay,rain].map(x=>Math.round(x*120)).join('/');
  return {h,dawn,dusk,season,phase,day,night,soleil,blue,sky,sunlit,warm,rain,wetDay,wind,clouds,street,key};
}

// Tous les instants de vol sont communs au regard de la corneille et au
// ciel. Une volée s'estompe dans la brume avant le passage de la suivante.
export function passage(t){
  const cycle=Math.floor((t+27)/71),sign=cycle%2?1:-1;
  const at=(t+27-71*cycle-36-14*hash(cycle))/(6.5+3*hash(cycle+10));
  return {at,cycle,sign,x:sign>0?at:1-at,visible:at>0&&at<1.17};
}


export function photograph(c,f,images,light){
  const {sx,sy,x0,y0}=f;
  c.save();
  c.translate(x0,y0);c.scale(sx,sy);
  let weight=0;
  // La dernière exposition, mouillée, ne modifie que le plein jour et
  // une part du crépuscule. La nuit garde la lumière des appartements.
  for(const [name,k] of [['jour',light.day],['soleil',light.soleil],
    ['aurore',light.blue],['nuit',light.night],['pluie',light.wetDay]]){
    if(k<=0)continue;
    weight+=k;
    c.globalAlpha=name==='pluie'?k:k/weight;
    c.drawImage(images[name],0,0,1536,1024);
  }
  // Le ciel se réfléchit sur la pierre mouillée. Au crépuscule
  // conserver l'éclat des fenêtres malgré le passage des nuages.
  c.globalAlpha=light.rain*(light.blue*.21+light.soleil*.083+light.night*.095);
  if(c.globalAlpha>.001){
    const fog=c.createLinearGradient(0,0,0,1024);
    fog.addColorStop(0,'#1c344b');
    fog.addColorStop(.68,'#13253a');
    fog.addColorStop(.93,'#18232b');
    c.fillStyle=fog;
    c.fillRect(0,0,1536,1024);
  }
  c.restore();
}

// Loin derrière la ferronnerie. La volée traverse le ciel au-dessus de
// la ligne des cheminées. Une trajectoire commune, des battues décalées.
function flock(c,f,light,t){
  const {cycle,at,x,sign,visible}=passage(t);
  if(!visible||light.night>.7)return;
  c.save();
  c.translate(f.w*x,f.Y(47+hash(72+cycle)*41+27*Math.sin(5.62*at)));
  c.scale(sign*f.sy,f.sy);
  c.fillStyle='#192532';
  c.globalAlpha=.72*(1-light.night)*(.98-.4*light.rain);
  if('filter' in c)c.filter='blur(.7px)';
  const count=1+Math.floor(hash(107+cycle)*5);
  for(let i=0;i<count;i++){
    const seed=cycle*17+i;
    const size=.41+.55*hash(seed+77);
    const v=t*(24.6+hash(seed)*4.3)+i;
    const fold=clamp(.65+Math.cos(t*2.39+i)*.76);
    const tip=Math.sin(v)*fold;
    const elbow=Math.sin(v+.79)*fold;
    c.save();
    c.translate(-i*(33+hash(seed+5)*17),hash(seed+11)*55+Math.sin(t*1.63+i)*6-tip*1.1);
    c.scale(size,size);
    c.beginPath();
    c.moveTo(-9,2);
    c.lineTo(-2,0);
    c.quadraticCurveTo(-3,-5*elbow-3,-8,-10*tip-1);
    c.quadraticCurveTo(-2,-6*elbow,2,-1);
    c.quadraticCurveTo(6,-2,7,-1);
    c.lineTo(9,.1);
    c.lineTo(4,.3);
    c.quadraticCurveTo(3,-7*elbow,7,-9*tip+1);
    c.quadraticCurveTo(7,-2*elbow,4,1);
    c.lineTo(-9,3);
    c.closePath();
    c.fill();c.restore();
  }
  c.restore();
}

function windows(c,f,t,strength){
  if(strength<.02)return;
  c.save();
  c.translate(f.x0,f.y0);c.scale(f.sx,f.sy);
  c.fillStyle='#0a0d16';
  if('filter' in c)c.filter='blur(3px)';
  // Ombres derrière une fenêtre, deux étages plus bas.
  for(const [x,y,a,b] of [[1032,407,27,39],[1029,550,34,65],[1028,665,35,66],[1201,570,13,44]]){
    const p=fraction((t+17.6*x+12.1*y)/(94.73+(x%41)));
    const s=smooth(.03,.07,p)*(1-smooth(.71,.74,p));
    if(!s)continue;
    c.globalAlpha=s*strength*.62;
    if('filter' in c)c.fillRect(x,y,a,b);
    else{
      const dim=c.createRadialGradient(x+a/2,y+b/2,1,x+a/2,y+b/2,b*.69);
      dim.addColorStop(0,'#0a0d16');
      dim.addColorStop(1,'#0a0d1600');
      c.fillStyle=dim;
      c.fillRect(x,y,a,b);
    }
  }
  // Phares sur la colline, occultés par les immeubles proches.
  c.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){
    const k=fraction(t*(.021+.007*hash(i+8))+hash(9+i));
    const x=616+345*(i%2?k:1-k);
    const y=319+hash(47+i)*19+8*Math.sin(k*3.47);
    c.globalAlpha=strength*.75*Math.sin(k*Math.PI)*smooth(.39,.76,noise(t*1.72+i));
    c.fillStyle=i%2?'#ff8b49':'#ffeba4';
    c.fillRect(x,y,5,4);
  }
  c.restore();
}

// Les reflets des fenêtres s'allongent dans le film d'eau. Les
// aspérités interrompent la lumière en fines stries horizontales.
function reflections(c,f,strength,t){
  if(strength<.045)return;
  c.save();
  c.translate(f.x0,f.y0);c.scale(f.sx,f.sy);
  c.globalCompositeOperation='lighter';
  for(const [x,w] of [[178,61],[247,15],[1043,31],[1197,16],[1234,11]]){
    const a=c.createRadialGradient(0,0,0,0,0,1);
    a.addColorStop(0,'#eb9d53');a.addColorStop(1,'#f2ad5c00');
    c.save();
    c.translate(x,752);c.scale(w,188);
    c.globalAlpha=.16*strength;c.fillStyle=a;c.fillRect(-1,-.078,2,1);
    c.restore();
    c.fillStyle='#ffba71';
    for(let i=0;i<36;i++){
      const m=x*137+i,u=hash(m);
      c.globalAlpha=.29*(1-u)*strength*(.66+.31*Math.cos(t*2.7+7*i));
      c.fillRect(x+w*(hash(m+82)*1.46-.92),741+u*194,w*(.08+.39*hash(m+77)),1.28);
    }
  }
  c.restore();
}

export function city(c,f,light,t,reduced){
  const strength=light.night+.69*light.blue;
  reflections(c,f,strength*light.rain,reduced?0:t);
  if(reduced)return;
  flock(c,f,light,t);
  windows(c,f,t,strength);
}

export function clouds(c,f,light,t){
  const {w,h}=f;
  const x=w*(.5+.89*Math.sin(.046*t+6*light.wind));
  const shade=c.createRadialGradient(x,0,5,x,0,h*.93);
  shade.addColorStop(0,'#46546b18');
  shade.addColorStop(1,'#697c9e00');
  c.save();
  c.globalAlpha=light.clouds*light.sky;
  c.fillStyle=shade;
  c.fillRect(0,0,w,h);
  c.restore();
}

export function showers(c,f,light,t,front){
  const {rain,wind,sky,night}=light;
  if(rain<.045)return;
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
    c.globalAlpha=(front?.13:.245)*Math.min(1,rain*4)*(.82+.18*sky)*(.44+.51*r);
    c.lineWidth=Math.max(.45,sy*z);
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len*drift,y+len);c.stroke();
  }
  // Impacts brefs sur le dessus de la pierre et de la barre.
  if(!front){
    for(let i=0;i<rain*39;i++){
      const n=t*(.87+.34*hash(i))+hash(i+121),p=fraction(n)*4;
      if(p>1)continue;
      const seed=i*837+Math.floor(n)*37;
      const x=w*hash(seed),metal=i%5===1;
      const y=metal?f.barY(x)+sy*3:mix(f.seam+3,f.apron-4,hash(seed+1));
      const r=sy*(.83+7.61*p);
      c.globalAlpha=(1-p)*(.39+.32*hash(seed+8));
      c.lineWidth=sy*.95;
      c.beginPath();c.ellipse(x,y,r,Math.max(.24,.23*r),0,0,2*Math.PI);c.stroke();
      if(p>.59)continue;
      c.fillStyle='#d5e0ea';
      c.fillRect(x+4*sy*p,y-7*sy*Math.sin(4*p),sy*1.5,sy*1.7);
    }
  }
  c.restore();
}
