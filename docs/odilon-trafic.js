// Les secondes de l'animation commandent le mouvement. L'heure civile de Paris
// règle la fréquentation, indépendamment des visites et du hasard d'Odilon.
import {mix,smooth} from './odilon-stage.js';
import {hash} from './odilon-vent.js';
import {umbrellaNeed} from './shared/npc/umbrella.js';
import {section,signals} from './odilon-voie.js';
import {allure,virage,transversale,traverser} from './odilon-conduite.js';

const period=72,step=.125;
const repeat=(t,n)=>t-n*Math.floor(t/n);
export const phaseAt=(t,signal)=>repeat(t-signal.offset,period);
export const signalAt=(t,s)=>phaseAt(t,s)<36?'vert':phaseAt(t,s)<39?'orange':'rouge';
export const lengths={car:3.86,compact:3.11,estate:4.54,taxi:4.44,saloon:4.58,van:5.03,bike:1.75,scooter:1.93,kick:1.2};
export const pedalage=({distance,id})=>distance/4.7+hash(id);

export function activity({h,sunrise,rain,snow}){
  const day=new Date(sunrise).getUTCDay(),weekend=day===6||day===0;
  const pulse=(a,b,c,d)=>smooth(a,b,h)*(1-smooth(c,d,h));
  const rush=weekend?.21*pulse(10,12,17,20):.29*(pulse(6,8,9,11)+pulse(15,17,19,21));
  const open=pulse(weekend?7:5,weekend?10:8,20,23.95);
  return {cars:.15+.54*open+rush,people:(.087+.68*open+rush)*(.99-.31*rain-.26*snow),
    slow:1-.137*rain-.22*snow};
}

export function vehicle(id,flow){
  const n=hash(id+73);
  if(n<.105*flow.slow)return 'bike';
  if(n<.24)return 'scooter';
  if(n<.37)return 'van';
  if(n<.51)return 'taxi';
  if(n<.642)return 'estate';
  if(n<.756)return 'saloon';
  return n<.843?'compact':'car';
}

// Une file vers Lorette, avec stationnement discontinu le long du côté pair.
// Les rétrécissements, avaloirs et débouchés restent libres.
export const parked=[
  [295,'estate',4],[301,'compact',6],[316,'saloon',1],[324,'car',8],[337,'van',0],
  [395,'compact',9],[402,'estate',4],[417,'scooter',6],[424,'saloon',7],[439,'car',6],
  [478,'car',1],[486,'van',3],[506,'compact',10],[514,'estate',5],[534,'scooter',1]
].map(([v,type,colour],i)=>{
  const {east,z}=section(v),id=2801+71*i;
  return {u:east-(type==='scooter'?.65:1.04)-.085*hash(id),v,z,id,type,colour,parked:true,
    angle:Math.atan((section(v+1).east-section(v-1).east)*.5)+(hash(id+5)-.5)*.064,
    distance:0,speed:0,brake:0};
});

export function lane(v){
  return 9.18+.41*smooth(355,433,v)+.604*smooth(449,484,v)+1.826*smooth(526,554,v);
}
const decalage=(type,id)=>.16*(hash(id+22)-.5)+(type==='bike'?.41:0);
export function passing(car,dt){
  const {type,id,speed,brake}=car;
  const distance=car.v+dt*(speed+.5*dt*(car.effort??0));
  const lateral=car.finalOffset??decalage(type,id);
  let u,v,angle;
  if(distance<554){
    v=distance;
    u=lane(v)+lateral;
    angle=Math.atan((lane(v+1)-lane(v-1))*.5);
  }else{
    const turn=virage(distance-554,lateral);
    u=lane(554)+lateral+turn.x;
    v=554+turn.y;angle=turn.angle;
  }
  return {u,v,z:section(v).z,type,id,angle,distance,speed:speed+dt*(car.effort??0),brake};
}

