// Le travailleur extrait une bande de 40 m de la même expérience que le
// rapport. La lecture ne calcule aucun trajet et ne consulte pas le carnet.
import {sampleStreet} from './lab/index.js';
import {PARIS} from './profile.js';
import {lieux} from '../../docs/odilon-adresses.js';
import {section,bandes,signals} from '../../docs/odilon-voie.js';
import {lengths,parked} from '../../docs/odilon-trafic.js';

const round=x=>Math.round(x*1000)/1000+0; // JSON représente aussi -0 par 0.
const tau=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const mix=(a,b,t)=>a+(b-a)*t;

export function makeReplay({profile,seed,at,durationS,since}){
  const frames=[],gate=profile?.gateM??PARIS.gateM;
  const sample=sampleStreet({profile,seed,at,durationS,since,onFrame({time,actors}){
    // Marge hors champ pour les véhicules rapides entre deux échantillons.
    const near=actors.filter(a=>Math.abs(a.v-gate)<29);
    frames.push({t:time-at,actors:near.map(a=>[
      a.id,a.type,round(a.v),round(a.u),round(a.angle),round(a.distance),
      a.type==='walk'?a.side:0,a.type==='walk'?round(a.alpha):1
    ])});
  }});
  return {...sample,frames};
}

// Position longitudinale en mètres. On garde une largeur constante à
// l'écran pour la chaussée et chacun des trottoirs, même au carrefour.
function geometry(w,h,gate){
  const m=w/40;
  const x=v=>w/2+(v-gate)*m;
  function y(v,u){
    const {east,west}=section(v);
    if(u>=east)return h*(.36-(u-east)*.081);
    if(u<=west)return h*(.738+(west-u)*.081);
    return h*(.36+.378*(east-u)/(east-west));
  }
  return {x,y,m,w,h,gate};
}

const ink='#1c4239',brick='#ad4027',cream='#fff9e9',ochre='#e4a344';
const shortNames={pain:'Le four',porche:'Le porche',cour:'La cour',
  bureau:'Le bureau',galerie:'La galerie',table:'La table'};
function rect(c,x,y,w,h,color,r=0){
  c.fillStyle=color;
  if(!r)c.fillRect(x,y,w,h);
  else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
}
function dot(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function car(c,type,id,m,still=false){
  const len=lengths[type]*m;
  if(['bike','kick','scooter'].includes(type)){
    const r=type==='scooter'?.28:.19;
    rect(c,-len/2,-.09*m,len,.18*m,'#263934',.08*m);
    rect(c,len*.16,-.37*m,.13*m,.74*m,ink,.05*m);
    rect(c,-len*.32,-m*r,len*.62,m*r*2,ink,.19*m);
    dot(c,0,0,m*.245,ochre);
    return;
  }
  const a=len/2,b=(type==='van'?.94:.8)*m;
  const paint=still?'#a6a99b':['#899d94','#d6bd8b','#b87558','#d7d1bc','#52766f'][id%5];
  const glass=still?'#818d83':'#364c49';
  rect(c,-a+.1*m,-b+.1*m,len,b*2,'#192d2c37',m*.32);
  rect(c,-a,-b,len,b*2,paint,m*.32);
  rect(c,-a*.66,-b*.87,a*1.26,b*1.74,glass,m*.21);
  rect(c,-a*(type==='van'?.88:.51),-b*.79,a*(type==='van'?1.26:.79),b*1.58,paint,m*.16);
  for(const s of [-1,1]){
    rect(c,a-.26*m,s*b*.61-.11*m,.22*m,.22*m,cream,.07*m);
    if(!still)rect(c,-a+.02*m,s*b*.61-.11*m,.16*m,.22*m,brick,.07*m);
  }
}

function pedestrian(c,m,id,side,distance){
  const size=Math.max(m,12),stride=.23*Math.sin(distance*4.5);
  c.scale(size,size);
  const coat=side===-1?[ink,'#1e6158','#a85a37','#2a4953'][id%4]:'#666e65';
  // Les deux pieds suivent la distance parcourue, y compris à l'arrêt.
  dot(c,.07,.07,.34,'#343c3733');
  for(const s of [-1,1])rect(c,s*stride-.09,s*.125-.065,.245,.13,'#27332e',.05);
  rect(c,-.2,-.325,.38,.65,coat,.17);
  dot(c,.018,0,.175,side===-1?ochre:'#d3c7b2');
  c.fillStyle=coat;c.beginPath();c.moveTo(.54,0);c.lineTo(.31,-.125);c.lineTo(.31,.125);c.fill();
}

function pavement(c,g){
  const {w,h,m,x,gate}=g;
  rect(c,0,0,w,h,'#eee8d8');
  for(let n=Math.floor(gate-21);n<=gate+21;n++){
    rect(c,x(n),0,.65,h,'#ded9ca');
  }
  for(const ratio of [.247,.298,.797,.846])rect(c,0,h*ratio,w,.65,'#ded9ca');
  const road='#bec2b7';
  rect(c,0,h*.36,w,h*.378,road);
  for(const ratio of [.36,.738]){
    rect(c,0,h*ratio-2,w,4,'#a7ab9f');
    rect(c,0,h*ratio-1,w,2,'#fbf7e9');
  }
  for(const {side} of signals){
    rect(c,x(side-3),0,m*6,h,road);
  }
  for(const pos of bandes){
    for(let i=0;i<7;i++)rect(c,x(pos-1.49),h*(.383+i*.049),2.98*m,h*.024,'#eee9d9');
  }
  // Bandeau des devantures avec une porte à sa véritable abscisse.
  rect(c,0,0,w,h*.14,'#dbcdb2');
  rect(c,0,h*.14,w,h*.019,'#493f2a28');
  for(let n=Math.floor((gate-24)/4);n<(gate+22)/4;n++){
    const a=x(n*4);
    rect(c,a,0,1,h*.14,'#b9af99');
    rect(c,a+m*.6,h*.11,2.8*m,h*.03,'#a9a592');
  }
  const labelSize=clamp(w/57,10,14);
  c.font='600 '+labelSize+'px system-ui, sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  for(const [key,shop] of Object.entries(lieux)){
    const pos=x(shop.v);
    if(pos<0||pos>w)continue;
    const paint=key==='pain'?brick:ink;
    const name=w<390&&key!=='pain'||w<300?shortNames[key]:shop.nom;
    const width=c.measureText(name).width+14;
    const cx=clamp(pos,width/2+2,w-width/2-2);
    rect(c,cx-width/2,0,width,h*.14,paint);
    c.fillStyle=cream;c.fillText(name,cx,h*.068);
    const awning=key==='pain'?4.4:2.6;
    rect(c,pos-m*awning/2,h*.14,m*awning,h*.035,paint);
    if(key==='pain'){
      for(let n=1;n<10;n+=2)rect(c,pos+m*awning*(n/11-.5),h*.14,m*awning/11,h*.035,cream);
    }
    rect(c,pos-.57*m,h*.175,1.14*m,h*.014,'#756859');
  }
  for(const a of parked){
    if(Math.abs(a.v-gate)>24)continue;
    c.save();c.translate(x(a.v),g.y(a.v,a.u));car(c,a.type,a.id,m,true);c.restore();
  }
}

