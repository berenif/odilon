import {cachePage,reserve} from './odilon-reserve.js';
import {avenueLife} from './odilon-avenue.js';
import {silhouettes} from './odilon-mobilite.js';
import {hash} from './odilon-vent.js';
import {clamp,smooth} from './odilon-stage.js';

const width=1672,height=941;
function frame(c,f){
  c.beginPath();c.rect(f.left,0,f.right-f.left,f.seam);c.clip();
  const k=Math.max(f.seam/height,(f.right-f.left)/width);
  c.translate((f.left+f.right-width*k)/2,f.seam-height*k);
  c.scale(k,k);
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
const lamps=[[648,425,638],[1075,389,516],[1135,374,480],[1180,363,451],
  [1204,358,433],[1227,354,416],[1244,351,403],[435,385,450],[521,381,435],[1321,382,515]];
const towers=[[784,134,32,104],[884,167,17,56],[934,122,28,102],[1018,38,21,159],
  [1110,163,29,53],[1199,152,23,111],[1276,110,15,155],[666,177,24,80],[978,167,26,52]];

function lighting(pic,mask){
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  const c=sheet.getContext('2d',{willReadFrequently:true});
  const read=image=>{
    c.drawImage(image,0,0,width,height);
    return c.getImageData(0,0,width,height).data;
  };
  const map=read(mask),base=read(pic),out=c.createImageData(width,height);
  // Limiter les nuages mobiles au ciel, derrière les toits.
  const skyMask=document.createElement('canvas');
  skyMask.width=width;skyMask.height=310;
  const air=skyMask.getContext('2d'),matte=air.createImageData(width,310);
  for(let i=0;i<matte.data.length;i+=4)
    matte.data[i+3]=255*smooth(155,205,base[i+2])*smooth(10,32,base[i+2]-base[i]);
  air.putImageData(matte,0,0);
  const clouds=document.createElement('canvas');
  clouds.width=width;clouds.height=310;
  const skyContext=clouds.getContext('2d');
  function drift(c,w,t){
    if(w.clouds<.02)return;
    const a=skyContext;
    a.clearRect(0,0,width,310);
    a.save();a.scale(1,.34);
    for(let i=0;i<19;i++){
      const x=(((hash(i)*2600+t*(3+i%5))%2600)+2600)%2600-460;
      glow(a,x,hash(i+19)*720,330,'#364065');
    }
    a.restore();
    a.globalCompositeOperation='destination-in';
    a.drawImage(skyMask,0,0);
    a.globalCompositeOperation='source-over';
    c.save();c.globalAlpha=.22*w.clouds;c.drawImage(clouds,0,0);c.restore();
  }
  let previous;
  function lit(w){
    const key=[w.day,w.night,w.soleil,w.road,w.sky,w.season,w.snow,Math.min(1,1000/w.visibility)]
      .map(x=>Math.round(x*48)).join('/');
    if(previous===key)return sheet;
    previous=key;
    const dark=1-w.day-.63*w.soleil,autumn=w.calendar>=901?clamp((.55-w.season)*1.6):0;
    const winter=clamp(-w.season*1.6-.42),fog=clamp(1250/w.visibility);
    const dst=out.data;
    for(let i=0;i<dst.length;i+=4){
      const r=base[i],g=base[i+1],b=base[i+2],green=map[i+1]/255*clamp((g-b)/43);
      const leaf=green*autumn,gray=green*winter,water=map[i+2]/255;
      const street=map[i]/255,wet=w.road*street;
      const sky=clamp((b-r)/25)*smooth(153,195,b)*(i<width*4*320?1:0);
      const haze=fog*(.12+.78*clamp(1.34-i/(width*2600)));
      const light=(.23+.77*w.sky-.17*dark-.1*w.night)*(1-.24*wet)*(1-haze);
      const mist=haze*180*w.sky+green*w.snow*53;
      dst[i]=(r+leaf*75+gray*19)*light+mist+sky*dark*32+w.soleil*27+wet*8;
      dst[i+1]=(g-40*leaf-24*gray)*light+mist+sky*dark*38+dark*6+water*6;
      dst[i+2]=(b+gray*28)*light+mist+sky*dark*53+dark*21+wet*14+water*12;
      dst[i+3]=255;
    }
    c.putImageData(out,0,0);
    return sheet;
  }
  return {lit,drift};
}

function windowsAt(c,w){
  const night=1-smooth(-3,6,w.altitude);
  if(!night)return;
  c.save();
  c.globalCompositeOperation='lighter';
  for(const [x,y,b,h] of towers){
    for(let i=0;i<b-2;i+=4)for(let j=0;j<h-3;j+=6){
      const id=x+i*109+j*41;
      if(hash(id)>.32)continue;
      c.globalAlpha=night*(.23+.67*hash(id+8))*clamp(1.4-w.visibility**-1*1100);
      c.fillStyle=hash(id+21)>.3?'#ffc478':'#b4d9ff';
      c.fillRect(x+i,y+j,2,2.7);
    }
  }
  for(const [x,y,b,h] of [[1529,164,88,144],[1527,405,91,206],[1373,92,11,45],
    [1373,225,12,29],[1374,276,12,37],[1420,185,10,40],[1299,128,5,12]]){
    const hour=(w.h+12)%24;
    c.globalAlpha=night*.75*clamp((11+hash(x+y)*5-hour)*3);
    c.fillStyle='#ffae57';
    for(let j=0;j<3;j++)for(let i=0;i<3;i++)
      c.fillRect(x+b*i/3,y+h*j/3,b*.29,h*.31);
    glow(c,x+b/2,y+h*.63,b*.72,'#ffb96c');
  }
  c.globalAlpha=night;
  for(const [x,y,ground] of lamps){
    const r=(ground-y)*.058;
    glow(c,x,y,r*3.7,'#ffab47');
    c.fillStyle='#fff2ca';c.fillRect(x-r*.51,y-r*.84,r,r*1.67);
    c.save();c.translate(x,ground);c.scale(1,.34);
    glow(c,0,0,r*7,'#915326');c.restore();
    if(w.road>.01){
      c.save();c.globalAlpha*=w.road*.7;c.translate(x,ground+r*5);c.scale(1,7);
      glow(c,0,0,r*1.32,'#ffad54');c.restore();
    }
  }
  c.restore();
}

function crossing(c,signal){
  c.fillStyle='#27292b';c.fillRect(1291,559,6,181);c.fillRect(1279,548,30,74);
  for(const [i,name] of ['red','amber','green'].entries()){
    const color=signal.signal===name?['#ff4538','#ffac30','#35dd93'][i]:'#10171c';
    c.fillStyle=color;c.beginPath();c.arc(1294,561+i*23,8,0,Math.PI*2);c.fill();
    if(signal.signal===name)glow(c,1294,561+i*23,18,color+'77');
  }
  c.fillStyle='#202326';c.fillRect(1297,627,35,34);
  c.fillStyle=signal.walk?'#fffce9':'#ff743a';c.font='bold 22px sans-serif';
  c.fillText(signal.walk?'↔':'×',1306,651);
}

export async function newYorkView(){
  const store=reserve('lumiere/');
  const [pic,mask]=await Promise.all(['manhattan','masques'].map(name=>store.image(name)));
  const light=lighting(pic,mask),sprite=silhouettes();
  if(!document.getElementById('source-manhattan')&&navigator.onLine&&!navigator.connection?.saveData)
    cachePage(new URL('./',document.baseURI).href).catch(()=>{});
  let last;
  function draw(c,f,w,t,reduced){
    frame(c,f);
    const image=light.lit(w);
    c.drawImage(image,0,0);
    if(!reduced){
      light.drift(c,w,t);
      for(let y=454;y<513;y+=2){
        const x=811+Math.abs(485-y),dx=1.6*Math.sin(y*31+t*2);
        c.drawImage(image,x,y,163,2,x+dx,y,163,2);
      }
      for(const [x,y] of [[495,139],[344,301],[1022,244],[1108,277],[592,370]]){
        for(let i=0;i<65;i++){
          const dx=Math.sin(t*1.6+i*.035)*(1+Math.abs(w.wind)*3)*(1-i/65);
          c.drawImage(image,x,y+i,66,1,x+dx,y+i,66,1);
        }
      }
    }
    windowsAt(c,w);
  }
  function street(c,f,w,time,frozen){
    if(!frozen||last==null)last=time;
    const {signal,list}=avenueLife(last,w);
    c.save();frame(c,f);crossing(c,signal);
    const dusk=1-smooth(-3,9,w.altitude);
    c.fillStyle='#452e23';
    c.fillRect(346,454,60,7);c.fillRect(346,462,60,2);
    c.fillRect(351,463,2,5);c.fillRect(401,463,2,5);
    for(const a of list){
      const {x,y,k,vehicle,kind}=a;
      if(x< -k*3||x>width+k*3)continue;
      const {canvas,left,top,k:unit}=sprite(a,w);
      c.save();c.translate(x,y);c.scale(k/unit,k/unit);
      c.globalAlpha=clamp(1-500/(w.visibility+.1)*clamp((565-y)/225),.16,1);
      c.fillStyle='rgba(12,14,24,.34)';
      c.beginPath();c.ellipse(0,0,unit*(vehicle?1.64:.38),unit*(vehicle?.52:.11),0,0,2*Math.PI);c.fill();
      if(w.road>.06&&y>515){
        c.save();c.scale(1,-.62);c.globalAlpha=.31*w.road;
        c.drawImage(canvas,left,top);c.restore();
      }
      c.drawImage(canvas,left,top);
      if(vehicle&&(dusk>.01||a.stopped||w.rain>.05)){
        const front=a.angle<0;
        const length=kind==='bus'?4.5:kind==='van'?2.51:2.13;
        const color=front?'#ffebba':'#ff3821';
        c.globalAlpha=a.stopped?1:Math.max(dusk,w.rain);
        c.globalCompositeOperation='lighter';
        for(const s of [-1,1]){
          const u=(s*.69*Math.abs(Math.cos(a.angle))-length*Math.abs(Math.sin(a.angle)))*unit;
          const v=(length*.34*Math.abs(Math.cos(a.angle))-.63+s*.21*Math.abs(Math.sin(a.angle)))*unit;
          glow(c,u,v,unit*.31,color);
          if(w.road>.02){
            c.save();c.translate(u,v+unit*1.28);c.scale(1,5);
            c.globalAlpha*=w.road*.81;glow(c,0,0,unit*.29,color);c.restore();
          }
        }
      }
      c.restore();
    }
    c.restore();
    return {time:last,signal,vehicles:list.filter(a=>a.vehicle).length,pedestrians:list.filter(a=>!a.vehicle).length};
  }
  return {draw,street,request(){},update(){},stop(){},serial:1,blending:false,status:{ready:true,mode:'manhattan'}};
}
