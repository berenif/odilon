// Corvus corone. Repère local direct, Y vers le haut, Z vers la fenêtre.
// Les cotes du profil servent de gabarit pour les sections du corps.
// Toutes les pièces sont des volumes projetés par les deux moteurs.
import {Euler,Group,Mesh,Quaternion,Vector3} from './vendor/three.module.min.js';
import {ankleDepth,clamp,hipShift,mix,smooth} from './odilon-stage.js';
import {bindPrimary,carpus,drawElbow,foldWing,releaseFold,setWrist,unfoldWing} from './odilon-fold.js';
import {bend,fanTail} from './odilon-remiges.js';
import {toeRoll} from './odilon-launch.js';
import {bib,nape,neckPose,chestPose,combCoverts} from './odilon-posture.js';
import {Plumage,point,unit,V,chest,curve,contour,cover,vane,randomSource,raiseBarbs,
  DOWN,FLIGHT,HORN,SKIN,GLASS,MATTE,FLASH,FRINGE,SHAFT,PAD,SCUTE,TALON} from './odilon-feathers.js';

export const crowExtent=Object.freeze({top:352,w:632,h:428});
// Une aile s'étire latéralement. Garder la hauteur et le détail du repos.
const stretchExtent=Object.freeze({...crowExtent,w:864});
export const spreadExtent=Object.freeze({top:752,w:1176,h:1216});
const tau=Math.PI*2;
const up=V(0,1,0),pelvis=point(904,687),skull=point(1195,143),gape=point(1291,155);
const billPoint=point(1513,185).sub(skull),hock=V(0,0,0);
const topLip=point(1502,179).sub(skull),lowerLip=point(1502,181).sub(gape);
const shift=(p,o)=>p.clone().sub(o);
const collar=point(1094,388),neckAxis=shift(skull,collar).normalize();
function pivot(parent,at=V()){
  const group=new Group();
  group.position.copy(at);
  group.userData.compact=parent.userData.compact;
  parent.add(group);
  return group;
}
function piece(parent,material,build){
  const skin=new Plumage(parent.userData.compact);
  build(skin);
  const mesh=new Mesh(skin.build(),material);
  if(skin.shafts)mesh.geometry.userData.shafts=skin.shafts;
  if(skin.primaryTips)mesh.geometry.userData.primaryTips=skin.primaryTips;
  if(skin.coverts)mesh.geometry.userData.coverts=skin.coverts;
  if(skin.rectrices)mesh.geometry.userData.rectrices=skin.rectrices;
  mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}
function body(g,rng){
  const shape=contour([
    [387,691,718,0,18,0],[485,609,735,0,78,0],[625,493,745,0,134,0],
    [790,397,768,0,193,-15],[942,282,784,0,208,-51],[1032,218,762,0,208,-56],
    [1108,224,720,0,194,-42],[1200,256,641,0,166,-17],[1282,271,517,0,119,0],
    [1304,301,405,0,59,0],[1310,349,351,0,1,0]
  ],true);
  cover(g,shape,{origin:pelvis,count:1690,rng,length:12,span:1.75,sections:36,sides:34,starts:.06,ends:.989,
    // Déplier le bas du ventre dans le sens des couvertures. Les UV
    // continuent à progresser sous la queue, même à son bord inférieur.
    texture:({x,y,z})=>chest(517-z*(1.13-.00074*(x-1104))+.36*Math.min(0,x-935),
      303+(y-234)*1.268-.107*(x-1105)),
    shade:({x,y},t,c)=>1.03-.22*c-.15*clamp((870-x)/260)-.31*clamp((460-y)/195),
    // Le haut du plastron rentre sous la gorge. Son rebord voit peu
    // de ciel, même si les normales y sont presque verticales.
    skyView:({x,y})=>1-.94*smooth(964,1114,x)*(1-smooth(326,492,y)),
    move:({x},t,c)=>V(-.72,-.74+.16*c+.46*clamp((955-x)/240),0),
    raise:q=>.29*smooth(450,909,q.x),
    trim:({x,y},t,c)=>x>1090||y>594||c<-.51});
  mantle(g,shape);
  // Quelques barbes inégales frangent le bas-ventre, là où le duvet
  // recouvre la naissance des deux cuisses.
  const down=randomSource(712);
  for(let i=0;i<286;i++){
    const t=.275+.259*down(),a=(down()-.5)*1.98;
    const q=shape(t,Math.cos(a),Math.sin(a));
    const l=1.4+down()**2*6.8,w=.58+1.6*down();
    const n=V(t-.29,-Math.cos(a),Math.sin(a)).normalize();
    const p=q.p.sub(pelvis).addScaledVector(n,-1);
    const tip=p.clone().add(V(-l*(.25+.56*down()),-l,l*(down()-.5)*.63));
    const k=.74+.25*down();
    if(g.compact&&i%3)continue;
    const j=g.vertex(p.clone().add(V(w,0,w)),0x211e22,DOWN,k,null,n);
    g.vertex(p.add(V(-w,0,-w)),0x29272b,DOWN,k,null,n);
    g.vertex(tip,0x1b1a1d,DOWN,k,null,n);
    g.indices.push(j,j+1,j+2);
  }
}
// Entre les omoplates on voit le manteau, surtout quand l'oiseau regarde
// au loin. Les lignes de plumes descendent le long du rachis. Chaque
// extrémité chevauche le rang suivant et les bases rentrent dans le duvet.
function mantle(g,shape){
  const rng=randomSource(7193);
  const skin=(t,a)=>shape(t,-Math.cos(a),Math.sin(a)).p;
  const rows=[.27,.365,.442,.508,.569,.62,.666,.706];
  for(const [row,t] of rows.entries()){
    const count=5+row;
    for(let i=0;i<count;i++){
      const start=t+.027*(rng()-.5);
      const span=(.212-.015*row)*(.87+.26*rng());
      const a=((i+.5+.31*(rng()-.5))/count-.5)*2.22;
      const u0=903+176*rng(),v0=359+72*rng();
      const gain=.74+.17*rng(),drift=.33*(rng()-.5)-a*.25;
      const steps=g.compact?4:7;
      for(let j=0;j<=steps;j++){
        const u=j/steps,l=1-(1-u)**1.56;
        const width=(.27+.79*Math.sin(Math.PI*l)**.27)*1.68/count;
        for(const k of [-1,0,1]){
          const b=a+drift*l+width*k;
          const h=start-span*l+span*.17*k*k*l**4;
          const o=skin(h,b);
          const along=skin(h+.001,b).sub(o);
          const side=skin(h,b+.012).sub(o);
          const n=side.clone().cross(along).normalize();
          const lift=-4+9.83*l+4.4*Math.sin(l*Math.PI)-1.76*k*k;
          const p=o.sub(pelvis).addScaledVector(n,lift);
          n.addScaledVector(side.normalize(),k*.164).normalize();
          const id=g.vertex(p,null,k?FLIGHT:SHAFT,gain*(1-.25*k*k-.17*l),
            [u0-134*l+k*17,v0+104*l+k*22],n,0,.92-.26*k*k);
          const damp=side.multiplyScalar(-k*l*l*width*6.2).addScaledVector(n,-l*l*2.7);
          g.barb(id,n,l*l*(6.4-1.6*k*k),1-2*t,damp);
          if(j&&k>-1)g.quad(id-4,id-1,id,id-3);
        }
      }
    }
  }
}
// Les couvertures de l'oreille s'écartent en éventail à l'arrière de
// l'œil. Elles suivent le volume de la joue jusque sous le sourcil.
function cheeks(g,shape,texture){
  const rng=randomSource(71901);
  for(const sign of [-1,1]){
    const skin=(t,a)=>shape(t,Math.cos(a),sign*Math.sin(a)).p;
    for(let row=0;row<4;row++){
      const brow=row===3,count=brow?26:38;
      for(let i=0;i<count;i++){
        const k=(i+rng())/count;
        const start=brow?.223+.104*k:.463+.069*k+row*(.061*k-.046);
        const a0=(brow?.71+.16*k:.79+.39*row-.13*k)+.095*rng();
        const length=(brow?.41:.33)+.31*rng();
        const drift=brow?-.073+.068*k:-.08+.189*k+.032*rng();
        const tone=.79+.35*rng(),twist=.056*(rng()-.5);
        if(g.compact&&i%2)continue;
        const steps=g.compact?3:5;
        for(let j=0;j<=steps;j++){
          const u=j/steps,lift=Math.sin(Math.PI*u);
          const centre=start+drift*u+twist*lift;
          const radius=(.0016+.007*lift)*(g.compact?1.6:1);
          const a=a0+u*length;
          for(let d=-1;d<=1;d++){
            const t0=centre+d*radius;
            const t=brow?t0:Math.max(t0,.463-.136*smooth(1.11,1.66,a));
            const q=shape(t,Math.cos(a),sign*Math.sin(a)),p=q.p;
            const n=skin(t+.002,a).sub(p).cross(skin(t,a+.004).sub(p)).normalize().multiplyScalar(-sign);
            const h=-.81+1.55*u+1.05*lift-.54*d*d;
            p.sub(skull).addScaledVector(n,h);
            n.y+=.15+.11*d+.105*lift;
            n.normalize();
            const gain=tone*(.66+.43*u+.19*lift-.16*d*d);
            const [x,y]=texture(q,t,Math.cos(a));
            const id=g.vertex(p,null,DOWN,gain,[x+3*d,y+i%11+4*d],n,0,brow?.88:.81);
            if(j&&d>-1)g.quad(id-4,id-1,id,id-3,sign<0);
            if(j===steps)g.barb(id,n,.83,1-2*t,n.clone().multiplyScalar(-.79));
          }
        }
      }
    }
  }
}
const skullSurface=contour([
    [31,1190,1192,0,1,0],[39,1152,1257,0,65,0],[56,1116,1301,0,97,-3],
    [83,1090,1336,0,120,-4],[118,1070,1349,0,131,-5],[146,1057,1357,0,135,-5],
    [177,1040,1352,0,133,-3],[201,1019,1338,0,131,-1],[231,1011,1311,0,121,0],
    [262,1007,1264,0,101,0],[283,1110,1220,0,45,0],[288,1188,1189,0,1,0]
  ]);
