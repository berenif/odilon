import {motifs} from './odilon-recits.js';
import {figures} from './odilon-figures.js';
import {population,chapitre,age,identite} from './odilon-population.js';
import {cle} from './odilon-hasard.js';

const cache=new WeakMap(),passages=new WeakMap();
// Deux jours de reconnaissance réciproque, ou une présentation, peuvent
// conduire à une promenade. Une information future ne change pas la veille.
function compagnons(plan,events){
  const liens=new Map(),pairs=new Map();
  if(!plan.weekend)return pairs;
  for(const e of events??[]){
    if(e.day>=plan.day||!e.other||e.who===e.other||!['introduce','recognize','snub'].includes(e.kind))continue;
    const k=e.who+'/'+e.other;
    if(!liens.has(k))liens.set(k,new Set());
    const days=liens.get(k);
    if(e.kind==='snub'){days.clear();continue}
    days.add(e.day);
    if(e.kind==='introduce')days.add('présentation');
  }
  for(const [key,days] of liens){
    const [a,b]=key.split('/');
    if(days.size<2||!(liens.get(b+'/'+a)?.size>=2)||pairs.has(a)||pairs.has(b))continue;
    pairs.set(a,b);pairs.set(b,a);
  }
  return pairs;
}

export function sorties(plan,events){
  if(cache.has(plan)&&cache.get(plan).events===events)return cache.get(plan);
  const {seed,day,weekday,life,weekend,fete}=plan;
  const {people,members,added}=population(seed,life.origine);
  const slots=new Map(),free=[],pairs=compagnons(plan,events),available=new Map();
  function reserve(p,minute,details={}){
    const t=plan.base/60+minute;
    if(!slots.has(t))slots.set(t,[]);
    slots.get(t).push({p,...details});
  }
  const booked=new Set();
  for(const child of added){
    if(day<child.arrival)continue;
    const years=age(child,day);
    if(!child.child||years>=18){
      if(!weekend&&!fete&&day%3!==0)reserve(child,years>=65?910:child.minute);
      continue;
    }
    if(child.id==='iris')continue;
    const group=cle(child.person,day);
    if(years>=11){
      if(plan.scolaire)reserve(child,years<15?484:459);
      continue;
    }
    if(!plan.scolaire&&!weekend||day%3===0)continue;
    const adult=members.get(child.parents[day%2]),at=weekend?930:years<3?640:490;
    booked.add(adult.id);
    reserve(adult,at,years<3?{infant:child.id}:{group,index:0});
    if(years>=3)reserve(child,at,{group,index:1});
  }
  for(const p of people.slice(20,44)){
    if(age(p,day)>=65&&day%3===1)reserve(p,850+p.person%120);
  }
  for(const p of people.slice(92,112)){
    if(!p.child&&age(people[p.i+1],day)>=11&&day%3===0)reserve(p,790+p.person%230);
    if(p.child&&age(p,day)>=18&&!weekend&&!fete&&!booked.has(p.id)){
      const years=age(p,day);
      reserve(p,years>=65?870:years<23?570+p.person%60:470+p.person%60);
    }
  }
  for(let i=132;i<people.length;i++){
    const p=people[i],key=cle(p.person,day),stage=chapitre(p,day);
    if(day>=p.departure||booked.has(p.id))continue;
    if(p.partner&&day>=p.union&&weekend&&(day+Math.min(p.person,members.get(p.partner).person))%5===0){
      const other=members.get(p.partner);
      if(!booked.has(other.id)){
        const group=cle(Math.min(p.person,other.person),day);
        reserve(p,724,{group,index:Number(p.i>other.i)});
        continue;
      }
    }
    if((i===132||i===133)&&age(p,day)>=65){
      if(day%3===0)reserve(p,910+i-132);
      continue;
    }
    if(i===132||i===133){
      if(weekday===3&&age(people[132],day)<65&&(day<people[133].stages[1]||day%2===0))
        reserve(p,735,{group:cle(plan.key,19445),index:i-132,exitX:510.572});
      if(i===132){
        if(weekday===1)reserve(p,stage===2?475:520,{exitX:day>=life.chantier&&day<life.retour||stage===2&&p.outcome?415.7:488.9,
          cargo:stage===2?'parcels':undefined});
        if(weekday===5)reserve(p,1100,{cargo:'flowers',exitX:346.6});
      }else if(!weekend&&!fete)reserve(p,stage===2?490:625);
      continue;
    }
    const cycle=i<200?2:i<550?3:i<850?4:i<1100?12:55;
    if((day+p.person)%cycle>=(i<200?2:i<850?2:1)||key%23===0)continue;
    const retired=age(p,day)>=65;
    const working=i>=550&&i<850&&!retired&&!weekend&&!fete;
    const usual=retired?840+p.minute%200:working?460+p.minute%110:p.minute;
    const minute=usual+key%15-7+(stage===1?25:stage===2?(p.outcome?-35:50):0);
    const other=available.get(pairs.get(p.id));
    if(other){
      const group=cle(plan.key,other.p.person);
      Object.assign(other.trip,{group,index:0});
      reserve(p,other.minute,{group,index:1});
      if(i<850)free.push({p,minute:other.minute,working:false});
      continue;
    }
    const destination=p.story&&stage===2&&!p.outcome?motifs[p.story.theme][1]:undefined;
    reserve(p,minute,{exitX:destination,cargo:p.story?undefined:stage===1?'parcels':stage===2&&p.outcome?'flowers':undefined});
    if(pairs.has(p.id))available.set(p.id,{p,minute,trip:slots.get(plan.base/60+minute).at(-1)});
    if(working)reserve(p,minute+515,{back:true});
    if(i<850)free.push({p,minute,working});
  }
  const result={slots,free,events};
  cache.set(plan,result);
  return result;
}

