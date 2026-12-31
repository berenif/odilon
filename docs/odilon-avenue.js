import {activity} from './odilon-trafic.js';
import {clamp,mix} from './odilon-stage.js';
import {hash,fraction} from './odilon-vent.js';

// Bordures dans la projection du décor. La voie tourne légèrement au sud du parc.
const curb=[[363,1287,1294],[406,1230,1312],[467,1148,1313],[520,1055,1309],
  [580,910,1300],[646,701,1280],[740,344,1254],[810,-10,1320],[1040,-1050,1390]];
export function avenue(y,lane){
  let i=1;
  while(i<curb.length-1&&curb[i][0]<y)i++;
  const [a,l,r]=curb[i-1],[b,L,R]=curb[i],u=(y-a)/(b-a);
  return mix(mix(l,L,u),mix(r,R,u),lane);
}
export const period=72;
export function lights(t){
  const phase=t-period*Math.floor(t/period);
  return {phase,walk:phase>=44&&phase<67,signal:phase<37?'green':phase<40?'amber':'red'};
}

// La distance de freinage et celle de départ ont une dérivée nulle à l'arrêt.
function travel(t,speed){
  return speed*(t<0?0:t<4?t*t/8:t-2);
}
export function avenueLife(t,w){
  const {people,cars,slow}=activity(w),signal=lights(t),list=[];
  const base=Math.floor(t/period);
  for(let lane=0;lane<4;lane++){
    const incoming=lane<2,sign=incoming?1:-1;
    const count=Math.floor(4+9*cars);
    for(let cycle=base-1;cycle<=base+1;cycle++){
      const time=t-cycle*period-lane*.38;
      for(let j=0;j<count;j++){
        const id=cycle*100+lane*20+j,r=hash(id);
        const kind=lane===0&&j===2?'bus':r<.37?'taxi':r<.48?'van':r<.55?'compact':'saloon';
        const gap=j*8+(lane===0&&j>=2?j===2?3:6:0);
        const start=time-j*1.18;
        const d=gap+travel(-time-29+j*.22,8*slow)-travel(start,8*slow);
        const depth=sign*d+(incoming?3.7:-13.8);
        if(depth< -14||depth>340)continue;
        const y=347+398/(1+depth/25);
        if(y>1100)continue;
        list.push({id,kind,x:avenue(y,(lane+.5)/4),y,k:(y-347)/8.8,
          angle:incoming?lane===0?-2.4:-2.61:lane===2?.37:.16,stopped:start<=0&&time>=-29+j*.22,vehicle:true});
      }
    }
  }
  for(let i=0;i<5;i++){
    const elapsed=signal.phase-i*6.4;
    if(elapsed<0)continue;
    const d=elapsed*3.7*slow;
    const y=347+398/(1+d/25);
    list.push({id:i,kind:'bike',x:avenue(y,.965),y,k:(y-347)/9,angle:.18,
      gait:fraction(d/4),stopped:false});
  }
  for(let i=0;i<124;i++){
    if(hash(i+804)>.12+.87*people)continue;
    const side=i%2,dir=i%4<2?1:-1,run=i%13===0;
    // La météo ne doit pas multiplier le temps Unix et téléporter les marcheurs.
    const v=run?2.54:1.13+.47*hash(i+33);
    const d=fraction(hash(i)+dir*v*t/134)*134;
    const y=347+406/(1+(d-3)/25),k=(y-347)/8.4;
    const x=avenue(y,side)+(side?1:-1)*k*(.47+hash(i+53)*(side?2.76:1.1));
    list.push({id:i,x,y,k,kind:run?'run':'walk',angle:dir>0?(side?.1:.77):(side?-3:-2.34),
      gait:fraction(t*v/1.39+i*.37)});
  }
  // Deux sens de traversée, avec des files d’attente hors de la chaussée.
  for(let i=0;i<26;i++){
    if(hash(i+333)>.16+people)continue;
    const east=i%2===0;
    const row=Math.floor(i/2);
    const elapsed=signal.phase-44-row*.69;
    const duration=13.5+hash(i+22)*.68;
    const u=clamp(elapsed/duration);
    const y=763+row%3*13+(east?42:0);
    const waiting=7+hash(i+27)*16;
    const approach=Math.min(0,elapsed+waiting-4);
    const exit=Math.max(0,elapsed-duration);
    const x=mix(157-50*Math.floor(row/3),1390+48*Math.floor(row/3),east?u:1-u)
      +(east?1:-1)*96*(approach+exit);
    if(elapsed< -waiting||x< -120||x>1792)continue;
    list.push({id:i+200,kind:'walk',x,y:y+39*x/1400,k:62+hash(i)*9,
      angle:east?1.52:-1.62,gait:fraction((approach+Math.max(0,elapsed))*1.02),stopped:u===0&&approach===0});
  }
  for(let i=0;i<23;i++){
    if(hash(i+177)>people+.15)continue;
    const dir=i%2?1:-1,run=i%5===0;
    const u=fraction(hash(i+82)+dir*t/(run?46:91));
    const bridge=i<7;
    const y=bridge?399-10*Math.sin(Math.PI*u):428+151*u;
    const x=bridge?840+164*u:548-56*Math.cos(u*6.28)+hash(i)*14;
    list.push({id:310+i,x,y,k:bridge?7:7+u*13,kind:run?'run':i%4?'walk':'dog',
      angle:bridge?dir*1.57:Math.atan2(dir*Math.sin(u*6.28),-dir*.55),gait:fraction(t*(run?1.55:.91)+i*.4)});
  }
  if(people>.35&&w.rain<.35){
    for(let i=0;i<4;i++){
      list.push({id:i+450,x:355+i*14,y:466+Math.sin(i)*3,k:12,kind:'sit',angle:2.9,
        stopped:true,gait:0});
    }
    for(let i=0;i<2;i++)list.push({id:i+470,x:1380+i*31,y:614,k:30,kind:'chat',
      angle:i?-1.5:1.5,gait:fraction(t*.33+i*.36)});
  }
  return {signal,list:list.sort((a,b)=>a.y-b.y)};
}