function head(g,rng){
  const shape=skullSurface;
  // Les paupières et le bec ont des articulations séparées.
  // Seul le duvet de joue est échantillonné autour de l'orbite.
  const texture=({y},t,c)=>{
    const rear=clamp((y-28)/135);
    const u=1238-(90+123*rear)*Math.acos(c)/Math.PI;
    return [u,46+(y-31)*.94];
  };
  const lore=({x,y})=>smooth(1266,1331,x)*smooth(54,91,y)*(1-smooth(152,202,y));
  cover(g,shape,{origin:skull,count:1310,sections:31,sides:36,starts:.018,ends:.97,
    flip:true,length:10.1,span:1.04,rng,texture,
    skyView:q=>(.87+.13*smooth(50,139,q.y))*(1-.79*lore(q)),
    shade:(q,t,c)=>(1.04-.087*c-.085*t+.075*Math.cos(4.6*t))*(1-.5*lore(q)),
    move:(q,t,c,s)=>V(-1.07,-.37-.58*t+.87*smooth(1100,1230,q.x)*(1-smooth(141,198,q.y)),.20*s),
    // Au bord des soies le duvet est court et reste plaqué sous la pluie.
    tuftScale:({x})=>.79-.75*smooth(1220,1300,x),
    raise:q=>.35*(1-smooth(1120,1260,q.x))});
  cheeks(g,shape,texture);
  // Quelques mèches plus longues à la naissance de la nuque. Elles
  // effilent la bordure du crâne lorsque la tête tourne sur le jabot.
  for(let i=0;i<486;i+=g.compact?3:1){
    const a=i*2.39996;
    const c=Math.cos(a),s=Math.sin(a);
    if(c>.92)continue;
    const t=.534+.263*((i*.7169)%1)+.044*Math.sin(5*a);
    const q=shape(t,c,s);
    const n=V(c,-.06+.11*Math.cos(4*a)-.13*c,s).normalize();
    const down=V(-.42-.19*Math.cos(i*13.9),-1,-.078*s).addScaledVector(n,.094).normalize();
    const across=down.clone().cross(n).normalize();
    const p=q.p.sub(skull).addScaledVector(n,.39);
    const [x,y]=texture(q,t,c);
    const w=2.18+.95*Math.cos(21.3*i);
    const l=(14+5*Math.sin(i*1.72)+3.6*Math.sin(a*7))*(.23+.77*Math.abs(s))*(1-.59*smooth(-.59,.18,c));
    const first=g.vertex(p.clone().addScaledVector(across,-w),null,DOWN,.81,[x-4,y],n);
    g.vertex(p.clone().addScaledVector(across,w),null,DOWN,.91,[x+4,y],n);
    g.vertex(p.addScaledVector(down,l),null,FRINGE,.91,[x-11,y+39],n,i%21===0?.85:0);
    g.barb(first+2,n,.39*l,1-t,across.multiplyScalar(1.72*Math.sin(a*19)).addScaledVector(n,-.37));
    g.indices.push(first,first+1,first+2);
  }
  // Court duvet couché vers l'avant sur le lore, entre l'œil et les narines.
  const fine=randomSource(9164);
  for(const sign of [-1,1]){
    for(let i=0;i<148;i++){
      const t=.265+.284*fine(),a=sign*(.09+.67*fine());
      const l=.09+.26*fine(),bend=.088*(fine()-.44),w=.27+.56*fine(),tone=.55+.55*fine();
      if(g.compact&&i%3)continue;
      const n=V(.84,.34-t,Math.sin(a)).normalize();
      for(let j=0;j<=3;j++){
        const u=j/3,b=a-u*l*sign;
        const p=shape(t+bend*u,Math.cos(b),Math.sin(b)).p.sub(skull)
          .addScaledVector(n,-.21+1.6*u);
        const id=g.vertex(p.clone().add(V(0,-w*(1-u),0)),0x252629,DOWN,tone,null,n,0,.32);
        g.vertex(p.add(V(0,w*(1-u),0)),0x151619,DOWN,tone,null,n,0,.32);
        if(j)g.quad(id-2,id,id+1,id-1);
      }
    }
  }
  // Les soies prolongent le front. Leur courbure suit la ramphothèque,
  // jusque sur les flancs du bec, où une corde droite serait enfouie.
  for(const sign of [-1,1]){
    for(let i=0;i<80;i++){
      const start=rng()*.095,k=(i+rng())/80;
      const clump=Math.sin(38.1*k+sign);
      const end=.376+.128*rng()-.14*k*k+.026*clump-.061*(i%9===1),drift=.21*(rng()-.5);
      const base=.7+rng()*.48,tip=.69+.43*rng();
      if(g.compact&&i%2)continue;
      const steps=g.compact?4:7;
      for(let j=0;j<=steps;j++){
        const u=j/steps,t=mix(start,end,u);
        const a=k*(2.14-.35*u)+drift*u+(.042*clump+.017*Math.cos(4*i))*Math.sin(4.5*u);
        const [x,y,b,d]=curve(upperBill,t);
        const c=-Math.cos(a),s=Math.sin(a)*sign;
        const h=mix(y,b,((1+c)*.5)**.64);
        const n=V(.18,-c,s).normalize();
        const root=1-smooth(.06,.32,t),lift=1.17+.85*Math.sin(u*Math.PI)+.66*Math.cos(62*k)+clump*u;
        const p=point(x,h,s*d*(1+.24*c)).sub(skull)
          .addScaledVector(n,lift+root*(.4+3.41*k)-2.4*(1-u)**6);
        const w=(g.compact?1.12:.64)*(1-u**3*.96);
        const across=V(0,-Math.sin(a),sign*Math.cos(a));
        const shade=mix(base,tip,u)*(.55+.55*u);
        const sky=.41+.32*u*Math.max(0,n.y);
        const b0=g.vertex(p.clone().addScaledVector(across,-w),0x15171b,DOWN,shade,null,n,0,sky);
        g.vertex(p.addScaledVector(across,w),0x393c42,DOWN,shade,null,n,0,sky);
        if(j)g.quad(b0-2,b0,b0+1,b0-1);
      }
    }
  }
}

function neck(g,rng){
  // Sections de repos de la gorge entre le bréchet et l'occiput.
  const shape=contour([[154,1181,1182,0,2],[174,1102,1254,0,80],
    [202,1067,1288,0,113],[247,1012,1311,0,139],[302,967,1317,0,159],
    [355,958,1296,0,168],[419,1010,1204,0,126],[452,1118,1119,0,1]]);
  const origin=point(1140,320);
  cover(g,shape,{origin,count:1119,rng,flip:true,starts:.1,ends:.91,
    length:14.2,span:1.45,sections:27,sides:32,
    texture:({y,z},t,c)=>chest(517-z*(1.02+.18*c),342+(y-175)*1.13+26*c),
    skyView:({y},t,c)=>.14+.72*smooth(237,383,y)+.15*Math.max(0,-c),
    move:(q,t,c,s)=>V(-.64+.41*c,-1,.17*s),shade:(q,t,c)=>.75+.21*t-.069*c,
    raise:q=>.39*smooth(.11,.54,q.t)});
  bib(g,shape,origin);
}

const upperBill=[
  [1291,91,155,51],[1325,84,153,65],[1363,94,152,66],[1406,105,154,56],
  [1442,116,158,44],[1468,129,164,33],[1491,147,173,21],[1506,168,182,10],[1513,184,186,1]
];
const lowerBill=[
  [1291,155,185,59],[1321,154,189,68],[1363,153,187,63],[1412,155,183,50],
  [1453,161,182,35],[1483,170,182,20],[1506,181,184,2]
];
// Pièces cornées. L'arête et le bord de la mandibule supérieure ont une
// courbure différente. Le petit manque ne traverse qu'une des deux lèvres.
function mandible(g,lower){
  const rows=lower?lowerBill:upperBill;
  g.rings(32,42,(t,c,s)=>{
    const [x,y,b,d]=curve(rows,t);
    const chip=lower||s<0?0:Math.max(0,1-Math.abs(x-1475)/8)*6.8;
    const k=lower?1-((1-c)*.5)**.59:((1+c)*.5)**.64;
    const h=mix(y,b-chip,k),z=s*d*(1+(lower?-.15:.24)*c);
    const p=point(x,h,z).sub(gape);
    // Ligne de fermeture, puis un filet de lumière sur le bord corné.
    const lip=lower?1+c:1-c;
    const gain=((lower?1.03:.93)+.13*t-.13*c)*
      (.71+.29*smooth(.018,.09,lip)+(lower?.28:.16)*Math.exp(-62*(lip-.18)**2));
    const shift=lower?1.6:1+(4+5*smooth(1360,1435,x))*(1-smooth(1442,1512,x))*(1-k);
    const uv=[clamp(x,1328,1509),h+shift];
    // Au pied du bec, les soies font écran au reflet du ciel. Conserver
    // le mince éclat de la crête et la pointe qui sert aux prises.
    const root=1-smooth(1332,1443,x);
    // Mêmes nuances de corne sur le maillage léger et le maillage fin.
    const matte=Math.round(15*(.33*root+.07*(1-Math.abs(c))))/16;
    const ridge=lower?0:Math.exp(-29*(1+c))*smooth(1388,1437,x);
    const grain=1+.049*Math.sin(c*49+2*t)+.028*Math.sin(c*23-t*4);
    g.vertex(p,null,HORN+matte,gain*grain*(.94-(lower?.16:.28)*root+.29*ridge),uv);
  });
  if(lower){
    // L'intérieur sombre suit la mandibule. Il reste joint derrière
    // l'entaille lorsque le bec se referme sur un fond de ciel clair.
    g.rings(12,21,(t,c,s)=>{
      const [x,y,,d]=curve(rows,t);
      const h=y-.21+c*mix(6.3-2.1*t,.59,smooth(.74,1,t));
      g.vertex(point(x,h,d*.62*s).sub(gape),0x150f11,MATTE);
    });
    g.oval(V(14,.29,0),21,.71,9.1,0x2b1618,MATTE,14,7,-.053);
  }else{
    for(const sign of [-1,1]){
      g.oval(V(25,10,sign*17.6),2.88,.89,.76,0x161415,MATTE,10,5,-.05);
    }
  }
}

