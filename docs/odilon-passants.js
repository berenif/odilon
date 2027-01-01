import {coupes,patronDuCarnet} from './odilon-vestiaire.js';
import {Volume,baguette} from './odilon-volumes.js';
import {deuxRoues,jambesConducteur} from './odilon-cycles.js';
import {pedalage} from './odilon-trafic.js';
import {materials} from './odilon-vehicules.js';
import {hash} from './odilon-vent.js';
import {tirage} from './odilon-hasard.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {section} from './odilon-voie.js';
import {foulee,jambes,pasDuChien,sol} from './odilon-appuis.js';
import {repos,viser} from './odilon-attente.js';
import {visage} from './odilon-visage.js';
import {main} from './odilon-mains.js';
import {bras,pantalon,humerus,avantBras} from './odilon-manches.js';
import {armReach,solveJoint} from './shared/npc/limbs.js';
import {armMotion} from './shared/npc/gait.js';
import {carryingHands,foldRibs,canopyArch,canopyRunner} from './shared/npc/umbrella.js';
import {port,veste} from './odilon-silhouette.js';
import {cibleGant} from './odilon-gant.js';

const {steel,rubber,tail,hair,bag,cloth,lining,fur,screen,reverse}=materials;
const turn=Math.PI*2;

// La poignée et le poignet ont un seul repère. La main relève le bord
// de la toile avant qu'il ne passe au-dessus de la coiffure.
function parapluie(tete,side,lean,shoulder,hunch,ouvert=1,levee=1){
  const bord=side>0?tete.right:tete.left;
  const marge=.057+.119*(1-ouvert);
  const {after,runner}=foldRibs(canopyArch,canopyRunner,ouvert);
  const [ourlet,bas]=after.at(-1);
  const repos=shoulder-.19-.16*(1-levee);
  const lever=smooth(.03,marge,ourlet);
  const z=mix(repos,Math.max(repos,tete.top+.035-bas),lever);
  const prise=[bord+side*marge,lean+.237+.067*(1-ouvert)+.033*hunch,z];
  return {prise,after,runner,ourlet,ouvert};
}

function umbrella(g,{prise:[x,y,z],after,runner,ourlet,ouvert}){
  g.rod(steel,[x,y,z-.016],[x,y,z+.927],.014);
  if(g.detail){
    g.rod(materials.leather,[x,y,z-.103],[x,y,z+.07],.018,.016);
    const hook=[[0,-.103],[.014,-.134],[.049,-.142],[.069,-.121],[.068,-.091]];
    const grip=([d,h])=>[x,y+d,z+h];
    for(let i=1;i<hook.length;i++)g.rod(materials.leather,grip(hook[i-1]),grip(hook[i]),.013);
    g.oval(rubber,x,y,z+.931,.022,.022,.02,8);
    g.rod(rubber,[x,y,z+runner-.04],[x,y,z+runner+.015],.019,.026);
    const [r,h]=after[2];
    for(let i=0;i<8;i++){
      const a=i*turn/8,c=Math.cos(a),s=Math.sin(a);
      g.rod(materials.leather,[x,y,z+runner],[x+r*c,y+r*s,z+h],.005,.004,4);
    }
  }
  const tip=g.point(x,y,z+after[0][1]);
  const n=g.detail?48:16;
  let prev;
  for(const [r,h] of after.slice(1)){
    const row=Array.from({length:n},(_,i)=>{
      const a=turn*i/n,c=Math.cos(a),s=Math.sin(a);
      const courbe=Math.abs(Math.sin(4*a)),pli=(r/ourlet)**3*ouvert;
      const rayon=r-.048*courbe*courbe*pli;
      return g.point(x+rayon*c,y+rayon*s,z+h+.026*pli*courbe);
    });
    for(let i=0;i<n;i++){
      const j=(i+1)%n,colour=i%(n/4)<n/8?materials.canopy:materials.gore;
      if(prev)g.face(colour,prev[i],row[i],row[j],prev[j]);
      else g.face(colour,tip,row[i],row[j]);
    }
    prev=row;
  }
}

// Un vélo impose la position des pieds par le pédalier, indépendamment des bras.
function conducteur(type,phase,pack,arret,equipe,look,detail,cycliste){
  const w=look?clamp(look.p.build/2,.178,.249):.211;
  const g=new Volume(true,detail),bike=type==='bike',motor=type==='scooter';
  const kick=type==='kick';
  // En haut du cercle, la pédale avance en même temps que la roue.
  if(bike)phase=-phase;
  deuxRoues(g,type,phase,equipe);
  const {hip,base,legs}=jambesConducteur(type,phase,arret,cycliste);
  const effort=bike?(1-smooth(0,1,arret))*(cycliste?.drive??1):0;
  const lean=(look?.p.tilt??0)+(bike?(equipe?.167:.211)+.013*effort*Math.cos(2*phase)
    -.091*(cycliste?.brace??0)+.075*(cycliste?.push??0):motor?.137:.062);
  const rock=.026*effort*Math.sin(phase-.39)+(cycliste?.plant??0)*.039,roll=.016*effort*Math.cos(phase);
  const rotation=cycliste?.chestTurn??0;
  const shoulder=hip+(look?.p.torso??0)+(bike?.461:kick?.533:.513);
  const person=look?.p.person??(bike?3:motor?5:7)+(pack?1:0);
  for(const s of [-1,1]){
    const leg=legs[s<0?0:1];
    pantalon(g,leg,w,look?.bottom);
    bottine(g,leg.foot,look?.shoes);
    const root=[rock+s*w*.886*Math.cos(rotation),base+lean+s*(roll-w*.886*Math.sin(rotation)),shoulder-.032-s*roll];
    const cible=kick?[s*.256,.341,1.139]:[s*.284,.411,1.049];
    const pole=bike?[rock+s*(.274+.091*(cycliste?.brace??0)),base+lean+.083+.04*(cycliste?.brace??0),shoulder-.314]:null;
    // La poignée reste fixe même lorsque les deux segments du bras sont tendus.
    const [elbow,hand]=atteindre(root,cible,s,pole,bike?.17+.23*(cycliste?.brace??0):1,'main');
    bras(g,root,elbow,hand,look?.layer==='puffer',look&&!look.layer,look?.cut);
    main(g,{},s,elbow,hand,{guidon:true});
  }
  const buste={rock,lean:base+lean,shoulder,hip,legs,person,w,look,hem:hip-.038,
    torse:roll/.187-rotation,pelvis:0,roll,lateral:0,recul:base,assis:!kick};
  const tissu=veste(g,buste);
  const y=base+lean+(bike?.096:.039),z=shoulder+.195;
  const inclinaison=.177*(cycliste?.checkLead??0)+.044*(cycliste?.brace??0);
  const c=Math.cos(inclinaison),sn=Math.sin(inclinaison);
  const head={point:(u,v,h)=>[rock+u,y+c*v+sn*h,z+c*h-sn*v]};
  const start=g.vertices.length,first=g.faces.length*3/4;
  visage(g,person,motor?'visor':'helmet',head,rock,base+lean,shoulder,look);
  const end=g.vertices.length,last=g.faces.length*3/4;
  if(pack)accessoire(g,look?.bag==='delivery'?'delivery':'pack',{...buste,tissu});
  const mesh=g.finish();
  if(bike)mesh.casque={start,end,first,last,x:rock,y};
  return mesh;
}

