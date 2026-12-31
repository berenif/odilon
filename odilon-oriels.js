// Les travées sont vues presque de profil. Le retour vitré, perpendiculaire
// à la rue, donne sur le balcon. La grande baie s'ouvre côté chaussée.
import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {travees} from './odilon-adresses.js';
import {clamp,mix,smooth} from './odilon-stage.js';

const {glass,steel,rubber,bag}=materials;
export const pierre=32,zinc=33,terre=34,feuillage=35,fleur=36,
  fond=40,abatJour=41,rideau=42,pli=43,habit=44,peau=45,cheveux=46,
  arrosoir=47,eau=48,page=49,cuisine=64,visiteur=65,
  bois=66,tissu=67,livre=68,plante=69;
const cache=new Map();

// Position de la lampe en fraction de baie. Le tissu, le fond et la
// hauteur du store appartiennent au logement, même en l'absence du voisin.
const pieces={
  pain:[['fauteuil',.24,0xb36848,0xffd69f,0],['livres',.72,0x597878,0xe5ccae,.38]],
  porche:[['plante',.74,0x8c5260,0xffc586,.21],['bureau',.3,0xb6a581,0xe7dacf,0]],
  cour:[['livres',.31,0x77865a,0xe8c693,.49],['fauteuil',.72,0x61718c,0xffddaa,0]],
  bureau:[['bureau',.69,0x6a8993,0xe5dbbf,.3],['plante',.26,0xc17f53,0xffbd82,.12]],
  galerie:[['fauteuil',.7,0x915465,0xffd3a6,.24],['livres',.23,0xa59c69,0xe7b693,0]],
  table:[['plante',.21,0x53847b,0xffce8c,0],['bureau',.75,0x9f7158,0xf6d8b8,.45]]
};
export function decorOriel(nom,i){
  const [type,position,textile,mur,store]=pieces[nom][i];
  return {type,position,textile,mur,store};
}
export const fermeture=room=>Math.round(24*clamp(room.curtain??0))/24;

function bord(w,side,decor,shut){
  // Le pan du côté de la lampe est davantage retenu par son embrasse.
  const ampleur=.117+side*(.5-decor.position)*.119;
  return -w/2+side*(1-shut)*(w*.5-ampleur);
}

function meubler(g,w,haut,decor,room){
  const {type,position,store}=decor;
  const lamp=-(room.tenant?.685:position)*w,x=-w-lamp;
  const top=type==='bureau'?1.21:type==='plante'?1.02:1.12;
  const width=.39*w;
  g.box(bois,lamp,.095,(top+.6)/2,width,.185,top-.6);
  g.box(bois,lamp,.06,top,width+.042,.26,.055);
  g.box(zinc,lamp,.064,top+.17,.033,.036,.34);
  g.rod(abatJour,[lamp,.059,top+.29],[lamp,.059,top+.51],Math.min(.16,width/2),.098,6);
  if(type==='fauteuil'){
    g.box(tissu,x,.103,.929,width,.16,.68);
    g.box(tissu,x,-.05,.74,width+.04,.29,.17);
    for(const s of [-1,1])g.box(bois,x+s*width*.45,-.04,.89,.06,.29,.12);
  }else if(type==='livres'){
    for(const z of [1.32,1.79]){
      g.box(bois,x,.119,z,width,.15,.058);
      for(let j=-1;j<=1;j++){
        const h=.29+.06*j;
        g.box(j?livre:tissu,x+j*width*.28,.115,z+.03+h/2,width*.24,.13,h);
      }
    }
  }else if(type==='plante'){
    g.rod(tissu,[x,.04,.61],[x,.04,.94],.09,.135,5);
    for(let j=-1;j<=1;j++)
      g.rod(plante,[x,.04,.92],[x+j*width*.45,.036,1.65-.26*Math.abs(j)],.024,.091,4);
  }else{
    g.box(bois,-w/2,.055,top,.9*w,.25,.074);
    g.box(livre,x,.112,top+.228,width,.041,.37);
    g.box(tissu,x,.089,top+.23,width*.83,.014,.305);
  }
  if(store){
    g.box(rideau,-w/2,-.305,haut-store/2,w-.05,.024,store);
    g.box(pli,-w/2,-.305,haut-store,w-.05,.032,.046);
  }
}

function jardiniere(g,x,pousse,i){
  g.box(terre,x,-.564,.54,.42,.31,.217);
  g.box(terre,x,-.564,.637,.464,.351,.062);
  g.box(bag,x,-.567,.672,.405,.306,.02);
  for(let n=-1;n<=1;n++){
    const h=.69+pousse*(n===0?.34:.24+.06*n);
    const u=x+n*(.112+.071*pousse);
    g.rod(feuillage,[x+n*.084,-.56,.669],[u,-.641,h],.041,.051,3);
    if(pousse>.23)g.oval(feuillage,u,-.628,h,.114,.116,.11,4);
    if(pousse>.55&&n!==i)g.oval(fleur,u,-.714,h+.093,.073,.071,.074,4);
  }
}

