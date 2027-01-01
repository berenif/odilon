// Les passages et le regard utilisent la même horloge, même quand Odilon
// quitte la fenêtre. Aucune de ces trajectoires ne tire dans sa mémoire.
import {clamp,mix,smooth} from './odilon-stage.js';
import {gustAt,hash,noise} from './odilon-vent.js';
import {drawProfile,profileRadius} from './odilon-profils.js';

const {PI,sin,cos,abs}=Math;
const pulse=(u,a,b,c,d)=>smooth(a,b,u)*(1-smooth(c,d,u));
const daylight={calendar:201,h:12,dawn:8,dusk:18,rain:0,wind:0};
export const flockPeriod=71;
export const flockCenter=cycle=>cycle===0?17.879:17.2+6*hash(cycle);

// Le regard reçoit le bulletin, le dessin reçoit aussi le courant d'air
// de la fenêtre. Garder le même vent en altitude pour les deux calculs.
const aloft=light=>light.meanWind??light.wind;

// Le premier pigeon passe au centre au même instant que dans la prise
// d'origine. Les autres visites occupent les intervalles entre volées.
function schedule(t,light,portrait){
  const {h,dawn,dusk,rain,calendar}=light,wind=aloft(light);
  const cycle=Math.floor(t/flockPeriod),s=t-flockPeriod*cycle,sign=cycle%2?1:-1;
  const day=smooth(-.16,.08,Math.min(h-dawn,dusk-h));
  const summer=calendar>=421&&calendar<=831;
  const width=1-.39*portrait;
  const dry=1-smooth(.22,.82,rain);
  if((s<11||s>29)&&h>dusk+.16&&calendar>=401&&calendar<=1031){
    const later=s>29;
    const start=later?34+19*hash(603+cycle):2.7+1.1*hash(108+cycle);
    const alpha=dry*pulse(h-dusk,.16,.34,1.65,2.4);
    return {kind:'pipistrelle',cycle,sign:later?-sign:sign,alpha,
      at:(s-start)/((3.1+.68*hash(cycle+543))*width),count:1};
  }
  if(summer&&(s<11||s>48&&hash(cycle+43)>.48)){
    const late=s>48,start=late?51+9*hash(cycle+51):2.36+1.5*hash(cycle+4);
    return {kind:'martinet',cycle,sign:late?sign:-sign,alpha:day*dry,
      at:(s-start)/((2.44+.48*hash(cycle+26))*width),count:late?1:2};
  }
  // Le faucon remonte le vent. Le passage s'efface par temps calme
  // avant que le signe du vent, et donc le sens du vol, puisse changer.
  if(abs(wind)>.06&&(summer?s>=29&&s<=48:s<11)&&(cycle===0||hash(cycle+16)>.61)){
    const start=summer?34.4+1.9*hash(cycle+4):1.6+hash(cycle+5);
    return {kind:'crecerelle',cycle,sign:wind>0?-1:1,alpha:day*dry*smooth(.06,.24,abs(wind)),
      at:(s-start)/8,count:1};
  }
  const center=flockCenter(cycle);
  return {kind:'pigeon',cycle,sign,alpha:day*(1-.64*rain),
    at:.5+(s-center)/((2.68+.54*hash(cycle+10))*width),count:2+Math.floor(hash(107+cycle)*4)};
}