// Insérer les deux bords de la commissure dans les mêmes sections que
// le bec. La lèvre inférieure suit la mâchoire, la supérieure reste fixe.
function mouthFold(parent,jaw,material){
  const columns=7,rows=9,count=columns*rows;
  const lips=Array.from({length:columns},(_,i)=>{
    const t=.5+1.83*i/(columns-1);
    const lip=(rows,f)=>{
      const [x,y,b,d]=curve(rows,t/(rows.length-1));
      return point(x,mix(y,b,f),.61*d).sub(gape);
    };
    return [lip(upperBill,.86),lip(lowerBill,.15)];
  });
  const mesh=piece(parent,material,g=>{
    for(const sign of [-1,1]){
      for(let j=0;j<rows;j++){
        for(let i=0;i<columns;i++){
          const k=i/(columns-1);
          const gain=(.18+.59*k*k)*(.63+.37*Math.sin(j*Math.PI/(rows-1)));
          const id=g.vertex(V(),0x533036,MATTE,gain,null,V(0,0,sign));
          if(i&&j)g.quad(id-columns-1,id-1,id,id-columns,sign<0);
        }
      }
    }
  });
  mesh.name='commissure';
  const p=mesh.geometry.attributes.position,lower=V();
  let last;
  return open=>{
    if(open===last)return;
    last=open;
    // Le pli rentre entre les lèvres à la fermeture. Son bord libre
    // se creuse progressivement pendant l'appel.
    const stretch=smooth(0,.24,open);
    for(const [i,[a,b]] of lips.entries()){
      lower.copy(b).applyQuaternion(jaw.quaternion);
      for(let j=0;j<rows;j++){
        const u=j/(rows-1),bow=Math.sin(u*Math.PI);
        const x=mix(a.x,lower.x,u)-9*unit*i/(columns-1)*bow*stretch;
        const y=mix(a.y,lower.y,u);
        const z=mix(a.z,lower.z,u)*(1-bow*(.85-.76*stretch));
        const id=j*columns+i;
        p.setXYZ(id,x,y,-z);
        p.setXYZ(id+count,x,y,z);
      }
    }
    p.needsUpdate=true;
  };
}

// Les couvertures sont posées en arrière de l'épaule. L'extrémité des
// rémiges suit le poignet plutôt que l'humérus pendant l'ouverture.
const armAt=side=>point(1080,357,side*129);
function covert(side,i){
  const x=949+i*26,y=337+13*Math.sin(.51*i)+i*4+21*Math.max(0,1-i*.5);
  const base=point(x,y,side*(213-i*2.7-22*Math.max(0,1-i*.5)));
  const tip=point(x-168-i*4,514+i*4.3,side*(172+18*Math.sin(i/3)));
  return [base.sub(armAt(side)),tip.sub(armAt(side))];
}
// Les petites couvertures épousent l'épaule. Leur base disparaît sous
// le rang précédent et leurs bords se recouvrent en allant vers la queue.
function shoulder(g,side,surface,origin){
  const random=randomSource(4163);
  const skin=(t,a)=>surface(t,-Math.cos(a),Math.sin(a));
  for(let row=0;row<3;row++){
    const count=7+row;
    for(let i=0;i<count;i++){
      const start=.692+.091*row+.024*random();
      const angle=.43+(i+.39*row)*1.42/count;
      const span=.137+.043*random(),curl=.21+.08*random();
      const tone=.9+.158*random(),width=.194+.036*random();
      const steps=g.compact?3:6;
      for(let j=0;j<=steps;j++){
        const u=j/steps,l=1-(1-u)**1.37;
        const taper=.17+.83*Math.sin(Math.PI*l)**.37;
        for(const k of [-1,0,1]){
          const a=angle+curl*l+width*k*taper;
          const t=start-span*l+.016*k*k*l**3;
          const q=skin(t,a);
          const axis=skin(t+.001,a).p.sub(q.p).normalize();
          const across=skin(t,a+.01).p.sub(q.p).normalize();
          const n=across.clone().cross(axis).normalize().multiplyScalar(side);
          const h=-2.6+5.4*l+2.7*Math.sin(l*Math.PI)-.97*k*k;
          const p=q.p.sub(origin).addScaledVector(n,h);
          n.addScaledVector(across,k*.108-.19*l).addScaledVector(axis,.1-.22*l).normalize();
          const bead=!k&&j===steps&&Math.cos(4.2*i+row)>.16;
          const shade=1-.39*smooth(1020,1160,q.x)*smooth(373,262,q.y);
          const id=g.vertex(p,null,bead?FRINGE:FLIGHT,tone*(1-.13*k*k-.06*l)*(.7+.3*shade),
            [q.x+5*k,q.y-3*k],n,bead?.88:0,(1.19-.27*k*k)*shade);
          const flatten=n.clone().multiplyScalar(-1.6*l*l).addScaledVector(across,-k*.84*l);
          g.barb(id,n,l*l*(3.25-.8*k*k),1-2*t,flatten);
          if(j&&k>-1)g.quad(id-4,id-1,id,id-3,side<0);
        }
      }
    }
  }
}
function wing(g,side,rng){
  const origin=armAt(side);
  const shape=contour([[360,738,742,31,2],[454,626,734,60,18],[571,539,706,105,34],
    [734,422,660,128,56],[870,335,615,133,77],[988,265,568,138,84],
    [1083,269,526,144,74],[1160,306,461,144,58],[1200,336,399,149,25],
    [1205,364,366,146,1]],true);
  const surface=(t,c,s)=>{
    const q=shape(t,c,s);
    q.p.z*=side;
    return q;
  };
  cover(g,surface,{origin,flip:side<0,count:479,rng,length:10.4,span:1.48,starts:.36,ends:.979,
    texture:({x,y})=>[x,y],shade:({x,y},t,c,s)=>.99-.105*c-.075*(1-s),
    skyView:({x})=>1-.79*smooth(1102,1200,x),
    raise:({x})=>.48*smooth(810,1030,x),
    move:()=>V(-1,-.38,0),trim:({x,y},t,c,s)=>s>.07&&x>810&&y<394,sections:33,sides:24});
  const feathers=[
    [926,440,178,381,744,46,16.3],[903,481,189,392,736,68,16.5],
    [900,496,207,441,704,104,14.4],[922,488,212,475,679,116,16.7],
    [923,470,219,480,623,122,15.2],[951,460,216,521,592,123,14.8],
    [1013,464,232,671,635,145,16.5],[1087,440,221,769,655,158,15.7],
    [1126,405,203,808,617,161,14.3],[1140,381,187,919,597,169,15.2]
  ];
  for(const [x,y,z,X,Y,Z,r] of feathers){
    const a=point(x,y,side*z).sub(origin);
    const end=point(X,Y,side*Z).sub(origin);
    vane(g,a,end,r,V(.07,.06,side),{rng,gain:.81+.12*rng(),arch:3.6,camber:1.7,satin:true,
      source:(t,k,p)=>[clamp((p.x+origin.x)/unit+900,284,1175),
        clamp(985-(p.y+origin.y)/unit,360,760)]});
  }
  const first=g.type.length;
  for(let i=0;i<9;i++){
    const [a,end]=covert(side,i);
    // L'orientation des couvertures suit le galbe de l'épaule. Éviter
    // que toute la rangée ne renvoie le ciel sous le même angle.
    vane(g,a,end,10.4,V(.035+.035*i,.395+.096*Math.cos(1.71*i),side),{rng,gain:.9+.13*rng(),arch:3.2,camber:.87,rounded:.29,
      satin:true,
      source:(t,k,p)=>[(p.x+origin.x)/unit+900,985-(p.y+origin.y)/unit]});
  }
  g.coverts={first,last:g.type.length,step:(g.type.length-first)/9};
  shoulder(g,side,surface,origin);
}
// Dix primaires attachées au poignet de chaque aile. Le poignet se déplie
// après l'épaule. Les pointes se séparent dans le plan de l'aile tendue.
const wristAt=side=>point(809,449,side*152);
function foldedPrimary(side,u,origin){
  return {
    base:point(755+u*190,468+u*80,side*(151+u*27)).sub(origin),
    end:point(230+367*u**1.65,780+30*Math.sin(u*3.18)-94*u-47*(1-u)**2,side*(61+83*u)).sub(origin)
  };
}
function primaries(g,side,rng){
  const origin=wristAt(side);
  g.primaryTips=[];
  for(let i=0;i<10;i++){
    const u=i/9;
    const {base:a,end}=foldedPrimary(side,u,origin);
    vane(g,a,end,14.7,V(.19,.02,side),{arch:4.7,camber:1.04,rng,
      // Chaque rang emprunte une bande continue dans le sens du rachis.
      skew:.30,gain:.84+.12*rng(),source:(t,k)=>{
        const striation=22*k*side;
        return [mix(834+129*u,344+232*u,t)-striation*.39,
          mix(470+89*u,719-47*u,t)-striation*.89-9*Math.sin(t*Math.PI)];
      }});
    g.primaryTips.push(g.type.length-3);
  }
}

function tail(g,rng){
  // Les sous-caudales s'arrêtent avant les pointes des rectrices.
  g.rings(26,22,(t,c,s)=>{
    const x=21-t*126,b=Math.max(0,1-t**4)**.55;
    const r=(14-7*t)*b;
    g.vertex(V(x,-1-t*34+r*c,(20+9*t)*s*b),null,DOWN,.64+.10*c,
      [mix(547,192,t)+s*22,mix(663,795,t)-c*14+s*41]);
  });
  for(const s of [-1,1]){
    vane(g,V(16,0,20*s),V(-103,-31,26*s),10,V(0,.21,s),{rounded:.89,arch:7,camber:1,rng,
      gain:.81,skyView:.61,satin:true,source:(t,k)=>[mix(549,200,t),mix(643,795,t)+k*16]});
  }
  // Six paires superposées, rachis centraux par-dessus. Un seul pivot
  // pour les deux faces de chaque plume, même quand la queue se referme.
  g.rectrices=[];
  for(let i=5;i>=0;i--)for(const s of [-1,1]){
    const u=(i+.5)/5.5,first=g.type.length;
    const root=V(12,4-6*u,s*20*u);
    const end=V(-164+10*u*u+1.6*Math.cos(4.29*i+.7*s),-46-7*u,s*36*u);
    const width=15.3-1.6*u;
    const normal=V(-.05,1,s*.21*u);
    const source=(t,k)=>[mix(555,86,t)+k*4,mix(645,827,t)+k*21+u*12];
    vane(g,root,end,width,normal,{flightEdge:true,rounded:1,arch:4.7,camber:1.55,skew:.12*s,
      skyView:.71-.092*u,satin:true,gain:.62+.16*rng(),rng,source});
    const under=V(0,-1.7,0);
    vane(g,root.clone().add(under),end.clone().add(under),width,normal.clone().negate(),
      {flightEdge:true,rounded:1,arch:-4.7,camber:.57,skew:-.12*s,gain:.50+.12*rng(),rng,
        source:(t,k)=>source(t,-k)});
    g.rectrices.push({first,last:g.type.length,root,side:s,u});
  }
}

