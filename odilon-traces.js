// Le carnet reconstruit un objet à partir du jour de sa pose. Un échantillon
// à midi, un autre après trois semaines et une lecture en sens inverse
// racontent donc la même histoire. Les emplacements évitent les bateaux,
// les portes, les conteneurs et la bande de marche le long des potelets.
import {cle,tirage} from './odilon-hasard.js';
import {calendrier} from './odilon-adresses.js';
import {typical} from './odilon-meteo.js';
import {sun} from './odilon-soleil.js';

const cache=new Map();
const heure=3600,jour=24*heure;
const adresses={
  works:[['pain',318.2],['porche',337.1],['cour',407.1],['bureau',426.1]],
  pane:[['pain',326.99],['bureau',432.4],['cour',414.49]],
  bicycle:[['pain',332.35],['porche',341.84],['cour',411.9]],
  poster:[['cour',413.12],['bureau',430.65],['porche',344.02],['pain',336.1]],
  glove:[['pain',320.474],['porche',339.422],['cour',409.474],['bureau',428.422]],
  carton:[['pain',322.55],['porche',345.13],['bureau',430.75],['cour',421.19]],
  chair:[['porche',343.39],['pain',327.66],['cour',412.98]]
};

// Pour un carton mouillé on ne peut pas se contenter de la pluie présente.
// Retenir le premier créneau qui l'a détrempé, même après le retour du soleil.
function detrempe(a,b){
  let cumul=0;
  for(let t=a;t<b;t+=1200){
    cumul+=typical(t*1000,sun(t*1000)).rate/3;
    if(cumul>.74)return t+840;
  }
  return Infinity;
}

function preparer(plan){
  const {seed,day,base}=plan;
  const calendrierDuJour=[];
  const ici=(d,h)=>calendrier(seed,d).base+Math.round(h*heure);
  // Un événement appartient à un lot de jours. Le précédent peut encore
  // être présent aujourd'hui, et les réparations laissent plusieurs traces.
  function serie(kind,sel,periode,jours,build,profondeur=1){
    const lieux=adresses[kind],famille=cle(seed,sel),cycle=Math.floor(day/periode);
    for(let i=cycle;i>=cycle-profondeur;i--){
      const id=cle(famille,i),r=n=>tirage(id,80+n);
      let date=i*periode+Math.floor(r(0)*periode*.69);
      if(kind==='works'||kind==='pane')while(calendrier(seed,date).weekend)date++;
      if(date>day||date+jours<day)continue;
      const [nom,v]=lieux[(i+famille)%lieux.length];
      const at=(d,h)=>ici(date+d,h);
      const objet={nom,v,id,kind,date,teinte:cle(id,4)%4};
      const etape=(stage,start,end,options)=>{
        // Couvrir les heures du changement d'heure sans raccourcir les nuits.
        if(start<base+jour+heure&&end>base-heure&&end>start)
          calendrierDuJour.push({...objet,stage,start,end,...options});
      };
      build({date,r,at,etape});
    }
  }
  serie('works',5421,166,476,({at,r,etape})=>{
    const chantier=2+Math.floor(4*r(1)),fin=chantier+2+Math.floor(3*r(2));
    const a=at(0,8+5*r(3)),b=at(chantier,7.3+r(4)),c=at(fin,14+3*r(5));
    etape('paint',a,b);
    etape('barrier',b,c);
    // Le joint sombre s'éclaircit peu à peu dans le couloir des passants.
    etape('patch',c,at(fin+440,8));
  },3);
  serie('pane',5422,219,12,({date,at,r,etape})=>{
    const a=at(0,10+6*r(1)),b=a+5000+Math.round(3900*r(2));
    let pose=3+Math.floor(6*r(3));
    while(calendrier(seed,date+pose).weekend)pose++;
    const c=at(pose,9+4*r(4));
    etape('crack',a,b);etape('board',b,c);etape('repair',c,c+4300);
  });
  serie('bicycle',5423,137,45,({at,r,etape})=>{
    const a=at(0,8+10*r(1)),b=at(12+Math.floor(r(2)*6),8+r(3));
    const c=at(24+Math.floor(r(4)*8),21+r(5));
    etape('locked',a,b);etape('flat',b,c);
    etape('stripped',c,at(34+Math.floor(r(6)*10),9+r(7)));
  });
  serie('poster',5424,41,21,({at,r,etape})=>{
    const a=at(0,11+9*r(1)),b=at(4+Math.floor(5*r(2)),8+8*r(3));
    const c=at(10+Math.floor(4*r(4)),9+6*r(5));
    etape('pasted',a,b);etape('torn',b,c);etape('scrap',c,at(17+Math.floor(r(6)*4),10));
  });
  serie('glove',5425,23,3,({date,at,r,etape})=>{
    const mois=calendrier(seed,date).month;
    if(mois>3&&mois<11)return;
    const a=at(0,7.6+7*r(1)),b=a+Math.round(127+1810*r(2)),retrouve=r(3)<.66;
    etape('lost',a,b);
    etape('rail',b,retrouve?b+Math.round(1600+5400*r(4)):at(2,6.45),{retrouve});
  });
  serie('carton',5426,13,2,({at,r,etape})=>{
    const a=at(0,16+4*r(1)),b=at(1,6.2+r(2)),c=detrempe(a,b);
    etape('open',a,Math.min(c,b));etape('flat',c,b);
  });
  serie('chair',5427,9,1,({date,at,r,etape})=>{
    if(calendrier(seed,date).saison==='winter')return;
    const a=at(0,11.3+3*r(1)),b=at(0,16.3+3*r(2));
    etape('out',a,Math.min(detrempe(a,b),b));
  });
  return calendrierDuJour;
}

export function incidents(plan,t){
  const key=plan.seed+'/'+plan.day;
  let liste=cache.get(key);
  if(!liste){
    liste=preparer(plan);
    if(cache.size>=20)cache.delete(cache.keys().next().value);
    cache.set(key,liste);
  }
  return liste.filter(e=>t>=e.start&&t<e.end);
}
