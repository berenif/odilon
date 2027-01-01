import {Volume} from './odilon-volumes.js';
import {lengths} from './odilon-trafic.js';

// Les feux font partie des carrosseries. Les mêmes cotes servent aux reflets.
// Dès 32, les vitrines ont leur propre palette, indépendante des voyageurs.
export const materials={paint:0,glass:1,rubber:2,steel:3,tail:4,plate:5,headlamp:6,
  brake:7,sign:8,indicator:9,coat:10,boots:11,hair:12,face:13,cloth:14,lining:15,bag:16,
  indicatorLeft:17,fur:18,screen:19,collar:20,neck:21,
  brow:22,lips:23,fold:24,trim:25,socket:26,beard:27,iris:28,lid:29,lock:30,reverse:31,
  alloy:32,saddle:33,spoke:34,seal:35,rim:36,tyre:37,smoke:38,
  panel:39,edge:40,band:41,lens:42,
  seam:43,leather:44,canvas:45,canopy:46,gore:47,leaf:48,fruit:49};
const {paint,glass,rubber,steel,tail,plate,headlamp,brake,sign,indicator,indicatorLeft,
  alloy,seal,rim,tyre,smoke,panel,edge,band,lens}=materials;

export function bodywork(type){
  const half=lengths[type]*.5,van=type==='van',estate=type==='estate',taxi=type==='taxi';
  const compact=type==='compact',saloon=taxi||type==='saloon';
  const w=van?.984:estate?.91:saloon?.894:compact?.804:.85;
  const roof=van?2.19:estate?1.62:saloon?1.412:compact?1.558:1.518;
  const waist=van?1.03:compact?.899:saloon?.933:.924;
  const radius=van?.356:compact?.281:estate?.337:saloon?.323:.303;
  const rear=-half+(van?.987:compact?.627:saloon?.921:estate?.908:.747);
  const front=half-(van?.932:compact?.675:saloon?.889:estate?.863:.78);
  return {half,w,roof,waist,van,estate,taxi,saloon,compact,radius,rear,front,track:w-.109};
}

// Un tour de pneu inclut les deux flancs et le décrochement de la jante.
// Le point le plus bas reste sur le bitume aux quatre coins du véhicule.
const cercle=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)]);
function roue(g,{w,radius:r,van,taxi,estate,compact,front,rear,track},s,y){
  const start=g.vertices.length,first=g.faces.length*3/4;
  let prev;
  const point=(d,a,b)=>g.point(s*(w+d),y+a*r,r+b*r);
  for(const [d,k,mat] of [[-.206,.87,tyre],[-.186,1,tyre],[-.039,1,tyre],
    [-.011,.913,tyre],[-.009,.677,tyre],[-.008,.62,rim],[-.032,.57,alloy]]){
    const row=cercle.map(([a,b])=>point(d,a*k,b*k));
    if(prev)g.join(prev,row,mat);
    else g.face(tyre,...row);
    prev=row;
  }
  g.face(seal,...prev);
  const debut=g.vertices.length;
  const count=van?10:taxi?9:estate?7:compact?6:5;
  for(let i=0;i<count;i++){
    const p=(j,k)=>{
      const t=(i+j)*2*Math.PI/count;
      return point(-.012,k*Math.cos(t),k*Math.sin(t));
    };
    const largeur=van?.62:compact?.47:taxi?.29:.236;
    g.face(van?alloy:rim,p(-.09,.135),p(0,.622),p(largeur,.622),p(largeur+.23,.135));
  }
  g.rotation(debut,y,r);
  const moyeu=van?.435:compact?.278:.183;
  g.rod(alloy,[s*(w-.036),y,r],[s*(w-.005),y,r],r*(moyeu+.033),r*moyeu,16);
  g.rod(van?seal:steel,[s*(w-.006),y,r],[s*w,y,r],r*.127,r*.106,8);
  // Le pneu entier pivote autour de la fusée. Seuls les rayons roulent.
  g.rotations.at(-1).wheel={start,first,end:g.vertices.length,last:g.faces.length*3/4,
    x:s*track,front:y===front,wheelbase:front-rear};
}