// L'arête inférieure garde le contact sur toute la largeur de la semelle.
const chaussures={
  trainers:[1,1,.028],running:[.94,.92,.035],loafers:[.93,.84,.019],flats:[.88,.71,.014],
  boots:[.96,1.35,.024],workboots:[1.1,1.44,.034],sandals:[1,.62,.016]
};
function bottine(g,{heel,toe,yaw,pitch},shoes){
  const [width,height,sole]=chaussures[shoes]??[1,1,.024];
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const a=Math.sin(pitch),b=Math.cos(pitch);
  const baskets=shoes==='trainers'||shoes==='running';
  const mat=shoes==='sandals'?materials.face:baskets?materials.canvas:materials.leather;
  let prev;
  for(const [t,radius,top] of [[0,.034,.098],[.09,.049,.12],[.39,.053,.131],
    [.68,.059,.081],[.91,.052,.066],[1,.029,.052]]){
    const r=radius*width,h=top*(t<.5?height:Math.min(height,1));
    const x=mix(heel[0],toe[0],t),y=mix(heel[1],toe[1],t),z=mix(heel[2],toe[2],t);
    const point=(l,v)=>g.point(x+c*l-s*a*v,y-s*l-c*a*v,z+b*v);
    const row=[point(-r,0),point(r,0),point(r,sole),point(.75*r,h*.89),
      point(0,h),point(-.75*r,h*.89),point(-r,sole)];
    if(prev){
      const dessus=g.detail?mat:shoes==='sandals'&&t>.68?materials.face:
        shoes==='running'||shoes==='trainers'?materials.lining:shoes==='workboots'?bag:rubber;
      const bord=g.detail&&baskets?materials.canvas:rubber;
      g.join(prev,row,shoes||g.detail?[rubber,bord,dessus,dessus,dessus,dessus,bord]:rubber);
    }
    else g.face(g.detail?mat:rubber,...row);
    prev=row;
  }
  g.face(g.detail?mat:rubber,...prev);
  if(g.detail&&(baskets||shoes==='workboots')){
    for(let i=0;i<3;i++){
      const t=.47+.073*i,h=(.131*height*(.68-t)+.081*(t-.39))/.29;
      const x=mix(heel[0],toe[0],t)-s*a*h,y=mix(heel[1],toe[1],t)-c*a*h;
      const z=mix(heel[2],toe[2],t)+b*h;
      g.rod(baskets?bag:materials.canvas,[x-.032*c,y+.032*s,z-.004],[x+.032*c,y-.032*s,z-.004],.004);
    }
  }
}

function chien(g,a,hand,reach,scale){
  const u=section(a.dogX).centre-a.dogY,v=a.dogX,yaw=a.dogYaw??a.angle;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  const x=((u-a.u)*c-(v-a.v)*s)/scale,y=((v-a.v)*c+(u-a.u)*s)/scale;
  const solLocal=(u,v)=>a.z==null?0:(sol(u,v)-a.z)/scale;
  const z=solLocal(u,v),pull=a.gesture==='pull'?(a.expression??1):0;
  const co=Math.cos(yaw),si=Math.sin(yaw),phase=a.dogPhase??0;
  const debut=g.vertices.length;
  for(const cote of [-1,1])for(const sens of [-1,1]){
    const l=.069*cote,b=.138*sens;
    const ancre=cote*sens<0?a.dogLeft:a.dogRight;
    const age=ancre?phase-ancre.phase:0;
    const vol=smooth(1,2,age);
    // Garder les pattes d'une diagonale immobiles tandis que les deux
    // autres rejoignent leur empreinte suivante, même dans un virage.
    const point=p=>{
      const r=Math.cos(p.yaw),t=Math.sin(p.yaw);
      return [p.u+(l*r+b*t)*scale,p.v+(b*r-l*t)*scale];
    };
    const [pu,pv]=point(ancre??{u,v,yaw});
    const avance=(b+pasDuChien*.5)*scale;
    let tu=u+si*avance+l*co*scale,tv=v+co*avance-l*si*scale;
    if(vol&&a.dogNext){
      const k=smooth(a.previousDogPhase,a.dogNext.phase,phase),[nu,nv]=point(a.dogNext);
      tu=mix(tu,nu,k);tv=mix(tv,nv,k);
    }
    const U=mix(pu,tu,vol),V=mix(pv,tv,vol);
    const px=((U-u)*co-(V-v)*si)/scale,py=((V-v)*co+(U-u)*si)/scale;
    const h=solLocal(U,V)-z+.031+.061*4*vol*(1-vol);
    const patte=[px,py,h],coude=[(px+l)*.5,(py+b)*.5-.027*sens,.161+.44*h];
    g.rod(fur,[l,b,.303],coude,.052,.034,5);
    g.oval(fur,...coude,.036,.036,.042,6);
    g.rod(fur,coude,patte,.034,.024,5);
    g.oval(fur,...patte,.038,.049,.031,6);
  }
  g.oval(fur,0,0,.317,.123,.27,.12,5);
  g.rod(fur,[0,-.19,.34],[.11*Math.sin(7*(a.time??0)),-.373,.501],.039,.021,4);
  const head=mix(mix(.456,.164+.027*Math.sin(6.6*(a.time??0)),reach),.549,pull);
  const turn=(x<0?1:-1)*pull+reach*.36*Math.sin(3.9*(a.time??0))*(1-pull);
  g.rod(fur,[0,.153,.332],[.094*turn,.278,head],.104,.094,5);
  g.oval(fur,.094*turn,.31,head,.11,.125,.11,5);
  g.oval(hair,.205*turn,.421-.124*pull,head-.027,.061,.084,.057,4);
  const hauteur=.4-.106*reach+.04*pull;
  g.rod(cloth,[-.085,.19,hauteur],[.085,.19,hauteur],.071,.071,4);
  // Ramener le chien dans le repère du maître avant de tendre la laisse.
  const r=Math.cos(yaw-a.angle),t=Math.sin(yaw-a.angle),points=g.vertices;
  for(let i=debut;i<points.length;i+=3){
    const l=points[i],b=points[i+1];
    points[i]=x+r*l+t*b;points[i+1]=y+r*b-t*l;points[i+2]+=z;
  }
  const collar=[x+t*.19,y+r*.19,z+hauteur];
  const low=hand.map((q,i)=>(q+collar[i])*.5);
  low[2]-=.125*(1-pull);
  g.rod(bag,hand,low,.013,.013,3);g.rod(bag,low,collar,.013,.013,3);
}

