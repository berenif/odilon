// Les cotes sont en mètres. L'essieu traverse X, l'avant regarde vers +Y.
// Garder l'ordre des anneaux et des rayons fixe sur les 24 poses exportées.
import {materials} from './odilon-vehicules.js';
import {mix,smooth} from './odilon-stage.js';

const {paint,steel,alloy,spoke,saddle,rubber,glass,plate,headlamp,tail,seal,
  tyre,rim,indicator,indicatorLeft}=materials;
const tours=n=>Array.from({length:n},(_,i)=>[Math.sin(i*2*Math.PI/n),Math.cos(i*2*Math.PI/n)]);
const grand=tours(28),moyen=tours(24),petit=tours(16),optique=tours(12);
const cotes=[-1,1];

// Position longitudinale et hauteur du feu rouge puis du phare.
export const optiques={
  bike:[.766,.709,.548,.821],scooter:[.892,.653,.628,.99],kick:[.591,.222,.399,1.076]
};
export const demiEmpattement={bike:.539,scooter:.662,kick:.478};

// Bord extérieur et dessus de chaque appui, dans le repère du véhicule.
// La semelle et le maillage sont construits depuis les mêmes points.
const marchepied={x:.232,y:.153,z:.17,w:.16},plateau={x:0,y:-.002,z:.136,w:.21};
function pedale(s,phase){
  const t=phase+(s<0?Math.PI:0);
  return {x:.107,y:.06+.156*Math.cos(t),z:.252+.156*Math.sin(t),w:.097};
}

// Quitter la pédale ou le plancher par le côté avant de descendre.
// Au démarrage, parcourir le même arc en sens inverse.
export function jambesConducteur(type,phase,arret,motion){
  const bike=type==='bike',kick=type==='kick';
  const transfert=motion?smooth(.05,.91,arret):0;
  const base=bike?-.146+.104*transfert+.009*(motion?.brace??0):kick?-.068:-.201;
  const remonte=motion?.toeAt!=null&&arret>0;
  // Le pied revient depuis l'extérieur. Terminer l'arc avant que la
  // pédale ne remonte sous la semelle, sans effleurer son arête.
  const vol=remonte?smooth(.187,.827,arret):arret;
  const descente=smooth(.41,1,arret);
  const talon=motion?.dropAt!=null?.021*(motion.heel??0):0;
  const hip=bike?.894-.064*transfert-.017*(motion?.brace??0)+.019*(motion?.push??0)+talon:kick?1.062-.102*descente:.833;
  const legs=cotes.map(s=>{
    const appui=bike?pedale(s,phase):kick?plateau:marchepied;
    let x=s*(kick?.044:appui.x),y=bike?appui.y-.06:kick?appui.y-.043+s*.175:appui.y-.036;
    let z=appui.z;
    if(s>0&&arret){
      // Dégager l'arête avec toute la largeur de la chaussure.
      x=mix(x,appui.x+appui.w*.5+.08,smooth(0,.41,vol));
      y=mix(y,-.037,smooth(0,1,vol));
      z=mix(z,0,descente)+(remonte?.016:.034)*4*vol*(1-vol);
    }
    const pointe=s>0&&motion?.heel?.274*motion.heel:0;
    if(s>0&&motion)y+=motion.toeOffset??0;
    const c=Math.cos(pointe),hTalon=.18*Math.sin(pointe);
    const root=[s*.1+.034*transfert,base,hip],ankle=[x,y+.18*(1-c),z+.09+hTalon];
    // Garder le genou hors du carénage sans le déporter autant que la
    // bottine. Résoudre la flexion sur les longueurs projetées des deux os.
    const lat=type==='scooter'?mix(s*appui.x,x,.54):x;
    const d=ankle[1]-base,h=hip-ankle[2],r2=d*d+h*h;
    const cuisse2=.448**2-(lat-root[0])**2,tibia2=.448**2-(lat-x)**2;
    const t=(r2+cuisse2-tibia2)/(2*r2);
    const bend=Math.sqrt(Math.max(0,cuisse2/r2-t*t));
    const knee=[lat,base+t*d+bend*h,hip-t*h+bend*d];
    return {root,knee,foot:{ankle,heel:[x,y+.18-.262*c,z+.262*Math.sin(pointe)],toe:[x,y+.18,z],yaw:0,pitch:-pointe}};
  });
  return {hip,base,legs};
}

