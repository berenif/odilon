// Petits volumes indépendants de la devanture. Chaque objet repose sur la
// pente locale, dans les trente à quarante centimètres réservés aux potelets.
import {section} from './odilon-voie.js';
import {Volume} from './odilon-volumes.js';
import {lieux} from './odilon-adresses.js';
import {materials} from './odilon-vehicules.js';
import {bas,haut} from './odilon-gant.js';

const {steel,plate,rubber,bag,coat,glass}=materials;
export const brique=56,frais=57,bitume=58,ciment=59,affiche=60,carmin=61,carton=62,humidite=63;
export const pigments=[0xe57733,0x444349,0x606062,0x787777,0x338389,0xc64339,0xb18657,0x7b5b40];
const cache=new Map();

// Le tracé de la découpe laisse place aux tréteaux de protection. La
// réparation restera plusieurs saisons, jusqu'à se fondre dans le granit.
function chaussee(g,stage,age,sol){
  const plat=(m,a,b,c,d,h)=>g.panel(m,sol(a,b,h),sol(c,b,h),sol(c,d,h),sol(a,d,h));
  if(stage==='paint'){
    for(const y of [-.85,.85])plat(brique,.03,y,.55,y+.055,.02);
    for(const x of [.03,.495])plat(brique,x,-.85,x+.055,.85,.02);
    // Flèche de repérage sur le trottoir.
    g.panel(brique,sol(.58,0,.022),sol(.9,-.145,.022),sol(.9,.145,.022));
  }else if(stage==='patch'){
    plat(bitume,.03,-.87,.55,.91,.016);
    for(let i=0;i<3;i++)plat(age===0?frais:age<3?bitume:ciment,
      .058,-.84+.58*i,.522,-.288+.58*i,.019);
  }else{
    plat(frais,.02,-.88,.41,.88,.015);
    for(const s of [-1,1]){
      const [x,y,z]=sol(.21,1.08*s,0);
      g.box(rubber,x,y,z+.035,.395,.246,.07);
      g.box(brique,x,y,z+.524,.076,.085,.982);
      g.box(plate,x,y,z+.672,.104,.094,.132);
      // Fanion vu de face même si les lisses sont vues de profil.
      g.box(brique,x,y,z+.984,.397,.106,.236);
      g.box(plate,x,y,z+.984,.163,.123,.212);
      g.rod(brique,sol(.388,s*.24,.013),sol(.21,s*1.08,.706),.029,.026,4);
    }
    for(const z of [.35,.815]){
      for(let j=0;j<7;j++){
        const a=-1.05+.3*j;
        g.rod(j%2?plate:brique,sol(.21,a,z),sol(.21,a+.3,z),.065,.065,4);
      }
    }
  }
}

function bicyclette(g,stage){
  const retire=stage==='stripped',plat=stage!=='locked';
  const point=(y,h,x=0)=>[.224+.137*y+x,y,h-(plat?.067*(.5-y):0)];
  for(const s of [-1,1]){
    if(retire&&s===1)continue;
    const c=point(s*.531,.349);
    const bord=i=>{
      const a=i*Math.PI/6,y=.323*Math.sin(a),z=.323*Math.cos(a);
      return [c[0]+y*.137,c[1]+y,Math.max(.019,c[2]+z)];
    };
    for(let i=0;i<12;i++){
      g.rod(rubber,bord(i),bord(i+1),.029,.029,4);
      if(i%3===0)g.rod(steel,c,bord(i),.01,.01,3);
    }
  }
  const a=point(-.531,.349),b=point(.531,.349),c=point(-.02,.31);
  const d=point(-.175,.803),e=point(.347,.842);
  for(const [u,v] of [[a,c],[a,d],[c,d],[d,e],[c,e],[b,e]])g.rod(affiche,u,v,.033,.026,4);
  g.rod(steel,d,point(-.208,1),.025,.025,4);
  g.oval(bag,...point(-.221,1),.078,.123,.04,5);
  g.rod(steel,e,point(.298,1.05),.025,.025,4);
  g.rod(rubber,point(.298,1.05,-.187),point(.298,1.05,.122),.029,.03,4);
  // Antivol en U autour du cadre. L'étiquette précède l'enlèvement.
  g.rod(steel,[.091,-.13,0],[.091,-.13,.718],.035,.035,5);
  g.box(rubber,.17,-.135,.646,.192,.088,.054);
  if(plat)g.box(plate,.18,-.247,.653,.223,.051,.157);
}