// Une main reste disponible pour la laisse ou le parapluie. Les fleurs
// s'ouvrent au-dessus du poignet, le cabas pend à ses deux anses.
const bagages={luggage:[.213,.485,.391],shopping:[.194,.315,.312]};

// Le papier se resserre dans la paume et se retourne au bord du sachet.
function sachet(g,x,y,z,fleurs){
  const {canvas,leaf}=materials;
  const bord=fleurs?.224:.185,r=fleurs?.154:.112;
  if(!fleurs)y+=.057;
  let prev;
  for(const [h,w] of [[-.212,fleurs?.024:.083],[0,fleurs?.037:.09],[bord-.034,r-.009],
      [bord,r],[bord-.024,r+.008]]){
    const row=Array.from({length:12},(_,i)=>{
      const a=i*turn/12,ry=w*Math.sin(a)*(fleurs?1:.64);
      return g.point(x+w*Math.cos(a),y+.51*h+ry,z+h-.51*ry+(i%2?.006:0));
    });
    if(prev)g.join(prev,row,h===bord-.024?canvas:fleurs?leaf:bag,false);
    else g.face(fleurs?leaf:bag,...row);
    prev=row;
  }
  if(!fleurs){
    for(const s of [-1,1])baguette(g,[x+.041*s,y-.11,z-.197],
      [x+.059*s,y+.232,z+.479+.056*s],.041,fur,canvas);
    return;
  }
  for(let i=0;i<8;i++){
    const a=turn*i/7,r=i===7?0:.112,h=i===7?.378:.293+.018*Math.sin(3*a);
    const u=x+r*Math.cos(a),v=y+.51*h+r*Math.sin(a),w=z+h-.51*r*Math.sin(a);
    g.rod(leaf,[x,y+.067,z+.13],[u,v,w],.009,.013,4);
    for(let j=0;j<5;j++){
      const petal=(d,t,l)=>{
        const b=a+turn*j/5+d,dy=t*Math.sin(b);
        return [u+t*Math.cos(b),v+dy+.51*l,w+l-.51*dy];
      };
      const tone=i%3===0?canvas:fur;
      const left=petal(-.59,.045,.009),right=petal(.59,.045,.009);
      g.panel(tone,[u,v,w-.036],left,petal(0,.061,.031),right);
      g.panel(tone,[u,v,w-.036],petal(-.54,.032,.029),petal(0,.036,.047),petal(.54,.032,.029));
    }
    g.oval(materials.fruit,u,v+.012,w+.021,.018,.018,.017,5);
  }
}

function cabas(g,x,y,z){
  const {canvas,leather,leaf,fruit}=materials;
  const contour=(h,w,d,pli)=>[[-w,-d],[0,-d+pli],[w,-d],[w,d],[0,d-pli],[-w,d]]
    .map(([u,v])=>g.point(x+u,y+v,z+h));
  const fond=contour(-.447,.097,.157,0),bord=contour(-.139,.085,.157,.028);
  g.face(bag,...fond);
  g.join(fond,bord,bag,false);
  g.join(bord,contour(-.16,.09,.16,.026),canvas,false);
  g.face(leather,...contour(-.182,.086,.156,.024));
  for(const s of [-1,1]){
    let prev;
    for(let i=0;i<=8;i++){
      const a=i*Math.PI/8,t=Math.sin(a);
      const p=[x+s*(.09-.084*t),y+.09*Math.cos(a),z-.17+.17*t];
      if(prev)g.rod(bag,prev,p,.008,.008,4);
      prev=p;
    }
    g.oval(fruit,x+s*.036,y+.026,z-.157,.036,.039,.037,8);
    for(let i=0;i<3;i++){
      const u=x+s*(.081-.02*i),v=y+.14-.043*i;
      g.panel(leaf,[x,y+.095,z-.20],[u,v-.023,z-.10],[u,v,z-.07],[u,v+.023,z-.098]);
    }
  }
  baguette(g,[x-.008,y-.041,z-.337],[x+.026,y-.179,z+.174],.039,fur,canvas);
}

function provisions(g,cargo,[x,y,z]){
  if(cargo==='luggage'){
    for(const d of [-1,1]){
      g.rod(steel,[x,y+d*.067,z],[x,y+d*.067,z-.11],.016);
      g.oval(rubber,x,y+d*.181,z-.496,.054,.042,.044);
    }
    g.rod(rubber,[x,y-.079,z],[x,y+.079,z],.024);
    g.box(bag,x,y,z-.292,...bagages.luggage);
    g.box(cloth,x+.109,y,z-.29,.028,.384,.247);
    g.box(lining,x+.13,y-.045,z-.24,.018,.013,.124);
  }else if(g.detail){
    if(cargo==='flowers'||cargo==='bread')sachet(g,x,y,z,cargo==='flowers');
    else cabas(g,x,y,z);
  }else if(cargo==='flowers'){
    g.rod(bag,[x,y-.068,z-.198],[x+.052,y+.136,z+.282],.023,.113,5);
    g.rod(lining,[x,y,z],[x+.045,y+.113,z+.241],.032,.142,5);
    for(let i=-1;i<=1;i++){
      const tip=[x+.051+.112*i,y+.168-.057*i,z+.386-.074*Math.abs(i)];
      g.rod(bag,[x+.041,y+.106,z+.201],tip,.021,.036,3);
      g.oval(fur,...tip,.084,.085,.084,4);
    }
  }else if(cargo==='bread'){
    // Deux baguettes sous le bras, dont une dépasse du sachet de papier.
    for(const s of [-1,1])g.rod(fur,[x+.046*s,y-.162,z-.215],
      [x+.072*s,y+.232,z+.479+.056*s],.046,.037,5);
    g.rod(bag,[x,y-.156,z-.237],[x,y+.077,z+.184],.083,.119,5);
  }else{
    for(const d of [-1,1])g.rod(bag,[x,y,z],[x,y+.096*d,z-.139],.013,.013,3);
    g.box(cloth,x,y,z-.291,...bagages.shopping);
    g.rod(fur,[x,y,z-.16],[x-.046,y-.166,z+.117],.049,.04,5);
  }
}