function gateLine(c,{w,h},active){
  const x=w/2,y=h*.175,end=h*.36;
  rect(c,x-4,y,8,end-y,active?'#e59b5266':'#b5432022');
  c.save();
  c.strokeStyle=brick;c.lineWidth=active?3:2;c.setLineDash([4,3]);
  c.beginPath();c.moveTo(x,y);c.lineTo(x,end);c.stroke();
  c.restore();
  dot(c,x,y,3,brick);dot(c,x,end,3,brick);
}

function draw(c,g,replay,t){
  const {w,h,x,y,m}=g;
  const {frames,passages}=replay;
  // Les deux derniers instants peuvent être espacés de moins de 0,5 s.
  const i=Math.min(frames.length-2,Math.floor(t*2)),a=frames[i],b=frames[i+1];
  const k=b.t>a.t?clamp((t-a.t)/(b.t-a.t),0,1):1;
  const near=new Map(b.actors.map(p=>[p[0],p]));
  const crossed=passages.filter(p=>p.at<=t+replay.at);
  const recent=crossed.at(-1),active=recent&&t+replay.at-recent.at<.85;
  pavement(c,g);
  gateLine(c,g,active);
  function actor(p,q,alpha){
    const [id,type,v,u,angle,distance,side]=p;
    const X=mix(v,q[2],k),Y=mix(u,q[3],k);
    if(Math.abs(X-g.gate)>24)return;
    const delta=q[4]-angle;
    c.save();
    c.translate(x(X),y(X,Y));
    c.rotate(-angle-k*Math.atan2(Math.sin(delta),Math.cos(delta)));
    c.globalAlpha=clamp(alpha*mix(p[7],q[7],k),0,1);
    if(type==='walk'){
      if(active&&id===recent.id){
        dot(c,0,0,Math.max(7,.56*m),brick);
        dot(c,0,0,Math.max(6,.48*m),cream);
      }
      pedestrian(c,m,id,side,mix(distance,q[5],k));
    }else car(c,type,id,m);
    c.restore();
  }
  for(const p of a.actors){
    const q=near.get(p[0]);
    actor(p,q??p,q?1:1-k);
    near.delete(p[0]);
  }
  for(const p of near.values())actor(p,p,k);
  const fh=Math.max(18,h*.095),baseline=h-fh*.5;
  rect(c,0,h-fh,w,fh,ink);
  c.fillStyle=cream;c.font='500 '+clamp(w/56,10,13)+'px system-ui, sans-serif';
  c.textAlign='left';c.fillText('Rue Laffitte',10,baseline);
  c.fillStyle='#ffcf91';c.textAlign='center';c.fillText('Gate '+g.gate+' m',w/2,baseline);
  c.fillStyle=cream;c.textAlign='right';
  c.fillText(crossed.length+(crossed.length===1?' passage':' passages'),w-10,baseline);
}

export function playback(canvas){
  const c=canvas.getContext('2d');
  let replay,time=0;
  function seek(seconds){
    if(!replay||!Number.isFinite(seconds))return;
    time=clamp(seconds,0,replay.durationS);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=clamp(globalThis.devicePixelRatio||1,1,3);
    if(canvas.width!==Math.round(w*ratio))canvas.width=Math.round(w*ratio);
    if(canvas.height!==Math.round(h*ratio))canvas.height=Math.round(h*ratio);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    draw(c,geometry(w,h,replay.profile.gateM),replay,time);
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>seek(time)):null;
  return {
    load(data){replay=data;observer?.observe(canvas);seek(0)},
    seek,
    stop(){observer?.disconnect();replay=null}
  };
}
