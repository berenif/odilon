// Pigeon biset bleu barré. Dans le repère du corps, +x va vers le bec,
// +y vers le dos, +z vers le flanc droit. Les pieds restent dans le
// repère du rebord, indépendants du tangage du sternum.
import {Group,Mesh} from './vendor/three.module.min.js';
import {V,Plumage,curve,DOWN,FLIGHT,HORN,SKIN,GLASS,FLASH,randomSource} from './odilon-feathers.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {pigeonWing} from './odilon-visite.js';

const {sin,cos,PI,abs}=Math;
const up=V(0,1,0);
const sides=[-1,1];
const mantle=0xd8dfe9,slate=0x606e85,ink=0x313442,rose=0xf6737a;
const swatch=(u,v)=>[1564+945*u,1556+468*v];

function form(parent,paint,sculpt){
  const g=new Plumage();
  sculpt(g);
  const m=new Mesh(g.build(),paint);
  m.frustumCulled=false;
  parent.add(m);
  return m;
}

// Sections perpendiculaires à la colonne, plus larges à la poitrine.
// La même carte de barbes suit le volume lorsque l'oiseau respire.
function breast(g){
  const rows=[[-111,5,2,2],[-84,4,22,25],[-53,0,38,38],[-9,-3,52,48],
    [32,-5,50,45],[57,-4,40,32],[72,-1,22,19],[78,3,.5,.5]];
  const rand=randomSource(578);
  g.rings(38,28,(t,c,s)=>{
    const [x,y,h,w]=curve(rows,t);
    g.vertex(V(x,y+c*h,s*w),t>.69?0x9ea5b8:0xbec5ce,DOWN,
      .88+.1*c+.11*rand(),swatch(.5+.49*c,t));
  },true);
}

function collar(g){
  const profile=[[-.34,0,32,31],[-.05,3,44,43],[.26,4,45,41],[.62,0,33,30],
    [.89,-3,25,23],[1.08,-3,21,19],[1.2,-2,1,1]];
  const rand=randomSource(372);
  g.rings(52,42,(t,c,s)=>{
    const [y,x,w,d]=curve(profile,t);
    const band=t-.043*c+.022*sin(5*s)+.082*rand();
    const dye=band<.22?0xb7bdca:band<.31?0x82879a:
      band<.43?0x7d6086:band<.58?(c>.77?0x406d72:0x3e847f):slate;
    g.vertex(V(x+w*c,y,d*s),dye,FLIGHT,.81+.32*rand(),swatch(.5+.49*c,t));
  });
}

// Les deux paupières pivotent autour du même globe. La mise à l'échelle
// du pivot enveloppe la cornée et son reflet sans déformer la pupille.
function eyelids(head,paint,iris,d){
  const socket=new Group();
  socket.position.copy(iris.position);
  socket.rotation.y=d<0?PI:0;
  socket.scale.set(6.05,5.84,3.8);
  head.add(socket);
  const lids=sides.map(side=>form(socket,paint,g=>{
    for(let i=0;i<=8;i++){
      const a=i/8*PI/2;
      for(let j=0;j<=16;j++){
        const u=(j/16-.5)*PI;
        const p=V(sin(u),side*cos(u)*sin(a),cos(u)*cos(a));
        const id=g.vertex(p,i?0xc99d90:0x573f46,SKIN,1,null,p);
        if(i&&j)g.quad(id-18,id-17,id,id-1,side<0);
      }
    }
  }));
  return open=>{
    socket.visible=open<1;
    const angle=Math.asin(open);
    lids[0].rotation.x=angle;
    lids[1].rotation.x=-angle;
  };
}

