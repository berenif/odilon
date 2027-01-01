// Projection orthographique dans la petite fenêtre occupée par chaque
// animal. L'unité va du bout de la queue au bec, de profil.
import {mix,smooth} from './odilon-stage.js';

const {PI,sin,cos,abs}=Math;
const forms={
  // Demi-envergure, contour du bras et de la main, flexion à la remontée.
  pigeon:{span:1.04,chord:.32,sweep:.09,fold:.42,stroke:1.06,ink:'#28313c',back:'#667380',tips:'#343d4c'},
  martinet:{span:1.34,chord:.20,sweep:.43,fold:.11,stroke:.69,ink:'#1b2029',back:'#30333b',tips:'#262b34'},
  crecerelle:{span:1.19,chord:.32,sweep:.14,fold:.29,stroke:.89,ink:'#302c2e',back:'#67544b',tips:'#383537'},
  pipistrelle:{span:1.74,chord:.49,sweep:.33,fold:.56,stroke:1.14,ink:'#16141c',back:'#29232c',tips:'#211e27'}
};

// Le poignet précède la pointe. L'avant-bras raccourcit sa projection
// quand le coude se replie. Le bord de fuite vrille pendant la remontée.
export function wingAt(p,side){
  const {kind,phase,flap,bank,yaw,hover,gust}=p;
  const {span,chord,sweep,fold,stroke}=forms[kind];
  const theta=phase*2*PI+side*bank*.09;
  const recovery=smooth(-.21,.84,cos(theta))*flap;
  const amplitude=stroke*flap*(1-.33*hover)*(1-.09*bank*side);
  const arm=.13+.22*hover+amplitude*sin(theta+.19)+.044*side*gust;
  const hand=.026+amplitude*sin(theta-.48)-.63*fold*recovery+.065*gust;
  const elbow=span*.43*(1-fold*recovery);
  const wristX=.12+fold*.36*recovery+.075*hover;
  const sweepBack=sweep+.49*fold*recovery+.17*flap*cos(theta);
  const outer=Math.sqrt(Math.max(.01,(span*.57)**2-sweepBack**2));
  const project=(x,h,z)=>[x*cos(yaw)+sin(yaw)*z,-h];
  const segment=(length,angle)=>[length*sin(angle-side*bank),side*length*cos(angle-side*bank)];
  const [wh,wz]=segment(elbow,arm),[dh,dz]=segment(outer,hand);
  const wrist=project(wristX,wh,wz);
  const tip=project(wristX-sweepBack,wh+dh,wz+dz);
  const width=chord*(1-.36*recovery);
  const trailing=project(wristX-width,wh-.052+.19*fold*recovery,wz);
  return {wrist,tip,trailing,width,recovery};
}

function wing(c,p,side){
  const {kind,yaw}=p,form=forms[kind];
  const swift=kind==='martinet',bat=kind==='pipistrelle';
  const {wrist:[x,y],tip:[tx,ty],trailing:[bx,by],width}=wingAt(p,side);
  const front=(bat?.23:.18)*cos(yaw),rear=(bat?-.38:-.215)*cos(yaw);
  const wx=x+.31*width,wy=y-.012,dx=tx-wx,dy=ty-wy;
  c.beginPath();
  c.moveTo(front,-.035);
  c.quadraticCurveTo(wx+.02,wy*.48,wx,wy);
  if(bat){
    // Deux articulations tendent le bord d'attaque. La membrane rejoint
    // directement la patte, sans rangée de rémiges.
    c.lineTo(wx+.57*dx+.046,wy+.57*dy);
    c.lineTo(tx,ty);
    c.quadraticCurveTo(tx-.01,ty-.16*dy,bx+.62*(tx-bx)-.12,by+.62*(ty-by));
    c.quadraticCurveTo(bx+.22*(tx-bx),by+.33*(ty-by),bx-.079,by);
    c.quadraticCurveTo(bx+.07,by*.57,rear,.065);
    c.closePath();
    c.fillStyle=form.back;c.fill();
    return;
  }
  // Le bord d'attaque du martinet dessine une faux. Le pigeon garde
  // une main plus large et deux barres sur les couvertures.
  c.bezierCurveTo(wx+.04,wy+.36*dy,tx+.22*width-.22*dx,ty-.15*dy,tx,ty);
  if(swift){
    c.bezierCurveTo(tx-.54*dx-.084,ty-.38*dy,bx-.012,by+.24*dy,bx,by);
  }else{
    const ex=tx-.39*width,ey=ty-.13*dy;
    for(let i=1;i<=4;i++){
      const u=i/4;
      c.lineTo(mix(tx,ex,u)+.012,mix(ty,ey,u)-.038*dy);
      c.lineTo(mix(tx,ex,u)-.014,mix(ty,ey,u)+.023*dy);
    }
    c.quadraticCurveTo(mix(ex,bx,.54)-.055,mix(ey,by,.54),bx,by);
  }
  c.quadraticCurveTo(bx-.071,.57*by,rear,.038);
  c.closePath();
  c.fillStyle=form.tips;c.fill();
  if(swift)return;
  c.save();
  c.clip();
  c.fillStyle=side>0?form.back:form.ink;
  c.beginPath();
  c.moveTo(front+.05,-.055);
  c.lineTo(wx+.14,wy);
  c.lineTo(wx+.29*dx+.11,wy+.29*dy);
  c.quadraticCurveTo(bx+.02,by+.21*dy,bx-.046,by);
  c.lineTo(rear-.04,.042);
  c.closePath();c.fill();
  if(kind==='pigeon'&&side>0){
    c.fillStyle=form.ink;
    for(const k of [.66,.92]){
      c.beginPath();
      c.moveTo(bx-.11,by*k);c.lineTo(bx-.1,by*(k+.12));
      c.lineTo(x+.015,y*(k+.19));c.lineTo(x,y*(k+.1));
      c.fill();
    }
  }
  c.restore();
}