// Le décor fixe est indépendant de l'heure, de la présence et des lampes.
// Les deux pans se rejoignent devant le personnage, sans toucher au fond.
export function oriel(f,i){
  const {saillie:w,pas}=travees[f.nom],room=f.rooms[i];
  const shut=fermeture(room),buds=Math.round(8*clamp(f.growth??0));
  const ouvert=[room.aile,room.battant].map(n=>Math.round(15*clamp(n??0)));
  const key=[f.nom,i,shut,buds,...ouvert,room.linge,room.vacant,room.tenant,room.boxes,room.newPot].join('.');
  if(cache.has(key))return cache.get(key);
  const g=new Volume(),mid=-w/2;
  const jamb=.056,haut=pas-.384;
  // Soubassement et larmier, puis les consoles du premier étage.
  g.box(pierre,mid,.71,.253,w,2.25,.618);
  g.box(pierre,mid,.681,.019,w+.162,2.42,.144);
  g.box(zinc,mid,.665,.56,w+.195,2.415,.083);
  if(!i)for(const y of [-.24,1.56])
    g.rod(pierre,[-.095,y,-.436],[-w+.115,y,-.025],.096,.152,4);
  g.box(pierre,mid,.71,pas-.199,w,2.25,.4);
  if(i)g.box(zinc,mid,.656,pas+.026,w+.224,2.49,.129);
  // Le retour a un vrai volume. Les objets occupent l'intervalle de
  // 57 cm entre le fond de la pièce et le châssis du premier plan.
  g.panel(cuisine,[-w,.211,.548],[mid,.211,.548],[mid,.211,haut],[-w,.211,haut]);
  g.panel(fond,[mid,.211,.548],[0,.211,.548],[0,.211,haut],[mid,.211,haut]);
  g.panel(glass,[-w,.214,.548],[-w,1.83,.548],[-w,1.83,haut],[-w,.214,haut]);
  for(const x of [-w,0])g.box(zinc,x,-.105,(haut+.57)/2,jamb,.657,haut-.55);
  g.box(zinc,mid,-.424,haut-.42,w,.057,.058);
  g.box(zinc,mid,-.418,haut-.014,w+.087,.118,.112);
  const decor=decorOriel(f.nom,i);
  if(!room.vacant){
    meubler(g,w,haut,decor,room);
    for(let n=0;n<room.boxes;n++)
      g.box(terre,-.257*w,.019,.78+.368*n,.345,.317,.36);
  }
  for(const side of [-1,1]){
    const angle=ouvert[side<0?0:1]*1.213/15;
    const origine=mid+side*(w*.5-.028),x=origine-side*(w*.5-.049)*Math.cos(angle);
    const fond=-.427,y=fond-(w*.5-.049)*Math.sin(angle);
    g.box(zinc,x,y,(haut+1.052)*.5,.037,.045,haut-1.052);
    if(angle)for(const z of [1.052,haut-.007])g.rod(zinc,[origine,fond,z],[x,y,z],.024,.024,4);
    if(room.vacant)continue;
    const start=mid+side*(w*.5-.021);
    const end=bord(w,side,decor,shut);
    for(let n=0;n<3;n++){
      const a=mix(start,end,n/3),b=mix(start,end,(n+1)/3);
      const y=n%2?-.365:-.33,tug=side*.059*(1-shut);
      g.panel(n===1?pli:rideau,[a,y,haut],[b,-.695-y,haut],
        [b+.45*tug,-.695-y,.596],[a+.45*tug,y,.596]);
    }
  }
  // Le garde-corps et le pot sont extérieurs au rideau.
  g.box(rubber,mid,-.462,.989,w+.073,.051,.041);
  for(const x of [-w,mid,0])g.box(rubber,x,-.458,.764,.032,.039,.452);
  if(!room.vacant&&(!room.tenant||room.newPot))
    jardiniere(g,room.tenant?-.17:-w+.119,buds/8,i);
  if(room.linge){
    const x=mid+.131;
    g.box(rideau,x,-.523,.78,.326,.047,.476);
    g.box(pli,x,-.542,.639,.334,.012,.072);
  }
  const mesh=g.finish();
  if(cache.size>=72)cache.delete(cache.keys().next().value);
  cache.set(key,mesh);
  return mesh;
}

