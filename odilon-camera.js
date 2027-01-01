// Déplacer la fenêtre sur le capteur complet. Un seul recadrage pour la rue,
// ses reflets, les silhouettes et les précipitations.
export function panCamera(canvas){
  const pointers=new Map();
  const initial=1.1;
  let x=0,y=0,zoom=initial,scale;
  const bound=(n,m)=>Math.max(-m,Math.min(m,n));
  function paint(){
    const {clientWidth:w,clientHeight:h}=canvas.parentElement;
    scale=zoom*Math.max(w/canvas.width,h/canvas.height);
    x=bound(x,Math.max(0,(canvas.width-w/scale)/2));
    y=bound(y,Math.max(0,(canvas.height-h/scale)/2));
    canvas.style.transform='translate('+w/2+'px,'+h/2+'px) scale('+scale+') translate('+
      (x-canvas.width/2)+'px,'+(y-canvas.height/2)+'px)';
  }
  function move(dx,dy){
    x+=dx/scale;y+=dy/scale;paint();
  }
  function magnify(ratio,u=innerWidth/2,v=innerHeight/2){
    const next=Math.max(1,Math.min(3,zoom*ratio));
    const delta=(zoom/next-1)/scale;
    x+=(u-innerWidth/2)*delta;y+=(v-innerHeight/2)*delta;
    zoom=next;paint();
  }
  function reset(){zoom=initial;x=y=0;paint()}
  function gesture(){
    const [a,b=a]=pointers.values();
    return {u:(a.clientX+b.clientX)/2,v:(a.clientY+b.clientY)/2,
      distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const before=gesture();
    pointers.set(e.pointerId,e);
    const {u,v,distance}=gesture();
    move(u-before.u,v-before.v);
    if(before.distance)magnify(distance/before.distance,u,v);
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    magnify(Math.exp(-e.deltaY*(e.deltaMode?.04:.0015)),e.clientX,e.clientY);
  },{passive:false});
  const actions={ArrowLeft:()=>move(72,0),ArrowRight:()=>move(-72,0),
    ArrowUp:()=>move(0,72),ArrowDown:()=>move(0,-72),
    '+':()=>magnify(1.2),'-':()=>magnify(1/1.2),Home:reset,'0':reset};
  for(const button of document.querySelectorAll('[data-key]')){
    button.onclick=actions[button.dataset.key];
    // Après un balayage, Chromium peut omettre le clic tactile. Le recentrage
    // reste identique si le clic arrive aussi. Ne pas doubler les pas de zoom.
    if(button.dataset.key==='0')button.onpointerup=e=>{
      if(e.pointerType==='touch'&&e.isPrimary&&
        button.contains(document.elementFromPoint(e.clientX,e.clientY)))reset();
    };
  }
  window.addEventListener('resize',paint);
  paint();
  return {key(k){if(Object.hasOwn(actions,k)){actions[k]();return true}},
    get state(){return {x,y,zoom}}};
}