// Quatre quarts de tour à chaque niveau. Les repères des extrémités
// donnent une lèvre continue au capot, aux optiques et au pare-chocs.
const angles=[0,.31,.57,.76,.874,.946,.985,1];
const retour=t=>.073*t*t+.168*t**12;
function tour(w,arriere,avant,rayon,flanc,point){
  const row=[];
  for(const s of [1,-1]){
    const y=s===1?avant:arriere;
    for(const t of angles)row.push(point(s*t*w,y-s*rayon*retour(t),s,t));
    for(const v of flanc(s))row.push(point(s*w,v,0,1));
    const fin=s===1?arriere:avant;
    for(let i=angles.length-1;i>0;i--){
      const t=angles[i];
      row.push(point(s*t*w,fin+s*rayon*retour(t),-s,t));
    }
  }
  return row;
}

function caisse(g,forme){
  const {w,half:l,waist:z,radius:r,front,rear,van,compact}=forme;
  const axe=[rear,front],rayon=r+.037;
  const flanc=[];
  for(const y of axe){
    flanc.push(y-rayon-.016);
    for(let i=0;i<=10;i++)flanc.push(y-rayon*Math.cos(i*Math.PI/10));
    flanc.push(y+rayon+.016);
  }
  const cote=s=>s>0?flanc.slice().reverse():flanc;
  const haut=van?.882:compact?.74:.784;
  let prev;
  const bas=(y)=>{
    const d=Math.min(Math.abs(y-front),Math.abs(y-rear));
    return d>rayon+.001?.153:r+Math.sqrt(Math.max(0,rayon*rayon-d*d));
  };
  for(const [k,retrait,bout,mat] of [[0,.047,.063,rubber],[.114,.024,.024,rubber],
    [.48,.003,0,paint],[.81,0,.012,paint],[1,.018,.051,paint]]){
    const ids=tour(w-retrait,-l+bout,l-bout,1,cote,(x,y,e,t)=>{
      const h=bas(y),arche=h>.16;
      const hauteur=haut+(e===-1?.026:0)*(1-t*t)-(e===1?.018:0)*(1-t*t);
      return g.point(x+(arche?Math.sign(x)*retrait*.74:0),y,h+(hauteur-h)*k);
    });
    if(prev)g.join(prev,ids,mat);
    prev=ids;
  }
  // Fond sombre dans le passage des roues, en retrait du flanc.
  g.hull(rubber,[[.146,w-.223,-l+.212,l-.212],[haut-.058,w-.211,-l+.197,l-.197]]);
  for(const s of [-1,1])for(const y of axe)roue(g,forme,s,y);
  const a=-l+(van?.043:forme.saloon?.704:compact?.153:.185);
  const b=l-(van?.526:forme.saloon?1.099:compact?.65:.905);
  const p=tour(w-.042,a,b,1.08,cote,(x,y,e,t)=>{
    // Les points intermédiaires des flancs restent dans la même
    // proportion même quand la baie avance au-dessus du capot.
    if(!e)y=a+.26+(b-a-.52)*(y+l-.292)/(2*l-.584);
    return g.point(x,y,z-.013*t*t);
  });
  g.join(prev,p,paint);
  g.face(paint,...p);
  return {a,b};
}

// Le troisième feu stop épouse le profil arrière entre ses deux bords.
// Reprendre chaque changement de pente, y compris au joint du pavillon.
function feuStop(g,profil,h){
  const bas=h-.113-.035/2,haut=bas+.035,niveaux=[];
  for(let i=1;i<profil.length;i++){
    const [z0,y0]=profil[i-1],[z1,y1]=profil[i];
    if(z1<=bas||z0>=haut)continue;
    const niveau=z=>{
      const y=y0+(y1-y0)*(z-z0)/(z1-z0);
      // La lentille dépasse de 6 mm et le boîtier entre dans la caisse.
      niveaux.push([z,.194,y-.006,y+.012,.003]);
    };
    if(z0<=bas)niveau(bas);
    niveau(Math.min(z1,haut));
  }
  g.hull(brake,niveaux);
}