// Un habitant vu à contre-jour. Le coude suit les mains occupées, la
// tête suit le livre ou le bec de l'arrosoir. Aucune pose en mémoire.
export function aLaFenetre(f,i){
  const r=f.rooms[i],t=f.time??0,w=travees[f.nom].saillie;
  const phase=r.person.charCodeAt(0)*.62+2*i;
  const watering=r.action==='water',reading=r.action==='read',closing=r.action==='close';
  const air=r.action==='air',pass=r.action==='pass',invite=r.action==='greet',u=r.phase??.5;
  const poids=smooth(0,.23,u)*(1-smooth(.79,1,u));
  const penche=r.action==='lean'?poids:0;
  const lift=.5+.5*Math.sin(t*1.93+phase);
  const breath=.014*Math.sin(t*1.81+phase),turn=.071*Math.sin(t*.84+phase);
  const g=new Volume(),trajet=pass?smooth(0,1,u)-.5:0;
  const decor=decorOriel(f.nom,i);
  const assis=reading&&decor.type==='fauteuil';
  const x=assis?(decor.position-1)*w:-w+Math.min(.457*w,.423)+trajet*(w+.33)-(invite?.089:0);
  const y=-.087-.225*penche+(pass?.121:0);
  const neck=x-(watering?.096+.058*lift:reading?.064:invite?-.051+turn:.038+turn);
  const z=(reading?1.062:watering?1.28-.106*lift:1.425)+breath-.134*penche;
  if(invite){
    const cx=-.121-.124*poids,cz=1.382-.116*Math.sin(Math.PI*u)+breath;
    g.rod(visiteur,[-.123,.067,.577],[cx,.035,cz],.148,.172,5);
    g.oval(peau,cx-.041,.049,cz+.181,.112,.104,.143,5);
    g.oval(cheveux,cx+.008,.051,cz+.248,.116,.119,.101,5);
  }
  g.rod(habit,[x+.052,y,.59],[neck,y,z],.143,.195,6);
  const head=[neck-.04,y-.004-.141*penche,z+(reading?.124:.176)-.046*penche];
  g.oval(peau,...head,.118,.107,.144,5);
  g.oval(cheveux,head[0]+.037,head[1],head[2]+.057,.128,.124,.113,5);
  if(phase%2>1)g.oval(cheveux,head[0]+.127,y,head[2]+.093,.079,.093,.092,4);
  let hand;
  if(watering){
    const a=lift*.91,b=1.285-.094*lift;
    hand=[-w+.174,-.284,b+.132];
    g.rod(arrosoir,[-w+.13,-.394,b-.093],[-w+.13,-.394,b+.079],.106,.108,5);
    g.rod(arrosoir,hand,[-w+.104,-.381,b+.034],.029,.026,4);
    const spout=[-w-.055,-.58,b+.133-.198*a];
    g.rod(arrosoir,[-w+.088,-.39,b-.043],spout,.034,.023,4);
    if(a>.44)for(let k=0;k<3;k++){
      const fall=(t*2.7+.333*k)%1;
      g.oval(eau,spout[0]+.039*fall,-.599,spout[2]-.452*fall*fall,.017,.017,.041,3);
    }
  }else if(reading){
    const cycle=(r.phase??0)*20%1;
    const tourne=smooth(.96,.98,cycle)*(1-smooth(.98,1,cycle));
    hand=[Math.max(-w+.151,neck-.225),-.251,1.061+breath+.032*tourne];
    const [u,v,h]=hand;
    for(const s of [-1,1])
      g.panel(page,[u,v,h],[u+.134*s,v,h+.066],[u+.134*s,v+.264,h+.066],[u,v+.264,h]);
    if(tourne>0)g.panel(page,[u,v,h],[u+.12*(1-tourne),v,h+.066+.102*tourne],
      [u+.12*(1-tourne),v+.21,h+.066+.102*tourne],[u,v+.21,h]);
  }else if(closing){
    hand=[bord(w,-1,decor,fermeture(r)),-.311,z+.202+.06*lift];
  }else if(air){
    const k=u<.5?r.aile:r.battant;
    hand=[-w/2+.116*Math.sin(u*6.28),-.387-.165*k,1.611+.12*lift];
  }else if(pass)hand=[x-.045,y-.128,.703];
  else if(invite)hand=[-.293,y-.094,1.163+.184*lift];
  else hand=[-w+.111,-.364-.112*penche,1.016];
  const elbow=[x+.064,-.237,closing?z+.017:z-.27];
  g.rod(habit,[neck,y-.109,z-.024],elbow,.083,.061,4);
  g.rod(habit,elbow,hand,.067,.046,4);
  g.oval(peau,...hand,.053,.041,.059,4);
  return g.finish();
}
