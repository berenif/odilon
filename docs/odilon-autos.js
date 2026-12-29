// Mètres dans le repère du véhicule. L'origine est au sol entre les essieux,
// x vers le capot, y vers le flanc visible, z vers le haut.
import {clamp} from './odilon-stage.js';

const a=25*Math.PI/180,e=19*Math.PI/180;
const ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
const tau=2*Math.PI;

// Longueur, largeur, hauteur, empattement, rayon des roues, ceinture de caisse,
// bas et haut de la lunette, haut et bas du pare-brise, montant central.
const shapes=[
  [4.06,1.77,1.45,2.58,.308,.88,-1.92,-1.43,.26,1.03,-.39], // citadine
  [3.65,1.65,1.48,2.35,.292,.86,-1.73,-1.34,.19,.94,-.44],
  [4.68,1.83,1.43,2.78,.327,.87,-1.82,-.98,.31,1.14,-.37], // berline
  [4.52,1.83,1.52,2.69,.325,.92,-2.14,-1.81,.32,1.11,-.38], // break
  [4.31,1.81,1.62,2.64,.35,.98,-2.04,-1.59,.31,1.07,-.37],
  [4.45,1.84,1.85,2.74,.328,.96,-2.17,-2.03,.22,1.04,-.69] // utilitaire
];
const paint=[
  [202,204,202],[47,50,53],[144,149,154],[210,205,192],[42,54,70],
  [100,109,117],[34,37,42],[157,156,151],[137,57,51],[63,81,76],
  [103,93,86],[194,199,203],[67,80,96],[43,46,49],[89,91,94]
];
const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}

// Le halo n'a pas de contour. Chaque rayon suit la même projection que la rue.
function wash(c,x,y,rx,ry,col,opacity,angle=0){
  if(opacity<.003)return;
  c.save();
  c.translate(x,y);
  if(angle)c.rotate(angle);
  c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,col);g.addColorStop(.26,col+'af');
  g.addColorStop(.62,col+'39');g.addColorStop(1,col+'00');
  c.globalAlpha*=opacity;
  c.fillStyle=g;
  c.fillRect(-1,-1,2,2);
  c.restore();
}

