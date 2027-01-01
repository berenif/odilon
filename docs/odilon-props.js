import {sillSun} from './odilon-fenetre.js';
import {gustAt} from './odilon-paris.js';
import {blend,clamp,ease,hideout,mix,objects,smooth} from './odilon-stage.js';

// Détourage sur la même planche, avec un peu de marge pour les barbes.
const cuts={
  noisette:[100,84,330,358],cerneau:[565,98,397,330],
  // La fourche (245, 783) et non le centre de la boîte englobante
  // doit passer exactement entre les deux pointes du bec.
  plume:[1066,72,426,396,.69],brindille:[38,616,414,334],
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
  let angle=0,lift=0;
  if(carried){
    box.cx=bird.tip.x;
    box.cy=bird.tip.y;
    // Au contact, le rameau est encore à plat. Il s'incline sous son
    // poids après la levée, puis retrouve la pente de la pierre.
    const lifted=1-life.reach;
    angle=lifted*(id==='brindille'?.3*Math.cos(bird.a.turn)+.07*bird.a.roll+.004*clamp(bird.a.surge,-15,15):.07*bird.a.nod);
  }else if(moving<1){
    const roll=Math.sin(Math.PI*moving);
    lift=roll*box.h*(id==='feuille'?.71:.09);
    box.cy-=lift;
    angle=id==='feuille'?.56*roll:Math.sign(life.w.bird.face)*Math.PI*2*moving;
  }
  return {...box,id,angle,lift,carried:!!carried};
}

// Une extrémité de la feuille est retenue par la pierre. La pointe
// remonte au passage du bec puis retombe sur la noisette.
function shelter(ctx,f,life,art,bird,fore,reduced,light){
  const task=life.task?.kind;
  const hiding=task==='cache'&&life.current?.reach==='dest';
  const finding=task==='reprise'&&life.current?.reach==='source';
  const p=life.w.cache??(task==='cache'?life.task.dest:hideout);
  const {cx,cy,y,s}=f.prop('noisette',p);
  const lift=hiding||finding?smooth(.14,.94,life.reach):0;
  if(fore!==!!(bird&&(lift>.001||y>bird.feet.y+6*s)))return;
  const {night,blue,wet,wind,shade:cloud}=light;
  const sunlit=sillSun(light,f,cx,y);
  const shade=.2+.68*night+.26*blue+.11*wet+.08*cloud;
  const gust=reduced?0:Math.abs(gustAt(life.t-.16,wind,light.turbulence));
  const air=(1-.81*wet)*smooth(.14,.79,gust);
  const flutter=-air*(.084+.071*Math.sin(life.t*12.2+.63*Math.sin(life.t*5.7)));
  const raised=.21-.064*Number(!!life.w.cache)*(1-lift);
  const angle=raised-.58*lift+flutter;
  const shadow=.47+.23*sunlit-.16*wet;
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
    ctx.drawImage(art.noisette,-12,(cy-y)/s-12,24,24);
    ctx.globalAlpha=show*clamp(shade+.21);
    ctx.drawImage(art.noisetteShadow,-12,(cy-y)/s-12,24,24);
    ctx.globalAlpha=1;
  }
  leaf(art.feuille,1,angle);
  leaf(art.feuilleShadow,shade,angle);
  ctx.restore();
}

export function paintTraces(ctx,frame,life,art,bird,fore,reduced,light){
  const {night,blue,wet,soleil,shade:cloud}=light;
  // Les petites trouvailles sont souvent réduites à un dixième de la
  // planche. Filtrer les détails fins même pendant une rotation du bec.
  ctx.save();
  ctx.imageSmoothingQuality='high';
  for(const id of objects){
    const p=placement(life,id,frame,bird);
    if(!p||fore!==(p.carried||!!bird&&p.y>bird.feet.y+6*p.s))continue;
    const {w,h,cx,cy,angle,lift,carried}=p;
    const x=cx/frame.w;
    const sunlit=carried?light.sunlit:sillSun(light,frame,cx,p.y);
    const cast=(light.projection?.[0]??-1)*sunlit;
    const shadow=.46+.27*sunlit-.17*wet;
    if(!carried){
      const flat=id!=='noisette'&&id!=='cerneau';
      if(flat){
        // La feuille se soulève, son ombre reste sur l'appui et se raccourcit.
        const floor=cy+lift+(id==='brindille'?1.31:1.75)*p.s;
        ctx.save();
        ctx.beginPath();ctx.rect(frame.left,frame.seam,frame.right-frame.left,frame.apron-frame.seam);ctx.clip();
        ctx.translate(cx+p.s*(-.9+cast*1.6)+cast*lift,floor);
        ctx.scale(Math.cos(angle),1);
        ctx.globalAlpha=shadow*(1-.5*lift/h);
        ctx.drawImage(art[id+'Soft'],-w*.5,-h*.5,w,h);
        ctx.restore();
      }else{
        const projected=clamp(cast*.36,-1.47,1.47);
        haze(ctx,cx+w*(projected-.08),p.y-h*.04,w*(.84+.3*soleil+Math.abs(projected)),h*.39,'#1c150f',shadow*.7);
        haze(ctx,cx,p.y-h*.06,w*.56,h*.17,'#0f0b0c',.91);
      }
      if(wet>.06){
        // Réfléchir la pose entière autour de la pierre. Si l'axe tourne
        // avec la noisette, le reflet passe au-dessus d'elle à mi-tour.
        ctx.save();
        ctx.translate(cx,p.y);ctx.scale(1,-.91);
        ctx.translate(0,cy-p.y);ctx.rotate(angle);
        ctx.globalAlpha=wet*.14*(1-night);
        ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(cx,cy);ctx.rotate(angle);
    const shade=.09+night*(.74+.05*x)+blue*.3+wet*.13+.11*cloud;
    ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
    // Le même masque donne une teinte chaude à l'objet sur les
    // navigateurs où le filtre CSS du canevas est indisponible.
    if(shade>.014){
      ctx.globalAlpha=clamp(shade);
      ctx.drawImage(art[id+'Shadow'],-w*.5,-h*.5,w,h);
    }
    ctx.restore();
  }
  shelter(ctx,frame,life,art,bird,fore,reduced,light);
  ctx.restore();
}