// Surface de révolution jusqu'au rebord intérieur de la jante. Les deux
// derniers profils métalliques partagent la lumière avec le flanc du pneu.
function roue(g,y,r,tour,largeur,bande,jante){
  const sections=[[0,r],[largeur,r-.37*bande],[largeur*.87,r-bande],
    [largeur*.64,jante],[-largeur*.64,jante],[-largeur*.87,r-bande],[-largeur,r-.37*bande]];
  const mats=[rubber,tyre,steel,alloy,steel,tyre,rubber];
  if(tour===moyen){
    // L'épaulement capture un filet de lumière, distinct du flanc.
    sections.splice(1,0,[largeur*.61,r-.08*bande]);
    sections.push([-largeur*.61,r-.08*bande]);
    mats.splice(1,0,tyre);mats.splice(-1,0,tyre);
  }
  const rows=sections.map(([x,rayon])=>tour.map(([s,c])=>g.point(x,y+s*rayon,r+c*rayon)));
  rows.forEach((row,i)=>g.join(row,rows[(i+1)%rows.length],mats[i]));
}

function axe(y,z){
  return x=>[x,y,z];
}

// Bol, joint, bague et verre bombé. Les points y,z coïncident avec ceux
// qui émettent les feux dans la vue de rue.
function phare(g,y,z,w,h,profondeur){
  let avant;
  for(const [d,r,mat] of [[1,.53],[.5,.94,paint],[.24,1,seal],[.14,.94,rim],[.12,.8,steel],[0,.58,headlamp]]){
    const rang=optique.map(([s,c])=>g.point(w*s*r,y-d*profondeur,z+h*c*r));
    if(avant)g.join(avant,rang,mat);
    else g.face(seal,...rang);
    avant=rang;
  }
  g.face(headlamp,...avant);
}

// Le garde-boue ne tourne pas avec la roue. Ses deux lèvres longent le pneu.
function gardeBoue(g,mat,y,z,r,w,debut,fin,n){
  let avant;
  for(let i=0;i<=n;i++){
    const a=debut+(fin-debut)*i/n,s=Math.sin(a),c=Math.cos(a);
    const rang=[[-w,0],[-w*.57,w*.39],[w*.57,w*.39],[w,0]].map(([x,h])=>
      g.point(x,y+s*(r+h),z+c*(r+h)));
    if(i)g.join(avant,rang,mat);
    else g.face(mat,...rang);
    avant=rang;
  }
  g.face(mat,...avant);
}

function guidon(g,kick,velo=false){
  const y=kick?.341:.411,z=kick?1.139:1.049,w=kick?.297:.334;
  const centre=y+(kick?0:.044),tube=velo?steel:alloy;
  g.rod(tube,[-.1,centre,z],[.1,centre,z],.016,.016,6);
  for(const s of cotes){
    const appui=[s*(w-.104),y+(velo?.021:0),z];
    if(velo){
      const coude=[s*.17,.471,1.077];
      g.rod(tube,[s*.094,centre,z],coude,.016,.015);
      g.rod(tube,coude,appui,.015,.014);
    }else g.rod(tube,[s*.094,centre,z],appui,.016,.014);
    g.rod(rubber,appui,[s*w,y-(velo?.019:0),z],.021,.02,6);
    g.rod(alloy,appui,[s*(w-.021),y+.056,z-.028],.011,.006,4);
  }
}

// Sections horizontales à pans arrondis pour le carénage et la selle.
function coque(g,mat,niveaux){
  let avant;
  for(const [z,w,a,b] of niveaux){
    const d=(b-a)*.22;
    const rang=[[-.61*w,a],[.61*w,a],[w,a+d],[w,b-d],
      [.61*w,b],[-.61*w,b],[-w,b-d],[-w,a+d]].map(([x,y])=>g.point(x,y,z));
    if(avant)g.join(avant,rang,mat);
    else g.face(mat,...rang);
    avant=rang;
  }
  g.face(mat,...avant);
}

function roueVelo(g,y){
  const r=.336,p=axe(y,r);
  roue(g,y,r,grand,.019,.032,.291);
  g.rod(alloy,p(-.064),p(.064),.021,.021,8);
  // Deux nappes de rayons, décalées de part et d'autre du moyeu.
  const start=g.vertices.length;
  for(const [i,[s,c]] of petit.entries()){
    const x=i%2?.031:-.031;
    const point=(u,d)=>[x*(1-u/.294),y+u*s+c*d,r+u*c-s*d];
    g.panel(spoke,point(.015,-.002),point(.294,-.0016),point(.294,.0016),point(.015,.002));
  }
  g.rotation(start,y,r);
}