// Le bras porte les secondaires. Le carpe, à 188 unités de l'épaule,
// entraîne les primaires sur un second arc. Les plumes externes n'ont
// pas toutes la même courbure ni le même retard pendant la battue.
const openUV=(x,z)=>[clamp(35+Math.abs(z)*3.29,30,1510),1024+clamp(224-x*3.13,158,883)];
function forearm(g,side,rng){
  const bone=V(0,0,0);
  // Bord d'attaque dense, plus épais au coude.
  g.rings(20,25,(t,c,s)=>{
    const z=201*t,r=Math.sin(.16+2.85*t);
    const x=-27+44*c*(.78+.22*r)-30*Math.sin(Math.PI*t);
    const p=V(x,9+16*s*r+11*t,side*z);
    g.vertex(p,null,FLIGHT,.65+.12*s,openUV(x,z),null,0,.62);
  },side>0);
  for(let i=0;i<11;i++){
    const u=i/10,z=u*184;
    const a=bone.clone().set(-9-38*Math.sin(Math.PI*u),9+7*u+2*rng(),side*z);
    const b=V(-156-46*Math.sin(u*2.54+.29)+2.5*Math.cos(i*1.82),-13+u*16,side*(z+u*51-17));
    vane(g,a,b,22.4,V(-.03,1,side*(.10-.16*u)),{flightEdge:true,rounded:1,arch:6,camber:1.72,rng,
      skew:-side*.12,gain:.67+.15*rng(),skyView:.6+.07*u,satin:true,
      source:(t,k,p)=>openUV(p.x,p.z)});
  }
  for(let row=0;row<3;row++){
    const count=11+row*3;
    for(let i=0;i<count;i++){
      const u=(i+.28*(row%2))/count,z=u*187;
      const a=V(12-25*Math.sin(u*Math.PI),16+10*u+row*2.5,side*z);
      const b=V(-114+row*34-29*Math.sin(u*Math.PI)+7*(rng()-.5),6+8*row+8*u,side*(z+17*u));
      vane(g,a,b,17-row*2.5,V(-.04,1,side*(.14-.24*u)),{flightEdge:true,rounded:1,rng,
        arch:8,camber:1.72,skew:.18*side,gain:.66+.18*rng(),skyView:.59+.071*row,satin:true,
        source:(t,k,p)=>openUV(p.x,p.z)});
    }
  }
  // Rang court sous le bras, en continuité avec l'axillaire.
  for(let i=0;i<15;i++){
    const u=i/14,z=u*184;
    const a=V(-1-41*Math.sin(u*Math.PI),-4+8*u,side*z);
    const b=V(-111-35*Math.sin(u*2.65+.24),-14+12*u,side*(z+u*37-14));
    vane(g,a,b,15.3,V(0,-1,0),{flightEdge:true,rounded:1,arch:6.1,camber:1.5,rng,
      skyView:.55,gain:.64+.17*rng(),source:(t,k,p)=>openUV(p.x,p.z)});
  }
}

function fingers(g,side,rng){
  const detail=randomSource(9623+side);
  // Les longues rémiges forment des doigts, les plumes plus courtes
  // continuent à se chevaucher jusqu'au bord de fuite.
  // De P10 à P1. La première pointe du bord d'attaque est courte,
  // le maximum de longueur est décalé vers P7.
  const ends=[[18,321],[-4,402],[-44,437],[-88,445],[-129,436],[-162,410],
    [-181,368],[-190,327],[-194,283],[-187,241]];
  for(const [i,[x,z]] of ends.entries()){
    const u=i/(ends.length-1);
    const first=g.type.length;
    const root=V(12-u*96,2+3*rng(),side*(-19-u*17));
    const end=V(x,-8-14*(1-u)+6*Math.sin(i*1.56),side*(z-carpus));
    const inner=smooth(.41,.70,u);
    vane(g,root,end,17.2+u*7+6*inner,up,{flightEdge:true,rounded:.17+.83*inner,rng,
      skyView:.73-.11*u,gain:.72+.103*rng(),arch:9,camber:2.1,
      skew:.30*side,segments:13,source:(t,k,p)=>openUV(p.x,Math.abs(p.z)+carpus)});
    const above=root.clone().add(V(0,8,0));
    const covert=above.clone().lerp(end,.49+.083*rng()).add(V(0,12,0));
    vane(g,above,covert,17+u*5,up,{flightEdge:true,rounded:1,arch:6,camber:1.73,rng,
      skyView:.63,satin:true,gain:.69+.14*rng(),
      source:(t,k,p)=>openUV(p.x,Math.abs(p.z)+carpus)});
    // Au freinage on voit la face inférieure de la main. Les petites
    // couvertures y recouvrent le carpe et suivent le même doigt.
    const below=root.clone().add(V(0,-6,0));
    const lower=below.clone().lerp(end,.46+.045*detail()).add(V(0,-3,0));
    vane(g,below,lower,18+u*4,V(0,-1,0),{flightEdge:true,rounded:1,arch:3.3,camber:1.35,
      rng:detail,skyView:.65,gain:.75+.11*detail(),skew:-.21*side,
      source:(t,k,p)=>openUV(p.x,carpus+p.z*side)});
    if(i===0)for(let j=0;j<3;j++){
      const start=V(9-j*4,11,side*(-16-j*3));
      const tip=V(8-j*15,16-j*1.6,side*(74-9*j));
      vane(g,start,tip,10.4,up,{flightEdge:true,rounded:.74,arch:4.7,camber:1.4,rng:detail,
        skyView:.73,gain:.68+.1*detail(),satin:true,source:(t,k,p)=>openUV(p.x,carpus+p.z*side)});
    }
    bindPrimary(g,first,side,u,root,end,foldedPrimary(side,u,armAt(side)));
  }
  // La peau du carpe reste sous les couvertures. Elle s'amincit et
  // descend vers la main pour ne pas traverser les plumes en charge.
  g.rings(17,21,(t,c,s)=>{
    const h=Math.sin(t*Math.PI)**.56;
    const p=V(-28+42*h*c-23*t,7-5*t+3.4*s*h,side*(-31+118*t));
    g.vertex(p,null,FLIGHT,.71+.09*s,openUV(p.x,carpus+p.z*side),null,0,.66);
  },side>0);
}

function flightRig(torso,material,side,rng){
  const arm=pivot(torso,armAt(side).sub(pelvis));
  arm.name=side===1?'secondaires droites':'secondaires gauches';
  const armSkin=piece(arm,material,g=>forearm(g,side,rng));
  const wrist=pivot(arm,setWrist(V(),side));
  const hand=piece(wrist,material,g=>fingers(g,side,rng));
  return {arm,armSkin,wrist,hand};
}

function sweep(rig,side,opening,stroke,folded,flex,contact,launch,motion){
  const {arm,wrist,hand}=rig;
  releaseFold(rig);
  setWrist(wrist.position,side);
  arm.visible=opening>.011;
  if(!arm.visible)return;
  const landing=contact!=null&&contact>=0;
  const openingWing=launch!=null&&launch<.039;
  if(landing||openingWing){
    opening=1;
    folded=0;
    arm.visible=!landing||contact<.47;
    if(!arm.visible)return;
  }
  // Un bras replié part de la même embase que la couverture de repos.
  const arc=opening*opening*(3-2*opening);
  const unfolding=smooth(.008,.37,opening);
  const reach=.28*unfolding+arc*.72;
  const trail=arc*flex,recover=Math.max(0,trail);
  const r=Math.min(recover/.2,1);
  const back=motion?mix(recover,recover*r*(2-r),smooth(0,.15,motion.cruise)):recover;
  arm.scale.set(.56*unfolding+.44*arc,.59*unfolding+.41*arc,reach*(1-.12*back));
  arm.position.y=armAt(side).y-pelvis.y-23*folded;
  // Le plan de battue se redresse à mesure que le tronc s'horizontalise.
  // La remontée plie le coude et ramène la main derrière l'épaule.
  const pitch=.115+.135*back-.89*arm.parent.rotation.z;
  arm.rotation.set(-side*(stroke*1.09*arc-.18*folded),
    -side*(1.12*folded+.033*arc+.19*back),pitch*arc+.29*folded,'ZXY');
  wrist.rotation.set(side*(.13*stroke+.14*folded+.32*trail+.26*back),
    -side*(.072+.54*folded+.55*back),-.1*stroke+.18*trail,'YZX');
  wrist.scale.z=1-.08*back;
  if(motion){
    const {cruise,fold,hinge,sweep,twist,trim}=motion;
    arm.scale.lerp(V(1,1,1),cruise);
    wrist.scale.z=mix(wrist.scale.z,1,cruise);
    // Le carpe passe en avant à la remontée. La main traîne derrière
    // lui et pivote sur sa tranche avant de reprendre la charge.
    arm.rotation.set(-side*(stroke*1.09+side*trim*cruise),
      side*mix(-.033-.19*back,.24*fold-.082,cruise),
      mix(pitch,.093+.19*fold-.89*arm.parent.rotation.z,cruise),'ZXY');
    const target=new Euler(side*hinge,-side*sweep,twist,'YZX');
    wrist.quaternion.slerp(new Quaternion().setFromEuler(target),cruise);
    drawElbow(rig,side,fold*cruise);
  }
  // Pendant le freinage le poignet remonte, les pointes restent en
  // dessous puis reprennent l'air à l'horizontale au poser.
  if(contact!=null){
    const brake=smooth(-.297,-.111,contact)*(1-smooth(-.039,.094,contact));
    const hang=smooth(-.267,-.132,contact)*(1-smooth(-.116,-.008,contact));
    arm.rotation.z+=.52*brake;
    wrist.rotation.x+=side*(.83*hang-.094*brake);
    wrist.rotation.y-=side*.18*hang;
  }
  const push=launch==null?0:smooth(.039,.084,launch)*(1-smooth(.11,.17,launch));
  arm.rotation.y+=side*.26*push;
  const firstBeat=push?{cruise:push,fold:0,pressure:.67,earlier:.47,trim:0,glide:0,hinge:0}:null;
  const bendGain=launch!=null?smooth(.039,.075,launch):contact==null?1:1-smooth(-.065,0,contact);
  bend(hand,side,arc*bendGain*(5-21*flex-9*stroke),motion??firstBeat,launch);
  if(landing)foldWing(rig,side,contact);
  if(openingWing)unfoldWing(rig,side,launch);
}