// Intégration à pas fixe, de la tête à la queue de la file. Les feux orange
// ne font pas reculer une voiture qui a déjà engagé son freinage trop tard.
function advance(queue,t,flow){
  while(queue.length&&queue[0].v>575)queue.shift();
  const slot=Math.floor(t/4),id=slot*91+317;
  if(t===4*slot&&hash(id)<.59*flow.cars&&(!queue.length||queue.at(-1).v>254)){
    const type=vehicle(id,flow);
    const cruise=type==='bike'?4.4+1.24*hash(id+18):6.44+1.85*hash(id+18);
    queue.push({type,id,v:238,speed:cruise*flow.slow,cruise,brake:0,half:lengths[type]*.5,
      accel:type==='bike'?1.16:1.75+.48*hash(id+12),decel:2.33+.52*hash(id+17),
      finalOffset:decalage(type,id),reaction:.3+.47*hash(id+11)});
  }
  let lead;
  for(const car of queue){
    const {v,speed,half}=car,front=v+half;
    const braking=2.65*flow.slow;
    let target=car.cruise*flow.slow,limit=Infinity,stop=Infinity;
    for(const s of signals){
      const gap=s.line-front;
      if(gap<0||gap>48||car.committed===s)continue;
      const state=signalAt(t,s);
      if(state==='vert')continue;
      if(state==='orange'&&phaseAt(t,s)<36+step&&gap<speed*speed/(2*braking)+speed*.39){
        car.committed=s;
        continue;
      }
      limit=Math.min(limit,gap);
      stop=Math.min(stop,gap);
    }
    if(lead){
      const gap=Math.max(0,lead.v-lead.half-front-1.52);
      limit=Math.min(limit,gap);
      target=Math.min(target,Math.sqrt(lead.speed**2+2*braking*gap),gap*.83+.24*lead.speed);
    }
    let next=allure(car,step,flow.slow,target,stop);
    if(next<.025&&speed<.04){car.untilGo=t+car.reaction;next=0;}
    if(speed===0&&t<car.untilGo)next=0;
    car.speed=Math.min(next,Math.max(0,2*limit/step-speed));
    car.effort=(car.speed-speed)/step;
    car.brake=mix(car.brake,car.effort<-.4||car.speed<.05?1:0,.68);
    car.v+=Math.min(limit,step*(speed+car.speed)/2);
    lead=car;
  }
}

// Les transversales ne s'engagent qu'après l'évacuation du carrefour.
// Les façades proches masquent l'entrée et la fin de chaque traversée.
function lateral(list,t,flow,s){
  const local=t-s.offset,n=Math.floor(local/period),phase=repeat(local,period);
  if(phase<40)return;
  let libre=0;
  for(let i=0;i<5;i++){
    const id=n*227+s.offset*83+i*67+486;
    if(hash(id)>.95*flow.cars)continue;
    const prevu=42.6+5.36*i+.88*hash(id+11),depart=Math.max(prevu,libre);
    if(phase<depart)break;
    const dir=s.offset||i%2===0?1:-1,type=vehicle(id,flow);
    const trajet=transversale(type,hash(id+47),flow.slow,depart-prevu>.25);
    libre=depart+trajet.libre;
    if(phase>libre||libre>71.75)continue;
    const pose=traverser({...trajet,id,type,dir},phase-depart);
    if(pose.u<1||pose.u>22)continue;
    const v=s.side+.22*hash(id+3);
    list.push({type,id,...pose,v,z:section(v).z,angle:dir*Math.PI*.5,brake:0});
  }
}

function pavement(v){
  // La bouche de la transversale à 455 m coupe la bordure en biais.
  const curb=section(v).east;
  return Math.max(curb+.66,13.58+.32*smooth(360,440,v)+.74*smooth(450,485,v));
}
function walker(list,id,u,v,angle,distance,moving,alpha,weather){
  if(alpha<=0)return;
  const {rain,wind}=weather;
  const umbrella=umbrellaNeed(rain,hash(id+25),weather.speed)*(1-.15*Math.abs(wind));
  const crossing=(a,b)=>smooth(a-.4,a+.26,v)*(1-smooth(b-.26,b+.4,v));
  const curb=.14*(1-crossing(361,385)-crossing(455,470)-crossing(551,566));
  list.push({type:'walk',id,u,v,z:section(v).z+curb*smooth(-.13,.37,u-section(v).east),
    angle,distance,speed:moving,alpha,umbrella});
}