function transmission(g,phase){
  const centre=axe(.06,.24),arriere=axe(-.539,.336);
  g.rod(alloy,centre(-.059),centre(.059),.03,.03,8);
  // Plateau ajouré à quatre branches solidaires des manivelles.
  const cercle=r=>petit.map(([s,c])=>g.point(.049,.06+r*s,.24+r*c));
  g.join(cercle(.085),cercle(.064),steel,false);
  for(let i=0;i<4;i++){
    const t=phase+i*Math.PI/2;
    g.rod(alloy,centre(.049),[.049,.06+.071*Math.cos(t),.24+.071*Math.sin(t)],.014,.009,3);
  }
  g.rod(alloy,arriere(.043),arriere(.053),.039,.039,9);
  for(const s of cotes){
    g.rod(alloy,[.05,-.539,.336+s*.04],[.05,.06,.24+s*.085],.005,.005,4);
    const {x,y,z,w}=pedale(s,phase);
    const pivot=axe(y,z-.012);
    g.rod(alloy,centre(s*.058),pivot(s*.058),.018,.012);
    g.rod(steel,pivot(s*.055),pivot(s*.124),.009);
    g.box(rubber,s*x,y,z-.012,w,.083,.024);
  }
}

// Panier de ville évasé à claire-voie. Le phare éclaire sous le fond.
function panier(g){
  const section=t=>{
    const w=.143+.049*t,a=.498-.023*t,b=.686+.063*t,z=.868+.194*t;
    return [[-.78*w,a,z],[.78*w,a,z],[w,a+.035,z],[w,b-.035,z],
      [.78*w,b,z],[-.78*w,b,z],[-w,b-.035,z],[-w,a+.035,z]];
  };
  const bas=section(0),haut=section(1);
  g.panel(alloy,...bas);
  for(const t of [0,.24,.48,.72,1]){
    const rang=section(t),h=t===1?.017:.009;
    g.join(rang.map(([x,y,z])=>g.point(x,y,z)),rang.map(([x,y,z])=>g.point(x,y,z+h)),alloy);
  }
  for(let i=0;i<8;i++)g.rod(alloy,bas[i],haut[i],.006,.006,3);
  for(const s of cotes){
    g.rod(steel,[s*.05,.539,.336],[s*.128,.593,.868],.006,.006,3);
    g.rod(alloy,[s*.049,.686,.868],[s*.067,.749,1.062],.005,.005,3);
    g.rod(alloy,[s*.075,.455,1.049],[s*.121,.477,1.057],.009,.008,4);
  }
}

function cycle(g,phase,equipe){
  for(const s of cotes)roueVelo(g,s*demiEmpattement.bike);
  gardeBoue(g,alloy,-.539,.336,.348,.026,-1.18,1.63,12);
  gardeBoue(g,alloy,.539,.336,.348,.026,-1.83,.74,10);
  const boite=[0,.06,.24],tube=[0,-.116,.702],douille=[0,.433,.731];
  g.rod(paint,boite,tube,.023,.021,7);
  g.rod(paint,boite,douille,.024,.021,7);
  g.rod(paint,tube,[0,.423,.765],.019,.018,7);
  g.rod(steel,tube,[0,-.165,.817],.015);
  g.rod(paint,[0,.441,.705],[0,.388,.899],.028,.026,7);
  g.rod(steel,[0,.388,.899],[0,.365,1.008],.016);
  g.rod(steel,[0,.365,1.008],[0,.455,1.049],.019);
  guidon(g,false,true);
  if(equipe)panier(g);
  for(const s of cotes){
    const moyeu=[s*.05,-.539,.336],coude=[s*.046,.478,.478];
    g.rod(paint,moyeu,[s*.028,.06,.24],.011,.016);
    g.rod(paint,moyeu,tube,.011,.014);
    g.rod(paint,[s*.05,.539,.336],coude,.011,.015);
    g.rod(paint,coude,[s*.025,.441,.712],.015,.021);
    g.rod(steel,moyeu,[s*.061,-.679,.723],.007);
    g.rod(alloy,[s*.061,-.756,.723],[s*.061,-.306,.723],.009);
    g.rod(steel,[s*.061,-.306,.723],tube,.006);
  }
  transmission(g,phase);
  let avant;
  for(const [y,w,h] of [[-.276,.052,.016],[-.223,.092,.032],[-.15,.079,.031],[-.081,.033,.024],[-.019,.025,.014]]){
    const rang=[[-w,0],[-w*.73,-h],[w*.73,-h],[w,0],[w*.78,h*.78],[0,h],[-w*.78,h*.78]]
      .map(([x,z])=>g.point(x,y,.806+z));
    if(avant)g.join(avant,rang,saddle);
    else g.face(saddle,...rang);
    avant=rang;
  }
  g.face(saddle,...avant);
  const [arriere,h,feu,z]=optiques.bike;
  g.box(tail,0,-arriere+.014,h,.101,.028,.041);
  phare(g,feu,z,.05,.049,.142);
}

