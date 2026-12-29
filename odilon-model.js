// Corvus corone. Repère local direct, Y vers le haut, Z vers la fenêtre.
// Les cotes du profil servent de gabarit pour les sections du corps.
// Toutes les pièces sont des volumes projetés par les deux moteurs.
import {Euler,Group,Mesh,Quaternion,Vector3} from './vendor/three.module.min.js';
import {ankleDepth,clamp,mix,smooth} from './odilon-stage.js';
import {bindPrimary,drawElbow,foldWing,releaseFold,unfoldWing} from './odilon-fold.js';
import {bend} from './odilon-remiges.js';
import {toeRoll} from './odilon-launch.js';
import {Plumage,point,unit,V,chest,curve,contour,cover,vane,randomSource,raiseBarbs,
  DOWN,FLIGHT,HORN,SKIN,GLASS,MATTE,FLASH} from './odilon-feathers.js';

export const crowExtent=Object.freeze({top:352,w:632,h:428});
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
  mesh.frustumCulled=false;
  parent.add(mesh);
  return mesh;
}
function body(g,rng){
  const shape=contour([
    [387,691,718,0,18,0],[485,609,735,0,78,0],[625,493,760,0,134,0],
    [790,397,796,0,193,-15],[942,282,816,0,208,-51],[1032,218,790,0,208,-56],
    [1108,224,735,0,192,-42],[1200,256,641,0,164,-17],[1285,271,517,0,119,0],
    [1317,301,405,0,57,0],[1324,349,351,0,1,0]
  ],true);
  cover(g,shape,{origin:pelvis,count:1690,rng,length:12,span:1.75,sections:36,sides:34,starts:.06,ends:.989,
    // Déplier le bas du ventre dans le sens des couvertures. Les UV
    // continuent à progresser sous la queue, même à son bord inférieur.
    texture:({x,y,z})=>chest(517-z*(1.13-.00074*(x-1104))+.36*Math.min(0,x-935),
      303+(y-234)*1.268-.107*(x-1105)),
    shade:({x,y},t,c)=>1.03-.22*c-.15*clamp((870-x)/260)-.31*clamp((460-y)/195),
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
    const l=2+down()**2*8.5,w=.58+1.6*down();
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
          const id=g.vertex(p,null,FLIGHT,gain*(1-.21*k*k-.22*l),
            [u0-134*l+k*17,v0+104*l+k*22],n);
          g.barb(id,n,l*l*(6.4-1.6*k*k),1-2*t);
          if(j&&k>-1)g.quad(id-4,id-1,id,id-3);
        }
      }
    }
  }
}
function head(g,rng){
  const shape=contour([
    [31,1190,1192,0,1],[39,1141,1257,0,65],[56,1102,1301,0,97],
    [83,1077,1336,0,120],[118,1056,1349,0,131],[146,1043,1357,0,135],
    [177,1030,1352,0,133],[201,1014,1329,0,131],[231,1011,1302,0,121],
    [262,1007,1264,0,101],[283,1110,1220,0,45],[288,1188,1189,0,1]
  ]);
  // Les paupières et le bec ont des articulations séparées.
  // Seul le duvet de joue est échantillonné autour de l'orbite.
  const texture=({y},t,c)=>{
    const rear=clamp((y-28)/135);
    const u=1238-(90+123*rear)*Math.acos(c)/Math.PI;
    return [u,46+(y-31)*.94];
  };
  cover(g,shape,{origin:skull,count:1310,sections:31,sides:36,starts:.018,ends:.97,
    flip:true,length:10.1,span:.87,rng,texture,
    shade:({x,y},t,c)=>.99-.087*c-.12*t+.075*Math.cos(4.6*t),
    move:(q,t,c,s)=>V(-1.07,-.37-.58*t,.20*s),
    raise:q=>.35*(1-smooth(1120,1260,q.x))});
  // Quelques mèches plus longues à la naissance de la nuque. Elles
  // effilent la bordure du crâne lorsque la tête tourne sur le jabot.
  for(let i=0;i<368;i+=g.compact?3:1){
    const t=.581+.248*((i*.7169)%1),a=i*2.39996;
    const c=Math.cos(a),s=Math.sin(a);
    if(c>.67)continue;
    const q=shape(t,c,s);
    const n=V(c,.03-t*.25,s).normalize();
    const down=V(-.46-.31*Math.cos(i*13.9),-1,0).addScaledVector(n,.25-.22*c).normalize();
    const across=down.clone().cross(n).normalize();
    const p=q.p.sub(skull).addScaledVector(n,.39);
    const [x,y]=texture(q,t,c);
    const w=1.39+.65*Math.cos(21.3*i);
    const l=(8.5+5.6*Math.sin(i*1.72))*(.36+.64*Math.abs(s));
    const first=g.vertex(p.clone().addScaledVector(across,-w),null,DOWN,.71,[x-4,y],n);
    g.vertex(p.clone().addScaledVector(across,w),null,DOWN,.75,[x+4,y],n);
    g.vertex(p.addScaledVector(down,l),null,DOWN,.73,[x-11,y+39],n);
    g.barb(first+2,n,.39*l,1-t);
    g.indices.push(first,first+1,first+2);
  }
  // Soies des narines, inclinées vers la pointe.
  for(const sign of [-1,1]){
    for(let i=0;i<(g.compact?25:80);i++){
      const t=rng(),k=rng(),u=1313+34*t;
      const zz=sign*(20+48*k);
      const start=point(u,87+38*k+19*t,zz).sub(skull);
      const end=point(1350+64*t+25*rng(),102+37*k+12*t+5*rng(),zz*.72).sub(skull);
      const n=V(.07,.82-k*.64,sign*k).normalize();
      const p=V(.22,.31,.25);
      const b=g.vertex(start,0x15161a,DOWN,.83+rng()*.52,null,n);
      g.vertex(start.clone().add(p),0x21242a,DOWN,.85,null,n);
      g.vertex(end,0x292a2e,DOWN,.58+.51*rng(),null,n);
      g.indices.push(b,b+1,b+2);
    }
  }
}

