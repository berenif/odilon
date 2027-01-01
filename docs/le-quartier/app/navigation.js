// Pointer positions stay in CSS pixels. View resolution may change separately.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function focus(points){
  const [a,b]=points.values()
  if(!a)return null
  return b?{x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(1,dist(a,b))}:a
}
const keys={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
export function navigation(canvas,view,ui){
  const pointers=new Map()
  let tap=null,last=0
  function move(e){
    if(!pointers.has(e.pointerId))return
    const here={x:e.clientX,y:e.clientY},before=focus(pointers)
    if(tap&&dist(tap,here)>5)tap=null
    pointers.set(e.pointerId,here)
    const next=focus(pointers)
    if(before.d&&next.d)view.scale(view.zoom*next.d/before.d,before.x,before.y)
    view.pan(before.x-next.x,before.y-next.y)
    ui.moved()
  }
  function down(e){
    if(e.button!==0||pointers.has(e.pointerId))return
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({preventScroll:true})
    const point={x:e.clientX,y:e.clientY}
    pointers.set(e.pointerId,point)
    tap=pointers.size===1?{...point,t:e.timeStamp,type:e.pointerType}:null
    if(!tap)ui.hide()
  }
  function up(e){
    if(!pointers.has(e.pointerId))return
    pointers.delete(e.pointerId)
    if(e.type==='pointerup'&&tap&&dist(tap,{x:e.clientX,y:e.clientY})<7){
      if(e.timeStamp-tap.t>527)ui.toggle(true)
      else if(last>0&&e.timeStamp-last<315){
        ui.reset()
        last=0
      }else{ui.reveal();last=e.timeStamp}
    }
    tap=null
  }
  function key(e){
    if(e.metaKey||e.altKey||e.ctrlKey)return
    if(e.key.toLowerCase()==='g'){
      if(!e.repeat)ui.toggle()
      e.preventDefault();return
    }
    if(ui.opened)return
    if(e.key==='Escape'){ui.hide();return}
    const step=keys[e.key]
    if(step){
      const size=Math.min(view.width,view.height)*(.085*(e.shiftKey?2.45:1))
      view.pan(step[0]*size,step[1]*size)
    }
    else if(e.key==='0'||e.code==='Numpad0'){ui.reset();e.preventDefault();return}
    else if(e.key==='='||e.key==='+')view.scale(view.zoom*1.25)
    else if(e.key==='-'||e.key==='_')view.scale(view.zoom/1.25)
    else return
    e.preventDefault()
    ui.moved()
  }
  function wheel(e){
    e.preventDefault()
    const delta=e.deltaMode===1?e.deltaY*21:e.deltaMode===2?e.deltaY*225:e.deltaY
    const scale=Math.exp(-delta*(e.ctrlKey?.008:.00181))
    view.scale(view.zoom*scale,e.clientX,e.clientY)
    ui.moved()
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,up)
  canvas.addEventListener('wheel',wheel,{passive:false})
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  window.addEventListener('keydown',key)
  window.addEventListener('blur',()=>{pointers.clear();tap=null})
  window.addEventListener('resize',()=>{view.resize(innerWidth,innerHeight);ui.resize()})
}