function tail(c,p){
  const {kind,yaw,bank,hover,phase,flap,gust}=p;
  const bat=kind==='pipistrelle',swift=kind==='martinet',falcon=kind==='crecerelle';
  const fan=(falcon?.118+.122*hover:swift?.044+.096*abs(bank):bat?.155:.106+.03*abs(bank));
  const x=-(falcon?.66:.59)*cos(yaw),base=-.13*cos(yaw);
  const y=.042+.021*flap*sin(phase*2*PI-.81)+.13*hover+.03*gust;
  // Quand l'éventail passe sur la tranche, ses deux bords échangent
  // leur ordre à l'écran. Conserver l'épaisseur des plumes à cet instant.
  const roll=sin(bank)+.29+.53*hover,spread=Math.hypot(roll,.08);
  const dx=fan*sin(yaw)*(.96-.63*hover)*roll/spread,dy=fan*spread;
  c.beginPath();c.moveTo(base,-.048);
  c.lineTo(x-dx,y-dy-.023);
  if(swift||bat){
    c.lineTo(x+(bat?-.08:.145),y);
    c.lineTo(x+dx,y+dy+.023);
  }else c.quadraticCurveTo(x-.047-.112*hover,y,x+dx,y+dy+.023);
  c.lineTo(base,.062);c.closePath();
  c.fillStyle=forms[kind].tips;c.fill();
  if(falcon){
    c.save();c.clip();c.beginPath();c.moveTo(base,-.05);
    c.lineTo(x-dx+.063,y-dy-.026);c.quadraticCurveTo(x+.051-.118*hover,y,x+dx+.077,y+dy+.023);
    c.lineTo(base,.07);c.closePath();c.fillStyle='#79695e';c.fill();c.restore();
  }
}

function body(c,p){
  const {kind,yaw,hover}=p,form=forms[kind];
  const bat=kind==='pipistrelle',swift=kind==='martinet',falcon=kind==='crecerelle';
  const length=cos(yaw),height=swift?.078:bat?.149:.114;
  const x=(falcon?.244:.29)*length,y=-.057+.122*hover;
  c.fillStyle=form.ink;
  c.beginPath();
  c.ellipse(-.023*length,0,.139+.179*abs(length),height,-.046,0,2*PI);c.fill();
  c.beginPath();
  c.ellipse(x,y,swift?.084:bat?.15:.102,swift?.067:.093,0,0,2*PI);c.fill();
  c.beginPath();
  if(bat){
    c.moveTo(x-.08,y);c.lineTo(x-.102,y-.17);c.lineTo(x+.017,y-.068);
    c.lineTo(x+.077,y-.14);c.lineTo(x+.086,y);
  }else{
    c.moveTo(x-.11,y+.08);
    c.quadraticCurveTo(x+.065*length,y+.093,x+.09*length,y+.014);
    c.lineTo(x+(swift?.107:.157)*length,y+.012+.096*hover);
    c.lineTo(x+.076*length,y-.046);c.lineTo(x-.087*length,y-.059);
  }
  c.closePath();c.fill();
}

function silhouette(c,p,x,y,size){
  const {phase,sign,pitch,flap,hover}=p;
  const bob=.024*sin(2*PI*phase-.42)*flap;
  c.save();
  c.translate(x,y);
  c.scale(size*sign,size);
  c.rotate(pitch);
  // En vol sur place, les épaules travaillent sous la tête presque fixe.
  c.translate(0,bob*(1-.93*hover));
  c.save();
  c.translate(0,bob*hover);
  wing(c,p,-1);
  c.restore();
  tail(c,p);
  body(c,p);
  c.translate(0,bob*hover);
  wing(c,p,1);
  c.restore();
}

// La brume voile l'animal entier. Assembler le plumage à pleine opacité
// pour que le croisement des ailes ne fonce pas le corps à chaque battement.
export const profileRadius=2;
let layer;
export function drawProfile(c,p,x,y,size){
  const m=c.getTransform();
  const scale=Math.max(Math.hypot(m.a,m.c),Math.hypot(m.b,m.d));
  const r=Math.ceil(profileRadius*size*scale)+2,n=2*r;
  // Garder la grille des pixels de la scène, même à un zoom fractionnaire.
  const left=Math.floor(m.a*x+m.c*y+m.e)-r,top=Math.floor(m.b*x+m.d*y+m.f)-r;
  if(!layer){
    const sheet=typeof document==='undefined'?new OffscreenCanvas(n,n):document.createElement('canvas');
    layer=sheet.getContext('2d');
  }
  const sheet=layer.canvas;
  if(sheet.width<n||sheet.height<n)sheet.width=sheet.height=64*Math.ceil(n/64);
  layer.resetTransform();
  layer.clearRect(0,0,n,n);
  layer.setTransform(m.a,m.b,m.c,m.d,m.e-left,m.f-top);
  silhouette(layer,p,x,y,size);
  c.save();
  c.resetTransform();
  c.globalAlpha*=p.alpha*(p.kind==='martinet'?.88:p.kind==='pipistrelle'?.93:.79);
  c.drawImage(sheet,0,0,n,n,left,top,n,n);
  c.restore();
}