function dresser(a,p,plan){
  const years=age(p,plan.day);
  const tone=(plan.day+p.person+(plan.weekend?2:0))%4;
  return {...a,person:p.person,neighbor:p.id,signature:p.signature,accent:p.accent,
    coat:p.i===132&&plan.saison==='winter'?p.coat:p.wardrobe[tone],profile:years<65?p.profile:{...p.profile,
      speed:p.profile.speed*Math.max(.7,1-(years-64)*.009)},cercle:'rue'+p.person%24,contacts:[...p.ties.keys()]};
}

// Une sortie prévue remplace une occasion libre. Les rendez-vous des
// habitants historiques et les livraisons ne sont jamais déplacés.
export function distribuer(plan,minute,list,events){
  const {slots,free}=sorties(plan,events),scheduled=slots.get(minute)??[];
  const local=minute-plan.base/60;
  const places=[];
  for(let i=0;i<list.length;i++)if(!list[i].type&&list[i].group==null)places.push(i);
  for(const {p,exitX,cargo,group,index,back,infant} of scheduled){
    const k=places.shift(),id=cle(p.person,minute);
    const x=back?539.5:302;
    const at=minute*60+(group!=null?2+index*2:id%58);
    const trip=dresser({at,id,group,index,infant,kind:'walk',side:-1,x,exitX:exitX??(back?302:539.5),
      toDoor:true,fromDoor:true,dir:back?-1:1,cargo,regular:true},p,plan);
    if(k==null)list.push(trip);
    else list[k]=trip;
  }
  if(local<380||local>1340||free.length<80)return;
  for(const [j,k] of places.entries()){
    // Huit places par minute, espacées d'au moins dix minutes par personne.
    const {p,minute:usual,working}=free[(local*8+j)%free.length];
    if(Math.abs(local-usual)<12||working&&local>usual&&local<usual+530)continue;
    list[k]=dresser(list[k],p,plan);
  }
}

// Les prises historiques gardent leurs costumes et leur calendrier d'origine.
export function habiller(plan,list){
  const {members}=population(plan.seed,plan.life.origine);
  for(const a of list){
    if(a.type)continue;
    const id=a.neighbor??a.resident??(a.figure&&a.i!=null?identite(a.i+20):null);
    const p=members.get(id);
    if(!p)continue;
    const stage=chapitre(p,plan.day);
    const work=a.commerce||a.delivery||['trade','commuter'].includes(a.figure)||
      p.i>=550&&p.i<850&&!plan.weekend&&age(p,plan.day)<65||p.i===132&&plan.weekday===1;
    a.closet={i:p.i,person:p.person,wardrobe:p.wardrobe};
    a.day=plan.day;
    a.usage=work?'travail':stage===2&&p.outcome===1&&plan.weekend?'fete':'ville';
    if(!a.infant&&p.story&&a.kind==='walk'&&!a.cargo&&!a.commerce&&!a.mission&&!a.delivery&&!p.child){
      if(stage===1)a.cargo=motifs[p.story.theme][0];
      if(stage===2&&p.outcome===1)a.cargo='shopping';
    }
    if(p.child&&p.story&&stage===1&&!a.cargo&&a.kind==='walk')a.cargo='shopping';
    if(p.child&&age(p,plan.day)>=18)a.profile={height:1.72,width:.405,speed:1.38,stride:1.34};
    if(p.child&&age(p,plan.day)<18){
      const years=age(p,plan.day);
      const height=Math.min(1.71,.91+.055*years);
      a.profile={...a.profile,height,width:.22+.093*height,stride:height*.8,speed:.84+years*.037};
    }
  }
}

export function passagesFamiliers(plan){
  if(passages.has(plan))return passages.get(plan);
  const {people}=population(plan.seed,plan.life.origine);
  const adjusted=[];
  for(const trip of figures(plan)){
    const p=people[trip.i+20];
    const years=age(p,plan.day);
    if(p.child&&years>=18)continue;
    if(trip.figure==='family'&&!p.child&&age(people[p.i+1],plan.day)>=11)continue;
    if(trip.figure==='commuter'&&years>=65)continue;
    const a={...trip,person:p.person};
    if(p.child&&years>=11){
      a.group=undefined;a.index=0;
      a.at-=years<15?300:900;
    }
    adjusted.push(a);
  }
  passages.set(plan,adjusted);
  return adjusted;
}
