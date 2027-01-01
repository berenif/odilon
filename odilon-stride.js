// Marche et petits bonds sur la pierre. Les pieds suivent deux horloges
// distinctes et restent attachés à leur point d'appui entre les pas.
import {ankleAt,ankleDepth,clamp,ease,mix,rail,smooth} from './odilon-stage.js';
import {pulse} from './odilon-attitude.js';

// Le coussinet décolle avant la griffe médiane. Les doigts se rapprochent
// au passage sous le ventre puis s'ouvrent en allant chercher la pierre.
export function stepArc(path,beat,t,slow){
  const {origin,reach,beats,steps}=path,edge=rail(origin);
  const duration=beats[beat+1]-beats[beat];
  const accent=clamp(1+.47*(1-duration)+.085*Math.sin(beat*2.35+origin.x*11),.83,1.14);
  const length=reach*(beat===0||beat===steps?.79:1);
  const off=.19+.04*(duration-1),peak=.54+.035*(duration-1);
  const swing=smooth(off,.892,t);
  const clearance=(edge?9:slow?12:10.4)*length*accent*(1+.11*(path.care??0));
  const lift=clearance*pulse(t,off,peak,peak,.892);
  const roll=(edge?.24:.49)*length*accent*pulse(t,.081,.321,.342,.745);
  const gather=length*pulse(t,off,.443,.486,.784);
  const reachDown=.037*length*pulse(t,.688,.808,.867,.909);
  const fan=(edge?.16:.235)*length*pulse(t,.596,.747,.779,.891);
  return {swing,lift,pitch:roll+reachDown,curl:.205*gather,gather,fan,
    planted:t<=.081||t>=.909,touch:t<=off||t>=.892};
}

// Corriger aussi la perspective du pied lorsque la trajectoire traverse
// la profondeur de l'appui. Une griffe posée reste au même pixel.
export function placement(side,angle,from,to,root,step){
  const {swing}=step;
  const s=mix(from.s,to.s,swing);
  const offset=ankleAt(angle,side);
  // En marche les appuis passent sous les hanches. Le décalage entre
  // les deux pattes au repos reviendra avec le tout dernier pas.
  const align=side*11*Math.cos(angle)**2;
  const x=mix(from.x+(from.walking?align*from.s:0),to.x+(to.walking?align*to.s:0),swing)+offset*s;
  const floor=mix(from.y,to.y,swing);
  const dy=ankleDepth(angle,side);
  const depth=mix((1-from.edge)*from.s,(1-to.edge)*to.s,swing)*dy;
  return {...step,x:(x-root.x)/root.s-offset,size:s/root.s,floor:floor-depth,
    depth:(root.y-floor+depth)/root.s-(1-root.edge)*dy};
}

// L'appui le plus en avant quitte le sol en premier. L'autre patte
// termine la poussée et se pose un peu après la première.
function hopStep(a,u,side,first,from,to,root,height,extension){
  const lead=side===first;
  const off=lead?.153:.22,land=lead?.76:.823;
  const f=clamp((u-off)/(land-off));
  const lift=(height+5+7*a.effort)*4*f*(1-f)*pulse(f,0,.16,.84,1);
  const gather=pulse(f,0,.31,.48,.86);
  const pitch=(lead?.33:.51)*pulse(u,off-.075,off+.018,off+.054,off+.29)+
    .123*pulse(u,land-.184,land-.04,land,land+.042);
  const step={lift,pitch,curl:.265*gather,gather,extension,swing:ease(f),
    planted:u<=off-.075||u>=land+.042,touch:u<=off||u>=land};
  return placement(side,a.angle,from,to,root,step);
}

// Le repère des pieds reste fixe avant le dernier lâcher et dès le
// premier contact. Le bassin conserve sa vitesse à ces deux instants.
export function balconyHop(a,u,frame,nod){
  const from={...frame.at(a.from),edge:+rail(a.from)};
  const to={...frame.at(a.to),edge:+rail(a.to)};
  const t=clamp((u-.22)/.54),height=22+17*a.effort;
  const s=mix(from.s,to.s,t),x=mix(from.x,to.x,t);
  const floor=mix(from.y,to.y,t),y=floor-s*height*4*t*(1-t);
  const railMix=mix(from.edge,to.edge,ease(t));
  const first=ankleAt(a.angle,1)*a.to.face>ankleAt(a.angle,-1)*a.to.face?1:-1;
  const launch=clamp((u-.1)/.12),brake=clamp((u-.76)/.14);
  const speed=(to.x-from.x)/(.67*Math.cos(a.angle));
  const travel=speed*(.06*launch**2-.13*t+.07*brake*(2-brake))/s;
  const load=pulse(u,0,.119,.119,.22),land=pulse(u,.76,.86,.86,.997);
  const v=clamp((u-.119)/.101),w=clamp((u-.76)/.1);
  const up=(4*height-(to.y-from.y)/from.s)/.54;
  const down=(4*height+(to.y-from.y)/to.s)/.54;
  const pushLift=5*(ease(v)-ease(w))-.101*up*v*v*(1-v)-.1*down*w*(1-w)**2;
  const crouch=(.47+.15*a.effort)*load+(.43+.12*a.effort)*land;
  const extension=pulse(u,0,.1,.888,1);
  const feet=[-1,1].map(side=>hopStep(a,u,side,first,from,to,{x,y,s,edge:railMix},height,extension));
  const spread=pulse(u,.126,.31,.72,.971);
  const reach=pulse(u,.018,.165,.247,.552);
  const lean=(.107+.043*a.effort)*reach-.059*pulse(u,.49,.695,.761,.863)+.059*land;
  const weight=first*(pulse(u,.57,.742,.768,.892)-pulse(u,.024,.141,.161,.308))*.85;
  const grip=from.edge*(1-smooth(.102,.22,u))+to.edge*smooth(.76,.863,u);
  return {x,y,s,floor,turn:a.angle,air:t>0&&t<1,railMix,
    more:{feet,grip,crouch,pushLift,travel,weight,lean,legs:0,
      lift:23*crouch+3*spread,surge:10*reach+6*land,
      nod:(to.y>from.y?.082:.021)*spread+.109*load+.045*land+nod*(1-smooth(0,.35,u)),
      wing:(.12+.15*a.effort)*spread,fan:.18*spread,
      tail:-.12*load+.136*pulse(u,.48,.695,.738,.86)-.12*land,
      bank:-.044*weight+a.to.face*.036*pulse(t,0,.31,.44,.93)}};
}
