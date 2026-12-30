// Une entrée peut desservir plusieurs immeubles par la cour intérieure.
// À chaque logement sa fenêtre, à chaque occupant son heure de coucher.
import {cle,tirage} from './odilon-hasard.js';
import {clamp,smooth} from './odilon-stage.js';
import {calendrier,facades} from './odilon-adresses.js';
import {annees} from './odilon-annees.js';

const etages={pain:['luc','lila'],porche:['madeleine','solene'],cour:['mado','sam'],
  bureau:['pauline','emile'],galerie:['alma','louise'],table:['chiara',null]};
const archives=new WeakMap();

function preparer(book){
  const {plan,people,list,events=[]}=book;
  const {day,seed,life,base}=plan;
  const habitants={};
  for(const [index,p] of Object.values(people).entries()){
    const trips=list.filter(a=>a.resident===p.resident&&!a.type);
    const first=trips[0]?.at??Infinity;
    const wake=Math.min(first-1860,base+21200+8500*tirage(p.person,6100)+
      1200*tirage(p.id,6101)+(plan.weekend?3120:0));
    const bed=base+76400+6450*tirage(p.person,6102)+1040*tirage(p.id,6103);
    const repas=base+67800+4770*tirage(p.person,6104);
    habitants[p.resident]={p,trips,wake,bed,repas,parti:plan.parti(index+1)};
  }
  // Le cadre un jour sur le trottoir, le lendemain au mur. Pas de nouvelle
  // toile pendant les congés du transporteur ni pendant le chantier.
  let previous;
  for(let d=day-1;d>=day-64;d--){
    const hier=annees(calendrier(seed,d),life.origine);
    const livraison=events.find(e=>e.day===d&&e.place==='galerie'&&e.kind==='delivery');
    const prevue=hier.ranges.galerie.length&&!hier.parti(d>=life.retraite?20:19)&&
      (hier.weekday===2||hier.weekday===5||hier.vernissage);
    if(!livraison&&!prevue)continue;
    previous={day:d,art:cle(seed,4730+d)%5,confirmed:!!livraison,
      author:livraison?.who??(d>=life.retraite?'ines':'marcel')};
    break;
  }
  const depots=list.filter(a=>a.delivery);
  const known=events.filter(e=>e.day===day);
  const resultat={habitants,previous,depots,known};
  archives.set(book,resultat);
  return resultat;
}

function chambre(h,t,absents,weather,nom,visites){
  const vide={lit:0,curtain:.94,person:null,action:null};
  if(!h||h.parti||!h.p.home)return vide;
  const {p,wake,bed,repas,trips}=h;
  let lieu=p.home,retour=-Infinity,sortie=Infinity;
  for(const a of trips){
    if(a.at>t){sortie=a.at;break}
    const entree=visites.find(e=>e.trip===a.id&&e.kind==='home');
    const at=entree?.at??a.at+Math.abs(a.x-a.exitX)/p.profile.speed+3;
    lieu=t<at?null:a.vers;
    if(lieu===p.home)retour=at;
    // La promenade matinale finit parfois en dehors du champ du balcon.
    if(a.resident==='madeleine'&&a.leg===0&&t>a.at+3420){lieu=p.home;retour=a.at+3420}
    if(a.resident==='mado'&&t>at+2700){lieu=p.home;retour=at+2700}
  }
  if(t<wake||t>=bed+36)return vide;
  const absent=lieu!==p.home||absents.has(p.resident);
  const lumiere=clamp(.12+.88*(weather.night??0)+.54*(weather.blue??0)+.41*(weather.clouds??0));
  const open=smooth(wake+20,wake+27,t)*(1-smooth(bed-21,bed-13,t));
  const curtain=absent?.44+.49*tirage(p.person,6108):1-open*(.95-.17*tirage(p.person,6105));
  if(absent)return {...vide,curtain};
  // Préparation de la sortie, courrier à l'arrivée, lecture puis rideaux.
  const enfiler=sortie-t;
  const lit=(.32+.68*lumiere)*Math.min(smooth(wake,wake+2,t),
    1-smooth(bed+2,bed+3,t),smooth(0,6,enfiler),smooth(0,5,t-retour));
  let action=null;
  if(t>=bed-28&&t<bed-9||t>=wake+16&&t<wake+31)action='close';
  else if(enfiler<55&&enfiler>26||t-retour>9&&t-retour<37)action='look';
  else if(t>wake+150&&t<wake+192&&weather.rain<.16)action='water';
  else if(t>repas+2280&&t<repas+3540&&p.mood.energy>.25)action='read';
  else if(t>repas-75&&t<repas)action='look';
  return {lit,curtain,person:action?p.resident:null,action,coat:p.coat,home:nom};
}