function neck(g,rng){
  // Manchon de gorge entre le bréchet et l'occiput, allongé suivant
  // la distance des deux articulations et porté par l'axe de la nuque.
  const shape=contour([[137,1153,1154,0,2],[162,1080,1270,0,96],
    [202,1076,1302,0,111],[244,1006,1320,0,133],[302,983,1321,0,154],
    [355,971,1312,0,152],[419,1023,1204,0,117],[452,1118,1119,0,1]]);
  cover(g,shape,{origin:point(1140,320),count:1119,rng,flip:true,starts:.1,ends:.91,
    length:12.4,span:1.32,sections:27,sides:32,
    texture:({y},t,c)=>[mix(1099-75*t,1267+26*t,.5+.5*c),210+(y-170)*.76],
    move:(q,t,c,s)=>V(-.64+.41*c,-1,.17*s),shade:(q,t,c)=>.65+.23*t-.079*c,
    raise:q=>.39*smooth(.11,.54,q.t)});
}

// Pièces cornées. L'arête et le bord de la mandibule supérieure ont une
// courbure différente. Le petit manque ne traverse qu'une des deux lèvres.
function mandible(g,lower){
  const rows=lower?[
    [1291,155,185,59],[1321,155,187,68],[1363,155,187,63],[1412,157,191,51],
    [1453,163,192,37],[1483,172,189,22],[1506,182,185,3]
  ]:[
    [1291,91,155,51],[1325,84,154,65],[1363,95,153,66],[1406,111,155,56],
    [1442,123,159,44],[1468,135,165,33],[1491,151,174,21],[1506,169,182,10],[1513,184,186,1]
  ];
  g.rings(26,35,(t,c,s)=>{
    const [x,y,b,d]=curve(rows,t);
    const chip=lower||s<0?0:Math.max(0,1-Math.abs(x-1475)/8)*6.8;
    const k=lower?1-((1-c)*.5)**.59:((1+c)*.5)**.64;
    const h=mix(y,b-chip,k),z=s*d*(1+(lower?-.15:.24)*c);
    const p=point(x,h,z).sub(gape);
    const gain=(lower?.74:.87)+.13*t-.13*c;
    const uv=[clamp(x,1328,1509),h+(lower?-.35:.37)];
    g.vertex(p,null,HORN,gain,uv);
  });
  if(lower){
    // L'intérieur sombre suit la mandibule. Il reste joint derrière
    // l'entaille lorsque le bec se referme sur un fond de ciel clair.
    g.rings(12,21,(t,c,s)=>{
      const [x,y,,d]=curve(rows,t);
      const h=y-.21+c*(6.3-2.1*t);
      g.vertex(point(x,h,d*.62*s).sub(gape),0x150f11,MATTE);
    });
    g.oval(V(14,.29,0),21,.71,9.1,0x2b1618,MATTE,14,7,-.053);
  }else{
    for(const sign of [-1,1]){
      g.oval(V(25,10,sign*17.6),2.88,.89,.76,0x161415,MATTE,10,5,-.05);
    }
  }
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
  cover(g,surface,{origin,flip:side<0,count:479,rng,length:7.2,span:1.1,starts:.36,ends:.979,
    texture:({x,y})=>[x,y],shade:({x,y},t,c,s)=>.99-.105*c-.075*(1-s),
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
    vane(g,a,end,r,V(.07,.06,side),{rng,gain:.81+.12*rng(),arch:3.6,camber:1.7,
      source:(t,k,p)=>[clamp((p.x+origin.x)/unit+900,284,1175),
        clamp(985-(p.y+origin.y)/unit,360,760)]});
  }
  for(let i=0;i<9;i++){
    const [a,end]=covert(side,i);
    vane(g,a,end,10.4,V(.04,.04,side),{rng,gain:.88+.19*rng(),arch:3.2,camber:1.1,
      source:(t,k,p)=>[(p.x+origin.x)/unit+900,985-(p.y+origin.y)/unit]});
  }
}
// Onze rémiges attachées au poignet de chaque aile. Le poignet se déplie
// après l'épaule. Les pointes se séparent dans le plan de l'aile tendue.
const wristAt=side=>point(809,449,side*152);
function foldedPrimary(side,u,origin){
  return {
    base:point(755+u*190,468+u*80,side*(151+u*27)).sub(origin),
    end:point(230+367*u**1.65,780+30*Math.sin(u*3.18)-94*u,side*(61+83*u)).sub(origin)
  };
}
function primaries(g,side,rng){
  const origin=wristAt(side);
  for(let i=0;i<11;i++){
    const u=i/10;
    const {base:a,end}=foldedPrimary(side,u,origin);
    vane(g,a,end,14.7,V(.19,.02,side),{arch:4.7,camber:1.04,rng,
      // Chaque rang emprunte une bande continue dans le sens du rachis.
      skew:.30,gain:.84+.12*rng(),source:(t,k)=>{
        const striation=22*k*side;
        return [mix(834+129*u,344+232*u,t)-striation*.39,
          mix(470+89*u,719-47*u,t)-striation*.89-9*Math.sin(t*Math.PI)];
      }});
  }
}

function tail(g,rng){
  // La queue fermée repose sur des sous-caudales et dessine un éventail
  // arrondi. Le bord d'une rectrice s'engage sous la suivante.
  g.rings(26,22,(t,c,s)=>{
    const x=21-t*172,b=Math.max(0,1-t**5)**.38;
    const r=(14-8*t)*b;
    const q=V(x,-1-t*45+r*c,(19+12*t)*s*b);
    g.vertex(q,null,DOWN,.64+.10*c,[mix(547,87,t)+s*22,mix(663,846,t)-c*14+s*41]);
  });
  for(let i=-5;i<=5;i++){
    const a=V(14,3,i*4.8),tip=V(-162+i*i*.89+3.46*Math.cos(4.29*i+.7),-48-i*i*.11,i*8.15);
    vane(g,a,tip,13.2,V(0,1,.086*i),{rounded:.79,arch:4.7,camber:1.35,skew:.06*i,
      gain:.60+.21*rng(),rng,source:(t,k)=>[mix(560,83,t),mix(649,836,t)+k*19]});
  }
  for(let i=-5;i<=5;i++){
    const a=V(8,-13,i*4.8),end=V(-158+1.01*i*i+2.7*Math.sin(5.1*i),-54+.26*i*i,i*7.2);
    vane(g,a,end,10.6,V(0,-1,i*.056),{rounded:.67,arch:4.7,camber:.92,gain:.51+.14*rng(),rng,
      source:(t,k)=>[mix(554,81,t)-k*20,mix(662,849,t)+k*16+i*2]});
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const a=V(11,2-i*8,20*s),end=V(-157+6*i,-47-i*3,(28+i*2)*s);
      vane(g,a,end,9.3,V(0,.35,s),{rounded:.62,arch:9,camber:.91,rng,gain:.81-.09*i,
        source:(t,k)=>[mix(549,74,t),mix(643,856,t)+k*16+i*7]});
    }
  }
}

