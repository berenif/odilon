import {identite} from './odilon-vestiaire.js';
// Une entrée peut desservir plusieurs immeubles par la cour intérieure.
// À chaque logement sa fenêtre, à chaque occupant son heure de coucher.
import {cle,tirage} from './odilon-hasard.js';
import {clamp,smooth} from './odilon-stage.js';
import {calendrier,facades,lieux} from './odilon-adresses.js';
import {annees} from './odilon-annees.js';
import {comptoir} from './odilon-commerces.js';
import {incidents} from './odilon-traces.js';
import {figures,familiers} from './odilon-figures.js';
import {synchroniserGant} from './odilon-gant.js';

const etages={pain:['luc','lila'],porche:['madeleine','solene'],cour:['mado','sam'],
  bureau:['pauline','emile'],galerie:['alma','louise'],table:['chiara',null]};
const archives=new WeakMap();

function preparer(book){
  const {plan,people,list,events=[]}=book;
  const {day,seed,life,base}=plan;
  const passages=figures(plan);
  const famille=passages.filter(a=>a.figure==='relative'&&a.retour&&a.exitX===lieux.porche.v)
    .map(a=>({...a,entree:a.at+Math.abs(a.exitX-a.x)/a.profile.speed+4}));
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
  // Après le départ de Solène, une voisine déjà présente dans les
  // allées et venues occupe le logement. Ses sorties sont les siennes.
  const bail=life.depart+18+cle(seed,6194)%21;
  if(day>=bail){
    const loc=familiers(seed).find(a=>a.figure==='neighbour');
    const p={...loc,resident:'locataire',home:'porche',id:cle(loc.person,day),
      mood:{energy:.58},character:{curiosity:.53}};
    const trips=passages.filter(a=>a.person===p.person)
      .map(a=>({...a,vers:a.exitX===lieux.porche.v?'porche':'rue'}));
    habitants.locataire={p,trips,newPot:day>=bail+12,wake:base+24120+3180*tirage(p.id,6195),
      bed:base+81600+2110*tirage(p.id,6196),repas:base+71110+920*tirage(p.id,6197)};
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
  const resultat={habitants,previous,depots,known,famille,bail};
  archives.set(book,resultat);
  return resultat;
}

function chambre(h,t,absents,weather,nom,visites,visiteur,bruit){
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
  const absent=lieu!==p.home||absents.has(p.resident)||absents.has(p.person);
  const lumiere=clamp(.12+.88*(weather.night??0)+.54*(weather.blue??0)+.41*(weather.clouds??0));
  const open=smooth(wake+20,wake+27,t)*(1-smooth(bed-21,bed-13,t));
  let curtain=absent?.44+.49*tirage(p.person,6108):1-open*(.95-.17*tirage(p.person,6105));
  if(absent)return {...vide,curtain};
  // Préparation de la sortie, courrier à l'arrivée, lecture puis rideaux.
  const enfiler=sortie-t;
  const lit=(.32+.68*lumiere)*Math.min(smooth(wake,wake+2,t),
    1-smooth(bed+2,bed+3,t),smooth(0,6,enfiler),smooth(0,5,t-retour));
  const sec=weather.rain??0,jour=t-wake,arrive=t-retour;
  const r=n=>tirage(p.id,6200+n);
  // L'air du matin entre par les deux battants, décalés de quelques
  // secondes. Le premier départ borne l'aération, même un jour de congé.
  const debut=wake+53+Math.floor(42*r(0));
  const fin=Math.min(wake+340+Math.floor(1160*r(1)),(trips[0]?.at??Infinity)-124);
  const air=(1-smooth(.05,.46,sec))*(1-smooth(5,14,weather.gust??0))*
    (.25+.75*smooth(-1,17,weather.temperature??18));
  const vantail=d=>air*smooth(debut+d,debut+d+4,t)*(1-smooth(fin-d,fin+4-d,t));
  let aile=vantail(0),battant=vantail(7);
  const courage=p.character?.curiosity??.51;
  const signale=bruit&&tirage(p.person,bruit.id)<.19+.52*courage?
    t-bruit.at-2.6-4.8*r(2):Infinity;
  const visite=visiteur?t-visiteur.entree:Infinity;
  const couloir=visiteur?smooth(1,3,visite)*(1-smooth(12,17,visite)):0;
  const passage=2550+2260*r(4),traversee=(t-wake+1920*r(3))%passage;
  // Le nouveau bail commence avant l'arrivée des plantes. Sans pot,
  // ni geste du matin ni débordement sur le trottoir.
  const arrose=jour-150,arroser=sec<.16&&h.newPot!==false;
  const renverse=arroser&&r(5)<.29;
  const gouttes=renverse&&arrose>19&&arrose<23;
  const flaque=renverse?smooth(20,25,arrose)*(1-smooth(37,161,arrose)):0;
  // La lumière suit les déplacements de l'entrée à la pièce du fond,
  // puis le retour vers la lampe de chevet. Les deux circuits sont séparés.
  const repasEnCours=smooth(repas-5,repas+2,t)*(1-smooth(repas+1610,repas+1623,t));
  const retourAuLit=smooth(bed-128,bed-119,t)*(1-smooth(bed-59,bed-48,t));
  const fond=Math.max(couloir,smooth(0,2,arrive)*(1-smooth(10,21,arrive)),
    smooth(0,2,jour)*(1-smooth(8,15,jour)),repasEnCours,retourAuLit);
  const lampe=lit*(1-.79*fond);
  const nuit=clamp(.17+.86*lumiere);
  const second=Math.max(lit*.48,nuit*fond);
  const linge=t>wake+570&&t<repas-611&&sec<.08&&r(6)<.17;
  let action=null,phase=0,invite=null;
  function faire(type,u,duree){action=type;phase=clamp(u/duree)}
  if(t>=bed-28&&t<bed-9)faire('close',t-bed+28,19);
  else if(jour>=16&&jour<31)faire('close',jour-16,15);
  else if(enfiler<55&&enfiler>26)faire('look',55-enfiler,29);
  else if(arrive>9&&arrive<37)faire('look',arrive-9,28);
  else if(arroser&&arrose>0&&arrose<42)faire('water',arrose,42);
  else if(air>.12&&t>=debut-2&&t<debut+13)faire('air',t-debut+2,15);
  else if(air>.12&&t>=fin-10&&t<fin+6)faire('air',t-fin+10,16);
  else if(visite>17&&visite<60){
    invite=visiteur.person;
    faire('greet',visite-17,43);
  }else if(signale>0&&signale<15){
    const k=smooth(0,3,signale)*(1-smooth(12,15,signale));
    aile=Math.max(aile,.8*k);
    curtain=Math.min(curtain,1-.93*k);
    faire('lean',signale,15);
  }else if(t>repas+2280&&t<repas+3540&&p.mood.energy>.25)
    faire('read',t-repas-2280,1260);
  else if(t>repas-75&&t<repas)faire('look',t-repas+75,75);
  else if(traversee<6&&jour>94&&t<bed-28){
    faire('pass',traversee,6);
    curtain=Math.max(curtain,.415);
  }
  return {lit,lampe,second,curtain,person:action?p.resident:null,action,phase,
    aile,battant,linge,gouttes,flaque,invite,traits:action?identite(p):null,coat:p.coat,home:nom};
}

export function immeubles(book,t,actors,weather,events,cours,portes){
  const {plan}=book,{base,life,day,key}=plan;
  const {habitants,previous,depots,known,famille,bail}=archives.get(book)??preparer(book);
  const absents=new Set(),traces=incidents(plan,t);
  for(const a of actors){
    if(a.objet?.kind==='glove')synchroniserGant(traces,a,t);
    if(a.figure)absents.add(a.person);
    if(a.resident&&(!a.journey||a.person!=null))absents.add(a.resident);
    if(a.delivery)absents.add(a.delivery.resident);
  }
  const visites=known.length?known.filter(e=>e.at<=t).concat(events):events;
  const visiteur=famille.find(a=>t>=a.entree&&t<a.retour&&!absents.has(a.person));
  const h=(t-base)/3600;
  const automne=smooth(901,1010,plan.mmdd)*(1-smooth(1128,1229,plan.mmdd));
  const printemps=smooth(302,528,plan.mmdd)*(1-smooth(924,1120,plan.mmdd));
  const pluie=weather.rain??0,sol=weather.road??pluie,mur=weather.wet??sol;
  return facades(plan,t,actors,portes).map((f,i)=>{
    const nom=f.nom,dep=depots.find(a=>a.delivery.place===nom);
    const livraison=visites.find(e=>e.kind==='delivery'&&e.day===day&&e.place===nom);
    const enRoute=dep&&actors.some(a=>a.id===dep.id||a.shipment===dep.id);
    // À défaut de passage enregistré, estimer l'arrivée après une marge
    // couvrant les deux feux. Ne jamais faire passer la caisse à travers le mur.
    const livre=livraison?.at??(dep&&!enRoute&&t>dep.at+230?dep.at+230:Infinity);
    f.traces=traces.filter(e=>e.nom===nom);
    const travaux=f.traces.find(e=>e.stage==='barrier'||e.stage==='repair');
    const bruit=travaux?{id:travaux.id,at:travaux.start}:
      livraison?{id:livraison.trip,at:livraison.at}:null;
    f.rooms=etages[nom].map((slug,k)=>{
      if(day>=life.depart&&k===1&&nom==='porche')slug=day<bail?null:'locataire';
      if(day>=life.depart&&k===1&&nom==='table')slug='solene';
      const visite=nom==='porche'&&k===0?visiteur:null;
      const piece=chambre(habitants[slug],t,absents,weather,nom,visites,visite,bruit);
      if(k===1&&nom==='porche'&&day>=life.depart){
        piece.vacant=day<bail;
        if(day>=bail){
          piece.tenant=true;
          piece.boxes=Math.max(0,3-Math.floor((day-bail)/2));
          piece.newPot=habitants[slug].newPot;
        }
      }
      return piece;
    });
    const soleil=(weather.sunlit??0)*(.23+.35*tirage(i,263));
    f.wet=clamp(Math.max(pluie*.78,sol*.47+mur*.53)*(1-soleil));
    f.splash=Math.max(...f.rooms.map(room=>room.flaque??0));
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
    if(nom==='table')f.parcels=t>=livre&&t<livre+1150?2:0;
    if(nom==='cour'&&plan.weekday===1){
      const a=book.list.find(a=>a.cargo==='parcels'&&a.resident==='marcel');
      if(a&&t>a.at+133)f.parcels=Math.max(0,3-Math.floor((t-a.at)/6200));
    }
    if(nom==='pain'||nom==='galerie'||nom==='table')
      Object.assign(f,comptoir(book,nom,t,actors,livre,cours));
    return f;
  });
}