function eyeRig(head,side,material){
  const socket=pivot(head,point(1273,118,side*110).sub(skull));
  socket.rotation.y=side>0?.51:Math.PI-.51;
  const compact=head.userData.compact,cols=compact?20:36,rows=compact?16:28;
  // La calotte cornéenne reste en place. Les paupières se posent un
  // peu au-dessus de la même surface pour en suivre le galbe.
  const depth=(x,y)=>{
    const d=x*x+y*y;
    return 4.25-d*(.051+.00043*d);
  };
  const normal=(x,y)=>{
    const k=.102+.00172*(x*x+y*y);
    return V(x*k,y*k,1).normalize();
  };
  const slope=x=>-.087*side*x;
  piece(socket,material,g=>{
    const n=compact?32:64;
    for(let i=0;i<=n;i++){
      const a=i*tau/n,c=Math.cos(a),s=Math.sin(a);
      const upper=Math.max(0,s),lower=Math.max(0,-s);
      const grain=.5+.25*Math.cos(a*23+side)+.25*Math.cos(a*11);
      const x=6.45*c,y=4.62*s+slope(x);
      const scallop=.21*(grain-.5),recess=.35*upper+.51*Math.max(0,-c*side);
      const xyz=[
        [x,y,depth(x,y)+.26,0x151317],
        [x+(.41+scallop)*c,y+s*(.43+.23*upper+scallop),depth(x,y)+.54,lower>.15?0x85756b:0x393336],
        [x+1.14*c,y+s*(1.31+.47*upper),2.1+.19*upper-recess*.51,0x242427],
        [x+2.37*c,y+s*(2.15+1.04*upper),1.1+.28*upper-recess,0x1d1c20],
        [x+3.68*c,y+s*(3.42+.95*upper),-1.11-recess,0x28272a]
      ];
      for(const [j,[x0,y0,z,colour]] of xyz.entries()){
        const id=g.vertex(V(x0,y0,z),colour,SKIN,j===1?.58+.67*grain:.66+.13*grain,
          null,V(c*.47,s*.56-.29*upper,1).normalize());
        if(i&&j)g.quad(id-6,id-1,id,id-5);
      }
    }
  });
  const eye=piece(socket,material,g=>{
    for(let i=0;i<=cols;i++){
      const u=2*i/cols-1,x=6.55*u,h=5.56*Math.sqrt(Math.max(0,1-u*u));
      for(let j=0;j<=rows;j++){
        const y=slope(x)+h*(2*j/rows-1);
        const id=g.vertex(V(x,y,depth(x,y)),0x221b18,GLASS,1,null,normal(x,y));
        if(i&&j)g.quad(id-rows-2,id-1,id,id-rows-1);
      }
    }
  });
  eye.name=side===1?'cornée droite':'cornée gauche';
  const catchlight=piece(socket,material,g=>{
    g.oval(V(),.74,.44,.17,0xc0d2df,FLASH,10,5);
  });
  catchlight.name=side===1?'reflet droit':'reflet gauche';
  // Le bord inférieur remonte plus loin que le supérieur. Le fond de
  // l'orbite et le diamètre de la pupille ne se compriment jamais.
  const lid=piece(socket,material,g=>{
    for(const sign of [-1,1]){
      for(let i=0;i<=cols;i++){
        for(let j=0;j<=6;j++){
          const colour=j===0?0x130f10:j===1&&sign<0?0x605755:0x302d30;
          const id=g.vertex(V(),colour,SKIN,.75+.055*Math.cos(i*13.9+j),null,V(0,sign*.15,1).normalize());
          if(i&&j)g.quad(id-8,id-1,id,id-7,sign<0);
        }
      }
    }
  });
  lid.name=side===1?'paupières droites':'paupières gauches';
  const surface=eye.geometry.attributes,skin=lid.geometry.attributes.position;
  let previous,prevX,prevY,prevVeil;
  function animate(open,gaze,aim,veil,spec){
    if(open!==previous){
      let index=0;
      for(const sign of [-1,1]){
        for(let i=0;i<=cols;i++){
          const u=2*i/cols-1,x=6.63*u,h=Math.sqrt(Math.max(0,1-u*u));
          const edge=mix(.85-sign*.09,sign*(sign>0?4.48:4.7),open);
          for(let j=0;j<=6;j++){
            const t=j/6,y=slope(x)+h*mix(edge,sign*6.66,t);
            skin.setXYZ(index++,x,y,depth(x,y)+.34+.23*Math.sin(Math.PI*t));
          }
        }
      }
      skin.needsUpdate=true;
      previous=open;
    }
    const dx=side*clamp(gaze,-1,1)*.86,dy=aim*.59;
    if(dx!==prevX||dy!==prevY||veil!==prevVeil){
      const {dye,position}=surface;
      // Sous la cornée, l'iris se déplace avec le regard. Le voile
      // nictitant filtre ce motif du bec vers la nuque puis revient.
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),u=x-dx,v=y-dy;
        const r=Math.sqrt(u*u+v*v);
        const iris=smooth(2.49,3.04,r)*(1-smooth(4.79,5.92,r));
        const fibre=iris?.84+.16*Math.cos(Math.atan2(v,u)*27+1.35*r):0;
        const tone=iris*fibre*(1-.39*smooth(.28,4.2,y));
        const sweep=side*x/6.55+.016*y+.003*y*y;
        const film=veil?smooth(.91-2.09*veil,1.11-2.09*veil,sweep)*(.64+.32*veil):0;
        const shade=film*(.84+.13*v/6-.12*r/6);
        dye.setXYZ(i,(.018+.291*tone)*(1-film)+.69*shade,
          (.015+.189*tone)*(1-film)+.83*shade,(.021+.147*tone)*(1-film)+.96*shade);
      }
      dye.needsUpdate=true;
      prevX=dx;prevY=dy;prevVeil=veil;
    }
    const glint=smooth(.14,.79,spec.z)*smooth(.24,.62,open)*(1-.39*veil);
    const x=spec.x*5.1,y=spec.y*4.83;
    catchlight.visible=glint>.04;
    catchlight.scale.setScalar(glint);
    catchlight.position.set(x,y,depth(x,y)+.19);
  }
  return {socket,side,eye,animate};
}