// Le bras porte les secondaires. Le carpe, à 188 unités de l'épaule,
// entraîne les primaires sur un second arc. Les plumes externes n'ont
// pas toutes la même courbure ni le même retard pendant la battue.
const carpus=188;
const openUV=(x,z)=>[clamp(35+Math.abs(z)*3.29,30,1510),1024+clamp(224-x*3.13,158,883)];
function forearm(g,side,rng){
  const bone=V(0,0,0);
  // Bord d'attaque dense, plus épais au coude.
  g.rings(20,25,(t,c,s)=>{
    const z=201*t,r=Math.sin(.16+2.85*t);
    const x=-27+44*c*(.78+.22*r)-30*Math.sin(Math.PI*t);
    const p=V(x,9+16*s*r+11*t,side*z);
    g.vertex(p,null,FLIGHT,.75+.18*s,openUV(x,z));
  },side>0);
  for(let i=0;i<14;i++){
    const u=i/13,z=u*184;
    const a=bone.clone().set(-9-38*Math.sin(Math.PI*u),9+7*u+2*rng(),side*z);
    const b=V(-155-49*Math.sin(u*2.7+.26),-13+u*16,side*(z+u*51-17));
    vane(g,a,b,18.3,up,{rounded:1,arch:6,camber:2.9,rng,skew:-side*.12,gain:.76+.22*rng(),
      source:(t,k,p)=>openUV(p.x,p.z)});
  }
  for(let row=0;row<3;row++){
    for(let i=0;i<14;i++){
      const u=i/13,z=u*179;
      const a=V(12-25*Math.sin(u*Math.PI),16+10*u+row*2.5,side*z);
      const b=V(-122+row*34-29*Math.sin(u*Math.PI),7+8*row+8*u,side*(z+17*u));
      vane(g,a,b,12,up,{rounded:.93,rng,arch:10,camber:3,skew:.27*side,gain:.75+.15*rng(),
        source:(t,k,p)=>openUV(p.x,p.z)});
    }
  }
  // Rang court sous le bras, en continuité avec l'axillaire.
  for(let i=0;i<15;i++){
    const u=i/14,z=u*184;
    const a=V(-1-41*Math.sin(u*Math.PI),-4+8*u,side*z);
    const b=V(-111-35*Math.sin(u*2.65+.24),-14+12*u,side*(z+u*37-14));
    vane(g,a,b,14.4,V(0,-1,0),{rounded:1,arch:6.1,camber:1.9,rng,
      gain:.76+.21*rng(),source:(t,k,p)=>openUV(p.x,p.z)});
  }
}