// Bord réel du vêtement dans la pose en cours, du revers au genou.
function bordDroit(g,start){
  let x=0;
  for(let i=start;i<g.vertices.length;i+=3)x=Math.max(x,g.vertices[i]);
  return x;
}

// Les mains saisissent les côtés au même niveau, même pendant le pas.
function colis(g,cargo,x,y,z){
  if(cargo==='frame'){
    for(const s of [-1,1]){
      g.box(bag,x+s*.251,y,z+.107,.044,.055,.636);
      g.box(bag,x,y,z+.107+s*.296,.498,.055,.044);
    }
    g.box(lining,x,y,z+.107,.463,.019,.556);
    g.box(cloth,x,y+.012,z+.107,.358,.012,.437);
  }else if(cargo==='crate'){
    g.box(bag,x,y,z,.523,.324,.237);
    for(const s of [-1,1]){
      g.box(fur,x,y,z+.089*s,.549,.353,.054);
      g.box(bag,x+.169*s,y,z+.132,.042,.087,.08);
    }
  }else{
    g.box(bag,x,y,z,.532,.336,.212);
    g.box(fur,x-.039,y+.014,z+.193,.394,.306,.174);
    g.box(lining,x-.021,y,z,.05,.342,.216);
    g.box(cloth,x+.013,y+.014,z+.193,.036,.311,.18);
  }
}

// Flexion et écartement sont deux rotations du segment. Lever le bras
// n'allonge ni l'humérus ni l'avant-bras, même à mi-chemin du salut.
function joint([x,y,z],length,pitch,spread){
  const r=length*Math.cos(spread);
  return [x+length*Math.sin(spread),y+r*Math.sin(pitch),z-r*Math.cos(pitch)];
}

// Même articulation pour le cadenas et le fruit. Le coude se replie
// vers l'extérieur quand la main se rapproche du buste.
function atteindre(root,tip,s,pole,poids=1,ancrage=null){
  // Contre le mur, l'épaule est déjà le point d'appui du corps. Avancer
  // l'omoplate pour atteindre la cible ferait ressortir le coude.
  const {shoulder,wrist,excess}=armReach(root,tip,humerus+avantBras,
    ancrage==='epaule'?0:1,ancrage!=='main',.051);
  // La manche part de la même épaule que le bras, y compris au guidon.
  if(shoulder!==root)for(let i=0;i<3;i++)root[i]=shoulder[i];
  if(excess)return [root.map((v,i)=>mix(v,tip[i],humerus/(humerus+avantBras))),tip];
  const axis=[.55*s,-.18,-.71];
  if(pole)for(let i=0;i<3;i++)axis[i]=mix((pole[i]-root[i])/humerus,axis[i],poids);
  return [solveJoint(root,wrist,humerus,avantBras,axis),wrist];
}

function pomme(a,scale){
  const dx=(section(a.fruitX).centre-a.fruitY-a.u)/scale,dy=(a.fruitX-a.v)/scale;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  return [dx*c-dy*s,dy*c+dx*s,a.fruitZ/scale];
}

// Sac en cuir souple. Le rabat revient sur le côté extérieur et sa
// couture suit l'arrondi du sac, juste en dessous de la main.
function sacoche(g,x,y,z){
  let prev;
  const profil=[[-1,-.68],[-.83,-.93],[-.51,-1],[.61,-1],[1,-.8],
    [1,.75],[.69,1],[-.47,1],[-.87,.91],[-1,.66],[-1.07,0]];
  for(const [h,r,d] of [[-.206,.041,.119],[-.19,.062,.146],[-.137,.07,.155],
    [.021,.064,.148],[.053,.052,.138],[.059,.033,.122]]){
    const row=profil.map(([a,b])=>g.point(x+a*r,y+b*d,z+h+.011*b*b-.004*b));
    if(prev)g.join(prev,row,h<-.15?reverse:cloth);
    else g.face(reverse,...row);
    prev=row;
  }
  g.face(cloth,...prev);
  let bord;
  for(const v of [-1,-.84,-.38,0,.38,.84,1]){
    const bordure=v*v;
    const rabat=(dx,dz)=>g.point(x-dx+.017*bordure,y+v*.143,z+dz+.033*bordure);
    const row=[rabat(.069,-.111),rabat(.082,-.108),rabat(.079,.022),rabat(.046,.063-.021*bordure)];
    if(bord)for(let i=0;i<3;i++)g.face(i===0?bag:lining,bord[i],row[i],row[i+1],bord[i+1]);
    bord=row;
  }
  g.box(bag,x-.081,y,z-.103,.012,.029,.052);
}

function echarpe(g,tissu,flow,s){
  // Une section aplatie, pincée sous le nœud. La pointe, plus libre,
  // s'écarte et se retourne un peu avec le pas.
  const profil=[[-1,0],[-.64,1],[-.13,.3],[.58,.95],[1,.55],[.98,-.19],[.04,-.73],[-.92,-.6]];
  const t=s>0?-1:7;
  const teintes=[lining,cloth,lining,cloth,reverse,reverse,reverse,reverse];
  let prev;
  for(const [n,tour,marge,dz,r,u] of [[7,t,.041,.032,.031,0],[6,t,.056,.003,.048,.12],
    [5,t,.048,0,.053,.25],[4,t,.035,0,.055,.56],[4,t,.031,-.084,.049,.81],[4,t,.052,-.15,.048,1]]){
    const [x,y,z]=tissu(n,tour,marge,dz);
    const row=profil.map(([a,b])=>g.point(x+a*r+s*flow*.048*u*u,
      y+s*(.017*b+.035*a*(u-.48)),z-u*(.023*a+.015*s+.006*b)));
    if(prev)g.join(prev,row,teintes);
    prev=row;
  }
  g.face(reverse,...prev);
}

