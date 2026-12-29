// Le ciel lointain est vu au téléobjectif, au-delà de la ligne des toits.
// Deux couches d'humidité se déplacent à des vitesses différentes.
import {clamp,mix,smooth,ease} from './odilon-stage.js';
import {hash,gustAt} from './odilon-paris.js';

const {sin,cos,floor}=Math;
const wrap=(v,m)=>(v%m+m)%m;
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;return c;
}

// Bruit périodique horizontal. Le cisaillement croît avec l'altitude.
// La dérivée verticale de la densité éclaire le bord des nuages.
function cirrus(){
  const w=768,h=300;
  const field=new Float32Array(w*h),random=new Float32Array(512*512);
  for(let i=0;i<random.length;i++)random[i]=hash(i+2379)*2-1;
  function sample(x,y,m){
    const x0=floor(x),y0=floor(y);
    const v=ease(x-x0),u=ease(y-y0);
    const i=x0&(m-1),j=(x0+1)&(m-1),a=(y0&511)*512,b=((y0+1)&511)*512;
    return mix(mix(random[a+i],random[a+j],v),mix(random[b+i],random[b+j],v),u);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let u=x/w,v=y/w;
    const dx=sample(u*8,v*11,8),dy=sample(u*4,v*9+4,4);
    u+=.043*dx+.26*v;v+=.032*dy-.016*dx;
    let a=.61,d=0;
    for(let i=0,m=4;i<7;i++,m*=2){
      d+=a*sample(u*m+12.9*i,v*m*2.35+33.71*i,m);
      a*=.569;
    }
    field[y*w+x]=d;
  }
  function layer(color,glow){
    const c=canvas(w,h),g=c.getContext('2d'),im=g.createImageData(w,h);
    const p=im.data;
    for(let i=0;i<w*h;i++){
      const n=field[i],shade=n-field[i<6*w?i:i-6*w];
      const l=glow?clamp(.17+.85*n+.43*shade):smooth(-.2,.65,-n);
      p[4*i]=color[0];p[4*i+1]=color[1];p[4*i+2]=color[2];
      p[4*i+3]=255*l;
    }
    g.putImageData(im,0,0);return c;
  }
  return [layer([235,227,220],true),layer([24,37,59],false)];
}

// Le clocher, le lanterneau, le réservoir et les toits ne bougent pas.
// Le masque est adouci à la même échelle que la diffusion des optiques.
function horizon(){
  const c=canvas(836,364),g=c.getContext('2d');
  g.scale(.5,.5);
  const city=new Path2D('M0 0 H1672 V684 L1536 643 L1448 623 L1442 577 L1360 566 L1308 623 L1279 609 L1247 578 L1206 568 L1171 605 L1125 553 L1090 518 L1024 520 L1004 461 L1000 433 L981 398 L970 360 L958 398 L938 440 L931 440 L927 353 L914 340 Q908 303 879 278 L876 232 L864 181 L851 229 L847 279 Q820 302 809 328 L796 299 L779 253 L769 208 L752 251 L739 295 L726 343 L720 477 L701 522 L630 518 L588 507 L560 459 L534 498 L534 515 L319 515 L309 456 L280 429 L274 388 L266 429 L235 454 L233 524 L0 529 Z');
  if('filter' in g)g.filter='blur(3px)';
  g.fillStyle='white';g.fill(city);
  return c;
}

function avion(g,t,light){
  const n=light.night+.57*light.blue;
  if(n<.12||light.rain>.6)return;
  // Feux d'un appareil éloigné. Un intervalle sans passage sépare les vols.
  const cycle=floor((t+4)/127),secs=t+4-127*cycle,duration=31+18*hash(cycle+502);
  const r=secs/duration;
  if(r>1)return;
  const x=mix(125,1615,cycle%2?1-r:r);
  const y=114+102*hash(cycle+202)+r*(cycle%2?-49:79);
  const p=wrap(secs*1.06,1);
  const pulse=Math.exp(-((p-.35)**2)/.0019)+.56*Math.exp(-((p-.49)**2)/.0013);
  const k=n*(1-light.rain)*(.56+.36*hash(93+cycle))*smooth(0,.1,r)*(1-smooth(.86,1,r));
  g.save();g.translate(x,y);
  g.globalAlpha=k*(.63+.36*pulse);
  const spot=g.createRadialGradient(0,0,0,0,0,4.4+pulse*3.3);
  spot.addColorStop(0,'#ffefe3');spot.addColorStop(.24,'#edc0a376');spot.addColorStop(1,'#e1c2a000');
  g.fillStyle=spot;g.fillRect(-8,-8,16,16);
  g.restore();
}

