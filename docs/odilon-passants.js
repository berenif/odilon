// Les dimensions du corps, des vêtements et de la foulée sont en mètres.
// Les silhouettes restent les mêmes au fil des changements de lumière.
const coats=[0x353b47,0x444441,0x242932,0x75554b,0x555f59,0x2d3036,0x393d43,
  0xb69b77,0x6e343d,0x36505a,0x312f30,0x857a71,0x574d42,0x9c7041,0xc0b5a2];
const trousers=[0x272730,0x3c4656,0x343338,0x544e49,0x323d48,0x28272a];
const hair=[0x382824,0x252327,0x534137,0x322d29,0x95877b,0x836245];
const skin=[0xb17a59,0xc29678,0x784c38,0xd3a687,0xa37056,0x594133];
const silk=[0x232934,0x3c4148,0x2e3336,0x80343f,0x344964,0x716757];
const people=new Map();
function person(id){
  if(people.has(id))return people.get(id);
  let seed=2166136261;
  for(const ch of String(id))seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const p={coat:pick(coats),pants:pick(trousers),hair:pick(hair),skin:pick(skin),
    canopy:pick(silk),bag:rand(),rain:.14+1.23*rand(),longHair:rand()<.26,
    gait:1.26+.32*rand(),offset:rand(),arm:.15+.137*rand(),lean:.028+.093*rand(),
    width:.143+.047*rand(),hem:.59+.341*rand(),shoe:rand()<.14?0x998e7e:0x282428,
    tilt:rand(),hat:rand()<.16,scarf:rand()<.21,slacks:.105+.035*rand()};
  if(people.size>=128)people.clear();
  people.set(id,p);
  return p;
}

const tau=2*Math.PI;
const ease=u=>u<=0?0:u>=1?1:u*u*(3-2*u);

