import {ledgeLight,lightSill} from './odilon-fenetre.js';
import {drift} from './odilon-eclaircies.js';
import {atmosphere} from './odilon-ciel.js';
import {quartier} from './odilon-veille.js';
import {embrasure} from './odilon-air.js';
import {clamp,clipOpening,clipStone,clipStreet,mix,smooth,streetFrame} from './odilon-stage.js';
import {spreadExtent} from './odilon-model.js';
import {crowRenderer} from './odilon-render.js';
import {VisualQuality} from './odilon-qualite.js';
import {pigeonPose} from './odilon-visite.js';
import {haze,paintTraces,tiles} from './odilon-props.js';
import {city,clouds,hash,illumination,photograph,showers} from './odilon-paris.js';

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

// Portées dans le repère du modèle. La trajectoire fournit le plan
// d'appui, même après le lâcher des doigts et pendant un bond.
const shadowRange=218,reflectionRange=41,contactRange=21;
const heightAboveStone=pose=>Math.max(0,(pose.floor-pose.feet.y)/pose.s);

// Sur la pierre rugueuse, le reflet s'estompe en s'éloignant des pattes.
function wetStone(reflection,source,{top,h}){
  const {width,height}=reflection,r=reflection.getContext('2d');
  const scale=(height-10)/h,foot=5+top*scale;
  r.clearRect(0,0,width,height);
  r.save();
  if('filter' in r)r.filter='blur(1px)';
  r.drawImage(source,0,0);
  r.restore();
  const fade=r.createLinearGradient(0,foot+1,0,foot-reflectionRange*scale);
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

// Garder le plus grand cadre des ailes, même pendant le flou du vol.
// Une ombre peut encore toucher la pierre après la sortie de l'oiseau.
function horsChamp(f,pose){
  if(!pose.air||heightAboveStone(pose)<=shadowRange)return false;
  const {s,feet:{x,y}}=pose;
  const {w,h,top}=spreadExtent;
  return x+w*s/2<f.left-2||x-w*s/2>f.right+2||y+(h-top)*s<-2||y-top*s>f.h+2;
}

function shadows(c,mask,extent,pose,light,reflection,digits,altitude){
  const {s,a,toes,feet:{x,y},floor}=pose;
  const {w,h,top}=extent;
  const {night,soleil,wet,sunlit}=light;
  const size=pose.small?.63:1;
  const elevation=smooth(0,shadowRange,altitude);
  const rise=altitude*s;
  c.save();
  c.translate(x,floor);
  const project=(angle,d,opacity)=>{
    if(opacity<.012)return;
    const px=w*s/(mask.width-10),py=h*s/(mask.height-10);
    c.save();
    c.globalAlpha=opacity;
    c.transform(1,0,-angle,-d,angle*rise,1.3+d*rise);
    c.drawImage(mask,-w*s*.5-5*px,-top*s-5*py,w*s+10*px,h*s+10*py);
    c.restore();
  };
  // L'ombre du jour avance à mesure que le soleil descend.
  const strength=1-elevation;
  if(light.projection)project(...light.projection,.44*sunlit*strength);
  else project(.13+.33*soleil-.11*night,.128+.03*night,(.031+.34*sunlit)*strength);
  project(.016,.16,.069*strength);
  if(reflection){
    c.save();
    c.globalAlpha=.28*smooth(.06,.91,wet)*(1-smooth(0,reflectionRange,altitude));
    c.translate(0,rise);
    c.scale(1,-1);
    c.drawImage(reflection,5,5,reflection.width-10,reflection.height-10,-w*s*.5,-top*s,w*s,h*s);
    c.restore();
  }
  // L'occlusion diffuse suit le ventre. Son empreinte s'élargit en
  // hauteur et se concentre quand il se couche ou fléchit les tarses.
  const crouch=clamp(a.crouch+.38*a.tuck);
  haze(c,pose.body.x-x,3*s,(173*size+altitude*.35)*s,((24-5*crouch)*size+altitude*.15)*s,
    '#17151a',(.32+.18*crouch+.08*night)*strength);
  haze(c,-97*Math.cos(a.turn)*s*size,1.9*s,115*s*size,9*s*size,'#131216',
    (.16+.1*crouch)*(1-smooth(0,contactRange,altitude)));
  c.restore();

  for(const [i,p] of toes.entries()){
    const near=(i===1?1:-1)===a.near;
    if(near&&(a.stretch>.05||a.scratch>.04)||!near&&a.fold>.035)continue;
    const step=a.feet?.[i];
    const lift=(step?.lift??0)+(step?.floor!=null?0:altitude);
    const mx=Math.cos(a.turn),d=Math.sin(a.turn);
    const strength=clamp(1-lift/contactRange);
    if(!strength)continue;
    // Au posé, l'ombre du doigt arrière précède celles des trois
    // pointes avant. La hauteur de chaque ongle commande sa densité.
    if(digits){
      const base=step?.floor??p.y+lift*s;
      for(const tip of digits[i]){
        const height=(base-y)/s+tip.y;
        const density=(1-smooth(.2,6,height))*strength;
        if(density>.01)haze(c,x+tip.x*s,base+.65*s,5.25*s,1.67*s,'#090a0d',.56*density);
      }
    }
    // Au pas comme à l'envol, le tarse monte et l'ombre de contact
    // se resserre sous l'ongle jusqu'au dernier appui.
    if(pose.claws&&(step?.pitch||a.launch!=null)){
      const tip=pose.claws[i],roll=step?.pitch?smooth(0,.29,step.pitch):smooth(-.082,0,a.launch);
      const cx=mix(p.x+7*s*mx,tip.x,roll);
      const cy=step?.floor??tip.y+altitude*s;
      haze(c,cx,cy+1.6*s,(49-9*d-33*roll)*s,(7.3+d*2-3*roll+lift*.19)*s,'#100d0b',.62*strength);
      haze(c,cx,cy+.9*s,(39-30*roll)*s,3.3*s,'#080606',.86*strength);
      continue;
    }
    const anchor=step?.floor??(p.y+lift*s);
    haze(c,p.x+8*s*mx,anchor+1.6*s,(49-9*d)*s*size,(7.3+d*2+lift*.19)*s*size,'#100d0b',.62*strength);
    haze(c,p.x+4*s*mx,anchor+.9*s,39*s*size,3.3*s*size,'#080606',.86*strength);
  }
}

export class Balcony {
  constructor(canvas,images,redraw,paris=null){
    this.paris=paris;
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.art=images;
    this.wind=embrasure();
    this.distance=paris?null:atmosphere();
    this.quality=new VisualQuality();
    this.crow=crowRenderer(redraw,images);
    this.shadow=buffer(236,168);
    this.penumbra=buffer(236,168);
    this.reflection=buffer(236,168);
    const g=this.penumbra.getContext('2d');
    if('filter' in g)g.filter='blur(3.35px)';
  }
  resize(frame,mode=this.quality.mode){
    this.f=frame;
    const {w,h}=frame;
    this.closeFrame=streetFrame(w,h);
    this.density=window.devicePixelRatio;
    if(this.fallback)this.crow.connect();
    const canvasOnly=this.crow.fallback;
    if(this.fallback!==canvasOnly||mode!==this.quality.mode)this.quality.reset(mode);
    this.fallback=canvasOnly;
    const ultra=this.quality.mode==='ultra';
    const pixels=canvasOnly?1.77e6:ultra?8.3e6:3.55e6;
    this.r=clamp(Math.min(this.density,Math.sqrt(pixels/(w*h))),.61,canvasOnly?2:ultra?3:2.56);
    this.background??=buffer(1,1);
    this.background.width=Math.round(w*this.r);this.background.height=Math.round(h*this.r);
    this.phase=null;
  }
  stop(){
    if(this.warmed!=null)globalThis.cancelIdleCallback?.(this.warmed);
    this.wind.stop();
    this.paris?.stop();
    this.crow.dispose();
  }
  get status(){
    return {mode:this.quality.mode,detail:this.quality.detail,compact:this.crow.compact,software:this.quality.software,
      fallback:this.fallback,width:this.canvas.width,height:this.canvas.height};
  }
  // Trois poses rapprochées pendant un battement rapide. Chaque plume
  // parcourt son propre arc. L'appui et l'horloge restent à l'instant
  // central. Un seul rendu sur le chemin logiciel ou en mouvement réduit.
  expose(life,pose,light,reduced){
    const {crow,f,r}=this,{s,feet:{x,y},a}=pose;
    const distance=pose.air?smooth(.14,.81,1-s/f.scaleAtCenter):0;
    const mist=distance*(this.paris?1-Math.exp(-2.996*clamp(3.49*(f.scaleAtCenter/s-1),0,100)/
      light.visibility):.073+.102*light.rain);
    const far=s<f.scaleAtCenter*.42,mid=s<f.scaleAtCenter*.69;
    // En calcul logiciel allégé, dimensionner le petit plumage lointain
    // à partir de sa taille projetée, sans toucher à la trajectoire.
    const ratio=this.quality.software&&pose.air?Math.min(r*f.scaleAtCenter,1.22*s*r):
      r*f.scaleAtCenter*(far?.47:mid?.74:a.perch>.99?.96:1.04);
    const render=()=>crow.render(ratio,light,x/f.w,mist);
    const opening=a.launch!=null&&a.launch>-.114&&a.launch<.04;
    if(!life.trip||reduced||crow.compact||this.quality.detail===0||
      !opening&&(!pose.air||a.flight<.74||Math.abs(a.flex)<.2))return render();
    const exposure=this.exposure??=buffer(1,1);
    const b=exposure.getContext('2d');
    const delta=clamp(.00136/s,.00075,.0032)*(opening?.56:1);
    for(const offset of [-delta,delta,0]){
      const sample=life.sample(crow.bird,false,offset);
      const skin=render();
      if(offset<0){
        if(exposure.width!==skin.width||exposure.height!==skin.height){
          exposure.width=skin.width;exposure.height=skin.height;
        }else b.clearRect(0,0,skin.width,skin.height);
        b.globalCompositeOperation='lighter';
      }
      const W=skin.width,H=skin.height,scale=sample.s/s;
      const {top,w,h}=crow.extent;
      b.globalAlpha=offset?.25:.5;
      b.drawImage(skin,W*((sample.feet.x-x)/(s*w)+.5*(1-scale)),
        H*((sample.feet.y-y)/(s*h)+(1-scale)*top/h),W*scale,H*scale);
    }
    return exposure;
  }
  // Les deux oiseaux projettent la même pose sur la même surface. Une
  // ombre, y compris celle d'une griffe, ne peut jamais atteindre la rue.
  groundEffects(skin,pose,light){
    const altitude=heightAboveStone(pose);
    if(altitude>=shadowRange)return;
    const {ctx:c,f,crow}=this;
    const reflection=light.wet>.06&&altitude<reflectionRange?this.reflection:null;
    const mask=silhouette(this.shadow,this.penumbra,skin,reflection,crow.extent);
    const digits=!pose.small&&altitude<contactRange?crow.bird.toeEnds():null;
    c.save();
    clipStone(c,f);
    shadows(c,mask,crow.extent,pose,light,reflection,digits,altitude);
    c.restore();
  }
  drawPigeon(life,weather){
    const {crow,f,ctx:c,r}=this;
    const p=pigeonPose(life.guest,life.t,f,weather);
    const {x,y,s,air}=p,rig=crow.pigeon;
    if(this.paris)weather=ledgeLight(weather,f,p);
    rig.pose(p);
    const screen=v=>({x:x+s*v.x,y:y-s*v.y});
    const toes=rig.feet().map(screen),claws=rig.claws().map(screen),head=screen(rig.head());
    this.pigeon={x,y,s,air,toes,claws,head};
    const ratio=r*f.scaleAtCenter*(this.pose?.a.perch>.99?.96:1.04);
    const skin=crow.render(ratio,weather,x/f.w,.14*clamp(1-s/(.91*f.scaleAtCenter)),p);
    const e=crow.extent;
    const a={turn:p.turn,near:1,tuck:0,crouch:p.press,
      feet:toes.map(v=>({lift:Math.max(0,(y-v.y)/s)}))};
    this.groundEffects(skin,{a,feet:{x,y},floor:p.floor,s,toes,body:{x},small:true},weather);
    c.drawImage(skin,x-e.w*s*.5,y-e.top*s,e.w*s,e.h*s);
  }
  draw(life,{reduced=false,paused=false,panorama=null,managed=false,cityTime=life.t,interval=0,view=null}={}){
    const start=performance.now(),{f,art,crow,ctx:c,r}=this;
    const cull=this.quality.mode==='performance';
    crow.select(this.quality.compact,this.quality.software,cull);
    const pose=this.pose=life.sample(crow.bird,reduced);
    // L'heure et les bulletins continuent en mouvement réduit. Seul
    // le déplacement du ciel s'arrête, à son dernier instant visible.
    const wind=managed?null:(this.drift=drift(life.weather,life.t,this.drift,reduced));
    const time=wind?.elapsed??(reduced?0:life.t);
    const weather=this.weather=illumination(life.weather,time,wind);
    if(wind)weather.travel=wind.travel;
    weather.basinWater=life.water;
    const {t}=life;
    if(managed){
      // L'atelier peut déplacer le soleil avec une pose immobile. À 17 h 50
      // en décembre, l'ancienne clef arrondit déjà la nuit à 100 % et
      // laisserait le reflet du couchant sur les feuilles et le rideau.
      if(t<=this.lastTake)weather.key+='/'+[weather.day,weather.soleil,weather.night,
        weather.wetDay,weather.rain,weather.shade,weather.wind,weather.turbulence].join('/');
      this.lastTake=t;
    }
    const live=!panorama&&this.paris;
    const fore=this.foreground=live?ledgeLight(weather,f,pose):weather;
    if(live&&!managed){
      // Garder la dernière image entière jusqu'à ce que le tirage couvre
      // la nouvelle ouverture ou le cadre exact de la vue rapprochée.
      if(!live.update(f,weather,t,reduced,view))return;
    }
    if(this.canvas.width!==this.background.width)this.canvas.width=this.background.width;
    if(this.canvas.height!==this.background.height)this.canvas.height=this.background.height;
    const street=()=>{
      const station=life.station;
      this.street=live.street(c,f,weather,managed?t:life.now()/1000,reduced||paused,managed,
        this.quality.detail,managed?undefined:life.w.seed,station?.enabled?station.report:undefined,
        !managed&&life.w.bond?.first?life.w.bond.first/1000:undefined,undefined,cull,!!view);
    };
    if(view&&live){
      // L'horloge de l'oiseau continue hors champ. Le fond et les passants
      // partagent le même recadrage, y compris sur un écran haute densité.
      this.passage=this.pigeon=null;
      c.save();
      const sx=this.canvas.width/view.w,sy=this.canvas.height/view.h;
      c.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy);
      live.detail(c,view,weather,cityTime);
      street();
      c.restore();
      if(!reduced){
        c.save();c.scale(r,r);
        showers(c,this.closeFrame,weather,t,false,cull);
        c.restore();
      }
      if(interval>0)this.quality.observe(performance.now()-start,interval,reduced);
      return;
    }
    // En pleine charge, espacer seulement les déplacements du fond stable.
    // Un changement de lumière et son fondu gardent toujours leur cadence.
    const steady=live&&!live.blending&&this.quality.detail===0;
    const clock=reduced||panorama?'fixe':Math.floor(cityTime*(live?steady?3:10:2));
    const phase=weather.key+'/'+clock+'/'+(live?live.serial:'');
    if(phase!==this.phase||this.panorama!==panorama){
      this.phase=phase;
      this.panorama=panorama;
      const b=this.background.getContext('2d',{alpha:false});
      b.setTransform(r,0,0,r,0,0);
      b.imageSmoothingQuality='high';
      // Sur les limites fractionnaires de l’appui, la couverture partielle
      // d’une vue d’étude ne doit pas laisser de trace dans la suivante.
      if(live||panorama){
        b.fillStyle='#101418';
        b.fillRect(0,0,f.w+1,f.h+1);
      }
      photograph(b,f,art,weather,!!live);
      // Ne laisser dépasser aucune ancienne toiture au bord de l'appui.
      if(live||panorama){
        b.save();
        clipStreet(b,f);
        if(live)live.draw(b,f,weather,cityTime,reduced);
        else panorama(b,f);
        b.restore();
        if(live)lightSill(b,f,{...weather,bounce:fore.bounce});
      }else if(!reduced)clouds(b,f,weather,t);
    }
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(this.background,0,0);
    c.save();c.scale(r,r);
    clipOpening(c,f);
    this.passage=null;
    if(!panorama){
      if(live)street();
      if(!live){
        this.distance(c,f,weather,t,reduced);
        if(!reduced)quartier(c,f,art,weather,t);
      }
      this.passage=city(c,f,weather,t,reduced)??null;
    }
    c.restore();c.save();c.scale(r,r);
    this.wind(c,f,fore,t,reduced,!!live&&!managed,this.quality.compact?20:60);
    clipOpening(c,f);
    this.pigeon=null;
    if(life.guest&&!reduced&&!panorama)this.drawPigeon(life,weather);
    if(!reduced)showers(c,f,weather,t,false,cull);
    let birdCost=0;
    if(pose&&cull&&horsChamp(f,pose)){
      paintTraces(c,f,life,art.bits,pose,false,reduced,fore);
      paintTraces(c,f,life,art.bits,pose,true,reduced,fore);
    }else if(pose){
      const {s,feet:{x,y}}=pose;
      const birdStart=performance.now();
      const skin=this.expose(life,pose,{...fore,featherWet:life.wetness},reduced);
      const e=crow.extent;
      this.groundEffects(skin,pose,fore);
      paintTraces(c,f,life,art.bits,pose,false,reduced,fore);
      c.imageSmoothingQuality='high';
      c.drawImage(skin,x-e.w*s*.5,y-e.top*s,e.w*s,e.h*s);
      birdCost=performance.now()-birdStart;
      paintTraces(c,f,life,art.bits,pose,true,reduced,fore);
    }else paintTraces(c,f,life,art.bits,null,false,reduced,fore);
    if(!reduced)showers(c,f,weather,t,true,cull);
    c.restore();
    if(!managed&&interval>0){
      this.quality.observe(performance.now()-start,interval,reduced,birdCost);
      if(this.quality.pressure&&this.warmed==null&&globalThis.requestIdleCallback){
        this.warmed=requestIdleCallback(()=>crow.prepare());
      }
    }
  }
}