// Les panaches montent depuis des souches distinctes dans chaque vue.
// Les bouffées se dilatent, se refroidissent puis se défont dans l'air.
function steamMap(){
  const c=canvas(96,96),g=c.getContext('2d'),im=g.createImageData(96,96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const u=(x-48)/48,v=(y-48)/48;
    const d=Math.hypot(u,v);
    const a=clamp(1-d)*clamp(1-d)*(.68+.19*sin(9*u+3*sin(6*v))+.12*cos(15*v-3*u));
    im.data.set([225,228,231,255*a],(x+y*96)*4);
  }
  g.putImageData(im,0,0);
  return c;
}
const plumes=[
  [1153,759,1,1],[418,796,.82,1],[828,663,.62,1],[1447,838,.85,1],
  [442,763,1.12,0],[1049,792,.91,0],[845,698,.71,0],[1360,755,.46,0]
];
function vapeur(c,smoke,t,l){
  const twilight=l.soleil>0&&l.blue>0?(l.soleil+l.blue)*smooth(.045,.51,l.blue):l.blue;
  const late=l.night+twilight;
  const climate=.95-.29*l.season;
  for(let i=0;i<plumes.length;i++){
    const [x,y,z,evening]=plumes[i];
    const power=(evening?late:1-late)*climate*(1-.38*l.rain);
    if(power<.04)continue;
    const sec=t*(.84+.26*hash(i+6))+137*i;
    const base=sec*5;
    const drift=l.wind*.78+.32;
    const air=gustAt(t-2.1*i,l.wind);
    for(let j=0;j<28;j++){
      const k=floor(base)-j;
      const age=(base-k)/5;
      const birth=sec-age;
      const density=smooth(-.04,.28,age)*(1-smooth(.76,5.48,age))*(.63+.32*sin(birth*1.28+.17*i)+.19*sin(3.2*birth));
      if(density<.016)continue;
      const r=z*(6+9.7*age+1.6*age*hash(k));
      const dx=z*age*(6.4*drift*age+4.15*air+3.31*sin(1.6*birth+age)+2.35*(hash(k*3)-.5));
      const dy=-z*age*(17.8+1.2*sin(birth*2.2+1.41*age)+2.19*hash(k+37));
      c.globalAlpha=clamp(power*density*(evening?.17:.31)/(1+.44*age));
      c.drawImage(smoke,x+dx-r,y+dy-r*1.15,r*2,r*2);
    }
  }
}

export function atmosphere(){
  const sky=canvas(836,364),g=sky.getContext('2d'),mask=horizon();
  const mist=steamMap(),[bright,dark]=cirrus();
  let stamp=NaN;
  function layer(img,x,y,w,h,opacity){
    g.globalAlpha=opacity;
    const offset=-wrap(x,w);
    g.drawImage(img,offset,y,w,h);
    if(w+offset<1672)g.drawImage(img,offset+w,y,w,h);
  }
  return (ctx,f,l,time,reduced)=>{
    const t=reduced?0:time,frame=floor(t*30);
    if(stamp!==frame||stamp===0){
      stamp=frame;
      g.save();g.clearRect(0,0,836,364);g.scale(.5,.5);
      const n=l.night+.74*l.blue;
      const intensity=.67+.64*l.clouds;
      if(!reduced)avion(g,t,l);
      layer(bright,412-15.6*t-28*l.wind,-155+57*sin(t*.022),2664,994,(.262-.156*n)*intensity);
      layer(dark,223-16.5*t-28*l.wind,-149+64*sin(t*.022),2650,984,(.145-.061*n)*intensity);
      layer(bright,1168-31.3*t-62*l.wind,-76-38*sin(.026*t+.3),1850,823,(.19-.105*n)*intensity);
      g.globalCompositeOperation='destination-in';g.globalAlpha=1;
      g.drawImage(mask,0,0,1672,728);
      g.restore();
    }
    ctx.save();ctx.translate(f.x0,f.y0);ctx.scale(f.unit,f.unit);
    ctx.drawImage(sky,0,0,1672,728);
    if(!reduced)vapeur(ctx,mist,t,l);
    ctx.restore();
  };
}