export function auto(c,id,scale,dir,light,brake=0){
  if(!(scale>0))return;
  const seed=hash(id+113);
  const type=[0,1,2,0,3,4,0,5,1,2,4,0][seed%12];
  const [length,width,h,base,r,belt,rear,back,top,front,pillar]=shapes[type];
  const van=type===5;
  const l=length/2,w=width/2,b=base/2,roof=w*(van?.873:.766);
  const color=paint[van?((seed>>>6)%3===0?2:0):hash(seed)%paint.length];
  const {night=0,blue=0,soleil=0,rain=0,wet=0,sky=1,sunlit=0,lamp=0}=light;
  const dark=clamp(night+.68*blue+.17*soleil+.37*rain);
  const bulb=lamp*dark;
  brake=clamp(brake);
  const cool=(seed&64)!==0;
  const head=cool?'#e1eeff':'#ffe6b4',tail='#ff341c';
  const ambient=sky*(.89-.45*night-.1*blue);
  const tone=(base,diffuse,specular=0,shine=1)=>{
    const body=diffuse*ambient,glint=sky*specular;
    const warm=bulb*shine*(15+39*specular+.126*base[0]);
    return rgb(7+base[0]*body*(1+.14*soleil)+185*glint+warm,
      9+base[1]*body+196*glint+warm*.73,
      12+base[2]*body*(1-.18*soleil)+209*glint+warm*.47);
  };
  const steel=(d,s=0,k=1)=>tone(color,d,s,k);
  const glass=(s,d=.44,k=.42)=>tone([35,46,57],d,s,k);
  const rubber=glass(.008,.11,.08),trim=glass(.032,.21,.23);
  const P=(x,y,z=0)=>[dir*x*ca-y*sa,(dir*x*sa+y*ca)*se-z*ce];
  function face(fill,...points){
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function ramp(from,to,...colors){
    const g=c.createLinearGradient(...from,...to);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function wheel(x,y,near){
    c.save();
    c.transform(ca,sa*se,0,-ce,...P(x,y,r));
    const disc=(r,fill)=>{
      c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
    };
    disc(r*1.065,rubber);
    if(near){
      disc(r*.93,trim);
      disc(r*.69,rubber);
      disc(r*.624,ramp([0,r],[0,-r],glass(.13),glass(.38,.83,.94),glass(.09)));
      disc(r*.435,glass(.046,.45));
      disc(r*.175,glass(.28,.65,.82));
    }
    c.restore();
  }
  c.save();
  c.scale(scale,scale);
  // Contact du châssis et du train roulant. Les cônes de lumière sont
  // projetés sur le plan de la chaussée, même pour les voitures de dos.
  c.save();
  c.transform(dir*ca,dir*sa*se,-sa,ca*se,0,0);
  wash(c,0,0,l+.68,w+.62,'#050709',.48);
  wash(c,0,0,l+.09,w+.17,'#07090b',.86);
  wash(c,l+2.55,0,4.36,1.97,head,dark*(.087+.061*wet));
  for(const side of [-1,1]){
    for(const x of [-b,b])wash(c,x,side*(w-.12),.51,.27,'#040507',.88);
    wash(c,l+2.69,side*.77,4.59,1.45,head,dark*(.146+.082*wet),.074*side);
    wash(c,l+1.23,side*.63,1.83,.72,head,dark*.121);
    wash(c,-l-.5,side*.64,1.31,.61,tail,dark*(.042+.19*brake));
  }
  c.restore();
  const frontView=dir>0;
  const end=dir*l;
  const height=frontView?belt-.23:belt-.14;
  const lampColor=frontView?head:tail;
  const intensity=frontView?.14+.86*dark:.19+.46*dark+.35*brake;
  if(wet>.01){
    // L'image spéculaire se retrouve à la même distance sous la route.
    // Le grain diffus du bitume étire la traînée dans l'axe du regard.
    for(const side of [-1,1]){
      const [x,y]=P(end,side*(w-.23),-height);
      const power=wet*intensity;
      wash(c,x,y,.39,.91,lampColor,power*.3);
      wash(c,x,y,.19,.56,lampColor,power*.4);
      for(let i=0;i<5;i++){
        const offset=i*.166-.29;
        wash(c,x+.052*Math.sin(5*i+side),y+offset,.15+.04*(i%3),.045,
          lampColor,power*(.19-.24*Math.abs(offset)));
      }
    }
  }
  for(const x of [-b,b])wheel(x,-w+.15,false);
  // Caisse. Le haut des portières reprend une bande du ciel et des façades.
  const side=(x,z)=>P(x,w,z);
  const nose=belt-.14;
  const flank=ramp(side(0,belt),side(0,.15),steel(.82,.162),steel(.63,.036),
    steel(.57,.009,.6),steel(.33,.041,.3));
  // Le volume intérieur derrière les raccords du vitrage et de la tôle.
  const R=(x,y,z=0)=>P(x,y,h-.051+z);
  face(steel(.52,.097),side(-l+.11,.23),side(-l+.12,belt+.04),R(back,roof),
    R(back,-roof),R(top,-roof),P(front,-w,belt),P(l-.21,-w,nose),
    P(l-.12,-w,.22),side(l-.13,.19));
  face(steel(.53,.109),P(-l+.13,-w,belt+.04),P(rear,-w,belt+.065),R(back,-roof),
    R(top,-roof),side(front,belt),side(l-.13,.19),side(-l+.11,.23));
  face(flank,side(-l+.11,.22),side(-l+.038,.44),side(-l+.12,belt+.04),
    side(rear,belt+.067),side(front,belt),side(l-.19,nose),
    side(l-.072,.51),side(l-.13,.19),side(b,.155),side(-b,.155));
  face(trim,side(-b,.16),side(-b,.229),side(b,.229),side(b,.16));
  // La calandre ou le hayon est vu de trois quarts. Son épaulement
  // rejoint le flanc par un pan arrondi à chaque bout du pare-chocs.
  const E=(y,z,inset=0)=>P(end-dir*inset,y,z);
  const cap=frontView?nose:belt+.04;
  face(ramp(E(0,cap),E(0,.17),steel(.79,.12),steel(.56,.034),steel(.36,.012,.4)),
    E(-w,cap,.18),E(-w+.12,.43),E(-w+.17,.21),E(w-.17,.17),
    E(w,.22,.11),E(w,.46,.046),E(w,cap,frontView?.19:.12),E(.13,cap+.025,.07));
  face(trim,E(-w+.2,.22),E(w-.17,.22),E(w-.25,.36),E(-w+.27,.36));
  if(frontView){
    face(trim,E(-.49,nose-.068),E(.49,nose-.068),E(.36,.45),E(-.36,.45));
    face(glass(.32,.68),E(-.44,nose-.084),E(.44,nose-.084),E(0,nose-.14));
  }
  face(glass(.46,.79,1.2),E(-.25,.33),E(.25,.33),E(.25,.45),E(-.25,.45));
  // Capot et coffre, puis montants et surfaces vitrées.
  const lid=ramp(P(front,0,belt),P(l,0,nose),steel(.89,.15),steel(.94,.21+.17*sunlit),steel(.81,.106));
  face(lid,P(front-.16,-w,belt),P(front-.16,w,belt),side(l-.19,nose),
    P(l-.066,.16,nose+.025),P(l-.096,-w+.14,nose+.024),P(l-.21,-w,nose));
  face(steel(.84,.154),P(-l+.109,w,belt+.04),P(rear+.14,w,belt+.065),
    P(rear+.14,-w,belt+.065),P(-l+.13,-w,belt+.04));
  face(steel(.74,.084),side(rear,belt+.031),R(back,roof),R(back+.24,roof,.055),
    R(top-.16,roof,.05),R(top,roof),side(front,belt-.014));
  const A=(x,z)=>P(x,w-.064,z);
  const G=(x,d=.061)=>R(x,roof+.04,-d);
  // Les vitres latérales sont dans l'ombre du pavillon.
  const panes=ramp(A(0,belt),G(0),glass(.015,.39),glass(.074,.41),glass(.146,.53));
  face(panes,A(pillar+.046,belt+.058),G(pillar+.046),G(top-.029),
    A(front-.125,belt+.045));
  if(!van){
    face(panes,A(rear+.16,belt+.108),G(back+.09),G(pillar-.044),A(pillar-.044,belt+.063));
    if(type===3||type===4){
      face(trim,A(back+.365,belt+.089),A(back+.424,belt+.089),G(back+.49),G(back+.45));
    }
  }else{
    face(steel(.6,.039),A(rear+.2,belt+.1),G(back+.11,.09),G(pillar-.19,.09),A(pillar-.19,belt+.1));
  }
  for(const x of [pillar,rear+.38]){
    face(steel(.24,.031),side(x,.34),side(x-.02,.34),side(x-.02,belt),side(x,belt));
    face(glass(.24,.54),side(x+.08,belt-.066),side(x+.23,belt-.066),
      side(x+.23,belt-.104),side(x+.08,belt-.104));
  }
  function screen(x0,x1,rear){
    const z=belt+(rear?.068:.018);
    // Une lunette très verticale ne dépasse pas le toit en vue de face.
    if(Math.abs(x0-x1)*se+(rear?-dir:dir)*sa*ce*(h-.051-z)<0)return;
    const edge=(sign,inset)=>P(x0,sign*(w-inset),z);
    const upper=(sign,inset)=>R(x1,sign*(roof-inset));
    const u=upper(1,.052),v=edge(-1,.091);
    face(steel(.75,.11),edge(1,0),edge(-1,0),upper(-1,0),upper(1,0));
    if(!van||!rear){
      face(ramp(u,v,glass(.32,.68,1),glass(.209,.6,.51),glass(.085,.44)),
        edge(1,.09),edge(-1,.09),upper(-1,.05),upper(1,.05));
      face(glass(.33,.73),edge(-1,.15),edge(-1,.21),upper(-1,.31),upper(-1,.21));
    }
  }
  screen(front,top,false);screen(rear,back,true);
  const roofLight=ramp(R(back,-roof),R(top,roof),steel(.82,.147),
    steel(.99,.23+.08*sunlit,1.15),steel(.78,.089));
  face(roofLight,R(back,-roof),R(back,roof),R(back+.24,roof,.055),
    R(top-.16,roof,.05),R(top,roof),R(top,-roof),R(top-.32,-roof,.05),R(back+.2,-roof,.046));
  // Rétroviseur, flancs des pneus et jantes.
  face(trim,P(front-.19,w-.036,belt+.077),P(front-.24,w+.147,belt+.049),
    P(front-.36,w+.144,belt+.112),P(front-.312,w+.019,belt+.161));
  for(const x of [-b,b])wheel(x,w+.008,true);
  // Les feux latéraux restent visibles même lorsque leur face est cachée.
  const red=rgb(116+69*dark+67*brake,26+38*brake,19+17*brake);
  face(red,side(-l+.056,belt-.234),side(-l+.31,belt-.148),
    side(-l+.337,belt+.008),side(-l+.102,belt+.019));
  face(head,side(l-.323,nose+.021),side(l-.131,nose-.034),
    side(l-.091,nose-.141),side(l-.239,nose-.106));
  const far=P(-end,w,frontView?belt-.086:nose-.071);
  wash(c,...far,.29,.232,frontView?tail:head,dark*(frontView?.17+.3*brake:.19));
  if(!frontView&&brake>0){
    c.save();c.globalAlpha*=brake;
    face('#ff4c29',R(back,-.26,-.04),R(back,.26,-.04),R(back,.26,.014),R(back,-.26,.014));
    c.restore();
  }
  for(const sign of [-1,1]){
    const outer=sign*(w-.055),inner=sign*(w-.41);
    const center=E(sign*(w-.226),height,.064);
    face(frontView?head:red,E(outer,height+.092,.151),E(inner,height+.061,.03),
      E(inner,height-.061,.036),E(outer,height-.104,.094));
    wash(c,...center,1.01,.92,lampColor,intensity*(.43+.14*rain));
    wash(c,...center,.465,.339,lampColor,intensity*.94);
    wash(c,...center,.211,.16,frontView?'#fffef4':'#ffb26d',intensity);
  }
  c.restore();
}