// Marche continue dans les deux sens, avec des départs décalés et une attente
// au coin. La foulée est fonction de la distance, elle s'arrête avec les pieds.
function sidewalk(list,t,flow,weather){
  const first=signals[0],leaders={};
  for(let i=Math.floor(t/10)-31;i<=Math.floor(t/10);i++){
    const id=i*133+4021;
    if(flow.people<=hash(id))continue;
    const sign=hash(id+2)<.49?1:-1,from=sign===1?260:555;
    const start=i*10+hash(id+3)*5.5,speed=1.18+hash(id+4)*.52;
    const paired=hash(id+29)<.154;
    // Une file de chaque côté du trottoir. Un passant rapide ralentit
    // derrière celui qui le précède, y compris au moment de traverser.
    const lead=leaders[sign],gap=1.22+.56*hash(id+8)+(lead?.paired?1.29:0);
    const stop=(sign===1?359:375)-from;
    const arrival=Math.max(start+stop*sign/speed,lead?lead.go+gap/speed:-Infinity);
    const phase=phaseAt(arrival,first);
    const go=arrival+(phase>25?period-phase+.46:0);
    let distance=(t-start)*speed,moving=speed;
    const limit=stop*sign+Math.max(0,t-go)*speed;
    if(distance>limit){
      distance=limit;
      if(t<go)moving=0;
    }
    if(lead&&distance>lead.distance-gap){
      distance=lead.distance-gap;
      moving=lead.moving;
    }
    leaders[sign]={distance,moving,go,paired};
    const v=from+sign*distance;
    if(v<277||v>555)continue;
    const u=pavement(v)+(sign>0?0:.675)+.12*hash(id+7)+.043*Math.sin(.51*v+id);
    const end=smooth(551.2,555,v);
    const angle=(sign===1?0:Math.PI)+sign*end*Math.PI*.5;
    walker(list,id,u+4*end,v,angle,distance,moving,1,weather);
    if(paired)walker(list,id+501,u+.146+4*end,v-1.23*sign,angle,distance,moving,1,weather);
  }
}

// Les traversées suivent les bandes peintes. Au bout du passage, un arc
// de cercle tangent à la bordure ramène le marcheur sur le trottoir.
function across(list,t,flow,s,weather){
  const local=t-s.offset,cycle=Math.floor((local-24)/period),phase=local-cycle*period;
  for(let i=0;i<3;i++){
    const id=cycle*127+8194+s.offset*17+i*23;
    if(flow.people<=hash(id))continue;
    const sign=i===0?-1:1;
    const speed=1.19+.44*hash(id+4),start=40.3+6.46*i+hash(id+11)*2.1;
    const v=s.crossing+.57*(i-1),east=pavement(v),span=east-5.6;
    const along=(phase-start)*speed;
    const waiting=sign===-1&&along<=0&&along>=-3.3;
    const path=sign===1?along:span-Math.max(0,along)-Math.min(0,along+3.3);
    if(path<0||path>span+11)continue;
    const r=.68,d=Math.max(0,path-span),theta=Math.min(d/r,Math.PI*.5);
    const u=5.6+Math.min(path,span)+r*Math.sin(theta);
    const y=v-r*(1-Math.cos(theta))-(d-r*theta);
    const visibility=1-smooth(5.5,11,d);
    walker(list,id,u,y,sign*Math.PI*.5+theta,sign*path,waiting?0:speed,visibility,weather);
  }
}

export function traffic(){
  const queue=[];
  let previous,priorHour;
  return (time,weather)=>{
    const flow=activity(weather),tick=Math.floor(time/step)*step;
    // Un saut dans l'atelier réamorce les véhicules hors champ. Le dessin
    // d'une même pose et un changement d'ouverture n'avancent aucune horloge.
    const jump=Math.abs(priorHour-weather.h);
    priorHour=weather.h;
    if(previous==null||tick<previous||tick-previous>180||Math.min(jump,24-jump)>.35){
      previous=tick-180;
      queue.length=0;
    }
    while(previous<tick)advance(queue,previous+=step,flow);
    const actors=[];
    // La file contient la fin du pas en cours. Interpoler entre les deux
    // appuis déjà connus, sans extrapoler au-delà d'une ligne d'arrêt.
    for(const car of queue)if(car.v>274){
      const a=passing(car,time-tick-step);
      // Conserver l'angle atteint au feu, même quand la vitesse passe à zéro.
      if(a.type==='bike')a.pedal=pedalage(a);
      actors.push(a);
    }
    sidewalk(actors,time,flow,weather);
    for(const s of signals){
      lateral(actors,time,flow,s);
      across(actors,time,flow,s,weather);
    }
    return {actors,signals:signals.map(s=>signalAt(time,s)),time};
  };
}
