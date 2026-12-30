// Les travées sont vues presque de profil. Le retour vitré, perpendiculaire
// à la rue, donne sur le balcon. La grande baie s'ouvre côté chaussée.
import {Volume} from './odilon-volumes.js';
import {materials} from './odilon-vehicules.js';
import {travees} from './odilon-adresses.js';
import {clamp,mix} from './odilon-stage.js';

const {glass,steel,rubber,bag}=materials;
export const pierre=32,zinc=33,terre=34,feuillage=35,fleur=36,
  fond=40,abatJour=41,rideau=42,pli=43,habit=44,peau=45,cheveux=46,
  arrosoir=47,eau=48,page=49;
const cache=new Map();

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
  const shut=Math.round(24*clamp(room.curtain??0)),buds=Math.round(8*clamp(f.growth??0));
  const key=[f.nom,i,shut,buds].join('.');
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
  g.panel(fond,[-w,.211,.548],[0,.211,.548],[0,.211,haut],[-w,.211,haut]);
  g.panel(glass,[-w,.214,.548],[-w,1.83,.548],[-w,1.83,haut],[-w,.214,haut]);
  for(const x of [-w,0])g.box(zinc,x,-.105,(haut+.57)/2,jamb,.657,haut-.55);
  g.box(zinc,mid,-.424,haut-.42,w,.057,.058);
  g.box(zinc,mid,-.418,haut-.014,w+.087,.118,.112);
  const lamp=-.257*w;
  g.box(bag,lamp,.095,.805,.283,.183,.515);
  g.box(zinc,lamp,.092,1.274,.036,.035,.416);
  g.rod(abatJour,[lamp,.079,1.35],[lamp,.079,1.572],.16,.111,6);
  for(const side of [-1,1]){
    const start=mid+side*(w*.5-.021);
    const end=mid+side*(1-shut/24)*(w*.5-.111);
    for(let n=0;n<3;n++){
      const a=mix(start,end,n/3),b=mix(start,end,(n+1)/3);
      const y=n%2?-.365:-.33,tug=side*.059*(1-shut/24);
      g.panel(n===1?pli:rideau,[a,y,haut],[b,-.695-y,haut],
        [b+.45*tug,-.695-y,.596],[a+.45*tug,y,.596]);
    }
  }
  // Le garde-corps et le pot sont extérieurs au rideau.
  g.box(rubber,mid,-.462,.989,w+.073,.051,.041);
  for(const x of [-w,mid,0])g.box(rubber,x,-.458,.764,.032,.039,.452);
  jardiniere(g,-w+.119,buds/8,i);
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
  const lift=.5+.5*Math.sin(t*1.93+phase);
  const breath=.014*Math.sin(t*1.81+phase),turn=.071*Math.sin(t*.84+phase);
  const g=new Volume(),x=-w+Math.min(.457*w,.423),y=-.087;
  const neck=x-(watering?.096+.058*lift:reading?.064:.038+turn);
  const z=(reading?1.062:watering?1.28-.106*lift:1.425)+breath;
  g.rod(habit,[x+.052,y,.59],[neck,y,z],.143,.195,6);
  const head=[neck-.04,y-.004,z+(reading?.124:.176)];
  g.oval(peau,...head,.118,.107,.144,5);
  g.oval(cheveux,head[0]+.037,y,head[2]+.057,.128,.124,.113,5);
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
    hand=[Math.max(-w+.151,neck-.225),-.251,1.061+breath];
    const [u,v,h]=hand;
    for(const s of [-1,1])
      g.panel(page,[u,v,h],[u+.134*s,v,h+.066],[u+.134*s,v+.264,h+.066],[u,v+.264,h]);
  }else if(closing){
    hand=[-w+.105+(w/2-.105)*clamp(r.curtain??0),-.311,z+.202+.06*lift];
  }else hand=[-w+.111,-.364,1.016];
  const elbow=[x+.064,-.237,closing?z+.017:z-.27];
  g.rod(habit,[neck,y-.109,z-.024],elbow,.083,.061,4);
  g.rod(habit,elbow,hand,.067,.046,4);
  g.oval(peau,...hand,.053,.041,.059,4);
  return g.finish();
}