// Le tibia relie le genou caché dans le pantalon au talon visible.
// Le tarse porte des écussons de kératine. Trois doigts et un hallux
// s'appuient sur la pierre. Les ongles sont arqués et effilés.
// Un liseré sombre à la base de chaque écaille, puis une plaque lisse.
function scutes(g,marks,surface,seed,along){
  const cols=g.compact?5:9;
  for(let i=1;i<marks.length;i++){
    const theta=.098*Math.sin(7.14*i+seed);
    const width=1.015+.137*Math.cos(4.27*i+seed);
    const tint=.81+.105*Math.sin(i*2.35+seed);
    let row=0;
    for(const [f,h,dye,tip] of [[.027,.058,.77,-.12],[.18,.214,.97,-.02],[.85,.268,1,.047],[.96,.14,.82,.22]]){
      for(let j=0;j<=cols;j++){
        const k=2*j/cols-1;
        const grain=Math.sin(seed+6.7*i+11.37*k+row*.601);
        const t=mix(marks[i-1],marks[i],f+.089*k*k+theta*k+.037*grain);
        const [p,n]=surface(t,width*k+theta+.023*grain,h*(1-.63*k*k));
        n.addScaledVector(along,tip+.042*grain).normalize();
        const id=g.vertex(p,0x454449,SCUTE,dye*tint*(1-.17*k*k+.074*grain),null,n);
        if(row&&j)g.quad(id-cols-2,id-1,id,id-cols-1);
      }
      row++;
    }
  }
}
function legRig(torso,material,side,rng){
  const thigh=piece(torso,material,g=>{
    const breadth=t=>6+14*Math.pow(1-t,.57)+1.4*Math.sin(t*7)+2.7*Math.sin(Math.PI*t);
    g.rings(14,12,(t,c,s)=>{
      const r=breadth(t);
      g.vertex(V(r*c,t,r*s),null,DOWN,.79,[911+c*39,697+t*89]);
    });
    // Petites pointes qui recouvrent le haut du jarret. Elles suivent
    // le tibia dans son propre repère, sans se coller au tarse nu.
    const tuft=randomSource(913+side);
    for(let i=0;i<107;i++){
      const angle=i*2.39996,t=.48+.408*tuft(),end=t+.093+.088*tuft();
      const r=breadth(t)-.29,w=.66+tuft()*.76;
      if(g.compact&&i%2)continue;
      const c=Math.cos(angle),s=Math.sin(angle),n=V(c,0,s);
      const edge=k=>V(r*c-w*s*k,t,r*s+w*c*k);
      const tip=breadth(Math.min(.983,end))+.83;
      const x=911+c*39,y=697+t*89;
      const j=g.vertex(edge(-1),null,DOWN,.77,[x-3,y],n);
      g.vertex(edge(1),null,DOWN,.72,[x+3,y],n);
      g.vertex(V(tip*c,end,tip*s),null,FRINGE,.86,[x-4,699+end*89],n);
      g.indices.push(j,j+1,j+2);
    }
  });
  const shin=piece(torso,material,g=>{
    const radius=t=>4.02+.89*(2*t-1)**2+.87*smooth(.78,1,t)+.16*Math.sin(10*t);
    g.rings(23,39,(t,c,s)=>{
      const grain=Math.cos(t*119+s*33+c*22);
      const r=radius(t)+.072*grain;
      g.vertex(V(r*c,t,.92*r*s),0x2a292e,SKIN,.87+.15*grain+.06*c);
    });
    // Les grandes plaques sont limitées à l'avant du tarse. Elles
    // raccourcissent à l'approche du pied. La face arrière reste souple.
    scutes(g,[.027,.158,.296,.418,.535,.651,.746,.822,.884,.937,.99],(t,a,h)=>{
      const c=Math.cos(a),s=Math.sin(a),r=radius(t)+h;
      return [V(c*r,t,s*r*.92),V(c,0,s).normalize()];
    },side,V(0,56,0));
    // Petites écailles latérales et postérieures en quinconce. Les
    // reliefs suivent l'axe du tarse quand le jarret se replie.
    const rng=randomSource(9454+side);
    const rows=g.compact?16:31,cols=g.compact?7:13;
    for(let i=0;i<rows;i++){
      for(let j=0;j<cols;j++){
        const centre=1.05+4.18*(j+.34+.36*(i%2)+.32*(rng()-.5))/cols;
        const mid=(i+.52+.37*(rng()-.5))/rows;
        const tint=.69+.39*rng(),size=.76+.37*rng();
        const vertex=(t,a,lift,gain,slope)=>{
          const c=Math.cos(a),s=Math.sin(a),r=radius(t)+lift;
          return g.vertex(V(r*c,t,.92*r*s),0x333236,SKIN,tint*gain,null,V(c,56*slope,s).normalize());
        };
        const id=vertex(mid,centre,.13+.07*rng(),1,.075*(rng()-.5));
        for(let l=0;l<6;l++){
          const a=tau*l/6+.19*Math.sin(i+j);
          vertex(mid+Math.sin(a)*size*.477/rows,centre+Math.cos(a)*2.12*size/cols,
            .034,.63+.19*rng(),.13*Math.sin(a));
          g.indices.push(id,id+1+l,id+1+(l+1)%6);
        }
      }
    }
  });
  const joint=piece(torso,material,g=>g.oval(V(),5.87,6.41,4.87,0x26242a,SKIN));
  const digits=[];
  const foot=piece(torso,material,g=>{
    g.oval(V(0,5.55,0),7.3,5.32,6.54,0x302d31,PAD,16,10);
    // Hallux, interne, médian puis externe. Les longueurs des ongles
    // se mesurent dans l'axe du doigt, y compris pour les deux obliques.
    for(const [index,[x,z,length,thickness]] of [
      [-24,3,12.4,1.08],[25,-17,9.28,.92],[39,1,11.57,1],[26,22,9.75,.93]
    ].entries()){
      const first=g.type.length;
      const along=V(x,0,z*side).normalize(),across=up.clone().cross(along);
      const tint=.84+.12*rng(),rear=index===0,middle=index===2;
      const toe=t=>V(x*t,3.83+2.89*(1-t)**3+.72*Math.sin(Math.PI*t)+.21*Math.sin(t*13)*(1-t),z*t*side);
      const radius=t=>thickness*(2.53+.96*(1-t)**2+.29*Math.cos((t-.97)*Math.PI*5)+.61*smooth(.76,.97,t));
      const surface=(t,a,h)=>{
        const c=Math.cos(a),s=Math.sin(a),end=smooth(.875,1,t),r=radius(t)*(1-.49*end)+h;
        const top=toe(t);
        top.y+=.76*end;
        // L'appui se fait sur deux plages de peau, séparées par un pli.
        // Affleurer le plan de la pierre sur toute la largeur du coussinet.
        const sole=.14+1.93*(1-smooth(.03,.31,t))+2.16*end+
          .58*Math.exp(-108*(t-(rear?.56:.61))**2);
        const section=c<0?(top.y-sole)*Math.max(-1,c*1.16):r*.89*c;
        const n=up.clone().multiplyScalar(c).addScaledVector(across,s);
        return [top.addScaledVector(across,r*s).addScaledVector(up,section),n];
      };
      // Après la réduction de rings, conserver douze points de section
      // sur le modèle léger pour garder trois sommets sur le plat du pied.
      g.rings(g.compact?20:16,24,(t,c,s)=>{
        const [p,n]=surface(t,Math.atan2(s,c),0);
        const grain=.126*Math.cos(t*59+s*10);
        g.vertex(p,0x302d31,PAD,tint+.14*c+grain,null,n);
      });
      const marks=[.025];
      for(let j=1;j<=9;j++){
        const d=rng()-.5;
        if(middle||j%3)marks.push(.027+.101*j+d*.024);
      }
      if(!middle)marks.push(.936);
      scutes(g,marks,surface,side+index*17,along);
      const nail=g.type.length;
      const root=toe(1);
      const end=middle?toeTip(side):root.clone().addScaledVector(along,length).setY(.17);
      // Collet large, dos convexe et pointe oblique. L'ongle postérieur
      // descend plus tôt et son crochet est plus profond.
      const rise=rear?1.46:middle?.96:.81;
      const sections=[[-.12,.39,2.38],[.025,1.13,2.42],[.25,1.65,2.04],
        [.49,1.49,1.69],[.734,.43,1.17],[.91,-1.53,.61],[1,-3.66,0]];
      g.rings(12,15,(t,c,s)=>{
        const [u,y,r]=curve(sections,t);
        const p=root.clone().lerp(end,u+(rear?.055:0)*Math.sin(Math.PI*t));
        p.y=root.y+y*(y>0?rise:1);
        const ridge=.93+.22*c+.115*Math.cos(5*Math.acos(c)),width=r*thickness*(1-.17*t);
        p.addScaledVector(across,width*s).addScaledVector(up,c*width);
        if(t===1)p.copy(end);
        const n=V(0,c,0).addScaledVector(across,s)
          .addScaledVector(along,c*(-.37+1.84*t*t)).normalize();
        g.vertex(p,0x2a292c,TALON,ridge*(1-.38*t),null,n);
      });
      digits.push({first,nail,last:g.type.length,x:along.x,z:along.z,span:Math.hypot(x,z)+length,index});
    }
  });
  foot.geometry.userData.digits=digits;
  shin.name=side===1?'tarse droit':'tarse gauche';
  thigh.name=side===1?'tibia droit':'tibia gauche';
  foot.name=side===1?'doigts droits':'doigts gauches';
  return {thigh,shin,joint,foot,side};
}
// Au posé, les doigts prennent appui sur la face plane du calcaire.
// La première phalange s'abaisse davantage que les extrémités, sans
// déplacer les pointes des griffes ni les faire traverser la pierre.
const soles=new WeakMap();
const toeTip=side=>V(50.57,.17,side*1.482);
function grasp(foot,grip,curl,gather,fan){
  const {attributes:{position:pos,normal},userData:{digits}}=foot.geometry;
  let base=soles.get(pos);
  if(!base&&!grip&&!curl&&!gather&&!fan)return;
  if(!base){
    const p=pos.array,press=new Float32Array(pos.count);
    for(let i=0;i<press.length;i++){
      const r=Math.hypot(p[3*i],p[3*i+2]);
      press[i]=.235*smooth(4,17,r)*(1-smooth(24,38,r));
    }
    base={original:p.slice(),normals:normal.array.slice(),press};
    soles.set(pos,base);
  }
  if(base.grip===grip&&base.curl===curl&&base.gather===gather&&base.fan===fan)return;
  Object.assign(base,{grip,curl,gather,fan});
  const {original:p,normals:n,press}=base;
  pos.array.set(p);
  normal.array.set(n);
  for(const {first,nail,last,x,z,span,index} of digits){
    const rear=index===0,lateral=index===1||index===3;
    // Rapprocher les deux doigts latéraux du médian en pivotant à
    // leur base. L'hallux revient sous le pied au passage du tarse.
    const tuck=lateral?-Math.atan2(z,x)*.57*gather:0;
    const bend=curl+gather*(rear?.47:lateral?.107:0);
    const reach=rear?0:fan*(index===1?.79:index===3?.9:1);
    for(let i=first;i<last;i++){
      const j=3*i;
      const compression=i<nail?1-grip*press[i]:1;
      pos.array[j+1]=.14+(p[j+1]-.14)*compression;
      normal.array[j+1]=n[j+1]/compression;
      if(!bend&&!tuck&&!reach)continue;
      const l=p[j]*x+p[j+2]*z,w=p[j+2]*x-p[j]*z;
      const q=bend*smooth(7,span*(lateral?.84:.95),l)-reach*smooth(6,19,l);
      const c=Math.cos(q),s=Math.sin(q);
      const axis=tuck*smooth(1,13,l),u=Math.cos(axis),v=Math.sin(axis);
      const ux=x*u-z*v,uz=z*u+x*v;
      const y=pos.array[j+1]-4,sweep=10+c*(l-10)+s*y;
      pos.setXYZ(i,ux*sweep-uz*w,4+c*y-s*(l-10),uz*sweep+ux*w);
      const along=n[j]*x+n[j+2]*z,across=n[j+2]*x-n[j]*z;
      const ny=normal.array[j+1],nx=c*along+s*ny;
      normal.setXYZ(i,ux*nx-uz*across,c*ny-s*along,uz*nx+ux*across);
    }
  }
  pos.needsUpdate=normal.needsUpdate=true;
}

function link(mesh,a,b,front=false){
  const d=b.clone().sub(a);
  mesh.position.copy(a);
  mesh.scale.y=d.length();
  mesh.quaternion.setFromUnitVectors(up,d.normalize());
  if(front){
    const f=V(1,0,0).applyQuaternion(mesh.quaternion.clone().invert());
    mesh.rotateY(Math.atan2(-f.z,f.x));
  }
}

