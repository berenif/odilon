// Une place ne crée pas une voiture. Elle conserve celle qui s'est rangée
// puis la rend à la file avec le même gabarit et les mêmes feux. Pour une
// arrivée à froid seuls les séjours antérieurs à la reconstitution sont
// estimés à partir du calendrier. Les minutes suivantes se jouent sur la voie.
import {calendrier,jourLocal} from './odilon-adresses.js';
import {cle,tirage} from './odilon-hasard.js';
import {lengths,parked} from './odilon-trafic.js';
import {section} from './odilon-voie.js';
import {bodywork} from './odilon-vehicules.js';
import {vehicule} from './odilon-file.js';

const cache=new WeakMap();

// Stations de la maquette. La pente de la trajectoire dépend du dégagement
// entre les deux pare-chocs, y compris au retour dans la circulation.
const places=parked.map((p,i)=>{
  const {v,type,u}=p;
  const marge=autre=>{
    if(!autre||v===295||v===301)return 7.3;
    const libre=Math.abs(autre.v-v)-(lengths[autre.type]+lengths[type])/2-.18;
    return Math.max(3,Math.min(7.3,1.26*libre));
  };
  return {v,u,entree:marge(parked[i-1]),sortie:marge(parked[i+1])};
});
const modele=['compact','car','estate','saloon'];

function voiture(seed,i,jour){
  const p=parked[i],bay=places[i],habituelle=jour==null;
  const personne=cle(seed,61231+i);
  const id=habituelle?personne:cle(personne,jour);
  const visite=modele.filter(type=>lengths[type]<=lengths[p.type]);
  const type=habituelle||p.type==='scooter'?p.type:visite[Math.floor(tirage(id,4)*visite.length)];
  const colour=habituelle?p.colour:Math.floor(11*tirage(id,5));
  const vitesse=type==='scooter'?5.4:5.7;
  return {id,bay,type,colour,vehicleId:id,speed:vitesse+1.5*tirage(id,7)};
}

export function rotations(seed,jour){
  const plan=calendrier(seed,jour);
  if(cache.has(plan))return cache.get(plan);
  const debut=[],mouvements=[];
  const ouvrable=!plan.weekend&&!plan.fete;
  const prevoir=(auto,heure,entree)=>{
    mouvements.push({at:plan.base+Math.round(heure*3600),entree,auto});
  };
  for(let i=0;i<places.length;i++){
    const {v}=places[i];
    const conducteur=voiture(seed,i);
    const alea=n=>tirage(cle(conducteur.id,jour),133+n);
    const visiteur=voiture(seed,i,jour);
    if(v===301)continue;
    if(v===324||v===395||v===439||v===506||v===534){
      // Bureau, rendez-vous, achats ou service du soir. Une même place
      // reste parfois libre toute la journée, notamment le dimanche.
      const bureau=v===324||v===439;
      if(bureau&&!ouvrable||!bureau&&alea(0)<(ouvrable?.15:.37))continue;
      const arrivee=7.65+alea(1)*(bureau?1.63:4.08);
      const auto=bureau?conducteur:visiteur;
      prevoir(auto,arrivee,true);
      prevoir(auto,bureau?16.52+alea(2)*3:arrivee+1.27+alea(2)*2.1,false);
      if(!bureau&&alea(3)<.66){
        const soir=voiture(seed,i,-jour);
        prevoir(soir,16.3+alea(4)*2.75,true);
        prevoir(soir,20.1+alea(5)*2.57,false);
      }
      continue;
    }
    debut.push(conducteur);
    // Certaines voitures restent plusieurs jours sans bouger. Le jour
    // d'usage hebdomadaire est propre au foyer et indépendant des visites.
    const rare=v===316||v===402||v===424;
    if(rare&&plan.weekday!==Math.floor(7*tirage(conducteur.id,2)))continue;
    const utilitaire=conducteur.type==='van';
    if(!rare&&alea(0)<(ouvrable?(utilitaire?.035:.19):.63))continue;
    const matin=(utilitaire?5.44:6.42)+alea(1)*2.36;
    const retour=17.33+alea(2)*3.81;
    prevoir(conducteur,matin,false);
    prevoir(conducteur,retour,true);
    if(alea(3)<.22)continue;
    // Les deux premières places sont serrées. Le petit gabarit se gare
    // une place plus loin pendant l'absence du break, jamais à son côté.
    const passage=v===295?voiture(seed,1,jour):visiteur;
    const visite=9.43+alea(4)*3.95;
    prevoir(passage,visite,true);
    prevoir(passage,visite+.55+alea(5)*2.3,false);
  }
  mouvements.sort((a,b)=>a.at-b.at||a.auto.id-b.auto.id);
  const livre={debut,mouvements,fin:plan.base+86400};
  cache.set(plan,livre);
  return livre;
}

function rangee({bay,id,colour,type}){
  const {v,u}=bay,w=type==='scooter'?.45:bodywork(type).w;
  return {v,u,z:section(v).z,bord:u-w,half:lengths[type]/2,w,id,vehicleId:id,type,colour,
    angle:0,distance:0,speed:0,parked:true,brake:0};
}

function installer(state,seed,t){
  const {debut,mouvements,fin}=rotations(seed,jourLocal(t));
  let i=0;
  const anciennes=new Map(debut.map(a=>[a.bay.v,a]));
  while(i<mouvements.length&&mouvements[i].at<t){
    const {entree,auto}=mouvements[i++];
    if(entree)anciennes.set(auto.bay.v,auto);
    else anciennes.delete(auto.bay.v);
  }
  state.cars.stationnes=Array.from(anciennes.values(),rangee).sort((a,b)=>a.v-b.v);
  state.rotation={i,mouvements,fin,entrees:new Set()};
}

function annoncer(state,auto,t){
  const a={...auto,at:t};
  const pos=state.pending.findIndex(q=>q.at>t);
  state.pending.splice(pos<0?state.pending.length:pos,0,a);
  state.rotation.entrees.add(auto.id);
}

function repartir(cars,auto,t){
  if(!cars.stationnes.some(p=>p.id===auto.id))return;
  cars.stationnes=cars.stationnes.filter(p=>p.id!==auto.id);
  const a=vehicule({...auto,v:auto.bay.v});
  Object.assign(a,{u:auto.bay.u,speed:0,curbside:true,stage:'ready',
    maneuver:'parked',until:t+1.17+tirage(a.id,54)});
  const pos=cars.findIndex(q=>q.v<a.v);
  cars.splice(pos<0?cars.length:pos,0,a);
}

export function stationner(state,seed,t){
  if(!state.rotation||t>=state.rotation.fin)installer(state,seed,t);
  const {cars,rotation:r}=state;
  if(r.entrees.size){
    for(let i=cars.length-1;i>=0;i--){
      const a=cars[i];
      if(!a.bay||a.maneuver!=='parked'||a.curbside||!r.entrees.has(a.id))continue;
      a.ranger??=t+1.6;
      if(t<a.ranger)continue;
      // L'entrée s'achève réellement au terme du freinage. Remplacer la
      // rangée d'un seul bloc pour préserver les images déjà calculées.
      cars.stationnes=cars.stationnes.concat(rangee(a)).sort((a,b)=>a.v-b.v);
      cars.splice(i,1);
      r.entrees.delete(a.id);
    }
  }
  while(r.i<r.mouvements.length&&r.mouvements[r.i].at<=t){
    const {auto,entree}=r.mouvements[r.i++];
    if(entree)annoncer(state,auto,t);
    else repartir(cars,auto,t);
  }
}