export function immeubles(book,t,actors,weather,events){
  const {plan}=book,{base,life,day,key}=plan;
  const {habitants,previous,depots,known}=archives.get(book)??preparer(book);
  const absents=new Set();
  for(const a of actors){
    if(a.resident&&(!a.journey||a.person!=null))absents.add(a.resident);
    if(a.delivery)absents.add(a.delivery.resident);
  }
  const visites=known.length?known.filter(e=>e.at<=t).concat(events):events;
  const h=(t-base)/3600;
  const automne=smooth(901,1010,plan.mmdd)*(1-smooth(1128,1229,plan.mmdd));
  const printemps=smooth(302,528,plan.mmdd)*(1-smooth(924,1120,plan.mmdd));
  const pluie=weather.rain??0,sol=weather.road??pluie,mur=weather.wet??sol;
  return facades(plan,t,actors).map((f,i)=>{
    const nom=f.nom,heures=plan.ranges[nom],dep=depots.find(a=>a.delivery.place===nom);
    const livraison=visites.find(e=>e.kind==='delivery'&&e.day===day&&e.place===nom);
    const enRoute=dep&&actors.some(a=>a.id===dep.id||a.shipment===dep.id);
    // À défaut de passage enregistré, estimer l'arrivée après une marge
    // couvrant les deux feux. Ne jamais faire passer la caisse à travers le mur.
    const livre=livraison?.at??(dep&&!enRoute&&t>dep.at+230?dep.at+230:Infinity);
    const rempli=smooth(23,78,t-livre);
    f.rooms=etages[nom].map((slug,k)=>{
      if(day>=life.depart&&k===1&&nom==='porche')slug=null;
      if(day>=life.depart&&k===1&&nom==='table')slug='solene';
      return chambre(habitants[slug],t,absents,weather,nom,visites);
    });
    const soleil=(weather.sunlit??0)*(.23+.35*tirage(i,263));
    f.wet=clamp(Math.max(pluie*.78,sol*.47+mur*.53)*(1-soleil));
    const collecte=6.16+i*.087+.23*tirage(key,2470);
    const balayage=smooth(collecte,collecte+.04,h)*(1-smooth(collecte,21,h));
    f.leaves=automne*(1-balayage)*(.35+.57*tirage(day,i+44))*(.8+.2*f.wet);
    f.growth=printemps*(.63+.29*tirage(plan.seed,i+52)+.08*f.wet);
    f.yearAge=Math.floor((nom==='galerie'&&life.relais?day-life.retour:life.age)/365.2425);
    f.bins=nom!=='porche'&&(h>21.3+.16*i||h<collecte)?1+(nom==='table'||nom==='pain'?1:0):0;
    f.parcels=0;f.stock=0;
    if(nom==='galerie'){
      f.works=life.works;f.reopened=life.relais;
      f.art=previous?.art??plan.expo;f.provenance=previous;
      f.parcels=t>=livre&&t<livre+4520?1:0;
      if(f.works==='scaffold'||f.works==='refit')f.lampe=h>8&&h<17.5&&plan.weekday!==0?.76:0;
    }
    if(nom==='table'){
      f.parcels=t>=livre&&t<livre+1150?2:0;
      const clients=heures.reduce((n,[a,b])=>n+clamp((t-a)/(b-a)),0);
      f.stock=clamp(.27+.67*rempli-.44*clients);
    }
    if(nom==='pain'&&heures.length){
      const debut=heures[0][0],fin=heures[0][1];
      const fournee=smooth(debut-750,debut-240,t)+.45*smooth(base+39520,base+39900,t);
      f.stock=clamp(fournee-1.42*clamp((t-debut)/(fin-debut))-.18*smooth(7,9,h)*(1-smooth(9,12,h)));
    }
    if(nom==='cour'&&plan.weekday===1){
      const a=book.list.find(a=>a.cargo==='parcels'&&a.resident==='marcel');
      if(a&&t>a.at+133)f.parcels=Math.max(0,3-Math.floor((t-a.at)/6200));
    }
    return f;
  });
}
