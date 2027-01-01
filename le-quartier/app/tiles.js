import {texture,mips} from './gpu.js'
import {clamp,ease,string2} from './math.js'

// The close-up cache is indexed in the overscan film, independent of DPR,
// aspect ratio, clock and position in the neighbourhood.
export function pageKeys(view,meta,capacity){
  const {columns:n,rows:m}=meta,[x,y,w,h]=view.uv
  const queue=[]
  for(let j=Math.floor(y*m);j<Math.min(m,Math.ceil((y+h)*m));j++){
    for(let i=Math.floor(x*n);i<Math.min(n,Math.ceil((x+w)*n));i++){
      if(i<0||j<0)continue
      const d=((i+.5)/n-x-w*.5)**2+(((j+.5)/m-y-h*.5)*.5625)**2
      queue.push([d,j*n+i])
    }
  }
  return queue.sort((a,b)=>a[0]-b[0]).slice(0,capacity).map(x=>x[1])
}
export class DetailCache{
  constructor(gl,library,field,repaint=()=>{}){
    this.gl=gl;this.library=library;this.field=field;this.repaint=repaint
    this.capacity=field.quality.closeSlots??12
    this.slots=new Int32Array(40).fill(-1)
    this.keys=new Int32Array(this.capacity).fill(-1)
    this.live=false;this.revision=-1;this.amount=0;this.completed=0
    this.wanted=[];this.pending=new Set()
    this.failures=new Set()
    this.active=0;this.serial=0
  }
  async prepare(){
    const meta=await this.library.json('bakes/tiles.json')
    if(this.disposed)return
    if(meta.rows!==5||meta.columns!==8)throw Error('Incorrect tile grid')
    this.meta=meta
    this.catalog=new Map(meta.pages.map(row=>[row.index,row]))
    this.available=meta.pages.length
    const [w,h]=meta.full
    this.area=[meta.size[0]/w,meta.size[1]/h,meta.padding/w,meta.padding/h]
    this.preview=!!(this.field.compact&&meta.compact&&meta.pages.every(p=>p.preview))
    this.live=true
  }
  allocate(){
    const [w,h]=this.preview?this.meta.compact:this.meta.full,gl=this.gl
    this.array=texture(gl,w,h,{format:gl.R8,channels:gl.RED,layers:this.capacity,levels:3})
    this.memory=w*h*this.capacity*1.3125
    // Colour management was disabled when decoding the greyscale detail band.
    const element=document.createElement('canvas')
    element.width=w;element.height=h
    this.surface=element.getContext('2d',{willReadFrequently:true,alpha:false})
    this.grey=new Uint8Array(w*h)
    this.field.pages=this
  }
  plan(view,now=performance.now(),force=false){
    if(!this.live||this.disposed||this.capacity<1)return
    const size=this.gl.drawingBufferWidth/(this.field.stone.w*view.uv[2])
    if(!force&&this.revision===view.revision&&this.density===size)return
    this.revision=view.revision;this.density=size
    const amount=ease(1.48,2.52,view.zoom)*(.651+.362*ease(.76,2.15,size))
    this.amount=amount
    this.wanted=amount>.001?pageKeys(view,this.meta,this.capacity).filter(id=>this.catalog.has(id)):[]
    if(!this.wanted.length)return
    if(!this.array)this.allocate()
    clearTimeout(this.timer)
    if(force)this.fill()
    else this.timer=setTimeout(()=>this.fill(),94)
  }
  fill(){
    if(this.disposed||!this.array)return
    const todo=this.wanted.filter(id=>!this.pending.has(id)&&!this.failures.has(id)&&!this.keys.includes(id))
    while(todo.length&&this.active<2){
      const id=todo.shift()
      this.pending.add(id);this.active++
      const entry=this.catalog.get(id)
      this.library.picture('bakes/'+(this.preview?entry.preview:entry).file).then(im=>{
        try{
          if(!this.disposed&&this.wanted.includes(id)){
            this.install(id,im)
            this.completed++
          }
        }finally{im.close()}
      }).catch(e=>{
        console.warn('Le Quartier, close-up '+string2(id),e.message)
        this.failures.add(id)
      }).finally(()=>{
        this.active--;this.pending.delete(id)
        this.fill()
      })
    }
    if(!this.active&&this.dirty){
      mips(this.gl,this.array)
      this.dirty=false
      for(const [i,id] of this.keys.entries())if(id!==-1)this.slots[id]=i
      this.repaint()
    }
  }
  install(id,image){
    const t=this.array,gl=this.gl,ctx=this.surface
    let layer=this.keys.indexOf(-1)
    if(layer<0)layer=this.keys.findIndex(key=>!this.wanted.includes(key))
    if(layer<0)throw Error('Tile page table overflow')
    if(image.width!==t.w||image.height!==t.h)throw Error('Tile size')
    if(this.keys[layer]!==-1)this.slots[this.keys[layer]]=-1
    this.keys[layer]=id
    ctx.drawImage(image,0,0)
    const raw=ctx.getImageData(0,0,t.w,t.h).data,grey=this.grey
    for(let k=0;k<grey.length;k++)grey[k]=raw[k*4]
    gl.bindTexture(t.target,t.id)
    gl.texSubImage3D(t.target,0,0,0,layer,t.w,t.h,1,t.channels,t.type,grey)
    gl.bindTexture(t.target,null)
    this.dirty=true
  }
  async ready(view){
    this.plan(view,performance.now(),true)
    while(!this.disposed&&(this.active||this.pending.size))await new Promise(r=>setTimeout(r,16))
    return this.wanted.every(id=>this.slots[id]>=0)
  }
  dispose(){
    this.disposed=true
    clearTimeout(this.timer)
    this.array?.free()
    this.surface=null;this.grey=null
    if(this.field.pages===this)this.field.pages=null
  }
}