function face(paint,head){
  form(head,paint,g=>{
    const rand=randomSource(447);
    g.rings(38,28,(t,c,s)=>{
      const r=sin(PI*t);
      g.vertex(V(-3+30*r*c,-26*cos(PI*t),25*r*s),slate,DOWN,
        .92+.17*rand(),swatch(.5+.49*c,t));
    });
    g.oval(V(10,-6,0),20,17,19,0x596174,DOWN,20,12,-.22);
    g.tube([[V(17,-4,0),9,10],[V(32,-6,0),6,7],[V(43,-8,0),4,4],
      [V(50,-11,0),2.6],[V(52,-15,0),.35]],0x43414a,HORN,13);
    g.tube([[V(16,-11,0),6,8],[V(33,-12,0),3,5],[V(50,-13,0),.4]],0x24212a,HORN);
    for(const d of sides){
      g.oval(V(30,.15,d*3.4),9.2,5.6,4.5,0xfff4e3,SKIN,16,10,-.33);
      g.oval(V(32,-.4,d*7.7),2.35,.86,.54,0x885d57,HORN,8,6,-.32);
      g.oval(V(9,3,d*22.2),8,7.4,2.1,0x403f4b,DOWN,18,8);
      g.oval(V(9,3,d*22.9),6.65,6.1,2.15,0xd1a797,SKIN,18,10);
    }
  });
  return sides.map(d=>{
    const iris=form(head,paint,g=>{
      g.oval(V(),5.82,5.61,2.09,0x8c3324,SKIN,18,10);
      g.oval(V(.1,0,.6*d),5.18,5,1.94,0xff9726,SKIN,18,10);
      g.oval(V(.3,0,1.4*d),3.2,3.2,1.61,0x100c10,GLASS,16,12);
      g.oval(V(-1.3*d,1.47,2.88*d),.87,.81,.45,0xfffdf5,FLASH,8,6);
    });
    iris.position.set(9,3,d*24);
    return eyelids(head,paint,iris,d);
  });
}

// Une penne cambrée, de la racine à la pointe. La matrice reconstruit
// sa longueur et son plan depuis le poignet ou le croupion.
function feather(parent,paint,colour,tail=false){
  const m=form(parent,paint,g=>{
    const u=[-1,-.12,0,.12,1];
    const rows=[0,.28,.59,.72,.74,.91,.97,1];
    for(const t of rows)for(const x of u){
      const width=(.54+.53*sin(t*2.7))*(1-.79*smooth(.88,1,t));
      const edge=abs(x);
      const id=g.vertex(V(t,x*width,.55-1.6*edge+1.4*sin(t*PI)),
        tail&&t>=.74?ink:colour,FLIGHT,(x===0?1.19:x<0?.93:1)*(t===1?.83:1),
        swatch(.5+.4*x,t),V(0,.18*x,1).normalize());
      if(t&&x!==-1)g.quad(id-6,id-1,id,id-5);
    }
  });
  m.matrixAutoUpdate=false;
  return (a,b,w,normal)=>{
    const line=b.clone().sub(a);
    const side=V().crossVectors(normal,line).normalize().multiplyScalar(w);
    const n=V().crossVectors(line,side).normalize();
    m.matrix.makeBasis(line,side,n).setPosition(a);
    m.matrixWorldNeedsUpdate=true;
  };
}

function fan(body,paint){
  const quills=Array.from({length:12},(_,i)=>feather(body,paint,i%2?0x909aab:0x9ba5b6,true));
  return p=>{
    const width=31+47*p.braking+21*p.flight;
    // Un dernier relèvement évite de brosser la pierre de la queue.
    const drop=Math.min(p.tail,Math.asin(clamp((p.bodyY-12)/171,0,1))-p.pitch);
    quills.forEach((aim,i)=>{
      const r=(i-5.5)/5.5,x=-170+13*r*r;
      aim(V(-64,8,13*r),V(x,x*sin(drop)+5*r*r,r*width),10+.064*width,up);
    });
  };
}

