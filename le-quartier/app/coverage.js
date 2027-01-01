// Optional front-surface accelerator. This stage accepts the original
// triangles, rig transforms and projection. It emits depth, interpolated
// normals, material, coverage and colour. WebGL shades only occupied blocks.
import {texture,Program,quadBuffer,quadList} from './gpu.js'
import {BLOCK_VERTEX,BLOCK_FRAG,BLOCK_SHADOW} from './mesh-shaders.js'
import {dot} from './math.js'
const align=x=>Math.ceil(x/16)*16
function plane(eye,axis,scale,shift){
  return [axis[0]*scale,axis[1]*scale,axis[2]*scale,shift-dot(eye,axis)*scale]
}
export function cameraRows(camera,optics,rect,size,sun,wind,t){
  const {eye,right,up,back}=camera
  const [x,y,w,h]=rect,[W,H]=size
  return [...plane(eye,right,W/(optics.uFilm[0]*w),(.5-x)*W/w),
    ...plane(eye,up,-H/(optics.uFilm[1]*h),(.5-y)*H/h),
    ...plane(eye,back,-1,0),...sun,wind,t]
}
export class Coverage {
  static async prepare(mesh){
    const module=await WebAssembly.instantiate(await mesh.library.bytesOf('coverage.wasm'))
    return new Coverage(mesh,module.instance.exports)
  }
  constructor(mesh,api){
    this.mesh=mesh
    const gl=this.gl=mesh.gl
    this.api=api
    this.end=align(api.heap())
    this.scratch=0
    this.glLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE)
    this.colour=new Program(gl,'Sparse materials',BLOCK_VERTEX,BLOCK_FRAG)
    this.cast=new Program(gl,'Sparse shadows',BLOCK_VERTEX,BLOCK_SHADOW)
    this.vao=gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    this.list=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.list)
    this.corners=new Uint32Array(4*32768)
    this.indices=quadBuffer(gl,32768)
    gl.bufferData(gl.ARRAY_BUFFER,this.corners.byteLength,gl.DYNAMIC_DRAW)
    gl.vertexAttribPointer(0,2,gl.UNSIGNED_SHORT,false,4,0)
    gl.enableVertexAttribArray(0)
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)
  }
  require(bytes){
    const m=this.api.memory
    if(bytes>m.buffer.byteLength)m.grow(Math.ceil((bytes-m.buffer.byteLength)/65536))
    return m.buffer
  }
  store(set,v,i){
    const where=set.coverage={vertex:this.end,index:this.end+v.byteLength}
    this.end=align(where.index+i.byteLength)
    for(const entry of set.meshes){
      this.scratch=Math.max(this.scratch,entry.vertices*this.api.projectedSize())
      const lo=entry.first,hi=lo+entry.vertices
      if(hi>set.info.vertexCount||entry.start+entry.count>i.length)throw Error('Missing vertex range')
      for(let j=entry.start,e=j+entry.count;j<e;j++)if(i[j]<lo||i[j]>=hi)throw Error('Bad mesh index in '+entry.key)
    }
    const b=this.require(this.end)
    new Uint8Array(b,where.vertex,v.length).set(v)
    new Uint32Array(b,where.index,i.length).set(i)
  }
  begin(){
    const a=this.api,m=this.mesh
    new Float32Array(a.memory.buffer,a.poses(),m.count*768).set(m.bones.subarray(0,m.count*768))
    this.blocks=0;this.ms=0
  }
  pixels(kind,width,height){
    const a=this.api,m=this.mesh,gl=this.gl
    const row=cameraRows(m.scene.camera,m.field.uniforms,m.motion.uRect,[width,height],
      m.state.sun.direction,m.motion.uBreeze,m.motion.uTime)
    const capacity=Math.ceil(width/16)*Math.ceil(height/16)
    const limit=Math.min(this.glLimit*4,32768)
    let blocks=Math.min(capacity,Math.max(32,this.size||512),limit)
    const taps=(kind===0||kind===1)&&(m.quality.taps??4)>1?4:1
    const begin=align(this.end+this.scratch)
    new Float32Array(a.memory.buffer,a.camera(),row.length).set(row)
    for(;;){
      // Try the previous frame's footprint first. On growth start this
      // pass again with twice as much space, with no change to simulation.
      const bytes=begin+Math.max(blocks*4096*taps,(blocks+3)*4096)
      const buffer=this.require(bytes)
      a.begin(this.end,begin,blocks,width,height,kind,taps)
      let n=0,ok=true
      const object=batch=>{
        const first=batch.start+(kind===1?batch.opaque:0)
        const length=kind===1?batch.glassIndices:batch.opaque
        if(!length||kind<0&&!batch.casts||kind===2&&!batch.reflect)return true
        const src=batch.set.coverage
        for(let j=0;j<batch.queue.length;j++){
          if(!a.instance(src.vertex,src.index,batch.first,batch.vertices,first,length,batch.offset+j))return false
          n+=length/3
        }
        return true
      }
      let live=m.batches
      if(kind>=0&&a.restore&&!m.quality.noCache){
        // Cache coverage only. Sun, shop circuits, reflections and glass
        // are always evaluated from the current state. Do not retain any
        // moving actors, their shadows, or the wind-animated fabric.
        const slot=kind===2?'mirrored':kind===1?'panes':'still'
        const fixed=[],key=[width,height,taps,...m.motion.uRect]
        live=[]
        for(const b of m.batches){
          const item=b.queue[0]
          if(b.set.info.name!=='elements'||b.queue.length!==1||!item||item.moving||item.wind||item.palette||item.pose){
            live.push(b);continue
          }
          if(kind===1&&!b.glassIndices||kind===2&&!b.reflect)continue
          fixed.push(b)
          key.push(b.start,b.offset,...item.matrix)
          if(kind===2)key.push(item.ground||0)
        }
        const cache=this[slot]
        if(cache&&cache.key.length===key.length&&key.every((v,i)=>cache.key[i]===v)&&cache.count<=blocks){
          new Uint32Array(buffer,a.tiles(),cache.count).set(cache.xy)
          new Uint8Array(buffer,begin,cache.bytes.length).set(cache.bytes)
          ok=!!a.restore(cache.count)
          n+=cache.triangles
          this.hits=(this.hits||0)+1
        }else{
          this[slot]=null
          for(const batch of fixed)if(!object(batch)){ok=false;break}
          const count=a.occupied(),cost=count*4096*taps
          if(ok&&cost<=(kind===0?16:4)*1024*1024){
            this[slot]={key,count,triangles:n,xy:new Uint32Array(buffer,a.tiles(),count).slice(),
              bytes:new Uint8Array(buffer,begin,cost).slice()}
          }
        }
      }
      // Glass is always a separate layer over the opaque samples.
      if(ok)for(const batch of live)if(!object(batch)){ok=false;break}
      if(!ok){
        if(blocks===limit||blocks===capacity)return null
        blocks=Math.min(blocks*2,limit,capacity)
        continue
      }
      this.size=Math.max(this.size||0,blocks)
      const count=a.finish()
      this.blocks+=count
      const rows=Math.ceil(count/4)
      this.allocated=buffer.byteLength
      return {count,rows,triangles:n,list:new Uint16Array(buffer,a.tiles(),count*2),
        pixels:new Uint32Array(buffer,begin,rows*4096)}
    }
  }
  draw(kind){
    const gl=this.gl,m=this.mesh,prior=performance.now()
    const size=kind===-1?[m.fbo.width,m.fbo.height]:[gl.drawingBufferWidth,gl.drawingBufferHeight]
    const entry=this.pixels(kind,...size)
    this.ms+=performance.now()-prior
    if(!entry)return false
    const {count,rows,triangles,list,pixels}=entry
    if(!count)return true
    if(!this.tex||rows>this.tex.h){
      this.tex?.free()
      const h=Math.min(this.glLimit,Math.max(128,2**Math.ceil(Math.log2(rows))))
      this.tex=texture(gl,1024,h,{format:gl.RGBA32UI,channels:gl.RGBA_INTEGER,type:gl.UNSIGNED_INT,smooth:false})
    }
    this.memory=this.allocated+this.tex.h*1024*16+(this.still?.bytes.byteLength||0)+
      (this.panes?.bytes.byteLength||0)+(this.mirrored?.bytes.byteLength||0)
    gl.bindTexture(gl.TEXTURE_2D,this.tex.id)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,rows,gl.RGBA_INTEGER,gl.UNSIGNED_INT,pixels)
    gl.bindTexture(gl.TEXTURE_2D,null)
    const p=m.programs(kind<0?this.cast:this.colour).map('samplesTex',this.tex)
      .set('uSize',size).set('uPass',kind).set('uProbe',0)
      .set('uBias',m.field.compact?.047:.025)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.list)
    const packed=new Uint32Array(list.buffer,list.byteOffset,count),c=this.corners
    for(let k=0,i=0;k<count;k++,i+=4)c[i]=c[i+1]=c[i+2]=c[i+3]=packed[k]
    gl.bufferSubData(gl.ARRAY_BUFFER,0,c,0,count*4)
    quadList(gl,count)
    gl.bindVertexArray(null)
    m.draws++
    m.triangles+=triangles
    return true
  }
  dispose(){
    this.gl.deleteBuffer(this.indices);this.gl.deleteBuffer(this.list);this.gl.deleteVertexArray(this.vao)
    this.tex?.free()
    this.cast.dispose();this.colour.dispose()
    this.api=null
  }
}
