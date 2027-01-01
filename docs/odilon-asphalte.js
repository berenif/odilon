import {clamp,smooth} from './odilon-stage.js';
import {project,lensPosition,signals,streetBox,section} from './odilon-voie.js';
import {sol} from './odilon-appuis.js';
import {lightsOn} from './odilon-phares.js';
import {bodywork,foyer} from './odilon-vehicules.js';
import {optiques,demiEmpattement} from './odilon-cycles.js';

const {x:left,y:top,w,h}=streetBox;
const bulbs={vert:'#4effce',rouge:'#ff3523',orange:'#ffad29'};
const rear='#ff3521',white='#ffedcd',gold='#ffd495';
function surface(width=w,height=h){
  const c=typeof document==='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas');
  c.width=width;c.height=height;
  return c.getContext('2d',{willReadFrequently:true});
}

// Toutes les empreintes sont minuscules sur le capteur. Garder leur pénombre
// préfiltrée, y compris pour un déplacement inférieur à un pixel par image.
const spots=new Map();
function pool(c,x,y,rx,ry,colour,strength){
  if(strength<.004)return;
  if(!spots.has(colour)){
    const brush=surface(64,64),radial=brush.createRadialGradient(32,32,0,32,32,32);
    for(const [at,value] of [[0,'ff'],[.21,'d9'],[.46,'76'],[.69,'2c'],[1,'00']])
      radial.addColorStop(at,colour+value);
    brush.fillStyle=radial;
    brush.fillRect(0,0,64,64);
    spots.set(colour,brush.canvas);
  }
  c.globalAlpha=clamp(strength);
  c.drawImage(spots.get(colour),x-rx,y-ry,2*rx,2*ry);
}
function flare(c,pos,colour,size,strength){
  pool(c,pos.x,pos.y,size*5,size*4.6,colour,.099*strength);
  pool(c,pos.x,pos.y,size*2.15,size*1.9,colour,.241*strength);
  pool(c,pos.x,pos.y,size,size,colour,.91*strength);
}

function mask(c,buffer){
  c.globalCompositeOperation='destination-in';
  c.globalAlpha=1;
  c.drawImage(buffer.canvas,left,top,w,h);
  c.globalCompositeOperation='source-over';
}

