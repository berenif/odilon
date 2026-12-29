import {auto} from './odilon-autos.js';
import {passant} from './odilon-passants.js';
import {hash} from './odilon-paris.js';
import {clamp,smooth} from './odilon-stage.js';

// Repère du décor de blender/boulevard.py, en mètres. Même matrice pour
// les piétons, les roues et les ombres. +y est le côté des commerces.
const s=8.9,az=25*Math.PI/180,el=19*Math.PI/180;
const cos=Math.cos(az),sin=Math.sin(az),height=Math.sin(el);
const centre=-1.33;
export const vue=(x,y,z=0)=>[996+s*(cos*x+sin*y),857+s*(height*(sin*x-cos*y)-Math.cos(el)*z)];
const period=41;
const near=[-11.2,14.4,38.7,59],far=[-21.5,3.6,23.6,49.5];
function lampAt(x,y){
  let light=0;
  for(const a of y>0?far:near)light+=1/(1+.092*(x-a)**2);
  return clamp(light+.27*(y>0?1:.4)*(1-smooth(5,12,Math.abs(x-.4))));
}
// Trajectoire de la première voiture qui cède le passage. Intégrer la
// décélération et le départ au lieu de changer la vitesse instantanément.
function yieldToWalkers(t,v,start,end){
  const slow=2.76,accel=3.1;
  if(t<start-slow)return v*(t-start+slow*.5);
  if(t<start)return -v*(start-t)**2/(2*slow);
  if(t<end)return 0;
  if(t<end+accel)return v*(t-end)**2/(2*accel);
  return v*(t-end-accel*.5);
}
export function circulation(t){
  const cars=[],walkers=[];
  const now=Math.floor(t/period);
  for(const dir of [-1,1]){
    for(let n=now-1;n<=now+1;n++){
      const local=t-period*n;
      const id=n*103+(dir===1?52:1);
      const speed=(dir===1?5.84:6.11)+.34*hash(43+id);
      const add=(i,d,brake=0)=>{
        const x=centre+d*dir;
        if(x< -47||x>85)return;
        cars.push({id:id+i,x,y:-dir*(1.71+.19*hash(id+i+102)),dir,brake});
      };
      // Les instants sont ceux du passage au milieu des bandes blanches.
      const beats=dir===1?[1.37,5.41,20.72,23.61,29.24,34.49,37.83]:
                          [1.56,21.98,26.01,30.23,32.74,38.02];
      beats.forEach((v,i)=>{
        const dt=local-v-(hash(17*i+id)-.5)*.81;
        add(i,dt*speed+.59*Math.sin(.47*dt+.8*i));
      });
      const stop=8.16+.37*hash(id+8),leave=15.71+.55*hash(id);
      const d=yieldToWalkers(local,speed,stop,leave);
      add(16,d-5.67-.63*hash(id+3),smooth(stop-2.95,stop-2.54,local)*(1-smooth(leave-.36,leave,local)));
    }
    // Chacun garde une allure continue. Les deux sens se partagent
    // le trottoir, avec quelques personnes qui marchent côte à côte.
    for(const side of [-1,1]){
      const key=184+7*dir+41*side;
      const v=1.13+.28*hash(key);
      const gap=side===1?24.7:32.7;
      const k0=Math.floor((t*v)/gap);
      for(let k=k0-4;k<=k0+4;k++){
        const id=key*500+k;
        const x=dir*(t*v-(k+.14+.52*hash(id))*gap)+10+(dir<0&&side<0?-5:0);
        if(x< -37||x>77)continue;
        const y=side===1?(dir===1?4.7:5.54):-5.1-(dir===1?1.27:.03);
        const step=v*t;
        walkers.push({x,y:y+.113*Math.sin(.61*step+id),dir,id,step});
        if(hash(id+331)>.75)walkers.push({x:x-.77*dir,y:y+.51*side,dir,id:id+914,step});
      }
    }
  }
  // Il faut environ six secondes pour traverser les deux voies. Les marcheurs
  // s'engagent depuis le trottoir, attendent, puis tournent au coin du café.
  const sec=t-now*period;
  for(let i=0;i<1+Number(hash(now+3210)>.29);i++){
    const dir=now%2===0?1:-1;
    const start=8.78+i*.46;
    const y0=-dir*5.15;
    const speed=1.49+.12*hash(now+33*i);
    const x=centre+.3-i*.83;
    const approach=Math.min(sec-7.64,0)*speed;
    const dist=clamp(speed*(sec-start),0,10.3);
    const beyond=Math.max(0,(sec-start)*speed-10.3);
    const h=approach+beyond;
    const alpha=smooth(0,1.9,sec)*(1-smooth(38,41,sec));
    if(alpha>0)walkers.push({x:x+dir*h,y:y0+dir*dist,id:1661+11*now+i,dir,
      step:approach+dist+beyond,across:dist>0&&dist<10.3,alpha});
  }
  return {cars,walkers};
}