// x et y sont en fractions du cadre, la phase en tours. Les courbes
// restent continues aux transitions, y compris derrière les montants.
function trajectory(event,t,light,aspect,i){
  const {kind,at,cycle,sign}=event;
  const seed=cycle*17+i,mean=aloft(light),wind=mean*sign,gust=gustAt(t-.12*i,mean,light.turbulence)*sign;
  const n=hash(seed+77),a=cycle*2.39;
  let x,y,slope,bank,yaw,flap,phase,size,hover=0;
  if(kind==='pigeon'){
    const gap=i*(.057+.008*hash(cycle+185))+.013*i*(noise(t*.46+seed)-.5);
    const u=at-gap,p=5.62*u+a;
    x=u+.013*sin(2*PI*(u-.5))+.008*wind*sin(2*PI*u);
    y=.19+.09*hash(cycle+72)+.033*sin(p)+.047*(i%2)+.016*n+.015*light.rain+
      .017*(noise(t*.62+seed*3)-.5);
    slope=.18*cos(p);
    bank=.33*sin(p+.41)+.17*gust+.16*(n-.5);
    yaw=.38+.21*cos(p)+.08*(n-.5);
    phase=t*(6.37+.49*hash(seed))+seed*.38+.077*sin(2.9*t+seed);
    flap=1-.92*pulse(u,.59,.65,.71,.77)*smooth(.28,.65,n+.24*wind-.25*light.rain);
    size=16.5+7*n+1.2*sin(p);
  }else if(kind==='martinet'){
    // Deux chasseurs abordent la même courbe en décalage. Le second
    // coupe le virage et ressort plus haut que le premier.
    const u=at-.19*i,p=6.9*u+a;
    x=u+.028*sin(p);
    y=.215+.083*sin(p-.81)+.059*i*cos(3.9*u)+.009*gust;
    slope=.57*cos(p-.81)-.23*i*sin(3.9*u);
    bank=.95*sin(p-.33)+.12*gust;
    yaw=.38+.36*cos(p+.26);
    phase=t*(7.73+.36*n)+seed*.41+.064*sin(4*t+seed);
    flap=1-pulse(u,.17+.08*i,.24+.08*i,.66+.08*i+.04*wind,.73+.08*i+.04*wind);
    size=16.6-2.6*i+1.5*sin(p);
  }else if(kind==='crecerelle'){
    const stop=.335+.037*hash(cycle+37);
    const brake=1-clamp(at/.32),leave=clamp((at-.675)/.325);
    hover=pulse(at,.19,.32,.675,.75);
    x=stop-(stop+.08)*brake**2+(1.108-stop)*leave**1.65;
    y=.295+.044*sin(a)-.085*brake**2+.114*leave**2;
    slope=.18*brake+.17*leave;
    bank=.48*brake-.65*sin(leave*PI)+.17*gust;
    yaw=.45+.21*hover+.22*leave;
    phase=t*(5.83+.39*n)+.068*sin(t*3.47);
    flap=mix(.15,1,pulse(at,.14,.275,.7,.76))*
      (1-pulse(at,.456,.483,.55,.579)*smooth(.24,.62,-wind));
    size=30.5+2*n-5*leave;
  }else{
    // Passage bas de la pipistrelle. Le virage resserré se voit surtout
    // de profil au début, puis de dessous quand elle repart en oblique.
    const u=at,p=2*PI*u+a;
    const turn=(u-.56)*13,arc=Math.exp(-turn*turn);
    x=u+.06*sin(p*1.6)-.115*arc;
    y=.357-.074*sin(1.63*p)+.051*sin(2.84*p+.9)-.088*arc;
    const dx=1+.6*cos(1.6*p)+2.99*turn*arc;
    slope=(-.758*cos(1.63*p)+.91*cos(2.84*p+.9)+2.29*turn*arc)/Math.max(.83,dx);
    yaw=Math.atan2(.45+.27*arc,dx);
    bank=.73*sin(2.1*p)+.58*arc+.13*gust;
    phase=t*(11.41+.57*n)+.14*sin(6.7*t)+.21*arc;
    flap=1-.31*arc;
    size=11.2+2.2*sin(p-.48)+2*arc;
  }
  const pitch=Math.atan(slope/aspect)-.39*hover;
  return {...event,x:sign>0?x:1-x,y,pitch,bank,yaw,phase,flap,size,hover,gust};
}

export function passage(t,light=daylight,f){
  const event=schedule(t,light,f?.portrait??0);
  const {alpha,at}=event;
  if(alpha<.005||at<-.15||at>1.55)return {...event,visible:false};
  const lead=trajectory(event,t,light,f?f.w/f.h:16/9,0);
  const inside=f?lead.x*f.w>f.left&&lead.x*f.w<f.right:lead.x>0&&lead.x<1;
  return {...lead,visible:inside&&alpha>.12};
}

export function flock(c,f,light,t){
  const lead=passage(t,light,f);
  if(lead.x==null)return;
  const unit=Math.min(f.sy,.47*f.sy+f.w/2650);
  for(let i=lead.count-1;i>=0;i--){
    const p=i?trajectory(lead,t,light,f.w/f.h,i):lead;
    const x=p.x*f.w,size=p.size*unit;
    if(x+profileRadius*size<f.left||x-profileRadius*size>f.right)continue;
    drawProfile(c,p,x,p.y*f.h,size);
  }
  if(lead.visible)return lead.kind;
}
