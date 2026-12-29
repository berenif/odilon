import {blend,clamp,ease,hideout,mix,objects,smooth} from './odilon-stage.js';

// Détourage sur la même planche, avec un peu de marge pour les barbes.
const cuts={
  noisette:[100,84,330,358],cerneau:[565,98,397,330],
  plume:[1066,72,426,396,.69],brindille:[38,616,414,289],
  feuille:[521,639,472,272],bouton:[1074,564,405,404]
};

export function tiles(sheet){
  const bits={};
  for(const [id,[x,y,w,h,angle=0]] of Object.entries(cuts)){
    const c=bits[id]=document.createElement('canvas');
    c.width=angle?564:w;c.height=angle?282:h;
    const g=c.getContext('2d');
    g.translate(c.width*.5,c.height*.5);
    g.rotate(angle);
    g.drawImage(sheet,x,y,w,h,-.5*w,-.5*h,w,h);
    const shadow=bits[id+'Shadow']=document.createElement('canvas');
    shadow.width=c.width;shadow.height=c.height;
    const b=shadow.getContext('2d');
    b.drawImage(c,0,0);
    b.globalCompositeOperation='source-in';
    b.fillStyle='#140d0a';
    b.fillRect(0,0,c.width,c.height);
    if(['brindille','plume','feuille'].includes(id)){
      // Le contour de l'ombre ne change pas avec l'angle de chute.
      // Le flou se calcule une fois à la résolution de la planche.
      const soft=bits[id+'Soft']=document.createElement('canvas');
      soft.width=c.width;soft.height=c.height;
      const penumbra=soft.getContext('2d');
      if('filter' in penumbra){
        penumbra.filter='blur(6px)';
        penumbra.drawImage(shadow,0,0);
      }else{
        penumbra.globalAlpha=.22;
        for(let i=0;i<8;i++)penumbra.drawImage(shadow,4*Math.cos(2.4*i),6*Math.sin(2.4*i));
      }
    }
  }
  return bits;
}
export function haze(g,x,y,w,h,colour,opacity){
  if(opacity<.003||w<=0||h<=0)return;
  g.save();
  g.translate(x,y);
  g.scale(w,h);
  const a=g.createRadialGradient(0,0,0,0,0,1);
  a.addColorStop(0,colour);
  a.addColorStop(.38,colour+'ab');
  a.addColorStop(1,colour+'00');
  g.fillStyle=a;
  g.globalAlpha*=clamp(opacity);
  g.fillRect(-1,-1,2,2);
  g.restore();
}

// L'objet reste à son point de contact entre les deux mandibules. La
// rotation du rameau et sa petite oscillation cessent dès la dépose.
function placement(life,id,frame,bird){
  const item=life.w.items[id];
  const carried=life.carry===id&&bird;
  if(!carried&&!item.active)return;
  const {loose,t}=life;
  const moving=loose?.id===id?clamp((t-loose.at)/loose.duration):1;
  const loc=moving===1?item:blend(loose.from,item,ease(moving));
  const box=frame.prop(id,loc);
  let angle=0;
  if(carried){
    box.cx=bird.tip.x;
    box.cy=bird.tip.y;
    angle=id==='brindille'?.3*Math.cos(bird.a.turn)+.074*Math.sin(6.6*t):.07*bird.a.nod;
  }else if(moving<1){
    const roll=Math.sin(Math.PI*moving);
    box.cy-=roll*box.h*(id==='feuille'?.71:.09);
    angle=id==='feuille'?.56*roll:Math.sign(life.w.bird.face)*Math.PI*2*moving;
  }
  return {...box,id,angle,carried:!!carried};
}

