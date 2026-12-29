import {clamp,mix} from './odilon-stage.js';
import {crowRenderer} from './odilon-render.js';
import {haze,paintTraces,tiles} from './odilon-props.js';
import {city,clouds,photograph,showers} from './odilon-paris.js';

const layers=['jour','soleil','aurore','nuit','pluie','plumes','poitrail','aile','trouvailles'];
export async function balconyImages(){
  const entries=await Promise.all(layers.map(async id=>{
    const a=document.getElementById(id);
    await a.decode();
    return [id,a];
  }));
  const art=Object.fromEntries(entries);
  art.bits=tiles(art.trouvailles);
  return art;
}

function buffer(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}

// L'ombre portée prend la silhouette exacte de la pose courante. Deux
// rayons de pénombre distincts pour le soleil et la réflexion diffuse.
function silhouette(shadow,penumbra,skin){
  const {width:w,height:h}=shadow;
  const a=shadow.getContext('2d');
  a.clearRect(0,0,w,h);
  a.drawImage(skin,5,5,w-10,h-10);
  a.globalCompositeOperation='source-in';
  a.fillStyle='#11151c';
  a.fillRect(0,0,w,h);
  a.globalCompositeOperation='source-over';
  const b=penumbra.getContext('2d');
  b.clearRect(0,0,w,h);
  if('filter' in b)b.drawImage(shadow,0,0);
  else{
    // Sept petites copies décalées donnent une pénombre sur Safari.
    for(let i=0;i<7;i++){
      b.globalAlpha=1/(7-i*.59);
      b.drawImage(shadow,1.88*Math.sin(2.4*i),1.88*Math.cos(2.4*i));
    }
    b.globalAlpha=1;
  }
  return penumbra;
}

function shadows(c,f,mask,extent,pose,light){
  const {s,a,toes,feet:{x,y},air}=pose;
  const {w,h,top}=extent;
  const {night,soleil,rain,sunlit}=light;
  const handrail=a.perch;
  const elevation=air?clamp((f.mid-y)/f.h*2.7):0;
  const stone=1-handrail;
  c.save();
  c.beginPath();c.rect(0,f.seam,f.w,f.apron-f.seam);c.clip();
  const floor=mix(clamp(y,f.seam+4,f.apron-3),f.seam+4,elevation);
  c.translate(x,floor);
  const project=(angle,d,opacity)=>{
    if(opacity<.012)return;
    const px=w*s/(mask.width-10),py=h*s/(mask.height-10);
    c.save();
    c.globalAlpha=opacity;
    c.transform(1,0,-angle,-d,0,1.3);
    c.drawImage(mask,-w*s*.5-5*px,-top*s-5*py,w*s+10*px,h*s+10*py);
    c.restore();
  };
  if(stone>.03){
    // L'ombre du jour avance à mesure que le soleil descend.
    const strength=stone*(1-elevation);
    project(.21+.41*soleil+.54*night,.19+.03*night,(.12+.32*sunlit+.13*night)*strength);
    project(.018,.19,.21*strength);
    if(!air)project(-.005,.63,.26*rain*stone);
    haze(c,0,0,169*s,26*s,'#16151a',.4*strength);
  }
  c.restore();

  if(air)return;
  if(handrail){
    c.save();
    c.beginPath();c.rect(0,f.barY(x)-1,f.w,f.sy*51);c.clip();
    haze(c,x,y,185*s,17*s,'#101117',handrail*.74);
    c.restore();
  }
  for(const [i,p] of toes.entries()){
    const near=(i===1?1:-1)===a.near;
    if(near&&(a.stretch>.05||a.scratch>.04)||!near&&a.fold>.035)continue;
    const lift=a.feet?.[i].lift??0;
    const mx=Math.cos(a.turn),d=Math.sin(a.turn);
    const strength=clamp(1-lift/21);
    const anchor=p.y+lift*s;
    haze(c,p.x+11*s*mx,anchor+2*s,(51-14*d)*s,(5.6+d*3)*s,'#100d0b',.86*strength);
    haze(c,p.x-7*s*mx,anchor+s,28*s,3.27*s,'#080606',.84*strength);
  }
}

export class Balcony {
  constructor(canvas,images,redraw){
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.art=images;
    this.cost=0;
    this.crow=crowRenderer(redraw,images);
    this.shadow=buffer(116,84);
    this.penumbra=buffer(116,84);
    const g=this.penumbra.getContext('2d');
    if('filter' in g)g.filter='blur(1.7px)';
  }
  resize(frame){
    this.f=frame;
    const {w,h}=frame;
    this.density=window.devicePixelRatio;
    const canvasOnly=this.crow.renderer==='Canvas 2D';
    const pixels=canvasOnly?1.77e6:3.55e6;
    this.r=clamp(Math.min(this.density,Math.sqrt(pixels/(w*h))),.61,canvasOnly?2:2.56);
    this.canvas.width=Math.round(w*this.r);this.canvas.height=Math.round(h*this.r);
    this.background=buffer(this.canvas.width,this.canvas.height);
    this.phase=null;
  }
  draw(life,{reduced=false}={}){
    const start=performance.now(),{f,art,crow,ctx:c,r}=this;
    const pose=this.pose=life.sample(crow.bird,reduced);
    const weather=this.weather=life.weather;
    const {t}=life;
    const phase=weather.key+'/'+(reduced?0:Math.floor(t*2));
    if(phase!==this.phase){
      this.phase=phase;
      const b=this.background.getContext('2d',{alpha:false});
      b.setTransform(r,0,0,r,0,0);
      b.imageSmoothingQuality='high';
      photograph(b,f,art,weather);
      if(!reduced)clouds(b,f,weather,t);
    }
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(this.background,0,0);
    c.scale(r,r);
    city(c,f,weather,t,reduced);
    if(!reduced)showers(c,f,weather,t,false);
    if(pose){
      const {s,feet:{x,y}}=pose;
      const skin=crow.render(r*f.scaleAtCenter*(pose.a.perch>.99?.81:1.04),weather,x/f.w);
      const e=crow.extent;
      const mask=pose.a.perch>.97||pose.air&&y<f.mid-f.h*.38?this.penumbra:
        silhouette(this.shadow,this.penumbra,skin);
      shadows(c,f,mask,e,pose,weather);
      paintTraces(c,f,life,art.bits,pose,false,reduced);
      c.drawImage(skin,x-e.w*s*.5,y-e.top*s,e.w*s,e.h*s);
      paintTraces(c,f,life,art.bits,pose,true,reduced);
      if(!crow.compact&&!pose.air){
        this.cost=clamp(this.cost+(performance.now()-start>31?1:-.5),0,8);
        if(this.cost===8)crow.simplify();
      }
    }else paintTraces(c,f,life,art.bits,null,false,reduced);
    if(!reduced)showers(c,f,weather,t,true);
  }
}