function fingers(g,side,rng){
  // Les longues rémiges forment des doigts, les plumes plus courtes
  // continuent à se chevaucher jusqu'au bord de fuite.
  const ends=[[12,391],[-21,425],[-61,444],[-103,436],[-141,417],[-167,389],
    [-177,354],[-183,323],[-190,293],[-191,267],[-190,242]];
  for(const [i,[x,z]] of ends.entries()){
    const u=i/(ends.length-1);
    const first=g.type.length;
    const root=V(12-u*96,2+3*rng(),side*(-19-u*17));
    const end=V(x,-8-14*(1-u)+6*Math.sin(i*1.56),side*(z-carpus));
    vane(g,root,end,18+u*8,up,{rounded:.34+.64*smooth(.27,.69,u),rng,gain:.81+.12*rng(),arch:9,camber:3.1,
      skew:.30*side,segments:13,source:(t,k,p)=>openUV(p.x,Math.abs(p.z)+carpus)});
    const above=root.clone().add(V(0,8,0));
    const covert=above.clone().lerp(end,.49+.083*rng()).add(V(0,12,0));
    vane(g,above,covert,15+u*4,up,{rounded:1,arch:6,camber:2.2,rng,gain:.74+.14*rng(),
      source:(t,k,p)=>openUV(p.x,Math.abs(p.z)+carpus)});
    bindPrimary(g,first,side,u,root,end,foldedPrimary(side,u,armAt(side)));
  }
  // Membrane et petites couvertures autour du poignet.
  g.rings(17,21,(t,c,s)=>{
    const h=Math.sin(t*Math.PI)**.56;
    const p=V(-38+51*h*c-31*t,12+7*s*h,side*(-31+139*t));
    g.vertex(p,null,FLIGHT,.84+.11*s,openUV(p.x,carpus+p.z*side));
  },side>0);
}

function flightRig(torso,material,side,rng){
  const arm=pivot(torso,armAt(side).sub(pelvis));
  arm.name=side===1?'secondaires droites':'secondaires gauches';
  const armSkin=piece(arm,material,g=>forearm(g,side,rng));
  const wrist=pivot(arm,V(0,16,side*carpus));
  const hand=piece(wrist,material,g=>fingers(g,side,rng));
  return {arm,armSkin,wrist,hand};
}

function sweep(rig,side,opening,stroke,folded,flex,contact,launch,motion){
  const {arm,wrist,hand}=rig;
  releaseFold(rig);
  wrist.position.set(0,16,side*carpus);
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
  const bendGain=launch!=null?smooth(.039,.075,launch):contact==null?1:1-smooth(-.065,0,contact);
  bend(hand,side,arc*bendGain*(5-21*flex-9*stroke),motion);
  if(landing)foldWing(rig,side,contact);
  if(openingWing)unfoldWing(rig,side,launch);
}