// Verrière à double courbure. Les montants, la vitre et le pavillon
// partagent les mêmes arêtes, jusque dans les angles du pare-brise.
function pavillon(g,forme,{a,b}){
  const {w,waist:z,roof:h,van,estate,saloon,compact}=forme;
  const arriere=a+(van?.049:saloon?.702:estate?.312:compact?.311:.476);
  const avant=b-(van?.625:compact?.678:saloon?.813:.779);
  const profil=[];
  let prev;
  for(const [u,large,debord,mat] of [[0,.036,.014,paint],[.064,.051,0,paint],
    [.105,.058,-.014,seal],[.46,van?.074:.102,-.019,glass],
    [.863,van?.093:.166,-.007,glass],[.893,van?.103:.183,.023,seal],
    [.949,van?.134:.218,.123,paint],[.981,van?.201:.318,.208,paint],
    [1,van?.318:.461,.272,paint]]){
    const v=Math.min(1,u/.9);
    const galbe=v*(1-v);
    const y0=a+(arriere-a)*v+debord-(van?.026:.152)*galbe;
    const y1=b+(avant-b)*v-debord+.14*galbe;
    const k=van?.66:1-.49*v;
    const cote=s=>{
      const milieu=van?b-1.189:Math.min(-.154+v*.028,y1-.465);
      if(u>.90){
        const n=estate?4:2;
        const line=Array.from({length:n},(_,i)=>y0+.241*k+(i+1)*(y1-y0-.482*k)/(n+1));
        return s>0?line.reverse():line;
      }
      const line=[milieu-.055,milieu+.055];
      if(estate)line.unshift(y0+.528,y0+.598);
      return s>0?line.reverse():line;
    };
    const points=[];
    const row=tour(w-large,y0,y1,k,cote,(x,y,e,t)=>{
      const f=1-(2*(y-y0)/(y1-y0)-1)**2;
      const courbe=.026*f*(1-u)*v;
      const z0=z+(h-z)*u-.018*t*t-.031*(1-f);
      if(e===-1&&t===0)profil.push([z0,y]);
      points.push({e,t,y});
      return g.point(x+Math.sign(x)*courbe,y,z0);
    });
    let types=mat;
    if(mat===glass||mat===seal){
      types=points.map(({e,t,y},i)=>{
        const q=points[(i+1)%row.length];
        if(e&&e===q.e){
          if(van&&e<0||Math.min(t,q.t)>=.874)return paint;
          if(Math.min(t,q.t)>=.76)return seal;
          return mat===glass&&e<0?smoke:mat;
        }
        if(van&&Math.max(y,q.y)<b-1.2)return paint;
        if(!e&&!q.e&&Math.abs(y-q.y)<.13)return seal;
        return mat===glass&&!van&&(y+q.y)/2<-.27?smoke:mat;
      });
    }
    if(prev)g.join(prev,row,types);
    prev=row;
  }
  const sommet=g.point(0,(arriere+avant)/2,h+.012);
  for(let i=0;i<prev.length;i++)g.face(paint,prev[i],prev[(i+1)%prev.length],sommet);
  feuStop(g,profil,h);
  return {arriere,avant};
}

// Le même dessin s'inscrit dans la surface fournie par la porte.
// À l'arrière chaque battant porte une moitié du cadre, ouverte au centre.
function enseigne(g,motif,coin,debut,fin,battant=false){
  const bande=(x0,x1,z0,z1)=>{
    g.panel(plate,coin(x0,z0),coin(x1,z0),coin(x1,z1),coin(x0,z1));
  };
  if(motif==='frame'){
    const bas=battant?1.18:1.22,haut=battant?1.82:1.936,t=.12;
    bande(debut,fin,bas,bas+t);
    bande(debut,fin,haut-t,haut);
    bande(fin-t,fin,bas+t,haut-t);
    if(!battant)bande(debut,debut+t,bas+t,haut-t);
  }else{
    for(const z of [1.22,1.53])bande(debut,fin,z,z+.159);
  }
}