function accessoire(g,signature,body){
  const {rock,lean,w,shoulder,hip,flow,bagY,bagZ,tissu}=body;
  function ruban(points,mat){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      g.panel(mat,a,b,d,c);
    }
  }
  function bande(n,t,r,offset=.013,dz=0){
    return [tissu(n,t-r,offset,dz),tissu(n,t+r,offset,dz)];
  }
  switch(signature){
    case 'scarf':{
      let prev;
      for(const [z,r] of [[.039,.109],[.061,.144],[.094,.139],[.123,.103],[.11,.072]]){
        const row=Array.from({length:14},(_,i)=>{
          const a=turn*i/14,x=Math.sin(a),y=Math.cos(a);
          return g.point(rock+r*x,lean+r*y,shoulder+z-.023*y+.013*x*y+.005*Math.cos(a*3));
        });
        if(prev)g.join(prev,row,cloth);
        prev=row;
      }
      for(const s of [-1,1])echarpe(g,tissu,flow,s);
      break;
    }
    case 'delivery':
    case 'pack':
      if(signature==='delivery'){
        g.box(cloth,rock,lean-.295,shoulder-.19,.43,.344,.463);
        g.box(lining,rock,lean-.295,shoulder-.026,.45,.36,.065);
        g.box(materials.trim,rock,lean-.469,shoulder-.278,.37,.012,.028);
      }else if(g.detail){
        const x=rock,y=lean-.181,z=shoulder-.202;
        g.hull(cloth,[[z-.212,.122,y-.077,y+.084,.038],[z-.182,.161,y-.104,y+.112,.051],
          [z+.095,.158,y-.106,y+.104,.049],[z+.189,.131,y-.081,y+.091,.046],
          [z+.212,.088,y-.053,y+.06,.032]],x);
        g.hull(reverse,[[z-.176,.108,y-.13,y-.062,.022],[z-.162,.132,y-.157,y-.075,.026],
          [z-.041,.132,y-.157,y-.075,.026],[z-.021,.113,y-.121,y-.073,.023]],x);
        g.box(bag,x,y-.16,z-.054,.221,.009,.012);
        g.box(materials.canvas,x+.066,y-.17,z-.066,.013,.008,.036);
        g.box(lining,x,y-.159,z-.118,.065,.006,.034);
        for(const s of [-1,1])g.rod(bag,[x+s*.052,y,z+.189],[x+s*.035,y,z+.252],.009);
        g.rod(bag,[x-.037,y,z+.25],[x+.037,y,z+.25],.01);
      }else{
        g.oval(cloth,rock,lean-.17,shoulder-.19,.173,.125,.233,6);
        g.box(lining,rock,lean-.256,shoulder-.218,.241,.077,.139);
      }
      for(const s of [-1,1]){
        const dos=[-1,1].map(i=>[rock+s*.123+i*.024,lean-.164,shoulder-.12]);
        ruban([dos,bande(5,8-1.6*s,-.36),bande(6,4*s,.32,.003,.009),
          bande(5,1.67*s,.36),bande(4,1.55*s,.36),bande(3,2.25*s,.41),
          bande(2,3.98*s,.4)],bag);
      }
      break;
    case 'tote':{
      const cote=body.cote??-1;
      const x=cote*(w+.049),y=bagY-(body.famille?.195:.035),z=hip+bagZ;
      if(g.detail){
        g.hull(cloth,[[z-.164,.044,y-.125,y+.124,.022],[z-.14,.066,y-.149,y+.154,.032],
          [z+.147,.061,y-.146,y+.146,.028],[z+.165,.05,y-.151,y+.153,.027]],x);
        g.box(reverse,x,y,z+.142,.123,.27,.016);
        g.box(lining,x+cote*.064,y,z+.037,.006,.145,.096);
      }else g.box(cloth,x,y,z,.114,.302,.327);
      for(const s of [-1,1])g.rod(bag,tissu(5,cote*4,.016),[x,y+s*.12,z+.161],.012);
      break;
    }
    case 'satchel':{
      const side=-w-.021,shift=flow*.074+bagY;
      const haut=[tissu(6,4,-.038,.017),tissu(6,4,.008,.01)];
      for(const s of [-1,1]){
        const face=(n,t)=>bande(n,s>0?t:8-t,s*.29,.015);
        const attache=[-1,1].map(i=>[side+.022*i,-.056+s*.135+shift,hip+.048+bagZ]);
        const poitrine=face(4,.59),taille=face(3,-1.03);
        const milieu=poitrine.map((a,i)=>{
          const b=taille[i];
          return [mix(a[0],b[0],.47),mix(a[1],b[1],.47)+s*.011,mix(a[2],b[2],.47)];
        });
        ruban([haut,face(5,1.59),poitrine,milieu,taille,face(2,-1.61),attache],bag);
      }
      sacoche(g,side,-.056+shift,hip+bagZ);
      break;
    }
  }
}

