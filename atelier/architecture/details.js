import {$,bind,buttons,loader,select,suns} from './vues.js';
import {clamp} from '../../docs/odilon-stage.js';
import measures from './mesures.json' with {type:'json'};

// Tous les centres et les hauteurs sont exprimés dans le même cliché de 3 312 × 4 416.
// Les valeurs négatives sont à gauche du cliché, dans l’extension du champ.
const subjects=[
  ['Portique',1440,3035,1080,'Notre-Dame-de-Lorette','Suivez l’ombre des colonnes sur les portes en retrait. Les façades proches masquent une partie du portique.'],
  ['Clocher',1408,2448,830,'Le clocher de Lorette','Repérez la flèche, les abat-sons et le retour de la corniche au-dessus des statues.'],
  ['Lucarne',2750,2450,720,'La lucarne d’angle','Observez la limite de l’ombre sous le cintre, sur la vitre en retrait et sur l’appui. Les taches de la pierre restent en place.'],
  ['Balcons de fonte',2682,3326,1270,'Les balcons de l’angle','Sur la façade en biais, comparez le reflet de la fonte et celui des vitres. Regardez le mur juste sous la dalle.'],
  ['Dôme d’ardoise',2970,2190,1120,'L’ardoise et le zinc','La courbure du toit reste lisible par les rangs d’ardoise. Le reflet se déplace sur les bandes de zinc.'],
  ['Terrasse ouest',442,3178,1610,'La terrasse à gauche','Comparez le garde-corps vitré, les globes et les ombres des plantations sur les dalles.'],
  ['Sacré-Cœur',1494,1112,1684,'Le Sacré-Cœur','À gauche, le beffroi avec sa grande ouverture. À droite, les coupoles et les arcades du dôme.'],
  ['Toits de Montmartre',816,1718,1350,'Les toits de la butte','Du château d’eau aux cheminées, comparez les toits successifs avec et sans brume supplémentaire.'],
  ['Rue Laffitte',1694,3740,1330,'Le couloir de la rue','Suivez la chaussée jusqu’aux marches. Les balcons en saillie et les murs latéraux délimitent la vue.'],
  ['Mur-rideau ouest',-1207,2880,2180,'Le prolongement à gauche','Observez le reflet des bâtiments dans le verre fumé et la ligne de la jardinière, jusqu’au pignon clair.'],
  ['Pavillon est',4290,2620,2332,'Le prolongement à droite','Les étages reculent par paliers. Observez les ombres des corniches et les fenêtres entre les pilastres.'],
  ['Baies de l’attique',5551,1764,2043,'Les bureaux de l’aile sud','Suivez les montants à l’angle des deux façades. Sur la rangée haute, on distingue les lames des stores à travers le verre.'],
  ['Parvis et square',1855,1527,910,'Sous les arcades du Sacré-Cœur','Repérez les arbres taillés devant l’aile droite et les paliers du square. Leurs contours restent en place dans la brume.']
];
function nearest(x,y){
  if(x < -220)return 9;
  if(y>1370&&y<1810&&x>1640&&x<2480)return 12;
  if(y < 1980 && x < 2640)return y<1380&&x>880 ? 6 : 7;
  if(x > 4730 && y < 2770)return 11;
  if(x > 3490)return 10;
  if(x > 2220)return y<2180?4:y<2790?2:3;
  if(x < 1125)return 5;
  return y<2635?1:y<3490?0:8;
}
function comparisons(sky){
  const sun=sky==='brume'?'jour':sky;
  return {
    light:['est','ouest','Sud-est · 17,5°','Sud-ouest · 17,5°'],
    model:['platre-'+sun,sun,'Plâtre · '+suns[sun],'Matières · '+suns[sun],
      'La géométrie, le soleil et la brume sont identiques. Le plâtre opaque remplace aussi le verre, le métal et les feuilles.'],
    photo:['photo','jour','Photographie · 2010','Modèle · jour voilé',
      'Même échelle, même point de vue. Les traits fins délimitent la photo si la loupe dépasse le cliché. Au-delà, les deux images montrent le modèle.'],
    air:['jour','brume','Jour voilé','Brume renforcée',
      'Le soleil est fixe. La brume varie avec la profondeur. Comparez les toits étagés avec les façades du premier plan.'],
    direct:['direct-est','direct-ouest','Direct · sud-est','Direct · sud-ouest',
      'Lumière diffuse directe à la même échelle, sans la couleur des surfaces ni les reflets. Le noir indique une ombre, un matériau sans diffusion ou le ciel.'],
    surface:['diffus',sun,'Couleur diffuse',suns[sun],
      'Le grain et les salissures sont visibles dans la couleur diffuse avant éclairage. Le verre, les métaux et le ciel peuvent y paraître noirs.']
  };
}