function roueMoteur(g,y){
  const r=.235,p=axe(y,r);
  roue(g,y,r,moyen,.061,.071,.142);
  g.rod(seal,p(-.093),p(.093),.048,.048,9);
  const start=g.vertices.length;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    g.rod(alloy,[0,y+.034*Math.sin(a),r+.034*Math.cos(a)],
      [0,y+.148*Math.sin(a+.22),r+.148*Math.cos(a+.22)],.027,.017,4);
  }
  g.rotation(start,y,r);
}

function coffre(g){
  coque(g,seal,[[.799,.144,-.827,-.62],[.848,.184,-.909,-.595],
    [.979,.222,-.946,-.57],[.993,.222,-.946,-.57]]);
  coque(g,paint,[[.985,.223,-.947,-.568],[1.047,.209,-.937,-.579],
    [1.097,.151,-.871,-.615]]);
  g.box(tail,0,-.945,1.008,.24,.013,.028);
}

// Le tablier se resserre au-dessus du bout des bottes, se creuse du côté
// des genoux et se referme sur le support du guidon.
function tablier(g){
  const profil=[[0,0],[.52,.04],[.81,.2],[1,.52],[.96,.72],[.6,.93],
    [0,1],[-.6,.93],[-.96,.72],[-1,.52],[-.81,.2],[-.52,.04]];
  let avant;
  for(const [z,w,a,b] of [[.132,.192,.305,.435],[.192,.191,.331,.451],
    [.337,.173,.387,.494],[.522,.183,.433,.595],[.641,.218,.441,.686],
    [.726,.241,.439,.684],[.822,.234,.41,.654],[.921,.19,.367,.597],
    [1.01,.167,.363,.574],[1.066,.136,.397,.516]]){
    const rang=profil.map(([x,v])=>g.point(w*x,a+(b-a)*v,z));
    if(avant)g.join(avant,rang,paint);
    else g.face(paint,...rang);
    avant=rang;
  }
  g.face(paint,...avant);
  coque(g,glass,[[1.026,.144,.492,.537],[1.223,.131,.412,.441],[1.266,.11,.402,.435]]);
  coque(g,seal,[[1.017,.122,.354,.476],[1.078,.117,.353,.474],[1.109,.087,.41,.469]]);
  phare(g,optiques.scooter[2],optiques.scooter[3],.112,.084,.144);
  for(const s of cotes){
    g.rod(s<0?indicatorLeft:indicator,[s*.153,.638,.718],[s*.158,.655,.785],.014,.02,6);
  }
  for(let i=0;i<3;i++){
    const z=.653+.023*i,w=.041+.009*i;
    g.rod(seal,[-w,.684,z],[w,.684,z],.005,.005,4);
  }
}