function battants(g,a,motif){
  const centre=.378,largeur=.705,epaisseur=.068,y=a+.033;
  const peau=y-epaisseur/2,bord=largeur/2-.025;
  for(const s of [-1,1]){
    g.box(panel,s*centre,a+.043,1.445,.743,.073,.994);
    g.box(paint,s*centre,y,1.445,largeur,epaisseur,.961);
    g.box(rubber,s*.11,a-.008,1.03,.15,.045,.054);
    // Un millimètre devant la peinture pour séparer les deux profondeurs.
    if(motif)enseigne(g,motif,(x,z)=>[s*x,peau-.001,z],centre-bord,centre+bord,true);
  }
  g.box(rubber,0,a+.023,1.216,.026,.072,1.591);
}

// Les flancs gardent une ligne de lumière au-dessus des poignées.
// L'arrière de la porte s'arrête sur le passage de roue.
function portes(g,{w,rear,front,waist,roof,van,compact,radius},base,s,motif){
  const pied=van?base.b-1.189:-.154;
  const ax=rear+radius+.07,bx=front-radius-.054;
  const h=waist-.118;
  const point=(y,z,d=0)=>{
    const creux=Math.max(0,z-(van?.73:.657))*.113+Math.max(0,.41-z)*.084;
    return [s*(w+.006-creux+d),y,z];
  };
  function trait(mat,r,...path){
    for(let i=1;i<path.length;i++)g.rod(mat,path[i-1],path[i],r,r,4);
  }
  const poignee=y=>{
    g.oval(panel,...point(y,h,.007),.021,.096,.032,8);
    g.rod(van?seal:edge,point(y-.071,h+.008,.026),point(y+.071,h+.008,.026),.019,.016,6);
  };
  const haut=waist+.007;
  const joint=(y,z)=>point(y,z,.005);
  trait(panel,.009,joint(pied,haut),joint(pied,.464),joint(pied+.017,.246));
  trait(panel,.009,joint(base.b-.08,haut),joint(bx+.034,.682),joint(bx,.244));
  trait(panel,.014,point(ax,.235),point(bx,.235));
  trait(edge,.012,point(ax,.271),point(bx,.271));
  poignee(pied+.149);
  if(van){
    const flanc=(y,z)=>[s*(w-.027-.071*(z-waist)),y,z];
    trait(panel,.013,flanc(pied,waist),flanc(pied,roof-.161),
      flanc(-.875,roof-.161),flanc(-.905,waist),joint(-.905,.273));
    const debut=base.a+.231,fin=pied-.089;
    trait(alloy,.023,flanc(debut,1.173),flanc(fin,1.173));
    if(motif){
      const coin=(y,z)=>[s*(w-.034-.057*(z-1.013)),y,z];
      // Arrêter les bandes à la glissière, avant la vitre de cabine.
      if(motif==='frame')enseigne(g,motif,coin,-1.65,-.03);
      else enseigne(g,motif,coin,debut,fin);
    }
    trait(seal,.026,point(pied-.11,.848,.012),point(pied-.11,.998,.012));
    g.box(seal,s*w,.104,.354,.017,2.369,.076);
  }else if(!compact){
    const fin=rear+.105;
    trait(panel,.009,joint(fin,haut),joint(fin+.087,.706),joint(ax-.022,.536),joint(ax,.255));
    poignee(fin+.212);
  }
  trait(edge,.009,point(rear+.03,h+.061),point(base.b-.07,h+.061));
}

// Les optiques suivent le retour du pare-chocs sur l'aile.
// Les lentilles et leurs halos suivent la même courbe de pare-chocs.
function optique({w,half,van,compact,saloon},avant){
  const haut=avant?.689:van?.947:compact?.806:.755;
  const bas=avant?.562:van?.476:compact?.556:.635;
  const bord=avant?.512:van?.781:compact?.726:saloon?.432:.582;
  const pente=van&&!avant?.066:.198;
  function point(t,z,d=0){
    const y=half-retour(t)-Math.max(0,z-.589)*pente;
    return [t*w,(avant?1:-1)*(y+.013+d),z];
  }
  return {haut,bas,bord,point};
}