// La séparation découpe uniquement la deuxième vue à l'écran. Les coordonnées
// des deux tirages et le grossissement restent synchronisés pendant le geste.
function curtain(dialog,area,draw){
  const bar=$('divider'),toggle=$('overlay');
  let value=50;
  function move(next){
    value=Math.round(clamp(next,0,100));
    bar.setAttribute('aria-valuenow',String(value));
    area.style.setProperty('--division',value+'%');
  }
  function update(){
    const active=!bar.hidden;
    for(const [id,part] of [['first',value],['second',100-value]]){
      const label=$(id);
      label.style.visibility=active&&area.clientWidth*part/100<label.offsetWidth+20?'hidden':'';
    }
  }
  function set(active){
    dialog.classList.toggle('merge',active);
    toggle.setAttribute('aria-pressed',String(active));
    toggle.title=active?'Vues côte à côte · S':'Superposer les vues · S';
    bar.hidden=!active;
    move(50);
    draw();
    if(dialog.open)(active?bar:toggle).focus({preventScroll:true});
  }
  toggle.onclick=()=>set(bar.hidden);
  bar.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove=e=>{
    if(!bar.hasPointerCapture(e.pointerId))return;
    const box=area.getBoundingClientRect();
    move(100*(e.clientX-box.x)/box.width);
    update();
  };
  bar.onkeydown=e=>{
    const delta=e.shiftKey?10:1;
    const n={ArrowLeft:value-delta,ArrowRight:value+delta,ArrowDown:value-delta,
      ArrowUp:value+delta,Home:0,End:100,PageUp:value+10,PageDown:value-10}[e.key];
    if(n===undefined)return;
    e.preventDefault();
    e.stopPropagation();
    move(n);
    update();
  };
  return {update,reset:()=>set(false)};
}

