// Trois profondeurs autour de la fenêtre. Un même vent entraîne les tiges,
// le limbe des feuilles, puis, avec retard, le tissu de la chambre.
import {clamp,mix,smooth} from './odilon-stage.js';
import {gustAt,hash} from './odilon-vent.js';
import {closeImages,parallel,transfer} from './odilon-fil.js';

const {sin,cos,PI}=Math;
const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
function surface(w,h){
  if(typeof document==='undefined')return new OffscreenCanvas(w,h);
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}

// Chaque rameau est une poutre effilée dont le talon reste immobile.
// Les pousses secondaires dépendent de la tangente de la tige principale.
const twigs=[
  [-25,144,72,93,13,-.37,3.8,7],
  [-17,33,119,50,-26,-.53,3.4,8],
  [-16,348,73,-46,7,-.21,3.6,6],
  [-17,81,161,-111,-17,.28,5,10],
  [-21,132,173,-137,28,-.45,3.8,9],
  [-11,139,92,5,9,-.42,3.1,6],
  [-18,211,89,-10,11,-.39,3,7],
  [-12,344,98,-167,1,-.38,4,8],
  [-12,356,83,-38,-9,.45,3,7],
  [-23,380,58,-33,-2,-.48,2.1,4],
  [-16,244,134,21,9,.16,4.4,9],
  [-21,87,221,5,-12,.42,6.1,13],
  [-17,18,137,-46,-6,.43,3.6,8]
];
function shoot([x0,y0,dx,dy,bow,z,r,count],j){
  const blades=[];
  const base=Math.atan2(dy,dx);
  for(let i=0;i<count;i++){
    const seed=271+j*143+i*8;
    const rise=(i+.45+.27*hash(seed))/count;
    const side=i%2===0?1:-1;
    const angle=base+(i===count-1?-.43+hash(seed+8)*.62:side*(.35+.87*hash(seed+1)));
    const length=34+hash(seed+2)*36;
    blades.push({a:rise,angle,seed,length,side,width:(.083+.066*hash(seed+3))*length,
      tilt:2.9*hash(seed+4)-1.48,pitch:1.55*hash(seed+5)-.81,
      arc:(hash(seed+6)-.5)*.49,phase:hash(seed+7)*6.28});
  }
  return {x0,y0,dx,dy,bow,z,r,blades};
}
const stems=twigs.map(shoot);