// Origine au sol, au milieu des deux appuis. Vue en plongée de 19°,
// la rue se rapproche de la fenêtre d'environ 25° en allant à droite.
export function passant(c,id,t,step,height,dir,light){
  const p=person(id),{night,soleil,day,blue,rain,wet,lamp=0}=light;
  const umbrella=rain>p.rain;
  const level=(.87*day+.71*soleil+.53*blue+.236*night)*(1-.19*wet);
  const gold=.15*soleil+.44*lamp,sky=.08*blue+.09*night;
  function ink(rgb,q=1,top=0){
    const lum=level*q,lit=gold*(.38*q+top);
    const r=(rgb>>16)*(lum+lit)+top*(level*26+lit*32);
    const g=(rgb>>8&255)*(lum+.69*lit+.35*sky)+top*(level*28+lit*21);
    const b=(rgb&255)*(lum+.4*lit+sky)+top*(level*31+lit*12);
    return 'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
  }
  const phase=step/p.gait+p.offset,cycle=tau*phase;
  const swing=Math.cos(cycle),sway=.024*Math.sin(cycle);
  const hip=.887-.026*Math.cos(2*cycle-.24);
  const lean=p.lean+.009*Math.sin(1.37*t+p.offset*tau)+.022*rain;
  const hem=hip+p.hem-.89,shoulder=hip+.52;
  const scale=height/1.63;
  c.save();
  c.scale(dir*scale,scale);
  c.lineCap=c.lineJoin='round';
  // Chaque point est repéré le long de la rue, en travers, puis en hauteur.
  const lateral=light.traverse||0;
  const cos=lateral?.423:.906,sin=lateral?-.906:.423;
  const X=(x,l)=>cos*x-dir*sin*l;
  const Y=(x,l,z)=>.326*(sin*dir*x+cos*l)-.946*z;
  function line(color,width,x,y,u,v){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function oval(color,x,y,w,h,angle=0){
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);
    c.fillStyle=color;c.fill();
  }
  const shoe=ink(p.shoe,.82),face=ink(p.skin,.94,.13);
  function leg(side){
    const phase0=phase+(side<0?.5:0),u=phase0-Math.floor(phase0);
    // Au sol l'abscisse du pied recule exactement de la distance
    // parcourue par le corps. Le talon se lève avant le départ de la pointe.
    const roll=.29*(1-ease(u/.087)+ease((u-.9)/.1))-
      .95*ease((u-.425)/.213)*(1-ease((u-.666)/.216));
    const pivot=roll>0?-.055:.163,cos=Math.cos(roll),sin=Math.sin(roll);
    const x=p.gait*(.224-u+ease((u-.593)/.407))+pivot*(1-cos);
    const z=.036-pivot*sin+.073*ease((u-.593)/.141)*(1-ease((u-.734)/.266));
    const l=.083*side;
    const ax=X(x,l),ay=Y(x,l,z+.041);
    const dx=x-.013*side*swing,dz=hip-z-.077;
    const d2=dx*dx+dz*dz;
    const bend=Math.sqrt(Math.max(.001,.435*.435/d2-.25));
    const k=x-.5*dx+dz*bend,h=hip-.5*dz+dx*bend;
    const kx=X(k,l),ky=Y(k,l,h),cloth=ink(p.pants,side>0?1.06:.68,.035);
    line(ink(p.pants,side>0?.97:.66),p.slacks+.042,X(x-dx,l+sway),Y(x-dx,l+sway,hip),kx,ky);
    line(cloth,p.slacks,kx,ky,ax,ay);
    line(shoe,.083,X(x-.042*cos,l),Y(x-.042*cos,l,z-.042*sin),
      X(x+.15*cos,l),Y(x+.15*cos,l,z+.15*sin));
  }
  function arm(side){
    const near=side>0,carrying=near&&p.bag<.19,raised=near&&umbrella;
    const l=side*(p.width+.041)+sway;
    const drive=-p.arm*side*swing*(carrying?.36:1);
    const sx=lean-.042*side*swing;
    const elbow=lean+(raised?.081:.51*drive-.043);
    const wrist=lean+(raised?.194:.086+drive);
    const low=shoulder-(raised?.35:.593-.58*drive*drive);
    const ex=X(elbow,l),ey=Y(elbow,l,shoulder-.321);
    const wx=X(wrist,l),wy=Y(wrist,l,low);
    const sleeve=ink(p.coat,near?1.16:.71,near?.15:0);
    line(sleeve,.126,X(sx,l),Y(sx,l,shoulder),ex,ey);
    line(sleeve,.099,ex,ey,wx,wy);
    if(carrying&&!raised){
      line(ink(0x665442,.73),.023,wx,wy,wx-.028,wy+.147);
      c.fillStyle=ink(0x9c7951,.85,.11);
      c.fillRect(wx-.143-.04*swing,wy+.117,.253,.251);
    }
    oval(face,wx,wy+.02,.042,.058);
    if(raised)line(ink(0x544e49),.021,wx,wy+.056,wx+.04,wy-.831);
  }
  leg(-1);leg(1);
  arm(-1);
  const sx=X(lean,sway),sy=Y(lean,sway,shoulder);
  const x=X(-.02-.017*swing,sway),y=Y(0,sway,hem);
  const w=p.width;
  if(p.bag>.83)oval(ink(0x373231,.85,.13),sx-.168,sy+.205,.125,.246,.13);
  // Un pan un peu évasé à l'ourlet, et le revers vu de dessus.
  c.fillStyle=ink(p.coat,.94,.074);
  c.beginPath();c.moveTo(x-w*1.17,y);
  c.bezierCurveTo(x-w,y-.27,sx-w*1.17,sy+.087,sx-w*.8,sy-.026);
  c.quadraticCurveTo(sx,sy-.14,sx+w*.88,sy-.026);
  c.bezierCurveTo(sx+w*1.31,sy+.128,x+w,y-.242,x+w*1.19,y-.032);
  c.quadraticCurveTo(x,y+.046,x-w*1.17,y);c.fill();
  c.beginPath();c.moveTo(x-w*1.17,y);
  c.bezierCurveTo(x-w,y-.27,sx-w*1.17,sy+.087,sx-w*.8,sy-.026);
  c.quadraticCurveTo(sx+.014,sy+.145,x-.036,y-.019);
  c.closePath();c.fillStyle=ink(p.coat,.76);c.fill();
  oval(ink(p.coat,1.04,.39),sx,sy-.006,w,.072,-.23*dir);
  arm(1);
  const forward=lean+.033+.042*p.tilt;
  const hx=X(forward,sway),hy=Y(forward,sway,hip+.716-.034*p.tilt);
  if(p.scarf)oval(ink(p.canopy,1.28,.34),sx+.028,sy-.038,w*.83,.066,.24);
  oval(face,hx+.024,hy+.019,.093,.122,-.07-.25*p.tilt);
  const cap=ink(p.hat?p.pants:p.hair,.96,.23);
  if(p.longHair)oval(cap,hx-.047,hy+.048,.083,.15,.29);
  oval(cap,hx-(dir>0?.026:.005),hy-.027,.104,dir>0?.093:.113,.13);
  if(p.hat)oval(ink(p.pants,1.16,.5),hx,hy-.088,.12,.064,.13);
  if(umbrella){
    const radius=.49+.097*p.offset;
    const x=X(lean+.234,w+.041+sway),y=Y(lean+.234,w+.041+sway,hip+.931);
    c.translate(x,y);
    c.rotate(.071+.029*Math.sin(.84*t+p.offset*tau));
    oval(ink(p.canopy,.66),0,0,radius,.15);
    c.beginPath();c.moveTo(-radius,0);
    c.bezierCurveTo(-.41,-.296,.36,-.357,radius,0);
    c.quadraticCurveTo(0,.224,-radius,0);
    c.fillStyle=ink(p.canopy,1.15,.42);c.fill();
    c.beginPath();c.moveTo(-radius,0);
    c.quadraticCurveTo(-.29,-.24,-.011,-.244);
    c.quadraticCurveTo(-.193,-.117,-.177,.074);
    c.closePath();c.fillStyle=ink(p.canopy,1.19,.71);c.fill();
  }
  c.restore();
}
