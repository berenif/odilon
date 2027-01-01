import {sillSun} from './odilon-fenetre.js';
import {gustAt} from './odilon-paris.js';
import {blend,clamp,clipStone,ease,hideout,mix,objects,smooth} from './odilon-stage.js';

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

const inFront=(bird,p,raised)=>!!bird&&(!!raised||p.y>bird.feet.y+6*p.s);

// L'objet reste à son point de contact entre les deux mandibules. La
// rotation du rameau et sa petite oscillation cessent dès la dépose.
function placement(life,id,frame,bird,open){
  const item=life.w.items[id];
  const carried=life.carry===id&&bird;
  const cached=id==='noisette'&&life.w.cache;
  const opacity=cached?smooth(.03,.59,open):1;
  if(!opacity||!carried&&!cached&&!item.active)return;
  const {loose,t}=life;
  const moving=loose?.id===id?clamp((t-loose.at)/loose.duration):1;
  // Le bec change de profondeur avec l'oiseau. Garder la taille du
  // point de départ ferait sauter les extrémités du rameau à la dépose.
  const resting=cached||item;
  const loc=carried?life.w.bird:moving===1?resting:blend(loose.from,resting,ease(moving));
  const box=frame.prop(id,loc);
  let angle=0,lift=0;
  if(carried){
    lift=Math.max(0,box.cy-bird.tip.y);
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
  // Au changement de prise, l'objet est encore posé. Faire disparaître
  // son ombre et son reflet avec sa hauteur au-dessus de la pierre.
  const contact=1-smooth(0,box.h,lift);
  const covered=id==='noisette'&&open>0;
  // Ne pas permuter le bec et l'objet en plein contact. Changer de
  // plan pendant l'approche et le retrait, quand le bec est dégagé.
  const taking=life.task?.id===id&&life.reach>0&&
    (life.current?.mode==='take'||life.current?.mode==='put');
  const front=inFront(bird,box,carried||covered||taking);
  return {...box,angle,lift,contact,opacity,covered,front};
}

const leafShade=light=>.2+.68*light.night+.26*light.blue+.11*light.wet+.08*light.shade;

// Une extrémité de la feuille est retenue par la pierre. La pointe
// remonte au passage du bec puis retombe sur la noisette.
function shelter(ctx,f,life,art,bird,fore,time,light,lift){
  const task=life.task?.kind;
  const p=life.w.cache??(task==='cache'?life.task.dest:hideout);
  const box=f.prop('noisette',p);
  if(fore!==inFront(bird,box,lift))return;
  const {cx,y,s}=box;
  const {wet,wind}=light;
  const sunlit=sillSun(light,f,cx,y);
  const shade=leafShade(light);
  // Le bec suit l'action, mais la pointe libre partage le vent de l'olivier.
  const gust=Math.abs(gustAt(time-.16,wind,light.turbulence));
  const air=(1-.81*wet)*smooth(.14,.79,gust);
  const flutter=-air*(.084+.071*Math.sin(time*12.2+.63*Math.sin(time*5.7)));
  const raised=.21-.064*Number(!!life.w.cache)*(1-lift);
  const angle=raised-.58*lift+flutter;
  const shadow=.47+.23*sunlit-.16*wet;
  const leaf=(surface,alpha,turn)=>{
    ctx.save();
    ctx.globalAlpha=clamp(alpha);
    ctx.translate(cx-34*s,y+s);
    ctx.scale(s,s);
    ctx.rotate(turn);
    ctx.drawImage(surface,-15,-24,83,27.8);
    ctx.restore();
  };
  ctx.save();
  clipStone(ctx,f);
  haze(ctx,cx,y+1.9*s,41*s,6*s,'#24190f',.68-.45*lift);
  leaf(art.feuilleSoft,shadow*(1-.58*lift),.28);
  ctx.restore();
  leaf(art.feuille,1,angle);
  leaf(art.feuilleShadow,shade,angle);
}

export function paintTraces(ctx,frame,life,art,bird,fore,airTime,light){
  const {night,blue,wet,soleil,shade:cloud}=light;
  const hiding=life.task?.kind==='cache'&&life.current?.reach==='dest';
  const finding=life.task?.kind==='reprise'&&life.current?.reach==='source';
  const open=hiding||finding?smooth(.14,.94,life.reach):0;
  // Les petites trouvailles sont souvent réduites à un dixième de la
  // planche. Filtrer les détails fins même pendant une rotation du bec.
  ctx.save();
  ctx.imageSmoothingQuality='high';
  for(const id of objects){
    const p=placement(life,id,frame,bird,open);
    if(!p||fore!==p.front)continue;
    const {w,h,cx,cy,angle,lift,contact,opacity,covered}=p;
    const x=cx/frame.w;
    const sunlit=contact?sillSun(light,frame,cx,p.y):0;
    const cast=(light.projection?.[0]??-1)*sunlit;
    const shadow=.46+.27*sunlit-.17*wet;
    if(contact){
      ctx.save();
      clipStone(ctx,frame);
      const flat=id!=='noisette'&&id!=='cerneau';
      if(covered)haze(ctx,cx,p.y,13*p.s,4*p.s,'#0e0906',.81*contact*opacity);
      else if(flat){
        // La feuille se soulève, son ombre reste sur l'appui et se raccourcit.
        const floor=cy+lift+(id==='brindille'?1.31:1.75)*p.s;
        ctx.save();
        ctx.translate(cx+p.s*(-.9+cast*1.6)+cast*lift,floor);
        ctx.scale(Math.cos(angle),1);
        ctx.globalAlpha=contact*shadow;
        ctx.drawImage(art[id+'Soft'],-w*.5,-h*.5,w,h);
        ctx.restore();
      }else{
        const projected=clamp(cast*.36,-1.47,1.47);
        haze(ctx,cx+w*(projected-.08),p.y-h*.04,w*(.84+.3*soleil+Math.abs(projected)),h*.39,'#1c150f',contact*shadow*.7);
        haze(ctx,cx,p.y-h*.06,w*.56,h*.17,'#0f0b0c',contact*.91);
      }
      if(!covered&&wet>.06){
        // Réfléchir la pose entière autour de la pierre. Si l'axe tourne
        // avec la noisette, le reflet passe au-dessus d'elle à mi-tour.
        ctx.translate(cx,p.y);ctx.scale(1,-.91);
        ctx.translate(0,cy-p.y);ctx.rotate(angle);
        ctx.globalAlpha=contact*wet*.14*(1-night);
        ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx,cy);ctx.rotate(angle);
    const base=.09+night*(.74+.05*x)+blue*.3+wet*.13+.11*cloud;
    const shade=covered?mix(base,leafShade(light)+.21,contact):base;
    ctx.globalAlpha=opacity;
    ctx.drawImage(art[id],-w*.5,-h*.5,w,h);
    // Le même masque donne une teinte chaude à l'objet sur les
    // navigateurs où le filtre CSS du canevas est indisponible.
    if(shade>.014){
      ctx.globalAlpha=opacity*clamp(shade);
      ctx.drawImage(art[id+'Shadow'],-w*.5,-h*.5,w,h);
    }
    ctx.restore();
  }
  shelter(ctx,frame,life,art,bird,fore,airTime,light,open);
  ctx.restore();
}