// Les deux faces d’une feuille se rejoignent sur une nervure courbe.
// L'orientation hors du plan règle la projection et le reflet argenté.
function blade(g,base,b,wind,t,light,back,k){
  const {phase:p,width:w,side,length,arc,seed}=b;
  const flutter=sin((6.1+hash(seed+21)*5.21)*t+p+sin(t*.72+p));
  const spin=wind*(.62+.51*flutter)+.081*sin(1.7*t+p);
  const a=b.angle+base.angle*.84+.265*wind*side+.056*flutter*(.4+Math.abs(wind));
  const tilt=b.tilt+spin,pitch=b.pitch+.27*wind;
  const lean=cos(pitch),s=sin(tilt),c=cos(tilt);
  const reach=length*lean;
  const breadth=w*(.22+.78*Math.abs(c)),bend=arc*length+.142*wind*length;
  const along=w*s*sin(pitch);
  const lightUp=clamp(.27+.67*(.27+c*.48-s*cos(a)*.64+.32*sin(a))+back*.17);
  const silver=smooth(.52,1,Math.abs(s)*.7+Math.max(0,cos(pitch-a+.4))*.45);
  const d=(.51+.43*hash(seed+20)+lightUp*.39)*k;
  const rv=(49+32*silver)*d+3,gv=(53+33*silver)*d+3,bv=(28+50*silver)*d+4;
  g.save();
  g.translate(base.x,base.y);g.rotate(a);
  g.lineWidth=1.12;g.strokeStyle=rgb(rv,gv,bv);
  g.beginPath();g.moveTo(-1,0);g.lineTo(7,0);g.stroke();
  const x=reach+5.5,y=bend;
  for(let h=-1;h<=1;h+=2){
    const value=(h<0?1.08:.81)+.13*s*side;
    const b0=h*breadth,v=h*along;
    const tx=5+reach*(.32+.18*hash(seed+55))+v;
    g.beginPath();g.moveTo(4.7,0);
    g.bezierCurveTo(8+reach*.09+v,b0*.87,tx,b0*1.68+bend*.16,x-.4,y);
    g.quadraticCurveTo(5+reach*.56,-.11*bend,4.7,0);
    const d=g.createLinearGradient(2,0,x,y);
    d.addColorStop(0,rgb(value*rv*.7,value*gv*.71,value*bv*.7));
    d.addColorStop(.54,rgb(value*rv,value*gv,value*bv));
    const rim=.94+.54*silver+.15*h*side;
    d.addColorStop(.76,rgb(value*rv*rim,value*gv*rim,value*bv*rim));
    d.addColorStop(1,rgb(value*rv*.87,value*gv*.84,value*bv*.79));
    g.fillStyle=d;g.fill();
    if(h===-1){
      g.strokeStyle=rgb(rv*1.41,gv*1.38,bv*1.5);g.lineWidth=.46;
      g.beginPath();g.moveTo(5,0);
      g.bezierCurveTo(8+reach*.09+v,b0*.85,tx,b0*1.63+bend*.16,x-.4,y);g.stroke();
    }
  }
  g.beginPath();g.moveTo(4,0);g.quadraticCurveTo(5+reach*.56,-.11*bend,x,y);
  g.strokeStyle=rgb(rv*1.2,gv*1.18,bv*1.19);g.lineWidth=.69;g.stroke();
  if(light.wet>.12&&hash(seed+80)<.39){
    const r=(.69+hash(seed+89)*1.44)*light.wet;
    g.translate(x,y);g.rotate(-a);
    g.lineWidth=.48;g.strokeStyle=rgb(33*k,35*k,42*k);
    g.beginPath();g.ellipse(.2,r*.81,r*.73,r,0,0,2*PI);g.stroke();
    g.fillStyle=rgb(188*k,200*k,220*k);
    g.beginPath();g.arc(.42*r,1.3*r,.41*r,0,2*PI);g.fill();
  }
  g.restore();
}
function foliage(g,t,l){
  const k=(.93*l.day+.82*l.soleil+.57*l.blue+.163*l.night)*(1-.32*l.shade-.24*l.rain);
  for(let j=0;j<stems.length;j++){
    const {x0,y0,dx,dy,bow,z,r,blades}=stems[j];
    const lag=.0015*y0+.16*j%1.13;
    const wind=gustAt(t-lag,l.wind,l.turbulence);
    const air=wind*.51+.33*gustAt(t-lag-.17,l.wind,l.turbulence)+.16*gustAt(t-lag-.42,l.wind,l.turbulence);
    const flex=(air+.079*sin(t*(1.9+j*.047)+j*3.1))*(1+.14*l.rain);
    const side=(j%3===0?1:-1);
    const xPull=flex*(Math.abs(dy)*.133+Math.abs(dx)*.042);
    const yPull=flex*(dx*.113*side+dy*.044)+4.8*wind;
    const point=u=>{
      const end=u*u*(1.5-.5*u);
      const depth=z+u*(wind*.51-.21);
      const persp=1+.075*depth;
      return {x:x0+(dx*u+xPull*end)*persp,
        y:y0+(dy*u+4*u*(1-u)*bow+yPull*end)*persp,
        angle:Math.atan2(dy+4*bow*(1-2*u)+yPull*1.5*u,dx+xPull*1.5*u)-Math.atan2(dy,dx)};
    };
    let a=point(0);
    g.lineCap='round';
    for(let i=1;i<=9;i++){
      const b=point(i/9);
      g.strokeStyle=rgb(68*k+4,53*k+3,36*k+4);g.lineWidth=r*(1.13-i*.095);
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      g.strokeStyle=rgb(104*k+4,91*k+4,66*k+5);g.lineWidth=.67;
      g.beginPath();g.moveTo(a.x,a.y-r*.2);g.lineTo(b.x,b.y-r*.19);g.stroke();a=b;
    }
    for(const b of blades){
      const force=.46*wind+.54*gustAt(t-lag-b.a*.37-.107*b.side,l.wind,l.turbulence);
      blade(g,point(b.a),b,force,t,l,z,k);
    }
  }
}