function wing(body,paint,d){
  // Les deux barres transversales appartiennent au manteau, y compris
  // au dépliage. Le bord d'attaque tourne avec l'humérus.
  const pad=form(body,paint,g=>{
    const rows=[[-105,0,1,1,21],[-78,0,15,10,31],[-49,2,26,14,39],
      [-18,5,35,16,43],[12,9,36,16,42],[39,13,28,12,37],[54,17,1,1,32]];
    const rand=randomSource(311);
    g.rings(44,74,(t,c,s)=>{
      const [x,y,h,w,z]=curve(rows,t),v=y+c*h;
      const stripe=x+.42*v+2.7*sin(v*.094);
      const dark=abs(stripe+56)<6.4||abs(stripe+27)<5.4;
      const row=.5+.5*cos(.48*(x+3*cos(.37*v)));
      g.vertex(V(x-28,v-13,d*(z-36)+s*w),dark?ink:mantle,DOWN,
        .855+.095*c+.096*rand()+.122*row,swatch(.5+.49*c,t));
    },true);
  });
  pad.position.set(28,13,36*d);
  const primaries=pigeonWing.primaries.map((_,i)=>feather(body,paint,i<6?0x525b70:0x70798b));
  const secondaries=Array.from({length:9},(_,i)=>feather(body,paint,i<4?0x9099ab:0xb1baca));
  const coverts=Array.from({length:10},()=>feather(body,paint,mantle));
  const shoulder=V(29,14,pigeonWing.shoulder*d);
  return p=>{
    const delta=d*.009;
    const spread=1-smooth(.047+delta,.284+delta,p.at)+smooth(-.149+delta,-.012+delta,p.out);
    const phase=p.beat+.075*d;
    const hold=smooth(-.16,-.036,p.at)*(1-smooth(.005,.124,p.out));
    const flex=mix(.5+.5*cos(phase),.58,hold);
    const fold=clamp(1-spread);
    const arm=mix(.25+1.06*sin(phase)+.74*p.braking,1.19-.53*fold,hold);
    const hand=mix(.024+1.27*sin(phase-.64)-.34*flex+.79*p.braking,1.03-.78*fold,hold);
    const span=(angle,len)=>V(0,sin(angle)*len,d*cos(angle)*len);
    const wrist=shoulder.clone().add(span(arm,pigeonWing.arm));
    wrist.x+=17-23*flex;
    const n=angle=>V(0,cos(angle),-d*sin(angle));
    // Au repos le dessus de l'aile regarde le flanc. Suivre sa rotation
    // sur le même arc que le bras, sans retourner les pennes sur la tranche.
    const normal=angle=>n(mix(PI/2-.22,angle,spread));
    pad.rotation.x=-d*spread*(arm+.55);
    pad.scale.set(1-.48*spread,1-.28*spread,1);
    const outer=normal(hand),inner=normal(arm);
    primaries.forEach((aim,i)=>{
      const {r,length}=pigeonWing.primaries[i];
      const base=V(-9,14,d*40).lerp(wrist,spread);
      const tip=wrist.clone().add(span(hand,length));
      tip.x+=12-138*r-49*flex;
      tip.y+=4*sin(PI*r);
      aim(base,V(-151+60*r,-11-11*r,d*(19+24*r)).lerp(tip,spread),10+9*r,outer);
    });
    secondaries.forEach((aim,i)=>{
      const r=i/8;
      const base=shoulder.clone().lerp(wrist,1-.93*r);
      const tip=base.clone().add(span(arm,53-51*r));
      tip.x-=117-23*r;
      aim(V(17,17,d*37).lerp(base,spread),
        V(-112+58*r,-16-10*r,d*(33+9*r)).lerp(tip,spread),15,inner);
    });
    coverts.forEach((aim,i)=>{
      const r=i/9;
      const base=shoulder.clone().lerp(wrist,1-.94*r).addScaledVector(n(arm),4);
      const tip=base.clone().add(span(arm,77-63*r));
      tip.x-=50+15*r;
      aim(V(22,16,d*37).lerp(base,spread),V(-63+51*r,1,d*37).lerp(tip,spread),15,inner);
    });
  };
}