function vitrier(g,stage){
  if(stage==='crack'){
    const cible=[-.243,-.219,1.476];
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      const bout=[-.27,.43*Math.sin(a),1.42+.85*Math.cos(a)];
      g.rod(plate,cible,bout,.028,.012,3);
    }
    for(const s of [-1,1])
      g.rod(brique,[-.288,-.47,1.41+s*.48],[-.288,.44,1.41-s*.48],.049,.039,4);
  }else if(stage==='board'){
    g.box(carton,-.243,0,1.423,.159,1.059,2.38);
    for(const z of [.386,1.447,2.47])g.box(bag,-.342,0,z,.063,1.12,.082);
    g.box(plate,-.367,-.11,1.666,.041,.307,.271);
    g.rod(bag,[-.376,-.486,.413],[-.376,.451,2.393],.052,.052,4);
  }else{
    g.box(glass,-.251,0,1.375,.078,.953,2.53);
    for(const s of [-1,1]){
      const pied=[-.409,s*.371,.003];
      g.rod(steel,pied,[-.272,s*.371,2.064],.037,.039,4);
      g.oval(brique,-.365,s*.271,1.388,.085,.098,.098,5);
    }
    g.box(carmin,-.306,-.625,.164,.326,.551,.323);
    g.box(steel,-.306,-.625,.331,.358,.583,.069);
  }
}

function divers(g,kind,stage){
  if(kind==='poster'){
    // Un pan déchiré se décolle du mur, puis ne reste que le bord collé.
    const bas=stage==='scrap'?1.738:stage==='torn'?1.268:.845;
    const retour=stage==='pasted'?-.194:-.421;
    g.box(carton,-.098,0,1.406,.113,1.039,1.436);
    g.panel(affiche,[retour,-.48,bas],[-.179,.481,bas-.091],[-.179,.481,2.075],[-.179,-.48,2.075]);
    if(stage!=='scrap'){
      g.box(plate,-.223,.022,1.887,.042,.796,.081);
      g.box(plate,-.223,-.08,1.719,.042,.593,.069);
      g.panel(brique,[retour-.042,-.438,bas],[-.226,.415,bas],[-.243,.411,1.539]);
    }
  }else if(kind==='chair'){
    for(const s of [-1,1]){
      const x=.217+.155*s;
      g.rod(steel,[x,-.192,.002],[x,.212,.87],.026,.028,4);
      g.rod(steel,[x,.211,.002],[x,-.169,.445],.026,.028,4);
    }
    g.box(affiche,.212,-.014,.458,.403,.384,.055);
    g.box(affiche,.212,.181,.789,.39,.069,.178);
  }else if(kind==='glove'){
    const perche=stage==='rail',{x,h:z}=perche?haut:bas;
    g.oval(carmin,x,0,z,.084,.127,.046,5);
    for(let n=-2;n<=1;n++)g.rod(carmin,[x+n*.033,-.074,z],
      [x+n*.043,-.19+.013*n*n,z-(perche?.09:.013)],.024,.019,3);
    g.oval(carmin,x+.088,-.063,z,.039,.081,.036,4);
    g.box(plate,x,.091,z,.161,.029,.076);
  }else if(kind==='carton'){
    const plat=stage==='flat',h=plat?.092:.489;
    const mat=plat?humidite:carton;
    g.box(bag,.2,0,.028,.377,.526,.044);
    for(const s of [-1,1]){
      g.box(mat,.2+s*.18,0,h*.5,.035,.525,h);
      g.box(mat,.2,s*.26,h*.5,.396,.028,h);
      g.panel(mat,[.014,.26*s,h],[.399,.26*s,h],[.399,.43*s,h*.675],[.014,.43*s,h*.675]);
    }
    g.box(plate,.212,-.279,h*.5,.175,.026,h*.43);
    if(plat)g.box(mat,.212,0,h,.391,.47,.045);
  }
}

export function mobilier(e,t){
  if(e.kind==='glove'&&e.x!=null){
    const {mesh,pose}=mobilier({...e,x:undefined},t),origine=e.stage==='rail'?haut:bas;
    return {mesh,pose:{u:pose.u+e.x-origine.x,v:pose.v+(e.y??0),z:pose.z+e.h-origine.h,angle:0}};
  }
  const age=e.stage==='patch'?Math.min(3,Math.floor((t-e.start)/(70*86400))):0;
  const key=[e.kind,e.stage,e.v,age].join('.');
  if(cache.has(key))return cache.get(key);
  const {east,z}=section(e.v),g=new Volume();
  const sol=(x,y,h)=>[x,y,section(e.v+y).z-z+h];
  if(e.kind==='works')chaussee(g,e.stage,age,sol);
  else if(e.kind==='pane')vitrier(g,e.stage);
  else if(e.kind==='bicycle')bicyclette(g,e.stage);
  else divers(g,e.kind,e.stage);
  const u=e.kind==='pane'||e.kind==='poster'?lieux[e.nom].u:east;
  const resultat={mesh:g.finish(),pose:{u,v:e.v,z:z+.14,angle:0}};
  if(cache.size>=80)cache.delete(cache.keys().next().value);
  cache.set(key,resultat);
  return resultat;
}