export function foyer(forme,avant,clignotant=false){
  const {haut,bas,bord,point}=optique(forme,avant);
  const t=clignotant?.906:(bord+.982)*.5;
  const z=clignotant?haut-.028:(haut+bas)*.5;
  return point(t,z+.041*(t-bord)/(1-bord),clignotant?.019:.009);
}

function faceAvantArriere(g,forme,e,live){
  const {half:l}=forme,avant=e===1;
  const {haut,bas,bord,point}=optique(forme,avant);
  for(const s of [-1,1]){
    const couleur=avant?headlamp:tail;
    function bande(m,x0,x1,z0,z1,d){
      let prev;
      for(let i=0;i<=6;i++){
        const f=i/6,t=x0+(x1-x0)*f,biais=.041*(t-bord)/(1-bord);
        const epaule=Math.min((z1-z0)*.24,.037);
        const row=[point(s*t,z0+biais+epaule*Math.abs(2*f-1)**3,d),
          point(s*t,z1+biais-.006*f*f,d)];
        if(prev)g.panel(m,prev[0],prev[1],row[1],row[0]);
        prev=row;
      }
    }
    bande(seal,bord-.033,.993,bas-.023,haut+.014,0);
    bande(couleur,bord,.982,bas,haut,.009);
    bande(lens,bord+.014,avant?.821:Math.max(.794,bord+.1),
      avant?haut-.041:bas+.027,avant?haut-.014:bas+.053,.018);
    if(live||!avant)bande(live&&s<0?indicatorLeft:s>0?indicator:tail,
      .837,.974,haut-.049,haut-.006,.019);
    const insert=avant?seal:panel;
    g.panel(insert,point(s*.694,.294),point(s*.89,.294),point(s*.93,.419),point(s*.752,.41));
    if(!avant)g.panel(tail,point(s*.71,.357,.009),point(s*.895,.357,.009),
      point(s*.898,.39,.009),point(s*.718,.394,.009));
  }
  const relief=(mat,t,z0,z1,d)=>{
    let prev;
    for(let i=-6;i<=6;i++){
      const x=t*i/6;
      const row=[point(x,z0+.033*x*x,d),point(x,z1+.033*x*x,d)];
      if(prev)g.panel(mat,prev[0],prev[1],row[1],row[0]);
      prev=row;
    }
  };
  if(avant){
    relief(seal,.596,.309,.518,.005);
    relief(rubber,.49,.569,.694,.004);
    relief(alloy,.49,.681,.697,.011);
    relief(alloy,.452,.602,.616,.011);
  }else{
    relief(panel,.955,.371,.394,.007);
    relief(edge,.935,.397,.418,.007);
    relief(panel,.657,.264,.307,-.004);
    relief(seal,.726,.173,.238,-.016);
    relief(edge,.39,.554,.584,.016);
  }
  const h=avant?.421:.492;
  g.box(seal,0,e*(l+.021),h,.556,.021,.134);
  g.box(plate,0,e*(l+.034),h,.511,.014,.109);
  for(const s of [-1,1])g.box(band,s*.236,e*(l+.042),h,.039,.004,.106);
  g.oval(steel,0,e*(l+.026),.643,.05,.021,.04,8);
}

// Un taxi reste conduit quand la cliente descend. Le fourgon, en
// revanche, attend vide pendant la remise de la commande.
export function occupants(a){
  if(a.parked)return 0;
  if(a.delivery&&!['en-route','unloading','done'].includes(a.service))return 0;
  if(a.type==='taxi'&&a.journey&&a.person!=null)return 2;
  return 1;
}