function leg(root,paint,d){
  const thigh=form(root,paint,g=>g.oval(V(0,.5,0),14,.72,13,0x9399a8,DOWN,15,9));
  const shin=form(root,paint,g=>{
    g.tube([[V(),3.4],[V(0,.1,0),3.1],[V(0,.65,0),2.5],[V(0,1,0),3.6]],rose,SKIN,10);
    for(let i=1;i<10;i++)g.oval(V(.36,i*.09,0),2.84,.047,2.71,0xd35760,SKIN,9,4);
  });
  const nail=V();
  const foot=form(root,paint,g=>{
    g.oval(V(0,4,0),5.2,4,4,rose,SKIN);
    for(const [x,z] of [[-13,0],[17,11],[24,1],[18,-9]]){
      const tip=V(x,2,z);
      g.tube([[V(0,4,0),3],[V(x*.27,3,z*.31),2.32],[V(x*.63,2,z*.64),1.85],
        [V(x*.83,2.1,z*.81),2],[tip,1.4]],rose,SKIN,8);
      const end=V(x*1.25,.17,z*1.21);
      if(x===24)nail.copy(end);
      g.tube([[tip,1.5],[V(x*1.14,2.42,z*1.12),1.03],[end,.17]],ink,HORN,7);
    }
  });
  function bone(m,a,b){
    m.position.copy(a);
    const v=b.clone().sub(a);
    m.scale.y=v.length();
    m.quaternion.setFromUnitVectors(up,v.normalize());
  }
  return {foot,nail,pose(p){
    const tuck=1-smooth(-.35,-.103,p.at)+smooth(.042,.23,p.out);
    const stagger=d>0?5*(1-smooth(-.035,.029,p.at)+smooth(-.025,.016,p.out)):0;
    foot.position.set(-5*d*Math.sign(cos(p.turn))-64*tuck,stagger+48*tuck,17*d);
    foot.rotation.set(0,-d*.13,-1.7*tuck);
    const ankle=foot.position.clone().add(V(0,5,0));
    const hip=V(p.bodyX+6,p.bodyY-25,17*d);
    const delta=hip.clone().sub(ankle);
    const bend=Math.sqrt(Math.max(0,37*37-.25*delta.lengthSq()));
    const knee=ankle.clone().lerp(hip,.5).addScaledVector(V(-delta.y,delta.x,0).normalize(),bend);
    bone(thigh,knee,hip);
    bone(shin,ankle,knee);
  }};
}

export function createPigeon(paint){
  const root=new Group(),body=new Group(),head=new Group();
  root.add(body,head);
  form(body,paint,breast);
  const neck=form(root,paint,collar);
  const eyes=face(paint,head),tail=fan(body,paint);
  const wings=sides.map(d=>wing(body,paint,d)),legs=sides.map(d=>leg(root,paint,d));
  function pose(p){
    root.rotation.y=-p.turn;
    body.position.set(p.bodyX,p.bodyY,0);
    body.rotation.set(p.bank,0,p.pitch,'ZXY');
    head.position.set(p.headX,p.headY,0);
    head.rotation.set(0,-p.look,-p.nod,'YXZ');
    for(const blink of eyes)blink(p.eye);
    neck.position.set(37,6,0).applyQuaternion(body.quaternion).add(body.position);
    const axis=head.position.clone().sub(neck.position);
    neck.scale.y=axis.length();
    neck.quaternion.setFromUnitVectors(up,axis.normalize());
    tail(p);
    for(const flap of wings)flap(p);
    for(const l of legs)l.pose(p);
    root.updateMatrixWorld(true);
  }
  return {root,pose,head:()=>head.getWorldPosition(V()),
    feet:()=>legs.map(l=>l.foot.getWorldPosition(V())),
    claws:()=>legs.map(l=>l.foot.localToWorld(l.nail.clone()))};
}