export function createCrow(material,{compact=false}={}){
  const rng=randomSource(40423);
  const root=new Group();
  root.userData.compact=compact;
  const torso=pivot(root),headJoint=pivot(root),wings=[],legs=[],eyes=[];
  const back=piece(torso,material,g=>body(g,rng));
  back.name='poitrine et manteau';
  const throat=pivot(root);
  const hackles=piece(throat,material,g=>neck(g,rng));
  const crown=piece(headJoint,material,g=>head(g,rng));
  hackles.name='gorge';
  crown.name='calotte';
  const tailJoint=pivot(torso,point(584,636).sub(pelvis));
  tailJoint.name='queue';
  const rudder=piece(tailJoint,material,g=>tail(g,rng));
  const upper=pivot(headJoint,shift(gape,skull));
  piece(upper,material,g=>mandible(g,false));
  const jaw=pivot(headJoint,shift(gape,skull));
  piece(jaw,material,g=>mandible(g,true));
  const flexMouth=mouthFold(upper,jaw,material);
  const extended=[];
  for(const side of [-1,1]){
    const arm=pivot(torso,armAt(side).sub(pelvis));
    arm.name=side===1?'aile droite':'aile gauche';
    const coverts=piece(arm,material,g=>wing(g,side,rng));
    const wrist=pivot(arm,wristAt(side).sub(armAt(side)));
    piece(wrist,material,g=>primaries(g,side,rng));
    wings.push({arm,side,wrist,coverts});
    extended.push(flightRig(torso,material,side,rng));
    legs.push(legRig(root,material,side,rng));
    eyes.push(eyeRig(headJoint,side,material));
  }
  const position=(part,pt=hock)=>pt.clone().applyMatrix4(part.matrixWorld);
  const nailPoint=({foot},i)=>{
    const {attributes,userData}=foot.geometry;
    return V().fromBufferAttribute(attributes.position,userData.digits[i].last-1).applyMatrix4(foot.matrixWorld);
  };
  const bite=billPoint.clone();
  const tip=()=>position(headJoint,bite);
  let extent=crowExtent;
  function pose(a){
    const {turn,lean,crouch,hop,stride,step,wing,flap,reach}=a;
    const breath=a.breath??0, bob=a.bob??0;
    const flank=a.flank??breath,shoulderLift=a.shoulder??breath;
    const tuck=a.tuck??0,puff=a.puff??0,fold=a.fold??0,scratch=a.scratch??0;
    const flying=a.legs??0,stretch=a.stretch??0,fan=a.fan??0;
    const near=a.near??(Math.cos(turn)<0?-1:1);
    extent=(a.flight??0)>.011?spreadExtent:stretch>.013?stretchExtent:crowExtent;
    const perched=(a.perch??0)*(1-flying);
    const weight=a.weight??0,quiver=a.quiver??0;
    const gust=a.breeze===undefined?a.gust??0:0,draft=Math.abs(gust),settle=a.settle??0;
    const tailWind=a.breeze?.tail??gust,upwind=a.breeze?.up??draft;
    const wet=clamp(a.wetness??0);
    // L'air retenu dans le duvet arrondit le jabot, sans modifier
    // l'ossature ni les points de prise du bec et des griffes.
    const loft=clamp(a.cold??0)*(1-.66*wet)*(1-.84*flying)*(1-.6*puff);
    const loose=(.68*puff+.64*draft+.32*settle)*(1-.41*wet);
    chestPose(back,loose+quiver*1.6+.43*loft,quiver*2.4,wet,breath*(1-flying),flank*(1-flying),a.breeze?.back);
    nape(crown,.48*loose+a.crest,quiver,wet,smooth(.3,.96,a.preen??0),a.breeze?.crown);
    back.scale.set(1+.049*loft,1+.019*loft,1+.067*loft);
    const load=a.restLoad??0,sink=a.sink??0,roll=.022*load;
    const lift=hop+bob-14*tuck-6*perched-sink;
    const hipY=pelvis.y+lift-crouch*24+(a.pushLift??0);
    const phase=Math.sin(step);
    const balance=near*(fold-stretch-scratch);
    const upright=(a.stance??0)*(1-perched);
    const preen=a.preen??0;
    const angle=-lean*.87-stride*.023*Math.cos(step*2)+.133*perched+.081*upright+.064*preen;
    root.rotation.y=-turn;
    torso.rotation.set(.086*balance+.023*stride*phase+(a.bank??0)+roll,0,angle,'ZXY');
    const advance=-3.6*load*Math.cos(turn);
    const travel=(a.travel??0)+advance;
    const shiftZ=hipShift(weight,stride,perched);
    torso.position.set(pelvis.x+5*lean+travel,hipY+breath*(.45+.91*tuck),1.65*stride*phase+10*balance+shiftZ);
    torso.scale.set(1+.037*puff,1+.065*puff,1+.03*crouch+.093*puff);
    // Le croupion bascule avec le corps. Avant qu'une rectrice ne touche
    // la pierre, relever la queue autour de ce point et non autour du bassin.
    const tailHeight=hipY+tailJoint.position.x*Math.sin(angle)+tailJoint.position.y*Math.cos(angle);
    // Le plan de la pierre reste fixe pendant la descente. Garder la
    // queue basse tant qu'il y a de la place pour les plumes centrales.
    const brake=a.contact==null?0:1-smooth(.07,.22,a.contact);
    const clearance=a.contact==null?0:a.clearance??0;
    const room=clamp((tailHeight-9+5.6*perched+brake*(7-3*perched)+.91*clearance)/170,-.91,.99);
    const limit=Math.asin(room)-.358-angle;
    const tail=a.tail+.062-.23*lean-.041*stride*Math.cos(step*2-.5)-.027*perched+
      upright*(.066+.085*stride)+.12*preen;
    const blend=Math.max(0,.19-Math.abs(tail-limit))*brake;
    tailJoint.rotation.z=Math.min(limit,tail)-blend*blend/.76;
    tailJoint.rotation.y=.057*stride*phase+.6*(a.bank??0)-.048*(weight-load+(a.counter??0))+quiver+.028*tailWind;
    fanTail(rudder,fan+.042*Math.abs(tailWind),a.bank??0);
    for(const {arm,side,wrist,coverts} of wings){
      const ripple=(draft-.39*side*gust)*(1-.61*wet);
      raiseBarbs(coverts,.8*ripple+.28*loft,quiver+gust*.41,wet,false,a.breeze?.wing[side]);
      const spread=clamp(wing+.42*flap+.42*quiver*side,0,1.02);
      const out=spread*clamp(spread*1.23);
      // L'aile du côté du bec se soulève, le poignet se range après
      // l'épaule. L'autre aile reste serrée contre le flanc.
      const shoulder=side===near?settle:.16*settle;
      const flex=side===near?a.wrist??0:0;
      // Présenter une seule aile au bec. Les pointes des rémiges
      // se dégagent de la queue après la rotation de l'épaule.
      const preening=side===near?a.preenWing??0:0;
      const trail=side===near?a.preenWrist??0:0;
      combCoverts(coverts,side,preening*(a.comb??0),a.patch??0,a.draw??0);
      arm.rotation.set(-side*(1.21*out+.018*shoulderLift+.06*shoulder+.18*preening),
        side*(.74*out+.03*spread+.17*preening),
        -.02*spread-.39*out-.013*side*stride*phase-.038*shoulder-.235*preening,'YZX');
      wrist.rotation.set(0,side*(.12*out-.019*spread)+.014*(a.breeze?.wrist??side*gust)+quiver*.22,
        -.055*out+.43*quiver-.025*flex-.011*upwind-.135*trail);
      wrist.scale.set(1-.09*out,1+.06*out,1+.80*out);
      const extension=side===near?stretch:0;
      const contact=a.contact==null?null:a.contact-smooth(0,.085,a.contact)*side*a.skew;
      const launch=a.launch==null||a.reduceWings?null:
        a.launch+.27*side*a.skew*smooth(-.162,-.088,a.launch)*(1-smooth(-.045,.025,a.launch));
      const opening=clamp((a.flight??0)+extension*.79);
      const folded=1-opening;
      sweep(extended[side>0?1:0],side,opening,(a.beat??0)-extension*.18,
        folded,a.flex??0,contact,launch,a.wingMotion);
      // Les couvertures de repos rentrent dans le manteau pendant que
      // l'humérus emporte celles de la surface déployée.
      const open=launch!=null?smooth(-.137,-.029,launch):
        contact!=null&&contact>=0?1-smooth(.09,.374,contact):opening;
      arm.position.z=side*(129*unit+3.1*puff+1.3*Math.abs(weight))*(1-.71*open);
      arm.scale.set(1-.54*open,1-.31*open,1-.69*open);
      wrist.scale.multiplyScalar(1-.82*open);
    }
    const rest=shift(skull,pelvis);
    rest.y+=breath*(.55+1.25*tuck)-21*crouch-31*preen-.65*bob-24*scratch+14*tuck-4*perched+(a.gaitLift??0);
    // L'occiput tourne autour de l'atlas à la base du crâne. Le regard
    // reste stable entre deux fixations malgré le mouvement du bréchet.
    const alert=(1-tuck)*(1-preen)*(1-scratch)*(1-flying)*(1-stride);
    const attentive=upright*alert*(1-smooth(.12,.5,a.nod));
    rest.y+=(a.lift??0)-.86*breath*alert+attentive*(4.4-5.3*a.nod);
    rest.x+=(a.surge??0)+5.2*attentive+6*preen-18*scratch-39*tuck+
      alert*(13*(Math.cos(a.look)-1)+9*Math.sin(a.nod));
    const dir=Math.cos(turn)<0?-1:1;
    rest.z+=(preen*59+22*tuck+27*scratch)*dir+alert*(14*Math.sin(a.look)-3.4*weight);
    // Pendant un changement d'appui, la nuque compense le roulis et
    // laisse le bassin passer sous la tête sans dévier le regard.
    rest.z-=roll*rest.y;
    rest.y+=roll*rest.z;
    headJoint.position.copy(rest).applyQuaternion(torso.quaternion).add(torso.position);
    headJoint.position.x-=.92*advance;
    headJoint.position.y+=.9*sink;
    headJoint.position.z-=2.2*load;
    headJoint.rotation.set(a.roll+dir*.16*tuck,-a.look-dir*2.63*tuck,-a.nod-.51*tuck,'YXZ');
    headJoint.scale.set(.93+.024*puff,.952+.043*puff,.956+.058*puff);
    // Le même point pilote la portée du cou et la prise. Entre les lèvres
    // il suit la demi-ouverture du bec, puis revient à la pointe pour taper.
    jaw.rotation.z=-a.open;
    flexMouth(a.open);
    const closing=smooth(.004,.07,a.open)*(1-smooth(.118,.23,a.open));
    if(closing){
      bite.copy(lowerLip).applyQuaternion(jaw.quaternion).add(jaw.position)
        .lerp(topLip,.5).lerp(billPoint,1-closing);
    }else bite.copy(billPoint);
    if(reach){
      const offset=bite.clone().multiply(headJoint.scale).applyQuaternion(headJoint.quaternion);
      headJoint.position.lerp(V(reach.x,reach.y,reach.z).sub(offset),reach.amount);
    }else if(a.comb>0){
      // Prendre la tige d'une couverture de l'aile proche puis suivre sa
      // cambrure. Calculer le point dans le repère du bras en mouvement.
      const arm=wings[dir>0?1:0].arm;
      const [base,end]=covert(dir,4-Math.round(3*a.patch));
      const u=.13+.63*a.draw;
      const contact=base.lerp(end,u);
      contact.z+=dir*(3.7+2.6*Math.sin(Math.PI*u)-9.8*a.patch);
      arm.localToWorld(contact);
      root.worldToLocal(contact);
      const offset=bite.clone().multiply(headJoint.scale).applyQuaternion(headJoint.quaternion);
      headJoint.position.lerp(contact.sub(offset),a.comb);
    }
    // Dans le couloir étroit d'un téléphone, raccourcir le cou à
    // l'approche du montant, sans déplacer ni le pied ni une prise.
    if((a.left>-278||a.right<278)&&!(reach?.amount>.999)){
      const beak=bite.clone().multiply(headJoint.scale).applyQuaternion(headJoint.quaternion).add(headJoint.position);
      const c=Math.cos(turn),s=Math.sin(turn),x=c*beak.x-s*beak.z;
      const near=Math.min(x-a.left,a.right-x);
      if(near<9){
        const distance=(near<-9?-near:(9-near)**2/36)*Math.sign(a.left+a.right-2*x);
        headJoint.position.x+=c*distance;
        headJoint.position.z-=s*distance;
      }
    }
    for(const {foot,joint,thigh,shin,side} of legs){
      const motion=a.feet?.[side>0?1:0];
      const x=motion?.x??0,raise=motion?.lift??0;
      const depth=ankleDepth(turn,side)*(1-(a.perch??0))*(1-flying);
      const ankle=V(3-side*11*Math.cos(turn)+x*Math.cos(turn),
        hop+(motion?.depth??0)+raise+depth,side*27-x*Math.sin(turn));
      const grooming=side===near?scratch:0,back=side===near?stretch:0;
      const folded=side===-near?fold:0;
      const flick=(a.scratchBeat??.5)*grooming;
      const hip=V(12+7*lean+9*grooming+travel,hipY+5,side*(24+24*grooming)+shiftZ);
      ankle.x+=78*grooming-104*back-84*flying+7*folded;
      ankle.y+=153*grooming+12*flick+65*back+(77+39*flying)*flying+69*folded;
      ankle.z+=side*(63*grooming+12*back-11*flying);
      if(grooming>0)ankle.x-=9*flick;
      const yaw=motion?.yaw??0;
      const splay=clamp(Math.cos(turn-yaw)/.52,-1,1)*clamp(-Math.sin(turn-yaw)*1.3);
      foot.rotation.y=yaw-side*(.095+raise*.001)-.27*perched*splay;
      const pitchBack=2.27;
      foot.rotation.z=-.011*raise-.0024*hop+1.24*grooming-pitchBack*back-2.89*flying-.89*folded;
      // Pendant l'étirement, compenser l'arc du doigt médian pour lever
      // l'ongle au-dessus de la pierre sans changer les deux poses extrêmes.
      if(back)ankle.y+=toeTip(side).x*(Math.sin(pitchBack*back)-back*Math.sin(pitchBack));
      foot.rotation.x=-side*.69*grooming;
      if(grooming){
        // Tourner la plante vers les plumes. La griffe médiane suit la
        // courbe de la joue derrière l’œil, dans le repère du crâne incliné.
        foot.rotateX(side*1.55*grooming);
        const stroke=a.scratchBeat??.5;
        const t=.69-.17*stroke,azimuth=1.69+.15*stroke;
        const cheek=skullSurface(t,Math.cos(azimuth),side*Math.sin(azimuth)).p.sub(skull);
        cheek.multiply(headJoint.scale).applyQuaternion(headJoint.quaternion).add(headJoint.position);
        ankle.lerp(cheek.sub(toeTip(side).applyQuaternion(foot.quaternion)),smooth(.48,.8,grooming));
      }
      let curl=0,extend=0,toeFan=motion?.fan??0;
      const size=motion?.size??1;
      foot.scale.setScalar(size);
      if(motion?.extension)extend=motion.extension;
      if(motion?.size){
        const gather=motion.gather??0,pitch=motion.pitch??0;
        foot.rotation.y+=side*.091*gather;
        foot.rotation.z=-pitch;
        curl=motion.curl??0;
        // Tant que l'ongle appuie, le pied pivote autour de la pointe.
        // Le doigt médian se referme seulement après avoir quitté le sol.
        const claw=toeTip(side).multiply(foot.scale);
        const anchor=claw.clone().applyAxisAngle(up,foot.rotation.y);
        const roll=anchor.sub(claw.applyQuaternion(foot.quaternion));
        ankle.add(roll);
        ankle.y+=size*40.57*(Math.sin(pitch+curl)-Math.sin(pitch));
        ankle.z-=side*4.9*gather;
      }
      if(a.launch!=null&&flying<1){
        const {pitch,trail,curl:bend}=toeRoll(a.launch,side,turn);
        const free=1-flying;
        // Rotation autour de l'extrémité du doigt médian, après correction
        // de l'écartement de chaque pied. La griffe ne glisse pas.
        const claw=toeTip(side);
        const anchor=claw.clone().applyAxisAngle(up,foot.rotation.y);
        foot.rotation.z-=pitch*free;
        const roll=anchor.sub(claw.applyQuaternion(foot.quaternion));
        ankle.addScaledVector(roll,free*(1-trail));
        ankle.x+=free*trail*(travel-54);
        ankle.y+=free*trail*(a.pushLift+4);
        curl=bend*free;
        extend=smooth(-.23,-.098,a.launch)*(1-smooth(.063,.22,a.launch));
        // À la remontée, les doigts peuvent rester en arrière mais le
        // jarret garde un peu de jeu, même sur la patte la plus proche.
        if(a.launch>0){
          const span=ankle.clone().add(V(0,5,0)).sub(hip),length=span.length();
          if(length>107){
            const reach=107+4*Math.tanh((length-107)/4);
            ankle.addScaledVector(span,(reach/length-1)*smooth(0,.042,a.launch));
          }
        }
      }
      const receive=a.contact==null?0:smooth(-.365,-.29,a.contact)*(1-smooth(.26,.567,a.contact));
      if(receive)extend=receive;
      if(a.contact!=null&&a.contact>-.255&&a.contact<.105){
        // À l'approche du rebord le tarse part en avant. L'hallux
        // descend en premier, les doigts antérieurs restent relevés.
        // Décaler les deux éventails sans faire glisser les appuis.
        const t=a.contact,skew=a.skew??0;
        const late=side*(skew<0?-1:1)>0;
        const delay=late?.018+Math.min(.013,Math.abs(skew)*.45):0;
        const aim=smooth(-.255+delay,-.157+delay,t);
        const settle=1-smooth(-.11+delay,0,t);
        const pitch=(late?.59:.54)*aim*settle;
        const lift=aim*(1-smooth(-.123+delay,0,t));
        foot.rotation.z=foot.rotation.z*(1-aim)+pitch;
        ankle.x+=lift*(late?10:17);
        ankle.y+=36.5*Math.sin(pitch)+(late?6:1.6)*lift;
        toeFan=(late?.364:.295)*smooth(-.225+delay,-.128+delay,t)*
          (1-smooth(-.053+delay,.038+delay,t));
      }
      // Garder le même pli du jarret en passant du repos à la marche.
      // Relâcher le guidage quand la patte se replie dans les plumes.
      const support=1-smooth(.015,.64,Math.max(flying,back,folded));
      extend=Math.max(extend,support);
      // Sur les longues enjambées, le genou se porte vers l'appui
      // sous les plumes. La griffe ne bouge pas pour gagner de la portée.
      const sole=V(0,5,0);
      if(grooming)sole.applyQuaternion(foot.quaternion);
      sole.add(ankle);
      if(extend){
        const reach=sole.clone().sub(hip),length=reach.length();
        if(length>107)hip.addScaledVector(reach,
          (length-107-4*Math.tanh((length-107)/4))/length*extend);
      }
      const d=hip.distanceTo(ankle);
      const heel=hip.clone().lerp(ankle,.47);
      heel.x-=Math.sqrt(Math.max(124,56**2-(d/2)**2))*.89;
      heel.z-=11*perched*clamp(Math.cos(turn)/.52,-1,1);
      if(extend){
        // Garder les longueurs du tibia et du tarse pendant la détente,
        // le balancement du pied et la reprise de charge.
        const pad=sole.clone();
        const axis=hip.clone().sub(pad);
        const offset=Math.sqrt(Math.max(0,56**2-axis.lengthSq()/4));
        const hinge=V(-axis.y,axis.x,0).normalize();
        if(perched){
          const lateral=axis.clone().normalize().cross(hinge);
          hinge.addScaledVector(lateral,-.31*perched*clamp(Math.cos(turn)/.52,-1,1)).normalize();
        }
        if(grooming){
          // Le jarret s'écarte pour contourner l'aile, à longueur d'os
          // constante, même quand les doigts dépassent le bassin.
          const away=V(-1,0,side*1.9).projectOnPlane(axis.normalize()).normalize();
          hinge.lerp(away,smooth(0,.4,grooming)).normalize();
        }
        hinge.multiplyScalar(offset);
        heel.lerp(pad.lerp(hip,.5).add(hinge),extend);
      }
      joint.position.copy(heel);
      foot.position.copy(ankle);
      const load=motion?1:1-.32*clamp(-side*weight);
      const grip=load*(a.grip??a.perch??0)*clamp(1-raise/12-grooming-folded-back-flying);
      grasp(foot,grip,curl,motion?.gather??0,toeFan);
      link(thigh,hip,heel);
      link(shin,heel,sole,true);
    }
    const chestPoint=shift(collar,pelvis).multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position);
    neckPose(hackles,chestPoint,neckAxis,torso,headJoint,a,loose+1.9*a.open+.63*loft,quiver*1.6,wet);
    // Reflet du haut de la fenêtre sur la cornée. Ramener le demi-vecteur
    // vue/lumière dans le repère de l'orbite pour le faire glisser au virage.
    const pane=V(-.22,.44,.87).applyQuaternion(root.quaternion.clone().invert())
      .applyQuaternion(headJoint.quaternion.clone().invert());
    for(const {socket,side,animate} of eyes){
      const open=clamp(a.eyes+.016*side*a.squint);
      const spec=pane.clone().applyQuaternion(socket.quaternion.clone().invert());
      animate(open,a.gaze??0,a.aim??0,clamp(a.membrane??0),spec);
    }
    root.updateMatrixWorld(true);
  }
  return {root,pose,tip,get spread(){return extent!==crowExtent},get extent(){return extent},
    body:()=>position(torso,V(17,56,0)),head:()=>position(headJoint),
    eye:()=>eyes.map(o=>position(o.eye)).reduce((a,b)=>a.z>b.z?a:b),feet:()=>legs.map(l=>position(l.foot)),
    claws:()=>legs.map(l=>nailPoint(l,2)),
    toeEnds:()=>legs.map(l=>[0,1,2,3].map(i=>nailPoint(l,i))),
    wings:()=>wings.flatMap(({arm,side})=>[
      position(arm,V(-32,-13,side*25)),position(arm,V(-108,-56,side*9)),
      position(arm,V(-186,-84,-side*10))])};
}
