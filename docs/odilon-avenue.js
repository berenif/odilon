import {activity} from './odilon-trafic.js';
import {clamp,mix} from './odilon-stage.js';
import {hash,fraction} from './odilon-vent.js';
import {prise} from './odilon-prise.js';

export const period=72;
export function lights(t){
  const phase=t-period*Math.floor(t/period);
  return {phase,walk:phase>=44&&phase<67,signal:phase<37?'green':phase<40?'amber':'red'};
}

function travel(t,speed){
  return speed*(t<0?0:t<4?t*t/8:t-2);
}

// Toutes les longueurs sont en mètres dans les axes de la maquette.
// Les deux files s'arrêtent en amont des marquages, même pour l'autobus.
export function avenueLife(t,w){
  const {people,cars,slow}=activity(w),signal=lights(t),list=[];
  const base=Math.floor(t/period);
  for(const [lane,u] of prise.lanes.entries()){
    const incoming=lane<2,sign=incoming?1:-1;
    const count=Math.floor(4+9*cars);
    for(let cycle=base-1;cycle<=base+1;cycle++){
      const time=t-cycle*period-lane*.38;
      for(let j=0;j<count;j++){
        const id=cycle*100+lane*20+j,r=hash(id);
        const kind=lane===0&&j===2?'bus':r<.37?'taxi':r<.48?'van':r<.55?'compact':'saloon';
        const gap=j*8+(lane===0&&j>=2?j===2?3:6:0);
        const start=time-j*1.18;
        const distance=travel(start,8*slow)-travel(-time-29+j*.22,8*slow);
        const v=(incoming?prise.cross[1]+4.3:prise.cross[0]-4.3)+sign*(gap-distance);
        if(v< -32||v>112)continue;
        list.push({id,kind,u,v,z:.017,distance,angle:incoming?Math.PI:0,
          stopped:start<=0&&time>=-29+j*.22,vehicle:true});
      }
    }
  }
  for(let i=0;i<5;i++){
    const elapsed=(signal.phase-i*6.4+7+period)%period;
    const distance=elapsed*3.7*slow;
    list.push({id:i,kind:'bike',u:prise.bike,v:-21+distance,z:.01,distance,angle:0,
      gait:fraction(distance/4),stopped:false});
  }
  for(let i=0;i<114;i++){
    if(hash(i+804)>.12+.87*people)continue;
    const side=i%2,dir=i%4<2?1:-1,run=i%13===0;
    const speed=run?2.54:1.13+.47*hash(i+33);
    const v=-28+fraction(hash(i)+dir*speed*t/140)*140;
    const u=mix(...prise.walks[side],.09+.8*((i%4<2?0:1)+hash(i+53))/2);
    list.push({id:i,u,v,z:.15,kind:run?'run':'walk',angle:dir>0?0:Math.PI,
      gait:fraction(t*speed/1.39+i*.37)});
  }
  for(let i=0;i<26;i++){
    if(hash(i+333)>.16+people)continue;
    const east=i%2===0,row=Math.floor(i/2),dir=east?1:-1;
    // Suivre le même piéton de la porte au parc, y compris au changement de feu.
    const phase=signal.phase-44-row*.69;
    const elapsed=east?(phase>19?phase-period:phase):(phase< -24?phase+period:phase);
    const waiting=7+hash(i+27)*16;
    const approach=Math.min(0,elapsed+waiting-4);
    const travelTime=approach+Math.max(0,elapsed);
    const start=7.49+.71*Math.floor(row/3);
    const distance=travelTime*(1.36+hash(i+22)*.08);
    const u=dir*(distance-start);
    if(u< -56||u>14.3)continue;
    const v=prise.cross[0]+.37+row%3*.55+(east?1.99:0);
    const z=.016+.134*clamp((Math.abs(u)-6.91)/.31);
    list.push({id:i+200,kind:'walk',u,v,z,angle:dir*Math.PI/2,
      gait:fraction(distance/1.39),stopped:elapsed<0&&approach===0,crossing:true});
  }
  for(let i=0;i<36;i++){
    if(hash(i+177)>people+.15)continue;
    const dir=i%2?1:-1,run=i%5===0,speed=run?2.7:1.25;
    const bridge=i<11,[cx,cy,span]=prise.bridge;
    const d=fraction(hash(i+82)+dir*t*speed/(bridge?48:150));
    const u=bridge?cx-span+2*d*span:-15.3+hash(i+20)*1.32;
    const v=bridge?cy+dir*.84:-32+150*d;
    const z=bridge?.175+3.1*(1-((u-cx)/span)**2):.155;
    list.push({id:310+i,u,v,z,kind:run?'run':i%4?'walk':'dog',
      angle:bridge?dir*Math.PI/2:dir<0?Math.PI:0,gait:fraction(t*speed/1.39+i*.4)});
  }
  if(people>.35&&w.rain<.35){
    for(let i=0;i<4;i++){
      list.push({id:i+450,u:prise.bench[0],v:prise.bench[1]+(i-1.5)*.64,z:.15,kind:'sit',angle:-Math.PI/2,
        stopped:true,gait:0});
    }
    for(let i=0;i<2;i++)list.push({id:i+470,u:11.5+i*1.09,v:20,z:.15,kind:'chat',
      angle:i?-Math.PI/2:Math.PI/2,gait:fraction(t*.33+i*.36)});
  }
  return {signal,list};
}