function eyeRig(head,side,material){
  const socket=pivot(head,point(1273,118,side*111).sub(skull));
  socket.rotation.y=side>0?.51:Math.PI-.51;
  const rim=piece(socket,material,g=>{
    g.oval(V(0,0,-1.23),8.8,8.35,3.8,0x15151a,SKIN,24,12);
    const p=t=>V(6.7*Math.cos(t),6.36*Math.sin(t),1.85-.15*Math.sin(t));
    for(let i=0;i<24;i++){
      const a=i/24*tau;
      g.tube([[p(a),.63],[p(a+tau/24),.63]],i>12?0x655852:0x362e31,SKIN,5);
    }
  });
  const eye=piece(socket,material,g=>{
    g.oval(V(),6.14,6,3.5,0x2d221c,GLASS,32,20);
    g.oval(V(0,.35,1.58),4.34,4.63,2.1,0x060507,GLASS,20,12);
  });
  const catchlight=piece(socket,material,g=>{
    g.oval(V(-1.72,2.81,3.35),1.01,.81,.25,0xe4e5e8,FLASH,10,5);
  });
  // Voile nictitant. Il passe du canthus interne vers l'arrière puis
  // se retire. Le globe reste sphérique pendant ce clignement bref.
  const veil=piece(socket,material,g=>{
    g.rings(24,12,(t,c,s)=>{
      const r=6.18*Math.sin(t*Math.PI*.5);
      const k=Math.cos(t*Math.PI*.5);
      g.vertex(V(c*r,s*r,1.84+3.99*k),0x6a7987,SKIN,.94+.15*s);
    });
  });
  const lid=piece(socket,material,g=>{
    const lip=(x,y)=>V(x,y-1.11+.034*x*x,4.59-x*x*.048);
    for(let i=0;i<8;i++){
      const a=i/4-1,b=a+.25,w=x=>1-.82*x*x;
      g.tube([[lip(a*7,0),.78*w(a)],[lip(b*7,0),.78*w(b)]],0x100e0e,MATTE,6);
      g.tube([[lip(a*7,.98),.65*w(a)],[lip(b*7,.98),.65*w(b)]],0x5c5350,SKIN,6);
    }
  });
  return {socket,side,rim,eye,catchlight,lid,veil};
}

// Le tibia relie le genou caché dans le pantalon au talon visible.
// Le tarse porte des écussons de kératine. Trois doigts et un hallux
// s'appuient sur la pierre. Les ongles sont arqués et effilés.
function legRig(torso,material,side,rng){
  const thigh=piece(torso,material,g=>{
    g.rings(14,12,(t,c,s)=>{
      const r=6+14*Math.pow(1-t,.72)+1.4*Math.sin(t*7);
      g.vertex(V(r*c,t,r*s),null,DOWN,.79,[911+c*39,697+t*89]);
    });
  });
  const shin=piece(torso,material,g=>{
    g.rings(12,13,(t,c,s)=>{
      const r=4.62+.77*Math.cos(t*6.28)+.32*Math.cos(t*16);
      g.vertex(V(r*c,t,r*s),null,SKIN,.81,chest(350+11*c-19*t,1216+172*t));
    });
    for(let i=1;i<13;i+=g.compact?3:1){
      const y=i/13,r=4.62+.77*Math.cos(y*6.28)+.32*Math.cos(y*16);
      g.rings(9,2,(t,c,s)=>g.vertex(V(c*(r+.42),y+t*.029,s*(r+.42)),0x4d4647,SKIN,.78+.29*t));
    }
  });
  const joint=piece(torso,material,g=>g.oval(V(),6.17,7.29,5.09,0x2a2527,SKIN));
  const foot=piece(torso,material,g=>{
    g.oval(V(0,6,0),7.2,5.75,6.1,0x484145,SKIN,12,8);
    for(const [x,z] of [[-28,3],[24,-25],[39,1],[23,26]]){
      const toe=t=>V(x*t,3.37+.55*Math.cos(t*12)+4.76*(1-t)**3+1.54*Math.sin(t*Math.PI),z*t*side);
      const tip=toe(1);
      const along=V(x,0,z*side).normalize(),across=up.clone().cross(along);
      const tint=.72+.13*rng();
      g.rings(9,18,(t,c,s)=>{
        const radius=(4.8-2.85*t+1.23*t*t)*(.95+.095*Math.cos(17*t));
        const p=toe(t).addScaledVector(across,radius*s).addScaledVector(up,radius*c);
        g.vertex(p,null,SKIN,tint+.21*c,chest(332+13*s+2*t,1340+121*t),up.clone()
          .multiplyScalar(c).addScaledVector(across,s).normalize());
      });
      // Les écailles chevauchent chaque phalange, sans couvrir les coussinets.
      for(let i=1;i<=9;i+=g.compact?3:1){
        const p=toe(i/10),r=3.2-.079*i;
        const dome=p.clone().add(V(0,r,0));
        g.oval(dome,1.02,.67,r,rng()>.48?0x635958:0x403a40,SKIN,6,3);
      }
      const dx=x>0?1:-1;
      const claw=(u,y)=>tip.clone().add(V(dx*u,y,z*side*u/24));
      g.tube([[claw(-1,1.3),2.72],[claw(2,2.61),2.24],[claw(5,2.67),1.91],
        [claw(8,1.39),1.24],[claw(10,-.4),.84],[claw(11.57,-3.66),.13]],0x383239,HORN,7);
    }
  });
  foot.name=side===1?'doigts droits':'doigts gauches';
  return {thigh,shin,joint,foot,side};
}
// Au posé, les doigts prennent appui sur la face plane du calcaire.
// La première phalange s'abaisse davantage que les extrémités, sans
// déplacer les pointes des griffes ni les faire traverser la pierre.
const soles=new WeakMap();
const toeTip=side=>V(50.57,.17,side*1.482);
function grasp(foot,grip,curl){
  const {position:pos,normal}=foot.geometry.attributes;
  let base=soles.get(pos);
  if(!base&&!grip&&!curl)return;
  if(!base){
    const p=pos.array,press=new Float32Array(pos.count);
    for(let i=0;i<press.length;i++){
      const r=Math.hypot(p[3*i],p[3*i+2]);
      press[i]=.235*smooth(4,17,r)*(1-smooth(24,38,r));
    }
    base={original:p.slice(),normals:normal.array.slice(),press};
    soles.set(pos,base);
  }
  if(base.grip===grip&&base.curl===curl)return;
  base.grip=grip;
  base.curl=curl;
  const {original,normals,press}=base;
  for(let i=0,j=1;i<press.length;i++,j+=3){
    const compression=1-grip*press[i];
    pos.array[j]=original[j]*compression;
    normal.array[j]=normals[j]/compression;
    // Les doigts s'allongent au lâcher, puis les ongles se recourbent
    // vers le coussinet. L'hallux revient en sens opposé.
    const x=original[j-1],len=Math.abs(x),dir=Math.sign(x);
    const q=curl*smooth(7,x<0?37:48,len);
    const c=Math.cos(q),s=Math.sin(q)*dir,dx=x-dir*10;
    pos.array[j-1]=dir*10+c*dx+s*(pos.array[j]-4);
    pos.array[j]=4+c*(pos.array[j]-4)-s*dx;
    normal.array[j-1]=c*normals[j-1]+s*normal.array[j];
    normal.array[j]=c*normal.array[j]-s*normals[j-1];
  }
  pos.needsUpdate=normal.needsUpdate=true;
}