// Une extrémité de la feuille est retenue par la pierre. La pointe
// remonte au passage du bec puis retombe sur la noisette.
function shelter(ctx,f,life,art,bird,fore,reduced){
  const task=life.task?.kind;
  const hiding=task==='cache'&&life.current?.reach==='dest';
  const finding=task==='reprise'&&life.current?.reach==='source';
  const p=life.w.cache??(task==='cache'?life.task.dest:hideout);
  const {cx,cy,y,s}=f.prop('noisette',p);
  const lift=hiding||finding?smooth(.14,.94,life.reach):0;
  if(fore!==!!(bird&&(lift>.001||y>bird.feet.y+6*s)))return;
  const {night,blue,rain,soleil}=life.weather;
  const shade=.12+.48*night+.19*blue+.17*rain;
  const air=(1-.81*rain)*Math.abs(life.weather.wind);
  const flutter=reduced?0:air*.029*Math.sin(life.t*4.85+.9*Math.sin(life.t*7.7));
  const raised=.21-.064*Number(!!life.w.cache)*(1-lift);
  const angle=raised-.58*lift+flutter;
  const shadow=.53+.26*soleil-.23*rain;
  const leaf=(surface,alpha,turn)=>{
    ctx.save();
    ctx.globalAlpha=clamp(alpha);
    ctx.translate(-34,1);
    ctx.rotate(turn);
    ctx.drawImage(surface,-15,-24,83,27.8);
    ctx.restore();
  };
  ctx.save();
  ctx.translate(cx,y);ctx.scale(s,s);
  haze(ctx,0,1.9,41,6,'#24190f',.68-.45*lift);
  leaf(art.feuilleSoft,shadow*(1-.58*lift),.28);
  if(life.w.cache&&lift>.01){
    const show=smooth(.03,.59,lift);
    haze(ctx,0,0,13,4,'#0e0906',.81*show);
    ctx.globalAlpha=show;
    ctx.drawImage(art.noisette,-9.5,(cy-y)/s-10,19,20);
    ctx.globalAlpha=show*clamp(shade+.21);
    ctx.drawImage(art.noisetteShadow,-9.5,(cy-y)/s-10,19,20);
    ctx.globalAlpha=1;
  }
  leaf(art.feuille,1,angle);
  leaf(art.feuilleShadow,shade,angle);
  ctx.restore();
}

export function paintTraces(ctx,frame,life,art,bird,fore,reduced){
  const {night,blue,rain,soleil}=life.weather;
  for(const id of objects){
    const p=placement(life,id,frame,bird);
    if(!p||fore!==(p.carried||!!bird&&p.y>bird.feet.y+6*p.s))continue;
    const {w,h,cx,cy,angle,carried}=p;
    const x=cx/frame.w;
    const shadow=.54+.25*soleil-.26*rain;
    if(!carried){
      const flat=id!=='noisette'&&id!=='cerneau';
      if(flat){
        const floor=cy+(id==='brindille'?1.31:1.75)*p.s;
        ctx.save();
        ctx.translate(cx+p.s*1.6,floor);
        ctx.rotate(angle);
        ctx.globalAlpha=shadow;
        ctx.drawImage(art[id+'Soft'],-w*.5,-h*.5,w,h);
        ctx.restore();
      }else{
        haze(ctx,cx+w*.17,p.y-h*.04,w*(.9+.3*soleil),h*.39,'#1c150f',shadow*.7);
        haze(ctx,cx,p.y-h*.06,w*.56,h*.17,'#0f0b0c',.91);
      }
    }
    ctx.save();
    ctx.translate(cx,cy);ctx.rotate(angle);
    if(!carried&&rain>.12){
      ctx.save();
      ctx.translate(0,h);ctx.scale(1,-.91);
      ctx.globalAlpha=rain*.124;
      ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
      ctx.restore();
    }
    const shade=night*(.39+.38*x)+blue*.27+rain*.14;
    ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
    // Le même masque donne une teinte chaude à l'objet sur les
    // navigateurs où le filtre CSS du canevas est indisponible.
    if(shade>.014){
      ctx.globalAlpha=clamp(shade);
      ctx.drawImage(art[id+'Shadow'],-w*.5,-h*.5,w,h);
    }
    ctx.restore();
  }
  shelter(ctx,frame,life,art,bird,fore,reduced);
}