function scooter(g,equipe){
  for(const s of cotes)roueMoteur(g,s*demiEmpattement.scooter);
  gardeBoue(g,paint,.662,.235,.253,.086,-1.68,1.03,10);
  // Le plancher rejoint le coffre à l'arrière et le tablier à l'avant.
  coque(g,paint,[[.094,.203,-.388,.397],[.142,.268,-.423,.444],[.17,.264,-.41,.418]]);
  for(const s of cotes){
    const {x,y,z,w}=marchepied;
    g.box(rubber,s*x,y,z-.013,w,.407,.026);
    g.rod(alloy,[s*.083,-.662,.235],[s*.115,-.276,.311],.047,.062,7);
    g.rod(steel,[s*.083,.662,.235],[s*.078,.498,.704],.027,.032,7);
  }
  coque(g,paint,[[.149,.194,-.419,.066],[.337,.23,-.484,.025],[.494,.251,-.779,.016],
    [.597,.245,-.878,.012],[.684,.227,-.87,-.019],[.725,.191,-.805,-.047]]);
  coque(g,saddle,[[.665,.201,-.721,-.04],[.724,.217,-.749,-.012],[.761,.18,-.71,-.039]]);
  coque(g,seal,[[.728,.198,-.742,-.339],[.758,.2,-.739,-.353]]);
  coque(g,saddle,[[.753,.194,-.74,-.355],[.801,.181,-.735,-.42],[.822,.151,-.703,-.478]]);
  // Carter de transmission à gauche, échappement à droite.
  g.rod(seal,[-.137,-.658,.243],[-.153,-.277,.255],.077,.091,8);
  g.rod(alloy,[-.116,-.627,.243],[-.207,-.627,.243],.095,.075,10);
  g.rod(alloy,[.147,-.228,.185],[.15,-.757,.274],.045,.067,8);
  g.rod(seal,[.15,-.748,.274],[.15,-.787,.281],.046,.044,8);
  for(const s of cotes){
    const a=[s*.218,-.396,.739],b=[s*.196,-.747,.774];
    g.rod(steel,a,b,.012);
    g.rod(steel,b,[s*.153,-.79,.703],.012);
    g.rod(steel,a,[s*.21,-.371,.689],.012);
    for(let i=0;i<3;i++){
      const x=s*(.25-i*.001),y=-.519+.018*i,z=.529+.024*i;
      g.rod(seal,[x,y,z],[x,y+.16,z-.009],.008,.005,4);
    }
  }
  if(equipe)coffre(g);
  tablier(g);
  guidon(g,false);
  coque(g,tail,[[.604,.133,-.877,-.83],[.644,.221,-.892,-.755],
    [.681,.213,-.886,-.767],[.697,.147,-.861,-.793]]);
  g.box(rubber,0,-.836,.524,.245,.031,.185);
  g.box(plate,0,-.856,.506,.214,.015,.122);
  for(const s of cotes){
    g.rod(alloy,[s*.207,.421,1.049],[s*.357,.441,1.234],.01,.009);
    g.oval(rubber,s*.369,.447,1.244,.071,.029,.045,8);
    g.oval(steel,s*.369,.431,1.245,.061,.013,.036,8);
  }
}

function trottinette(g){
  for(const s of cotes){
    const y=s*demiEmpattement.kick,p=axe(y,.122);
    roue(g,y,.122,petit,.037,.047,.061);
    g.rod(alloy,p(-.04),p(.04),.067,.067,12);
    g.rod(steel,p(-.058),p(.058),.024,.024,7);
    g.rod(paint,[s*.05,-.478,.122],[s*.051,-.292,.099],.023,.024);
    g.rod(alloy,[s*.05,.478,.122],[s*.039,.452,.29],.018,.022);
  }
  gardeBoue(g,rubber,-.478,.122,.136,.055,-.88,1.32,8);
  g.box(paint,0,-.002,.084,.216,.678,.066);
  g.box(alloy,0,-.002,.069,.219,.664,.012);
  const {x,y,z:dessus,w}=plateau;
  g.box(rubber,x,y,dessus-.012,w,.692,.024);
  g.rod(alloy,[0,.296,.091],[0,.45,.316],.043,.034,7);
  g.rod(alloy,[-.064,.452,.29],[.064,.452,.29],.029,.029,7);
  g.rod(paint,[0,.455,.281],[0,.341,1.139],.031,.024,8);
  g.rod(seal,[0,.454,.283],[0,.441,.388],.048,.042,7);
  g.rod(steel,[-.054,.45,.317],[.054,.45,.317],.022,.022,6);
  const cable=[[-.181,.344,1.135],[-.068,.392,1.036],[.036,.412,.81],
    [.067,.463,.437],[.08,.451,.325],[.046,.404,.292]];
  for(let i=1;i<cable.length;i++)g.rod(rubber,cable[i-1],cable[i],.006,.006,3);
  guidon(g,true);
  coque(g,seal,[[.196,.061,-.576,-.53],[.243,.068,-.581,-.514],[.267,.044,-.559,-.502]]);
  const [arriere,h,avant,z]=optiques.kick;
  g.box(tail,0,-arriere+.013,h,.108,.026,.047);
  g.rod(headlamp,[0,avant-.045,z],[0,avant,z],.04,.032,8);
}

export function deuxRoues(g,type,phase=0,equipe=false){
  if(type==='bike')cycle(g,phase,equipe);
  else if(type==='scooter')scooter(g,equipe);
  else trottinette(g);
}