function surface(w,h){
  const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d');
}
function penumbra(c,x,y,rx,ry,color,strength){
  c.save();
  c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.globalAlpha*=strength;c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}
export function boulevard(art){
  const decor=surface(1360,440);
  // Calcul au double pour conserver deux feux distincts sur les petites voitures.
  const b=surface(1920,320),layer=surface(960,160);
  const dome=new Path2D('M1356 916 Q1372 861 1417 822 L1426 818 L1425 808 L1420 807 L1420 798 L1429 796 L1431 788 L1441 785 L1441 776 L1438 773 L1443 757 Q1495 718 1547 757 L1553 773 L1549 776 L1550 785 L1562 789 L1564 797 L1572 797 L1572 808 L1567 808 L1567 818 Q1591 828 1615 861 L1615 916 Z');
  let stamp;
  function paint(light){
    if(stamp===light.key)return;
    stamp=light.key;
    const {night,blue,soleil,rain,wet}=light;
    decor.clearRect(0,0,1360,440);
    const amount=clamp(night+.68*blue+.23*soleil);
    decor.globalAlpha=1-amount;
    decor.drawImage(art.ruejour,0,0);
    decor.globalCompositeOperation='lighter';
    decor.globalAlpha=amount;
    decor.drawImage(art.lanternes,0,0);decor.globalAlpha=1;
    decor.globalCompositeOperation='source-over';
    decor.save();
    decor.globalCompositeOperation='source-atop';
    function veil(col,p){
      if(p<.001)return;
      decor.fillStyle=col;decor.globalAlpha=p;decor.fillRect(0,0,1360,440);
    }
    veil('#c3c6c5',light.day*.105);
    veil('#c79667',soleil*.176);
    veil('#546f91',blue*.132);
    veil('#212e3f',wet*.161);
    veil('#93a3b6',rain*.121*(1-night));
    decor.restore();
    // Le couronnement en ardoise du cliché de jour passe devant les
    // dernières travées. Son profil ferme le bord droit de la percée.
    decor.save();
    decor.translate(-260,-500);
    decor.clip(dome);
    decor.drawImage(art.jour,1356,728,261,188,1356,728,261,188);
    decor.fillStyle='#0c1120';decor.globalAlpha=.78*night+.463*blue+.18*wet+.16*soleil;
    decor.fillRect(1356,728,261,188);
    decor.restore();
  }
  function walker(p,t,l){
    const [x,y]=vue(p.x,p.y,.13*smooth(3.55,3.93,Math.abs(p.y)));
    const lamp=lampAt(p.x,p.y)*(l.night+.65*l.blue);
    b.save();b.globalAlpha=p.alpha??1;
    penumbra(b,x+.73,y,5.5,1.42,'#171518',.74);
    penumbra(b,x-3.1,y-.33,7.44,1.25,'#222327',l.sunlit*.53);
    b.translate(x,y);
    passant(b,p.id,t,p.step,s*(1.54+.213*hash(p.id+88)),p.dir,{...l,lamp,traverse:p.across});
    b.restore();
  }
  function mask(img){
    b.save();b.globalCompositeOperation='destination-out';
    b.drawImage(img,660,750);b.restore();
  }
  return (ctx,f,l,time,reduced)=>{
    const t=reduced?0:time;
    const {cars,walkers}=circulation(t);
    const h=Math.min(904,(f.seam-f.y0)/f.unit);
    const sy=(f.seam-f.y0+.5)/h;
    ctx.save();ctx.translate(f.x0,f.y0);ctx.scale(f.unit,sy);
    ctx.beginPath();ctx.rect(260,500,1360,h-500);ctx.clip();
    paint(l);
    ctx.drawImage(decor.canvas,260,500);
    b.setTransform(2,0,0,2,-1320,-1500);
    b.clearRect(660,750,960,160);
    for(const p of walkers)if(p.y>4.05)walker(p,t,l);
    mask(art.lointain);
    for(const a of cars){
      b.save();b.translate(...vue(a.x,a.y));
      auto(b,a.id,s,a.dir,{...l,lamp:lampAt(a.x,a.y)},a.brake);
      b.restore();
    }
    for(const p of walkers)if(p.y<=4.05)walker(p,t,l);
    mask(art.proche);
    b.save();b.globalCompositeOperation='destination-out';b.fill(dome);b.restore();
    layer.clearRect(0,0,960,160);
    layer.drawImage(b.canvas,0,0,960,160);
    layer.globalCompositeOperation='source-atop';
    layer.fillStyle='#a5afc0';
    layer.globalAlpha=.019+.274*l.day+.156*l.soleil+.04*l.rain;
    layer.fillRect(0,0,960,160);
    layer.globalCompositeOperation='source-over';layer.globalAlpha=1;
    if('filter' in ctx)ctx.filter='blur('+Math.min(1.34,.51*ctx.getTransform().a)+'px)';
    ctx.drawImage(layer.canvas,660,750);
    ctx.restore();
  };
}