// Le gabarit d'un habitué est exprimé à l'échelle de sa taille. Le moteur
// applique une seule fois le facteur taille/1,76 à tout le maillage.
function passant(a,detail){
  const {person,kind,state}=a,scale=a.height/1.76,g=new Volume(true,detail);
  const run=kind==='run',dog=kind==='dog',phone=state==='phone'||kind==='phone'&&a.readPhone!=null;
  const lire=phone?a.readPhone??1:0;
  const cargo=a.cargo??(kind==='groceries'&&!a.courier?'shopping':null);
  const lock=state==='lock'||state==='unlock';
  const balai=a.commerce?.tache==='balai';
  const apple=a.episode?.kind==='apple'&&a.fruitX!=null?pomme(a,scale):null;
  const gant=a.mission==='glove'&&a.objet&&state==='shop';
  const {heavy,parcel,handle}=carryingHands(cargo,
    a.umbrella>.35&&!phone&&!run&&!dog&&!lock&&!apple&&!balai&&!gant&&state!=='shelter');
  const cover=handle!==0;
  const look=a.lookbook,shape=coupes[look?.cut];
  const patron=detail&&a.garment?patronDuCarnet(a.garment):null;
  const winter=look?['puffer','wool'].includes(look.layer):a.outfit==='winter';
  const summer=look?!look.layer&&['running','stripe','tee'].includes(look.cut):a.outfit==='summer';
  const signature=a.signature??(tirage(person,679)<.14?'satchel':tirage(person,127)<.167?'cap':
    !summer&&tirage(person,130)<.215?'scarf':kind==='walk'&&tirage(person,128)<.155?'pack':null);
  const gesture=a.gesture??(state==='chat'?'talk':null),strength=a.expression??1;
  const act=name=>gesture===name?strength:0;
  const watch=act('watch'),flinch=act('flinch'),listen=act('listen')+act('accept');
  const hold=act('hold'),point=act('point'),invite=act('invite'),shield=act('shield');
  const squat=act('collect'),twist=a.chestTurn??(a.twist??0)*.62;
  const pull=act('pull'),wave=act('wave')+act('farewell'),talk=act('talk');
  const hunch=a.hunch??0,regard=a.look??0,clock=a.time??0;
  const tempo=clock*(.91+.18*tirage(person,133))+turn*tirage(person,127);
  const frotte=act('sweep'),balancement=frotte*Math.sin((clock-(a.waitingSince??clock))*2.87);
  const reach=dog&&state==='dog'?smooth(0,.29,clock-(a.waitingSince??-Infinity))*
    smooth(0,.26,(a.end??Infinity)-clock):0;
  const sniff=reach*(.79+.21*Math.sin(tempo*1.93));
  const free=cargo||dog||phone||gant?-1:cover?-handle:
    gesture==='point'&&regard?Math.sign(regard):gesture==='hold'?-a.side*a.faceX:
    tirage(person,134)<.75?1:-1;
  const pas=foulee(a),r=repos(a);
  const {t,swing,move,charge,shift}=pas;
  const w=clamp(a.width*.5/scale+(a.garment?.ease??shape?.[1]??(winter?.024:summer?-.012:0)),.158,.294);
  const file=a.commerce?.nom==='pain'&&state==='shop'?1-move:0;
  const lateral=shift-.032*(cargo&&!heavy?1:0)-.022*pull+.026*file*(a.balance??0);
  // Quand on s'arrête, le bassin revient entre les talons. La jambe
  // chargée se déplie, l'autre genou reste libre. La tête peut alors
  // s'avancer vers la montre sans entraîner tout le corps vers l'avant.
  const reposDebout=1-move;
  const centre=mix(pas.gauche.ankle[1],pas.droite.ankle[1],.5+.29*(a.balance??0));
  const recul=-.04*charge-.124*squat+reposDebout*(clamp(centre,-.08,.08)-
    .012-.026*watch-.018*listen-.016*talk-.023*lire-.44*r.lean);
  const {legs,hip}=jambes(pas,w,pas.hip+r.hip-.068*flinch-.531*squat-.017*file,lateral,recul);
  // Le bassin accompagne la jambe. La ceinture scapulaire lui répond un
  // peu plus tard. La main chargée reste près du corps pour amortir le sac.
  const torse=pas.shoulders-twist;
  const rock=r.roll+(1-act('wall'))*(shift*(1.09*move+.17*reposDebout)+.037*regard*listen-
    (cargo&&!heavy?.041:0)-.044*pull);
  const age=look?.p.age??40;
  const posture=!a.resident&&age>60?.0015*(age-60):0;
  const portBuste=run?a.lean:(a.lean+posture)*(.32+.46*move);
  const lean=mix(portBuste+recul+.054*lire+.091*hunch+.05*watch+.048*listen+
    .044*talk-.081*flinch+.051*pull+.047*sniff-.032*charge-.063*shield+r.lean+.075*frotte,.394,squat);
  const souffle=(.005+.004*(1-move))*Math.sin(tempo*1.78);
  const shoulder=hip+.478+(look?.p.torso??0)-(lean-recul)**2-.057*hunch-.05*squat+souffle-
    .026*watch-.034*act('nod');
  const skirt=['dress','skirt'].includes(look?.bottom);
  const hem=a.garment&&!run?hip-a.garment.hem:shape?hip-(skirt?(look.bottom==='dress'?.424:.366):shape[0]):hip-(run?.023:summer?.036:winter?.216:.048)-
    (run||summer?0:.192*tirage(person,125));
  const loadX=.66*rock,loadY=lean+.338-.045*charge;
  const loadZ=hip+.134-.051*charge-.013*move*Math.sin(t*2-.66);
  const cible=a.headTurn??(1.02*regard+twist+.22*act('look')+.63*act('avert'));
  const yaw=clamp(cible-.16*pas.shoulders,-torse-1.23,-torse+1.23);
  const bend=(phone&&a.gaze==null?.066:.018*lire)+.065*hunch+.083*watch+.085*act('nod')+
    .062*flinch+.049*pull+.069*sniff+.026*listen+.015*talk*Math.sin(tempo*3.47)+
    .078*squat+.05*shield+.05*act('avert')+.069*frotte+r.bend;
  const head=port(a,pas,{rock,lean,shoulder,yaw,bend,listen});
  const tete=visage(g,person,look?.head??signature,head,rock,lean,shoulder,look);
  const abri=cover&&parapluie(tete,handle,lean,shoulder,hunch,a.ouverture,a.levee);
  const roll=pas.roll*.72+.008*(tirage(person,3515)-.5);
  const debutVeste=g.vertices.length,bagage=bagages[cargo];
  const tissu=veste(g,{rock,lean,shoulder,w,hem,hip,lateral,recul,torse,roll,legs,
    pelvis:pas.pelvis,person,summer,winter,look:patron??look});
  const bord=bagage?bordDroit(g,debutVeste):0;
  if(patron?.cut==='tee'){
    const poche=(t,z)=>tissu(4,t,.009,z);
    g.panel(cloth,poche(.62,0),poche(1.81,0),poche(1.81,-.079),poche(1.22,-.094),poche(.62,-.079));
    g.panel(reverse,poche(.62,0),poche(1.81,0),poche(1.81,.011),poche(.62,.011));
  }else if(a.garment&&!patron){
    const detail=a.garment.detail;
    if(detail==='capuche')g.oval(lining,rock,lean-.112,shoulder+.025,.154,.096,.092,8);
    if(detail==='col'||detail==='revers'){
      for(const s of [-1,1])g.rod(cloth,[rock+s*.10,lean+.08,shoulder+.04],
        [rock+s*.018,lean+.142,shoulder-(detail==='col'?.032:.135)],.016);
    }
    if(detail==='poche')g.box(cloth,rock+.089,lean+.122,shoulder-.157,.084,.014,.078);
    if(detail==='rayures'||detail==='bord'){
      for(const row of detail==='bord'?[1]:[2,3,4]){
        for(let j=0;j<16;j++)g.panel(cloth,tissu(row,j,.008),tissu(row,j+1,.008),
          tissu(row,j+1,.008,.017),tissu(row,j,.008,.017));
      }
    }
  }
  if(a.infant){
    g.oval(cloth,rock,lean+.20,shoulder-.16,.139,.11,.203,8);
    g.oval(materials.face,rock,lean+.208,shoulder+.036,.076,.075,.082,8);
    g.oval(lining,rock,lean+.194,shoulder+.081,.086,.084,.061,8);
  }
  const epaule=s=>[rock+s*w*.87*Math.cos(torse),lean+s*w*.87*Math.sin(torse),
    shoulder-s*roll-.032];
  let manche;
  if(balai){
    // Deux mains sur le même manche rigide. Au retour, le balai se relève.
    const x=.29*(1-frotte)+.41*balancement;
    const bas=[x,.22,.059+.11*(1-frotte)+.023*Math.abs(balancement)];
    const dx=.28*(1-frotte)-.13*frotte+.093*balancement-x;
    const haut=[x+dx,.239,bas[2]+Math.sqrt(1.39**2-dx**2-.019**2)];
    manche=u=>bas.map((n,i)=>mix(n,haut[i],u));
    g.rod(bag,bas,haut,.021,.017,5);
    g.box(bag,...bas,.302,.084,.049);
    g.box(fur,x,bas[1],bas[2]-.033,.321,.094,.051);
  }
  for(const s of [-1,1]){
    const leg=legs[s<0?0:1];
    const debutJambe=g.vertices.length;
    bottine(g,leg.foot,look?.shoes);
    pantalon(g,leg,w,look?.bottom,hem);
    const raised=cover&&s===handle,load=s===parcel;
    const leash=dog&&s===1,mobile=phone&&s===1;
    const mouvement=armMotion(person,pas.style,s,t,move,charge,a.arm,load||leash,run,hunch);
    const {port:portBras,drive}=mouvement;
    const root=epaule(s);
    if(load)root[2]-=.044;
    let {up,low,out,inward:side}=mouvement;
    // Au mur, la manche libre longe le flanc incliné. À l'arrêt, un
    // avant-bras peut rester plié devant le corps pendant toute la halte.
    if(!load&&!mobile&&!raised&&!leash&&!heavy&&!lock&&!balai&&!gant){
      if(s!==a.idleHand)out+=act('wall')*.34;
      const libre=a.commerce?.nom!=='pain'||a.voisinFile!=null?1:
        a.avanceFile?smooth(.381,-.096,clock-a.avanceFile.start):0;
      const coude=s===pas.style.dominant&&portBras>.54?
        libre*reposDebout*smooth(.54,.91,portBras)*(1-act('wall')):0;
      low+=.87*coude;side-=.52*coude;
    }
    if(leash){
      up=.072+.79*pull+drive;low=1.135+.134*pull+drive;out=.33;
    }else if(mobile){
      if(a.episode?.kind==='directions'){up=.66;low=1.97;side=-.48}
      else{
        // Le même téléphone reste dans la paume entre deux consultations.
        up=mix(.08+.27*drive,.32,lire);low=mix(.46+.22*drive,2.21,lire);
        out=mix(.37,.23,lire);side=mix(.02,-.84,lire);
      }
    }else if(load){
      up+=.135;low+=bagage?0:.786;out=.341;
      up=mix(up,1.35,squat);low=mix(low,2.38,squat);
      if(bagage){
        // Écarter le bras entier pour dégager le flanc intérieur du sac.
        // Partager le déplacement entre les deux os sans les allonger.
        const cible=Math.max(bord,bordDroit(g,debutJambe))+bagage[0]/2+.009;
        const haut=Math.sin(out),avant=Math.sin(side);
        const ecart=Math.max(0,cible-root[0]-humerus*haut-avantBras*avant)/(humerus+avantBras);
        out=Math.asin(clamp(haut+ecart,-1,1));
        side=Math.asin(clamp(avant+ecart,-1,1));
      }
    }else if(!heavy&&!raised){
      // On salue de la main libre. Changer de direction du regard au
      // milieu du geste ne doit pas faire passer le salut à l'autre main.
      if(s===free){
        if(wave){
          const farewell=act('farewell');
          up=mix(up,(cover?1.54:2.06)-.49*farewell,wave);low=mix(low,3.07,wave);
          out=mix(out,.58,wave);side=mix(side,.13+.424*Math.sin(11.2*tempo),wave);
        }else if(watch){
          up=mix(up,.58,watch);low=mix(low,1.98,watch);
          out=mix(out,.088,watch);side=mix(side,-.867,watch);
        }else if(point&&a.cercleActif){
          // Présenter le compagnon avec la paume ouverte à hauteur de
          // poitrine. Garder le coude près du corps quand on se croise.
          up=mix(up,.31,point);low=mix(low,1.71,point);
          out=mix(out,.29,point);side=mix(side,.18,point);
        }else if(invite||point||hold||shield){
          const sign=invite+point+hold+shield;
          up=mix(up,invite?.89:hold?1.26:shield?1.07:1.55,sign);
          low=mix(low,hold?1.98:shield?2.74:1.68,sign);
          out=mix(out,hold?1.11:shield?.36:point?.75:.67,sign);
          side=mix(side,hold?.92:shield?-.74:point?.89:.28,sign);
        }else if(talk||act('ask')||a.speechHand){
          const beat=Math.sin(tempo*3.47);
          const beatStrength=Math.max(a.speechHand??talk,act('ask'));
          up=mix(up,.34+.14*beat,beatStrength);low=mix(low,1.91+.26*beat,beatStrength);
          out=mix(out,.311,beatStrength);side=mix(side,-.48+.21*beat,beatStrength);
        }
      }
      if(flinch){
        up=mix(up,.95,flinch);low=mix(low,2.77,flinch);
        out=mix(out,.54,flinch);side=mix(side,-.44,flinch);
      }
      if(squat&&s!==free){
        up=mix(up,-.68,squat);low=mix(low,.94,squat);
        side=mix(side,-.36,squat);
      }
    }
    // Le cabas de l'adulte reste derrière le coude du côté libre.
    if(a.figure==='family'&&a.height>1.5&&look?.bag==='tote'&&s===a.side*a.dir){
      up=Math.max(.033+.296*up,up);
      low=Math.max(.137+.49*low,low);
    }
    if(a.ranger*s>0&&!load&&!raised&&!mobile&&!leash&&!heavy){
      const pli=a.ranger*s;
      out*=1-.431*pli;
      up*=1-(up<0?.735:.375)*pli;
      low+=.416*pli;
    }
    let elbow=joint(root,humerus,up,s*out);
    let hand=joint(elbow,avantBras,low,s*side);
    const but=gant&&s===free?cibleGant(a,hand,scale):
      balai&&(s>0||frotte>0)?(s>0?manche(.637):
      hand.map((x,i)=>mix(x,manche(.837)[i],frotte))):
      heavy?[loadX+s*(cargo==='crate'?.283:cargo==='frame'?.279:.278),
        loadY+(cargo==='frame'?0:.011),loadZ-.069]:
      raised?abri.prise:
      !load&&!leash&&!mobile&&!lock?viser(a,s,{rock,lean,w,shoulder,hip,head},hand):null;
    if(but)[elbow,hand]=atteindre(root,but,s,heavy||raised||balai&&s>0?null:elbow,
      smooth(0,.67,strength),gesture==='wall'?'epaule':null);
    if(a.liaison?.main===s){
      const {k,cible}=a.liaison;
      const pole=a.height>1.5?[root[0]+s*.056,root[1]-.156,root[2]-.304]:
        [root[0]+s*.15,root[1]-.184,root[2]-.26];
      const point=hand.map((v,i)=>mix(v,cible[i],k));
      if(a.height<1.5){
        // Quand l'enfant passe en tête, sa main revient par l'extérieur
        // du manteau avant de reprendre le balancier du pas.
        const arc=4*k*(1-k),sortie=a.liaison.sortie;
        point[0]+=s*arc*(.069+.114*sortie);
        point[1]+=arc*.092*sortie;
        point[2]-=arc*.082*sortie;
        pole[0]+=s*.064*arc;
        pole[2]-=.092*arc;
      }
      [elbow,hand]=atteindre(root,point,s,elbow.map((v,i)=>mix(v,pole[i],k)),0,'main');
    }
    if(lock&&!load||apple&&s===free){
      const u=clock-a.episode?.at;
      const amount=lock?(a.grasp??1):smooth(gesture==='collect'?.48:1.84,
        gesture==='collect'?1.26:2.33,u)*(1-smooth(a.episode.first?2.88:2.33,3.16,u));
      const goal=lock?[s*.082,.5/scale,hip+.05]:[apple[0],apple[1],apple[2]+.025];
      if(amount>0)[elbow,hand]=atteindre(root,hand.map((v,i)=>mix(v,goal[i],amount)),s);
    }
    bras(g,root,elbow,hand,winter,summer,patron?.cut??look?.cut);
    const wrist=f=>hand.map((q,i)=>mix(q,elbow[i],f));
    // Une montre appartient à la personne, même en dehors de l'attente.
    if(a.id!=null&&['wait','cross','meet'].includes(kind)&&s===(tirage(person,134)<.75?1:-1)){
      g.rod(steel,wrist(.16),wrist(.25),.046,.048,8);
    }
    main(g,a,s,elbow,hand,{free,raised,heavy,load,leash,mobile,lock,balai,gant,apple});
    if(load)provisions(g,cargo,hand);
    if(leash)chien(g,a,hand,reach,scale);
    if(mobile){
      const [x,y,z]=hand;
      g.box(rubber,x,y,z+.061,.105,.04,.17);
      g.box(screen,x,y-.023,z+.061,.091,.012,.139);
    }
  }
  if(heavy)colis(g,cargo,loadX,loadY,loadZ);
  if(apple&&a.episode.first){
    const [x,y,z]=apple;
    g.oval(tail,x,y,z,.081/scale,.077/scale,.077/scale,6);
    g.rod(bag,[x,y,z+.055],[x+.026,y,z+.117],.013);
  }
  if(look?.scarf)accessoire(g,'scarf',{rock,lean,shoulder,flow:swing,tissu});
  accessoire(g,look?.bag??signature,{rock,lean,w,shoulder,hip,flow:swing,tissu,
    bagY:r.bagY,bagZ:r.bagZ,famille:a.figure==='family'&&a.height>1.5,cote:a.figure==='family'&&a.height>1.5?a.side*a.dir:-1});
  if(cover)umbrella(g,abri);
  return {...g.finish(),legs,shoulder,rock,lean,hip};
}