export function asphalt(){
  const road=surface(),water=surface(),ground=surface(),film=surface(),fixed=surface();
  const halos=surface(w*2,h*2);
  halos.setTransform(2,0,0,2,-2*left,-2*top);
  const paving=ground.createImageData(w,h),puddles=film.createImageData(w,h);
  road.translate(-left,-top);water.translate(-left,-top);
  let sources,lamps,view,p,night,wet,detail;
  function develop(map,a){
    const globes=[];
    for(let i=0;i<w*h;i++){
      const j=4*i,id=map[j+1],distance=(map[j]/5.45)**2;
      const x=left+i%w,y=top+(i/w|0);
      if(id===30){
        // Centres des globes réellement visibles. Une console cachée
        // continue d'éclairer les passants mais ne produit pas de halo.
        let l=globes.find(l=>Math.abs(l.x-x)<8&&Math.abs(l.y-y)<5);
        if(!l)globes.push(l={x,y,distance,n:0});
        l.x+=(x+.5-l.x)/++l.n;l.y+=(y+.5-l.y)/l.n;
      }
      const flat=id===31||id===32;
      const walk=distance>263&&distance<600&&id===101&&y>=1143;
      paving.data[j+3]=flat||walk?255:0;
      const retention=map[j+3]/255;
      const rain=a.road*(1.68-.68*a.road);
      const wash=rain*clamp((rain+.9*retention-.938)*3.4);
      puddles.data[j+3]=flat?wash*255*(.067+.933*retention**1.4):0;
    }
    lamps=globes;
    ground.putImageData(paving,0,0);
    film.putImageData(puddles,0,0);
  }
  function save(){
    fixed.clearRect(0,0,fixed.canvas.width,fixed.canvas.height);
    fixed.drawImage(road.canvas,0,0);
  }
  function begin(l,light,fine,bake,sample=2){
    view=l;p=light;detail=fine;
    night=lightsOn(l);wet=l.road;
    const density=sample>=4?3:1;
    if(road.canvas.width!==w*density){
      for(const c of [road,fixed]){
        c.canvas.width=w*density;
        c.canvas.height=h*density;
      }
      road.setTransform(density,0,0,density,-left*density,-top*density);
    }
    road.clearRect(left,top,w,h);
    if(!bake)road.drawImage(fixed.canvas,left,top,w,h);
    if(wet>.005)water.clearRect(left,top,w,h);
    sources=[];
  }

  // Fondre seulement la partie étroite de la pénombre et du reflet.
  // Le foyer, le pied de l'ombre et le film d'eau ne se déplacent pas.
  const softness=v=>(1-detail)*smooth(325,405,v);
  // Les deux empreintes et l'ombre portée se déduisent de la pose déjà
  // calculée. Un changement d'appui, de pente ou de taille suit la semelle.
  function silhouette(a,model,scale,pos,alpha,direct){
    const c=Math.cos(a.angle),s=Math.sin(a.angle);
    const [x,y,z]=p.sun,hauteur=Math.max(.16,z);
    const ombre='#0b101a';
    function point([dx,dy,h],soleil){
      const u=a.u+scale*(dx*c+dy*s),v=a.v+scale*(dy*c-dx*s);
      const solLocal=sol(u,v);
      const d=soleil?Math.max(0,a.z+h*scale-solLocal)/hauteur:0;
      const q=project(u-x*d,v-y*d,solLocal);
      q.lift=a.z+h*scale-solLocal;
      return q;
    }
    pool(road,pos.x,pos.y,pos.k*.433*scale,pos.k*.11*scale,ombre,alpha*.346);
    for(const {foot} of model.legs){
      for(const sole of [foot.heel,foot.toe]){
        const q=point(sole,false);
        pool(road,q.x,q.y,q.k*.149*scale,q.k*.038*scale,ombre,alpha*.71*(1-smooth(.012,.13,q.lift)));
      }
    }
    if(direct<.03)return;
    // Un seul remplissage pour ne pas additionner l'opacité aux articulations.
    road.save();
    road.fillStyle=ombre;road.globalAlpha=clamp(.39*alpha*direct);
    road.beginPath();
    function segment(start,end,r){
      const a=point(start,true),b=point(end,true);
      const n=Math.max(2,Math.ceil(Math.hypot(a.x-b.x,(a.y-b.y)*5)/(r*scale*pos.k)));
      const rx=r*scale*pos.k,ry=rx*.154;
      for(let j=0;j<=n;j++){
        const u=a.x+(b.x-a.x)*j/n,v=a.y+(b.y-a.y)*j/n;
        road.moveTo(u+rx,v);
        road.ellipse(u,v,rx,ry,0,0,2*Math.PI);
      }
    }
    for(const {foot,knee,root} of model.legs){
      segment(foot.ankle,knee,.078);
      segment(knee,root,.097);
    }
    const {rock,lean,shoulder,hip}=model;
    segment([0,0,hip],[rock,lean,shoulder],.218);
    segment([rock,lean,shoulder],[rock,lean,shoulder+.22],.113);
    if(a.ouverture>.05)segment([rock,lean,shoulder+.61],[rock,lean,shoulder+.78],.57*a.ouverture);
    road.fill();road.restore();
  }
  function shadow(a,shape,sun,alpha,model,scale){
    const {u,v,z,type}=a,pos=project(u,v,z);
    const direct=sun*(p.sunlit??view.sunlit);
    if(model?.legs)return silhouette(a,model,scale,pos,alpha,direct);
    const r=shape?1.31:type==='walk'?(a.width??.42)*.85:.536;
    const depth=shape?shape.half*.17:.086;
    const k=pos.k,height=shape?shape.roof:a.height??1.67;
    const yaw=shape?Math.abs(Math.sin(a.angle)):0;
    const width=r+yaw*(shape?shape.half*1.23-r:0);
    const colour='#0b101a';
    // Occlusion de contact, puis direction du même soleil que les toits.
    const soft=a.parked?0:softness(v);
    // De profil, les contacts des deux pneus s'écartent de l'ombre du
    // cadre. Les projeter au sol, y compris pendant le virage.
    const axe=demiEmpattement[type];
    if(axe&&soft<1){
      const du=axe*Math.sin(a.angle),dv=axe*Math.cos(a.angle);
      for(const s of [-1,1]){
        const q=project(u+s*du,v+s*dv,z);
        pool(road,q.x,q.y,q.k*(type==='scooter'?.26:.17),q.k*.058,colour,alpha*.89*(1-soft));
      }
    }
    if(soft<1)pool(road,pos.x,pos.y,width*k,depth*k,colour,alpha*.88*(1-soft));
    pool(road,pos.x,pos.y,width*k*(1.29-.11*soft),depth*k*(1.85-.37*soft),colour,alpha*(.43+.51*soft));
    if(direct<.03)return;
    const [x,y,h]=p.sun,d=height/Math.max(.16,h);
    const q=project(u-x*d,v-y*d,z);
    const dx=q.x-pos.x,dy=q.y-pos.y,length=Math.hypot(dx,dy);
    if(length<.1)return;
    const rx=width*k,ry=depth*k*1.36;
    const extent=Math.hypot(rx*dx,ry*dy)/length;
    const side=Math.hypot(rx*dy,ry*dx)/length;
    road.save();
    road.translate(pos.x+dx*.45,pos.y+dy*.45);
    road.rotate(Math.atan2(dy,dx));
    pool(road,0,0,extent+length*.71,side,colour,alpha*direct*.73);
    road.restore();
  }

  // Le foyer virtuel se trouve sous l'asphalte. L'irrégularité du film,
  // échantillonnée dans eau.webp, reste fixe quand le foyer se déplace.
  function reflection(u,v,z,height,colour,strength){
    if(wet<.005)return;
    const pos=project(u,v,z-height);
    const k=pos.k,spread=Math.min(1.7,.74+height*.48);
    const soft=softness(v);
    pool(water,pos.x,pos.y,(.308-.044*soft)*k,spread*k,colour,(.52+.42*soft)*strength);
    if(soft<1)pool(water,pos.x,pos.y,.138*k,spread*k*.81,colour,.81*(1-soft)*strength);
  }
  function actor(a,material,model,scale=1){
    const {type,u,v,z,angle}=a;
    const kick=type==='kick';
    const car=type!=='bike'&&!kick&&type!=='scooter'&&type!=='walk';
    const shape=car?bodywork(type):null;
    const {sun,alpha,tailPower,turn}=material;
    shadow(a,shape,sun,alpha,model,scale);
    if(a.kind==='dog'&&Number.isFinite(a.dogX)){
      const x=section(a.dogX).centre-a.dogY;
      const q=project(x,a.dogX,sol(x,a.dogX));
      pool(road,q.x,q.y,.315*q.k,.092*q.k,'#0b101a',alpha*.76);
    }
    if(a.parked||type==='walk')return;
    const c=Math.cos(angle),s=Math.sin(angle);
    const [w,arriere,h]=car?foyer(shape,false):[0,-optiques[type][0],optiques[type][1]];
    const [phare,avant,height]=car?foyer(shape,true):[0,optiques[type][2],optiques[type][3]];
    const visibility=Math.exp(-2.09*(v+12)/view.visibility);
    const main=night*visibility*(type==='bike'||kick?.28:1);
    // Dans le virage, faire apparaître la vitre du phare et sa traînée
    // au même rythme, avant que la voiture ne présente tout son profil.
    const facing=main*(1-smooth(0,.24,c));
    // Deux lobes courts devant les pare-chocs, jusque dans la transversale.
    for(const side of car?[-1,1]:[0]){
      const x=u+side*w*c+arriere*s,y=v-side*w*s+arriere*c;
      const pos=project(x,y,z+h);
      const amber=turn&&side>0&&a.signal==null;
      const power=visibility*(amber?1.41:Math.min(1.8,tailPower));
      const colour=amber?bulbs.orange:rear;
      if(c>-.08){
        sources.push({pos,colour,size:pos.k*(car?.103:.083),power});
        reflection(x,y,z,h,colour,power);
        pool(road,pos.x,pos.y+pos.k*(h+.139),pos.k*.64,pos.k*.21,colour,power*.13);
      }
      if(a.signal!=null&&side*turn>0){
        // Le clignotant possède son propre foyer, au-dessus du feu rouge.
        // Son halo et son reflet peuvent coexister avec ceux du frein.
        const [dx,dy,h0]=foyer(shape,c<=-.08,true);
        const u0=u+turn*dx*c+dy*s,v0=v-turn*dx*s+dy*c;
        const pos=project(u0,v0,z+h0);
        sources.push({pos,colour:bulbs.orange,size:pos.k*.12,power:visibility*1.41});
        reflection(u0,v0,z,h0,bulbs.orange,visibility*1.41);
      }
      if(main<.008)continue;
      const X=u+side*phare*c+avant*s,Y=v-side*phare*s+avant*c;
      const front=project(X,Y,z+height);
      if(facing>.004){
        sources.push({pos:front,colour:white,size:pos.k*.115,power:facing});
        reflection(X,Y,z,height,white,facing);
      }
      for(const d of [3.1,7.44,12.41]){
        const q=project(X+d*s,Y+d*c,z);
        pool(road,q.x,q.y,q.k*(1.1+.13*d+Math.abs(s)*2.1),q.k*(.454+.13*Math.abs(s)),
          white,main*(.161-.006*d));
      }
    }
  }

  function finish(states){
    for(let i=0;i<signals.length;i++){
      const signal=signals[i],state=states[i],colour=bulbs[state];
      const [u,v,z]=lensPosition(signal,state==='rouge'?2:state==='orange'?1:0);
      const pos=project(u,v,z);
      const power=Math.exp(-2.09*pos.depth/view.visibility);
      sources.push({pos,colour,size:pos.k*.139,power:power*(1+.36*night),signal:true});
      // Refléter la lentille allumée dans le plan de la chaussée. Le film
      // découpe la traînée à la bordure, même si son centre tombe sur le trottoir.
      const level=section(v).z;
      reflection(u,v,level,z-level,colour,power*night*.69);
    }
    mask(road,ground);
    if(wet>.005)mask(water,film);
  }
  function lights(buffer){
    const c=halos;
    c.clearRect(left,top,w,h);
    c.globalCompositeOperation='lighter';
    for(const {pos,colour,size,power,signal} of sources){
      const amount=power*buffer.coverage(pos,size);
      if(amount<.004)continue;
      flare(c,pos,colour,size,amount);
      if(signal)pool(c,pos.x,pos.y,size*.67,size*.67,'#fffada',amount*.63);
    }
    for(const pos of lamps){
      const size=Math.sqrt(pos.n)*.736;
      flare(c,pos,gold,size,p.lamps*.398*Math.exp(-2.09*pos.distance/view.visibility));
    }
  }
  return {develop,begin,actor,finish,save,lights,road:road.canvas,water:water.canvas,halos:halos.canvas};

}
