// Des visages que l'on reconnaît sans connaître leur nom. L'identité et
// le lieu de départ sont attachés à la personne, la course au jour local.
import {cle,tirage} from './odilon-hasard.js';
import {lieux} from './odilon-adresses.js';
import {smooth,mix} from './odilon-stage.js';

const couleurs=[0x4c5566,0x77574d,0x586752,0x695a64,0x4d635e,0x384551,0x867969,0x604847];
const accents=[0xc08c4e,0x91a982,0x8597bc,0xaa5963,0x997d8d,0xc3bcb0,0x597c91];
const cache=new WeakMap(),memoires=new Map();
const pioche=(liste,r)=>liste[Math.floor(r*liste.length)];
const porte=lieux.porche.v,cour=lieux.cour.v,bureau=lieux.bureau.v;

export function familiers(seed){
  if(memoires.has(seed))return memoires.get(seed);
  const foyer=cle(seed,12881);
  const liste=Array.from({length:112},(_,i)=>{
    const person=cle(foyer,i+1),r=n=>tirage(person,450+n);
    const figure=i<24?'commuter':i<40?'trade':i<54?'relative':i<72?'regular':
      i<92?'family':i<104?'neighbour':'guest';
    const enfant=figure==='family'&&i%2===1;
    const maison=figure==='relative'?(r(7)<.5?260:425.5):pioche([260,302,porte,425.5,539.5,555],r(0));
    const horaire=r(1);
    const signature=enfant?'pack':figure==='trade'&&i%2?'cap':
      pioche(['cap','hat','pack','satchel','bun','scarf'],r(2));
    return {i,figure,person,maison,horaire,signature,accent:pioche(accents,r(3)),
      coat:pioche(couleurs,r(4)),profile:{height:enfant?1.12+.32*r(5):1.54+.34*r(5),
        width:enfant?.292:.36+.12*r(6),speed:enfant?1.14+.27*r(7):1.02+.65*r(7),
        stride:enfant?.83+.2*r(8):1.15+.43*r(8),arm:enfant?.25:.12+.19*r(9)},
      cercle:figure==='trade'?'atelier':figure==='commuter'?'dessin':
        figure==='family'?'ecole':figure==='regular'?'matin':'voisinage'};
  });
  if(memoires.size>=8)memoires.delete(memoires.keys().next().value);
  memoires.set(seed,liste);
  return liste;
}

export function figures(plan){
  if(cache.has(plan))return cache.get(plan);
  const {seed,day,weekday,weekend,base,ranges}=plan;
  const troupe=familiers(seed),trips=[];
  for(const a of troupe){
    const {i,person,horaire:h,maison,figure}=a;
    const id=cle(person,day),r=n=>tirage(id,710+n);
    const heure=(u,amplitude=12)=>base+Math.round(u*3600+(r(0)-.5)*amplitude*60);
    const semaine=cle(person,Math.floor((day+3)/7));
    const rare=(periode,jours=1)=>(day+person)%periode<jours;
    let leg=0;
    function passer(who,at,x,exitX,options={}){
      if(x===exitX)return;
      const retour=options.retour;
      const record={...who,id:cle(id,++leg),at,x,exitX,regular:true,
        kind:'walk',dir:Math.sign(exitX-x),side:-1,fromDoor:x!==260&&x!==555,...options};
      trips.push(record);
      if(retour)trips.push({...record,id:cle(id,++leg),at:retour,x:exitX,exitX:x,
        dir:-record.dir,fromDoor:true,retour:undefined,returning:true,cargo:options.returnCargo,
        group:record.group!=null?cle(record.group,2):undefined});
    }
    if(figure==='commuter'){
      if(!ranges.bureau.length||semaine%12===0||r(2)<.09)continue;
      passer(a,heure(8.42+.98*h),maison,bureau,{retour:heure(17.2+1.23*h,32),
        returnCargo:i%7===0?'parcels':undefined});
    }else if(figure==='trade'){
      if(weekend||plan.fete||!rare(5,3))continue;
      const client=i%3===0?porte:cour;
      passer(a,heure(6.23+5*h,30),maison===client?260:maison,client,
        {retour:heure(13.78+3.1*h,40),cargo:i%4===0?'crate':i%4===1?'parcels':undefined});
    }else if(figure==='relative'){
      if(!rare(i%3===0?7:14)||r(2)<.14)continue;
      const at=heure((weekend?12.4:17.2)+h*2,36);
      passer(a,at,maison,porte,{retour:at+2500+Math.round(7800*r(3)),cargo:i%2?'flowers':'shopping'});
    }else if(figure==='regular'){
      if(!rare(7,3+i%3)||r(3)<.1)continue;
      const but=i%4===1?cour:porte;
      const at=heure(7.23+4*h+(weekend?1.3:0),16);
      passer(a,at,maison===but?260:maison,but,{retour:at+540+Math.round(1680*r(2))});
    }else if(figure==='family'){
      if(i%2||!plan.scolaire||r(3)<.13)continue;
      const at=heure(8.12+.26*h,8),fin=heure((weekday===3?12.09:16.5)+.28*h,14);
      const ecole=i%4===0?539.5:260;
      for(const index of [0,1]){
        const who=troupe[i+index],group=cle(id,7);
        passer(who,at+index*1.5,porte,ecole,{group,index});
        passer(who,fin+index*1.5,ecole,porte,{group:cle(id,9),index,retour:undefined});
      }
    }else if(figure==='neighbour'){
      if(!rare(3,2))continue;
      const at=heure(14.83+4*h,37);
      passer(a,at,porte,i%2?302:425.5,{retour:at+1220+Math.round(2400*r(2)),returnCargo:'shopping'});
    }else{
      // Quatre nuits sur place. Entre deux séjours, d'autres voyageurs.
      const cycle=Math.floor((day+person)/35),n=(day+person)%35;
      if(n>4)continue;
      const visiteur={...a,person:cle(person,cycle)};
      if(n===0)passer(visiteur,heure(15.7+3*h),260,porte,{cargo:'luggage'});
      else if(n===4)passer(visiteur,heure(8.6+3*h),porte,260,{cargo:'luggage'});
      else passer(visiteur,heure(9.14+2*h),porte,i%2?260:555,{retour:heure(18.9+2*h,80)});
    }
  }
  trips.sort((a,b)=>a.at-b.at||a.id-b.id);
  cache.set(plan,trips);
  return trips;
}

// L'accalmie s'étend sur plusieurs minutes. Les trajets réguliers et le
// service des boutiques gardent leur calendrier pendant ces intervalles.
export function rythme(seed,minute){
  const debut=minute+seed%17,bloc=Math.floor(debut/17),u=debut-17*bloc;
  const sujet=cle(seed,39012);
  const fond=i=>.76+.31*tirage(sujet,i);
  const creux=tirage(sujet,bloc+16011)<.18;
  const vague=tirage(sujet,bloc+64421)<.21;
  const base=mix(fond(bloc-1),fond(bloc),smooth(0,6,u));
  const calme=creux?smooth(1,5,u)*smooth(14,9,u):0;
  const afflux=vague&&!creux?smooth(7,9,u)*smooth(13,10,u):0;
  return {passants:base*(1-.89*calme+.58*afflux),voitures:1-.51*calme+.21*afflux,calme,afflux};
}