function habitacle(g,{w,waist,roof,van,compact},count){
  const {face,hair,coat,cloth,boots}=materials;
  const y=van?1.13:compact?.211:.266;
  const h=roof-(van?.417:.237);
  const seat=w*.449;
  for(const s of [-1,1]){
    const x=seat*s;
    g.box(boots,x,y-.189,(h+waist)/2-.053,.412,.101,h-waist+.079);
    g.oval(rubber,x,y-.179,h-.029,.129,.072,.089,10);
  }
  // Volant et poignées partagent les mêmes deux points de contact.
  const wheel=[-seat,y+.359,h-.238];
  const arc=t=>[wheel[0]+.163*Math.cos(t),wheel[1]+.051*Math.sin(t),wheel[2]+.155*Math.sin(t)];
  for(let i=0;i<16;i++)g.rod(seal,arc(i*Math.PI/8),arc((i+1)*Math.PI/8),.016);
  let head;
  for(let i=0;i<count;i++){
    const x=i?seat:-seat,v=i?-.693:y;
    const fabric=i?cloth:coat;
    g.oval(fabric,x,v,h-.251,.203,.128,.187,14);
    if(!i)for(const s of [-1,1]){
      const grip=arc(s<0?Math.PI-.3:.3);
      const elbow=[x+s*.204,v+.153,h-.315];
      g.rod(fabric,[x+s*.15,v,h-.194],elbow,.067,.05);
      g.rod(fabric,elbow,grip,.052,.036);
      g.oval(face,...grip,.039,.037,.048);
    }
    g.rod(face,[x,v,h-.18],[x,v,h],.057);
    const start=g.vertices.length,first=g.faces.length*3/4;
    g.oval(face,x,v+.025,h,.083,.101,.117,14);
    g.oval(hair,x,v+.005,h+.049,.093,.113,.09,14);
    g.oval(face,x,v+.127,h-.012,.019,.018,.026,6);
    for(const s of [-1,1]){
      g.oval(face,x+s*.083,v+.018,h-.014,.016,.018,.029);
      g.oval(hair,x+s*.036,v+.119,h+.007,.012,.007,.006);
    }
    if(!i)head={x,y:v,start,end:g.vertices.length,first,last:g.faces.length*3/4};
  }
  return head;
}

function car(type,live,motif,count){
  const g=new Volume(true),forme=bodywork(type);
  const {w,half:l,waist:z,roof:h,van,estate,taxi}=forme;
  const base=caisse(g,forme);
  const driver=count==null?null:habitacle(g,forme,count);
  const {arriere,avant}=pavillon(g,forme,base);
  for(const s of [-1,1]){
    faceAvantArriere(g,forme,s,live);
    portes(g,forme,base,s,motif);
    const y=base.b-.226;
    g.rod(seal,[s*(w-.065),y,z+.005],[s*(w+.052),y-.036,z+.076],.027,.023,6);
    g.oval(seal,s*(w+.061),y-.038,z+.084,.096,.071,.061,8);
    g.oval(paint,s*(w+.061),y-.021,z+.095,.098,.067,.058,8);
    g.oval(alloy,s*(w+.061),y-.105,z+.088,.081,.013,.046,8);
    if(estate){
      const pied=t=>[s*.554,arriere+.192+t*(avant-arriere-.473),h-.042+.056*t*(1-t)];
      const barre=t=>[s*.554,pied(t)[1],h+.016+.091*t*(1-t)];
      for(const t of [0,.5,1])g.rod(seal,pied(t),barre(t),.042,.029,7);
      for(let j=1;j<=4;j++)g.rod(alloy,barre((j-1)/4),barre(j/4),.024,.024,7);
    }
  }
  if(van){
    battants(g,-l,motif);
  }else if(!forme.saloon){
    const f=base.a;
    g.rod(seal,[-.419,f+.012,z+.061],[.188,f+.036,z+.109],.012);
    g.rod(seal,[.217,f+.021,z+.027],[-.031,f+.022,z+.099],.019,.011,7);
  }
  if(taxi){
    g.box(rubber,0,0,h+.025,.472,.226,.069);
    g.box(sign,0,0,h+.118,.41,.186,.134);
  }
  const mesh=g.finish();
  mesh.carrosserie=true;
  if(count!=null){
    mesh.driver=driver;
    mesh.glazing={[glass]:.56,[smoke]:.29};
  }
  return mesh;
}

const bodies=new Map();
export function automobile(type,live=false,cargo,count){
  const motif=live&&type==='van'&&(cargo==='frame'||cargo==='crate')?cargo:'';
  const key=(live?type+'/rue/'+motif:type)+(count==null?'':'/'+count);
  if(!bodies.has(key))bodies.set(key,car(type,live,motif,count));
  return bodies.get(key);
}
