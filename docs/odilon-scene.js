import {boulevard} from './odilon-boulevard.js';
import {atmosphere} from './odilon-ciel.js';
import {quartier} from './odilon-veille.js';
import {embrasure} from './odilon-air.js';
import {clamp,mix,smooth} from './odilon-stage.js';
import {crowRenderer} from './odilon-render.js';
import {haze,paintTraces,tiles} from './odilon-props.js';
import {city,clouds,hash,illumination,photograph,showers} from './odilon-paris.js';

const layers=['jour','soleil','aurore','nuit','pluie','plumes','poitrail','aile','trouvailles','ruejour','lanternes','proche','lointain'];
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

// Sur la pierre rugueuse, le reflet s'estompe en s'éloignant des pattes.
function wetStone(reflection,source,{top,h}){
  const {width,height}=reflection,r=reflection.getContext('2d');
  const scale=(height-10)/h,foot=5+top*scale;
  r.clearRect(0,0,width,height);
  r.save();
  if('filter' in r)r.filter='blur(1px)';
  r.drawImage(source,0,0);
  r.restore();
  const fade=r.createLinearGradient(0,foot+1,0,foot-41*scale);
  fade.addColorStop(0,'#000');
  fade.addColorStop(.4,'#0008');
  fade.addColorStop(1,'#0000');
  r.save();
  r.globalCompositeOperation='destination-in';
  r.fillStyle=fade;
  r.fillRect(0,0,width,height);
  // La texture minérale coupe le reflet en petits fragments de longueur
  // inégale. Même distribution d'une image à l'autre, sans scintillement.
  r.globalCompositeOperation='destination-out';
  r.fillStyle='#000';
  for(let i=0;i<94;i++){
    r.globalAlpha=.24+.69*hash(i+55);
    r.fillRect(width*(.27+.43*hash(i+311)),foot-hash(i)*13,1+hash(i+96)*14,1.3);
  }
  r.restore();
}

// L'ombre portée prend la silhouette exacte de la pose courante. Deux
// rayons de pénombre distincts pour le soleil et la réflexion diffuse.
function silhouette(shadow,penumbra,skin,reflection,extent){
  const {width:w,height:h}=shadow;
  const a=shadow.getContext('2d');
  a.clearRect(0,0,w,h);
  a.drawImage(skin,5,5,w-10,h-10);
  // Prélever la couleur avant de teinter le masque de l'ombre.
  if(reflection)wetStone(reflection,shadow,extent);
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

function shadows(c,f,mask,extent,pose,light,reflection){
  const {s,a,toes,feet:{x,y},air}=pose;
  const {w,h,top}=extent;
  const {night,soleil,wet,sunlit}=light;
  const elevation=air?clamp((f.mid-y)/f.h*2.7):0;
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
  if(elevation<1){
    // L'ombre du jour avance à mesure que le soleil descend.
    const strength=1-elevation;
    project(-.16-.33*soleil+.17*night,.13+.03*night,(.12+.32*sunlit+.13*night)*strength);
    project(.018,.19,.21*strength);
    if(reflection){
      c.save();
      c.globalAlpha=.42*smooth(.06,.91,wet)*strength;
      c.scale(1,-1);
      c.drawImage(reflection,5,5,reflection.width-10,reflection.height-10,-w*s*.5,-top*s,w*s,h*s);
      c.restore();
    }
    haze(c,0,0,169*s,26*s,'#16151a',.4*strength);
  }
  c.restore();

  if(air)return;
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
    this.wind=embrasure();
    this.rue=boulevard(images);
    this.distance=atmosphere();
    this.cost=0;
    this.crow=crowRenderer(redraw,images);
    this.shadow=buffer(236,168);
    this.penumbra=buffer(236,168);
    this.reflection=buffer(236,168);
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
    const weather=this.weather=illumination(life.weather,reduced?0:life.t);
    const {t}=life;
    const phase=weather.key+'/'+(reduced?'fixe':Math.floor(t*2));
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
    c.save();c.scale(r,r);
    c.beginPath();c.rect(f.left,0,f.right-f.left,f.h);c.clip();
    this.distance(c,f,weather,t,reduced);
    if(!reduced)quartier(c,f,art,weather,t);
    this.rue(c,f,weather,t,reduced);
    if(!reduced)quartier(c,f,art,weather,t,true);
    city(c,f,weather,t,reduced);
    c.restore();c.save();c.scale(r,r);
    this.wind(c,f,weather,t,reduced);
    c.beginPath();c.rect(f.left,0,f.right-f.left,f.h);c.clip();
    if(!reduced)showers(c,f,weather,t,false);
    if(pose){
      const {s,feet:{x,y}}=pose;
      const skin=crow.render(r*f.scaleAtCenter*(pose.a.perch>.99?.96:1.04),weather,x/f.w);
      const e=crow.extent;
      const reflection=!pose.air&&weather.wet>.06?this.reflection:null;
      const mask=pose.air&&y<f.mid-f.h*.38?this.penumbra:
        silhouette(this.shadow,this.penumbra,skin,reflection,e);
      shadows(c,f,mask,e,pose,weather,reflection);
      paintTraces(c,f,life,art.bits,pose,false,reduced,weather);
      c.imageSmoothingQuality='high';
      c.drawImage(skin,x-e.w*s*.5,y-e.top*s,e.w*s,e.h*s);
      paintTraces(c,f,life,art.bits,pose,true,reduced,weather);
      if(!crow.compact&&!pose.air){
        this.cost=clamp(this.cost+(performance.now()-start>31?1:-.5),0,8);
        if(this.cost===8)crow.simplify();
      }
    }else paintTraces(c,f,life,art.bits,null,false,reduced,weather);
    if(!reduced)showers(c,f,weather,t,true);
    c.restore();
  }
}