// La banque discrétise le mouvement des articulations, jamais le déplacement
// dans la rue. Une roue et la visière restent fixes à l'arrêt.
const bank=new Map();
export const poseIndex=a=>a.type==='bike'&&a.pedal!=null?Math.round(a.pedal*24)%24:
  a.speed<.1||a.type==='scooter'||a.type==='kick'?6:
  Math.round(24*(a.type==='walk'?a.distance/1.39+hash(a.id):pedalage(a)))%24;
export function traveller(a,angle,detail=false){
  if(a.type==='walk'&&a.person!=null)return passant(a,detail);
  const equipe=(a.type==='bike'||a.type==='scooter')&&hash((a.person??a.id)+372)<(a.type==='bike'?.46:.31);
  if(a.parked){
    const key=a.type+'/stationnement/'+equipe;
    if(!bank.has(key)){
      const g=new Volume(true);
      deuxRoues(g,a.type,0,equipe);
      bank.set(key,g.finish());
    }
    return bank.get(key);
  }
  angle??=poseIndex(a);
  const walk=a.type==='walk',cover=walk&&a.umbrella>.35;
  const look=a.lookbook;
  const pack=look?['pack','delivery'].includes(look.bag):a.journey?a.journey.who?.signature==='pack':a.type!=='scooter'&&hash(a.id+46)<.36;
  const stop=walk?a.speed<.1:clamp(1-(a.speed??0)/1.25);
  // Réserver la banque aux poses stables. La mise au sol continue dépend
  // de la vitesse instantanée, sans mémoriser une pose par image.
  if(a.type==='bike'&&a.headTurn!=null)return conducteur(a.type,a.pedal*turn,pack,a.plant??stop,equipe,look,detail,a);
  if(!walk&&stop>0&&stop<1)return conducteur(a.type,angle*turn/24,pack,stop,equipe,look,detail);
  const key=[a.type,cover,pack,angle,stop,equipe,detail,look?.p.person,look?.cut,look?.bottom,look?.shoes,look?.bag].join('/');
  // Les prises de lumière sans carnet conservent leurs 24 poses en cache.
  // Même squelette et même topologie à chaque phase pour l'export Blender.
  if(!bank.has(key)&&bank.size>=144)bank.delete(bank.keys().next().value);
  if(!bank.has(key))bank.set(key,walk?passant({
    person:pack?1:2,kind:'walk',state:stop?'intent':'walk',speed:stop?0:1.39,
    gait:angle/24,height:1.76,width:.421,stride:1.39,arm:.223,lean:.058,
    umbrella:cover?1:0,signature:pack?'pack':'none',balance:stop?.67:0
  },detail):conducteur(a.type,angle*turn/24,pack,stop,equipe,look,detail));
  return bank.get(key);
}