function link(mesh,a,b){
  const d=b.clone().sub(a);
  mesh.position.copy(a);
  mesh.scale.y=d.length();
  mesh.quaternion.setFromUnitVectors(up,d.normalize());
}

export function createCrow(material,{compact=false}={}){
  const rng=randomSource(40423);
  const root=new Group();
  root.userData.compact=compact;
  const torso=pivot(root),headJoint=pivot(root),wings=[],legs=[],eyes=[];
  const back=piece(torso,material,g=>body(g,rng));
  const throat=pivot(root);
  const hackles=piece(throat,material,g=>neck(g,rng));
  const crown=piece(headJoint,material,g=>head(g,rng));
  const tailJoint=pivot(torso,point(584,636).sub(pelvis));
  tailJoint.name='queue';
  piece(tailJoint,material,g=>tail(g,rng));
  const upper=pivot(headJoint,shift(gape,skull));
  piece(upper,material,g=>mandible(g,false));
  const jaw=pivot(headJoint,shift(gape,skull));
  piece(jaw,material,g=>mandible(g,true));
  const extended=[];
  for(const side of [-1,1]){
    const arm=pivot(torso,armAt(side).sub(pelvis));
    arm.name=side===1?'aile droite':'aile gauche';
    piece(arm,material,g=>wing(g,side,rng));
    const wrist=pivot(arm,wristAt(side).sub(armAt(side)));
    piece(wrist,material,g=>primaries(g,side,rng));
    wings.push({arm,side,wrist});
    extended.push(flightRig(torso,material,side,rng));
    legs.push(legRig(root,material,side,rng));
    eyes.push(eyeRig(headJoint,side,material));
  }
  const position=(part,pt=hock)=>pt.clone().applyMatrix4(part.matrixWorld);
  const bite=billPoint.clone();
  const tip=()=>position(headJoint,bite);
  let spread=false;
  function pose(a){
    const {turn,lean,crouch,hop,stride,step,wing,flap,reach}=a;
    const breath=a.breath??0, bob=a.bob??0;
    const tuck=a.tuck??0,puff=a.puff??0,fold=a.fold??0,scratch=a.scratch??0;
    const flying=a.legs??0,stretch=a.stretch??0,fan=a.fan??0;
    const near=a.near??(Math.cos(turn)<0?-1:1);
    spread=(a.flight??0)>.011||stretch>.013;
    const perched=(a.perch??0)*(1-flying);
    const weight=a.weight??0,quiver=a.quiver??0;
    const gust=a.gust??0,draft=Math.abs(gust),settle=a.settle??0;
    const loose=.68*puff+.64*draft+.32*settle;
    raiseBarbs(back,loose+quiver*1.6,quiver*2.4);
    raiseBarbs(crown,.48*loose+a.crest,quiver);
    raiseBarbs(hackles,loose+1.9*a.open,quiver*1.6);
    const lift=hop+bob-14*tuck-6*perched;
    const hipY=pelvis.y+lift-crouch*24+(a.pushLift??0);
    const phase=Math.sin(step);
    const balance=near*(fold-stretch-scratch);
    const angle=-lean*.87-stride*.023*Math.cos(step*2)+.133*perched;
    root.rotation.y=-turn;
    torso.rotation.set(.086*balance+.023*stride*phase+(a.bank??0),0,angle,'ZXY');
    const travel=a.travel??0;
    torso.position.set(pelvis.x+5*lean+travel,hipY+breath*(.8+.56*tuck),1.65*stride*phase+10*balance+5.9*weight);
    torso.scale.set(1+.005*breath+.037*puff,1+.009*breath+.065*puff,1+.014*breath+.03*crouch+.093*puff);
    // Le croupion bascule avec le corps. Avant qu'une rectrice ne touche
    // la pierre, relever la queue autour de ce point et non autour du bassin.
    const tailHeight=hipY+tailJoint.position.x*Math.sin(angle)+tailJoint.position.y*Math.cos(angle);
    const room=clamp((tailHeight-9+5.6*perched)/170,-.91,.99);
    const limit=Math.asin(room)-.358-angle;
    const tail=a.tail+.062-.23*lean-.041*stride*Math.cos(step*2-.5)-.027*perched;
    tailJoint.rotation.z=Math.min(limit,tail);
    tailJoint.rotation.y=.057*stride*phase+.011*breath+.6*(a.bank??0)-.048*weight+quiver+.028*gust;
    tailJoint.scale.z=1+1.86*fan+.073*draft;
    for(const {arm,side,wrist} of wings){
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
      arm.rotation.set(-side*(1.21*out+.014*breath+.06*shoulder+.18*preening),
        side*(.74*out+.03*spread+.17*preening),
        -.02*spread-.39*out-.013*side*stride*phase-.038*shoulder-.235*preening,'YZX');
      wrist.rotation.set(0,side*(.12*out-.019*spread+.014*gust)+quiver*.22,
        -.055*out+.43*quiver-.025*flex-.011*draft-.135*trail);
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
    for(const {foot,joint,thigh,shin,side} of legs){
      const motion=a.feet?.[side>0?1:0];
      const x=motion?.x??0,raise=motion?.lift??0;
      const depth=ankleDepth(turn,side)*(1-(a.perch??0))*(1-flying);
      const ankle=V(3-side*11*Math.cos(turn)+x*Math.cos(turn),
        hop+(motion?.depth??0)+raise+depth,side*27-x*Math.sin(turn));
      const grooming=side===near?scratch:0,back=side===near?stretch:0;
      const folded=side===-near?fold:0;
      const flick=(a.scratchBeat??.5)*grooming;
      const hip=V(12+7*lean+9*grooming+travel,hipY+5,side*(24+24*grooming)+5.9*weight);
      ankle.x+=78*grooming-104*back-84*flying+7*folded;
      ankle.y+=153*grooming+12*flick+65*back+(77+39*flying)*flying+69*folded;
      ankle.z+=side*(63*grooming+12*back-11*flying);
      if(grooming>0)ankle.x-=9*flick;
      const yaw=motion?.yaw??0;
      const splay=clamp(Math.cos(turn-yaw)/.52,-1,1)*clamp(-Math.sin(turn-yaw)*1.3);
      foot.rotation.y=yaw-side*(.095+raise*.001)-.27*perched*splay;
      foot.rotation.z=-.011*raise-.0024*hop+.93*grooming-2.27*back-2.89*flying-.89*folded;
      foot.rotation.x=-side*.78*grooming;
      let curl=0,extend=0;
      const size=motion?.size??1;
      foot.scale.setScalar(size);
      if(motion?.extension)extend=motion.extension;
      if(motion?.size){
        const gather=motion.gather??0,pitch=motion.pitch??0;
        foot.scale.z*=1-.27*gather;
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
      // Sur les longues enjambées, le genou se porte vers l'appui
      // sous les plumes. La griffe ne bouge pas pour gagner de la portée.
      if(motion?.extension){
        const reach=ankle.clone().add(V(0,5,0)).sub(hip),length=reach.length();
        if(length>107)hip.addScaledVector(reach,
          (length-107-4*Math.tanh((length-107)/4))/length*extend);
      }
      const d=hip.distanceTo(ankle);
      const heel=hip.clone().lerp(ankle,.47);
      heel.x-=Math.sqrt(Math.max(124,56**2-(d/2)**2))*.89*(1-1.6*grooming);
      heel.z+=side*36*grooming-11*perched*(1-grooming)*clamp(Math.cos(turn)/.52,-1,1);
      if(extend){
        // Garder les longueurs du tibia et du tarse pendant la détente,
        // le balancement du pied et la reprise de charge.
        const pad=ankle.clone().add(V(0,5,0));
        const axis=hip.clone().sub(pad);
        const offset=Math.sqrt(Math.max(0,56**2-axis.lengthSq()/4));
        const hinge=V(-axis.y,axis.x,0).normalize().multiplyScalar(offset);
        heel.lerp(pad.lerp(hip,.5).add(hinge),extend);
      }
      joint.position.copy(heel);
      foot.position.copy(ankle);
      const grip=(a.grip??a.perch??0)*clamp(1-raise/12-grooming-folded-back-flying);
      grasp(foot,grip,curl);
      link(thigh,hip,heel);
      link(shin,heel,ankle.clone().add(V(0,5,0)));
    }
    const preen=a.preen??0;
    const rest=shift(skull,pelvis);
    rest.y+=breath*(.95+.85*tuck)-21*crouch-31*preen-.65*bob-24*scratch+14*tuck-4*perched+(a.gaitLift??0);
    // L'occiput tourne autour de l'atlas à la base du crâne. Le regard
    // reste stable entre deux fixations malgré le mouvement du bréchet.
    const alert=(1-tuck)*(1-preen)*(1-scratch)*(1-flying)*(1-stride);
    rest.y+=(a.lift??0)-1.48*breath*alert;
    rest.x+=(a.surge??0)+6*preen-18*scratch-39*tuck+
      alert*(13*(Math.cos(a.look)-1)+9*Math.sin(a.nod));
    const dir=Math.cos(turn)<0?-1:1;
    rest.z+=(preen*59+22*tuck+27*scratch)*dir+alert*(14*Math.sin(a.look)-3.4*weight);
    headJoint.position.copy(rest).applyQuaternion(torso.quaternion).add(torso.position);
    headJoint.rotation.set(a.roll+dir*.16*tuck,-a.look-dir*2.63*tuck,-a.nod-.51*tuck,'YXZ');
    headJoint.scale.set(.93+.024*puff,.952+.043*puff,.956+.058*puff);
    // Le même point pilote la portée du cou et la prise. Entre les lèvres
    // il suit la demi-ouverture du bec, puis revient à la pointe pour taper.
    jaw.rotation.z=-a.open;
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
      const [base,end]=covert(dir,2+Math.round(4*a.patch));
      const u=.13+.63*a.draw;
      const contact=base.lerp(end,u);
      contact.z+=dir*(4.4+3.2*Math.sin(Math.PI*u));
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
    // La gorge suit la ligne du cou même en préhension. Le volume se
    // raccourcit dans les plumes du jabot au repos.
    const chestPoint=shift(collar,pelvis).applyQuaternion(torso.quaternion).add(torso.position);
    const axis=headJoint.position.clone().sub(chestPoint);
    throat.position.copy(chestPoint).addScaledVector(axis,.315);
    throat.quaternion.setFromUnitVectors(neckAxis,axis.clone().normalize());
    const voice=a.open*.36;
    throat.scale.set(.97+Math.min(.08,a.crest*.2)+voice+.045*puff,clamp(axis.length()/79,.54,1.48),
      .975+preen*.06+.049*puff+voice+breath*.017);
    for(const {side,rim,eye,catchlight,lid,veil} of eyes){
      const open=clamp(a.eyes+.016*side*a.squint,.012,1.03);
      rim.scale.y=open;
      eye.visible=open>.09;
      eye.scale.y=open;
      eye.position.set(side*clamp(a.gaze,-1,1)*.86,a.aim*.59*open,1.64);
      catchlight.visible=open>.33;
      catchlight.position.set(eye.position.x*.56,open*2.7-2.7,1.78);
      lid.visible=open<=.17;
      const closure=a.membrane??0;
      veil.visible=closure>.04&&open>.8;
      if(veil.visible){
        veil.position.set(side*(1-closure)*4.2+eye.position.x*.5,0,-.32+closure*.75);
        veil.scale.set(closure,Math.sqrt(closure),1);
      }
    }
    root.updateMatrixWorld(true);
  }
  return {root,pose,tip,get spread(){return spread},body:()=>position(torso,V(17,56,0)),head:()=>position(headJoint),
    eye:()=>eyes.map(o=>position(o.eye)).reduce((a,b)=>a.z>b.z?a:b),feet:()=>legs.map(l=>position(l.foot)),
    claws:()=>legs.map(l=>position(l.foot,toeTip(l.side))),
    wings:()=>wings.flatMap(({arm,side})=>[
      position(arm,V(-32,-13,side*25)),position(arm,V(-108,-56,side*9)),
      position(arm,V(-186,-84,-side*10))])};
}