export function loupe(){
  const dialog=$('detail'),spot=$('spot'),area=$('pair'),a=$('left'),b=$('right');
  const tile=measures.loupe;
  let index=0,mode='light',sky='jour',cx,cy,height,zoom=1,views,drag,requested;
  const overlay=curtain(dialog,area,()=>{drag=null;draw()});
  // La loupe gère les deux contacts et le trait par Pointer Events. Empêcher
  // le navigateur de prolonger le glissement sur la commande touchée ensuite.
  area.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
  const load=loader(area,error=>{
    requested=null;
    $('look').textContent='Cette vue n’a pas pu être ouverte. Essayez un autre éclairage.';
    console.error(error);
  });
  subjects.forEach(([label],i)=>spot.add(new Option(label,String(i))));
  const align=()=>{
    const [,x,y,base]=subjects[index];
    cx=x;
    cy=y;
    height=base;
    zoom=1;
  };
  function rect(){
    const w=a.clientWidth,h=a.clientHeight;
    const ratio=w/h;
    const H=height/zoom*Math.max(1,.93/ratio),W=H*ratio;
    const factor=Math.min(1,4416/H,2.4*4416/W);
    const width=W*factor,rows=H*factor;
    cx=clamp(cx,1656-1.2*4416+width/2,1656+1.2*4416-width/2);
    cy=clamp(cy,rows/2,4416-rows/2);
    return {u:cx-width/2,v:cy-rows/2,width,rows,w,h};
  }
  function draw(){
    if(!dialog.open||!a.clientHeight)return;
    const region=rect();
    const {u,v,width,rows}=region;
    // Au-delà du bord du tirage plus fin, revenir d’un seul tenant au champ
    // large. Aucun collage entre deux rendus sur le même bâtiment.
    const hd=['model','photo','light'].includes(mode)&&
      u>=tile.u&&v>=tile.v&&u+width<=tile.u+tile.width/tile.factor&&v+rows<=tile.v+tile.height/tile.factor;
    const [one,two,first,second,look]=comparisons(sky)[mode];
    const files=[one,two].map(id=>hd&&id!=='photo'?'loupe-'+id:id);
    const key=files.join('/');
    if(requested!==key){
      requested=key;
      load(files,(left,right)=>{
        views={key,left,right};
        draw();
      });
    }
    if(views?.key!==key)return;
    $('resolution').textContent=hd?'Détail HD':'Détails';
    $('first').textContent=first;
    $('second').textContent=second;
    $('look').textContent=look||subjects[index][5];
    overlay.update();
    const {left,right}=views;
    const {w,h}=region;
    const scale=Math.min(2048/Math.max(w,h),Math.max(1.5,devicePixelRatio));
    for(const [canvas,img] of [[a,left],[b,right]]){
      const cols=Math.round(w*scale),lines=Math.round(h*scale);
      if(canvas.width!==cols||canvas.height!==lines){
        canvas.width=cols;
        canvas.height=lines;
      }
      const ctx=canvas.getContext('2d',{alpha:false});
      const crop=photo=>{
        if(hd){
          const f=tile.factor;
          ctx.drawImage(photo,f*(u-tile.u),f*(v-tile.v),f*width,f*rows,0,0,cols,lines);
          return;
        }
        const f=photo.naturalHeight/4416;
        ctx.drawImage(photo,photo.naturalWidth/2+f*(u-1656),f*v,f*width,f*rows,0,0,cols,lines);
      };
      ctx.imageSmoothingQuality='high';
      if(img===$('vue-photo')){
        crop(right);
        ctx.drawImage(img,-u*cols/width,-v*lines/rows,3312*cols/width,4416*lines/rows);
        ctx.fillStyle='#ffe2ab';
        for(const x of [0,3312])ctx.fillRect(Math.round((x-u)*cols/width),0,2,lines);
      }else crop(img);
    }
    $('reset').textContent=zoom.toLocaleString('fr-FR',{maximumFractionDigits:2})+'×';
    $('minus').disabled=zoom<=.5;
    $('plus').disabled=zoom>=4;
  }
  function change(next){
    const outside=subjects[index][1]<0||subjects[index][1]>3312;
    const photo=Array.from(buttons('mode')).find(button=>button.dataset.mode==='photo');
    photo.disabled=outside;
    photo.title=outside?'En dehors de la photographie de 2010':'Cliché de Tangopaso';
    mode=outside&&next==='photo'?'light':next;
    select('mode',mode);
    drag=null;
    draw();
  }
  function subject(i,point){
    index=(i+subjects.length)%subjects.length;
    spot.value=String(index);
    align();
    if(point)[cx,cy]=point;
    $('zone-name').textContent=subjects[index][4];
    change(mode);
  }
  function scale(ratio,x=.5,y=.5){
    const before=rect(),next=clamp(zoom*ratio,.5,4);
    cx+=(x-.5)*before.width*(1-zoom/next);
    cy+=(y-.5)*before.rows*(1-zoom/next);
    zoom=next;
    draw();
  }
  bind('mode',change);
  $('prev').onclick=()=>subject(index-1);
  $('next').onclick=()=>subject(index+1);
  spot.onchange=()=>subject(Number(spot.value));
  $('leave').onclick=()=>dialog.close();
  $('minus').onclick=()=>scale(1/1.35);
  $('plus').onclick=()=>scale(1.35);
  $('reset').onclick=()=>{align();draw()};
  dialog.onkeydown=event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.target===spot)return;
    const key=event.key;
    if(key==='s'||key==='S'){
      if(!event.repeat)$('overlay').click();
    }
    else if(key==='ArrowLeft'||key==='ArrowRight')subject(index+(key==='ArrowLeft'?-1:1));
    else if(key==='+'||key==='=')scale(1.35);
    else if(key==='-')scale(1/1.35);
    else return;
    event.preventDefault();
  };
  // Ancrer le point de la ville sous le doigt, ou sous le milieu des deux
  // doigts pendant le pincement. Les deux images suivent le même mouvement.
  function gesture(){
    const [p,q=p]=drag.points.values();
    const box=drag.canvas.getBoundingClientRect();
    return {x:((p.x+q.x)/2-box.x)/box.width-.5,
      y:((p.y+q.y)/2-box.y)/box.height-.5,span:Math.max(1,Math.hypot(p.x-q.x,p.y-q.y))};
  }
  function anchor(){
    const {x,y,span}=gesture(),{width,rows}=rect();
    drag.base={u:cx+x*width,v:cy+y*rows,zoom,span};
  }
  for(const canvas of [a,b]){
    canvas.onpointerdown=e=>{
      if(e.button!==0||!views)return;
      if(drag&&(drag.points.size===2||drag.canvas!==canvas&&!dialog.classList.contains('merge')))return;
      drag??={canvas,points:new Map()};
      canvas.setPointerCapture(e.pointerId);
      drag.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      anchor();
    };
    canvas.onpointermove=e=>{
      if(!drag?.points.has(e.pointerId))return;
      drag.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const {base}=drag,{x,y,span}=gesture();
      zoom=clamp(base.zoom*span/base.span,.5,4);
      const {width,rows}=rect();
      cx=base.u-x*width;
      cy=base.v-y*rows;
      draw();
    };
    canvas.onlostpointercapture=e=>{
      if(!drag?.points.delete(e.pointerId))return;
      if(drag.points.size)anchor();
      else drag=null;
    };
    canvas.onwheel=e=>{
      if(e.ctrlKey||e.metaKey||!e.deltaY||!views)return;
      e.preventDefault();
      const bounds=canvas.getBoundingClientRect();
      scale(e.deltaY<0?1.15:1/1.15,(e.clientX-bounds.x)/bounds.width,(e.clientY-bounds.y)/bounds.height);
    };
  }
  new ResizeObserver(draw).observe(a);
  dialog.onclose=()=>{
    requested=views=drag=null;
    overlay.reset();
    load([],()=>{});
  };
  return (light,initial,point)=>{
    sky=light;
    mode=initial;
    dialog.showModal();
    subject(point?nearest(...point):index,point);
    dialog.scrollTop=0;
  };
}