// Le lin est maintenu en haut. La pression de l’air traverse les plis
// à des vitesses différentes. La pente locale détermine la lumière reçue.
// Le grain du lin reste dans le repère du tissu. Conserver la partie
// indépendante du vent en double précision, sans arrondir les couleurs.
function weavePattern(w,h){
  const fiber=new Float64Array(w*h),fall=new Float64Array(h);
  for(let y=0;y<h;y++){
    fall[y]=1-.24*Math.pow(1-y/h,3);
    for(let x=0;x<w;x++)fiber[y*w+x]=.53*sin(1.43*y+(x*2.15+.4)*.36);
  }
  return {fiber,fall};
}
function cloth(image,t,light,pattern){
  const {width:w,height:h,data}=image;
  const {wind,night,soleil,day,blue,rain,shade}=light;
  const sun=(.97*day+.81*soleil+.54*blue+.321*night)*(1-.29*shade-.2*rain);
  const value=[sun*(1.04+.095*soleil),sun,sun*(.91-.052*soleil+.081*blue)];
  for(let y=0;y<h;y++){
    const v=y/h,cross=sin(y*14.19);
    const delay=.37+v*.83;
    const phase=t-delay;
    const wave=gustAt(phase,wind,light.turbulence)*.47+gustAt(phase-.47,wind,light.turbulence)*.35+
      gustAt(phase-.86,wind,light.turbulence)*.18;
    const strain=(.29+v*.78)*(wave+.147*sin(2.07*phase+v*1.7));
    const edge=139+19*v+strain*33+6.6*sin(.92*t-3.1*v+.48*wave);
    const lateral=9.4*v+strain*26;
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const u=x*2.15+.4;
      data[i+3]=255*(1-smooth(edge-4.1,edge+4.1,u));
      if(!data[i+3]){
        // À droite du bord, les anciens plis doivent rester transparents.
        data.fill(0,i,(y+1)*w*4);
        break;
      }
      const p=u-lateral;
      const a=.101*p-.13*v-.57*wave;
      const b=.045*p+1.23+.46*v-.23*strain;
      const depth=sin(a)*9.4+13.8*sin(b)+.81*sin(a*2.05+v)+9*strain;
      const slope=.95*cos(a)+.62*cos(b)+.164*cos(a*2.05+v);
      const normal=(1+.91*slope)/Math.sqrt(1+slope*slope);
      const exposure=.68+.28*normal+.011*depth+.19*smooth(edge-15,edge-4,u);
      const fiber=1.95*sin(7.43*u+.56*depth)+cross+pattern.fiber[y*w+x];
      const tone=(112*exposure+fiber)*pattern.fall[y];
      data[i]=5+tone*value[0];data[i+1]=4+tone*value[1];data[i+2]=4+tone*value[2];
    }
  }
}

function paint(){
  const branches=surface(535,696),g=branches.getContext('2d');
  const linen=surface(102,284),weave=linen.getContext('2d');
  let pattern;
  const image=weave.createImageData(linen.width,linen.height);
  return ({time,light,showLinen})=>{
    g.clearRect(0,0,branches.width,branches.height);
    g.save();g.scale(1.55,1.55);foliage(g,time,light);g.restore();
    if(showLinen){
      cloth(image,time,light,pattern??=weavePattern(image.width,image.height));weave.putImageData(image,0,0);
    }
    return {branches,linen:showLinen?linen:null};
  };
}

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  const job=paint();
  self.onmessage=({data})=>transfer({time:data.time},job(data));
  self.postMessage(null);
}

export function embrasure(){
  let helper,local,shown,frame,previous;
  function replace(next){
    closeImages(shown);
    shown=next;
  }
  function draw(ctx,f,light,t,reduced,animate=false,hz=60){
    const {left,unit,portrait,y0,h}=f;
    const time=reduced?0:t;
    const showLinen=left/unit>29;
    const key=[Math.floor(time*hz),light.key,showLinen].join('/');
    if(frame!==key){
      const params={time,light,showLinen};
      if(animate&&!reduced&&helper===undefined&&shown)
        helper=parallel(import.meta.url,'Fenêtre')??null;
      const live=animate&&!reduced&&helper?.running;
      const lapse=time-previous;
      let advanced=false;
      if(live&&lapse>0&&lapse<=.55){
        const next=helper.take(params);
        if(next&&!!next.linen===showLinen&&next.status.time<=time&&next.status.time>=shown.status.time){
          advanced=next.status.time>shown.status.time;
          replace(next);
        }else closeImages(next);
      }
      if(!live||!shown||!!shown.linen!==showLinen||time<shown.status.time||
          time-shown.status.time>Math.min(.55,.26+(advanced?lapse:0))){
        local??=paint();
        replace({...local(params),status:{time}});
      }
      previous=time;
      frame=key;
    }
    const {branches,linen}=shown;
    ctx.save();
    // À la verticale on ne voit que la pointe de la première branche.
    const z=unit*mix(1,.7,portrait);
    const offset=Math.min(164,Math.max(0,(left-f.px(196))/unit)*.38);
    ctx.beginPath();ctx.rect(left,0,f.right-left,h);ctx.clip();
    ctx.imageSmoothingQuality='low';
    ctx.drawImage(branches,left-offset*z,y0-portrait*z*34,branches.width/1.55*z,branches.height/1.55*z);
    ctx.restore();
    if(showLinen){
      ctx.save();
      ctx.imageSmoothingQuality='low';
      ctx.drawImage(linen,left-196*unit,y0,219.3*unit,941*unit);
      ctx.restore();
    }
  }
  draw.stop=()=>{helper?.stop();replace(null)};
  return draw;
}
