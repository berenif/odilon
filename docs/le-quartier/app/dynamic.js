import {texture,framebuffer,Program,SCREEN,assertGPU} from './gpu.js'
import {MESH_VERTEX,MESH_FRAG,CAST_VERTEX,CAST_FRAG,CONTACT_VERTEX,CONTACT_FRAG,SHADOW_FRAG} from './mesh-shaders.js'
import {affine,matrixFrom,point,identity} from './pose.js'
import {clamp} from './math.js'
import {Coverage} from './coverage.js'
import {streetProbes} from './reflections.js'

// The web actor library and the architectural extras have identical vertex
// layouts. No screen-space pivots, billboard actors or sprite silhouettes.
class MeshSet{
  constructor(gl,{info,vertices,indices}){
    if(info.vertexStride!==20||info.unitsPerMetre!==4096)throw Error('Unsupported Blender mesh version')
    this.gl=gl;this.info=info
    this.vao=gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    this.vbo=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    for(const [a,count,type,offset,norm] of [
      [0,3,gl.SHORT,0,false],[1,3,gl.BYTE,6,true],[2,4,gl.UNSIGNED_BYTE,10,false],
      [3,3,gl.UNSIGNED_BYTE,14,false],[4,3,gl.UNSIGNED_BYTE,17,true],[5,1,gl.UNSIGNED_BYTE,9,false]
    ]){
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a,count,type,norm,20,offset)
    }
    this.ebo=gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ebo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)
    this.meshes=info.meshes.map(m=>({...m,set:this,base:matrixFrom(m),queue:[],offset:0}))
    this.bytes=vertices.byteLength+indices.byteLength
  }
  dispose(){
    const gl=this.gl
    gl.deleteBuffer(this.vbo);gl.deleteBuffer(this.ebo);gl.deleteVertexArray(this.vao)
  }
}
const CAP=384, COLS=192, STRIDE=COLS*4, CONTACTS=660
const shopIndex={bakery:0,florist:1,market:2,cafe:3}
export const homeIndex=k=>4*(Number(k[1])-1)+k.charCodeAt(2)-65

export class MeshPass{
  constructor(gl,library,field){
    this.gl=gl;this.library=library;this.field=field;this.scene=field.scene
    this.quality=field.quality
    this.mesh=new Program(gl,'Movable geometry',MESH_VERTEX,MESH_FRAG)
    this.cast=new Program(gl,'Direct shadows',CAST_VERTEX,CAST_FRAG)
    this.contact=new Program(gl,'Local occlusion',CONTACT_VERTEX,CONTACT_FRAG)
    this.apply=new Program(gl,'Penumbra',SCREEN,SHADOW_FRAG)
    this.models=new Map()
    this.sets=[]
    this.memory=0
    this.bones=new Float32Array(CAP*STRIDE)
    this.poses=texture(gl,COLS,CAP,{format:gl.RGBA32F,type:gl.FLOAT,smooth:false})
    this.ellipses=new Float32Array(CONTACTS*10)
    this.splat=gl.createVertexArray();gl.bindVertexArray(this.splat)
    this.vbo=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
    gl.bufferData(gl.ARRAY_BUFFER,this.ellipses.byteLength,gl.DYNAMIC_DRAW)
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===2?2:4,gl.FLOAT,false,40,i*16)
      gl.vertexAttribDivisor(i,1)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    this.lamps=this.scene.street.lamps.map(([x,y],i)=>[x,y,3.51*(i<4?1.16:1.277)])
    this.batches=[]
    this.anchor=[0,0,0]
  }
  async load(key){
    const decoded=await this.library.geometry(key)
    const group=new MeshSet(this.gl,decoded)
    if(this.coverage)this.coverage.store(group,decoded.vertices,decoded.indices)
    this.sets.push(group)
    this.memory+=group.bytes
    for(const m of group.meshes){
      if(this.models.has(m.key))throw Error('Repeated object '+m.key)
      this.models.set(m.key,m)
    }
    if(key==='elements')this.arch=group.meshes
    assertGPU(this.gl,'Models')
    return group
  }
  async environment(probe=false){
    const q=this.quality
    const newer=await streetProbes(this.gl,this.library,this.scene.lighting.reflectionProbes,
      q.compact,probe||q.noReflection)
    if(this.environmentMap){
      this.environmentMap.image.free()
      this.memory-=this.environmentMap.bytes
    }
    this.environmentMap=newer
    this.memory+=newer.bytes
  }
  async prepare(probe=false){
    if(!probe&&this.quality.coverage){
      try{this.coverage=await Coverage.prepare(this)}
      catch(e){console.warn('Le Quartier, using direct WebGL triangles',e.message)}
    }
    await Promise.all([this.load('elements'),this.load(probe?'probe':'actors'),this.environment(probe)])
    return this
  }
  start(view,state,motion,lights){
    this.view=view;this.state=state;this.motion=motion;this.lights=lights
    this.contactCount=0
    this.count=0;this.draws=0;this.triangles=0
    for(const m of this.batches)m.queue.length=0
    this.batches.length=0
    return this
  }
  visible(p,radius=1.3,above=1.95){
    const [x,y]=this.view.screen(p),f=this.view.pxPerMetre
    return x>=-f*radius&&x<=this.view.width+f*radius&&y>=-f*radius&&y<=this.view.height+f*(radius+above)
  }
  add(key,part){
    const m=typeof key==='string'?this.models.get(key):key
    if(!m)throw Error('Missing model '+key)
    if(!m.queue.length)this.batches.push(m)
    m.queue.push(part)
    if(++this.count>CAP)throw Error('Instance limit '+CAP)
  }
  ellipse(p,yaw,x,y,density,lamp=0,tail=0,amber=0){
    if(this.contactCount>=CONTACTS)return
    const a=this.ellipses,i=this.contactCount++*10
    a[i]=p[0];a[i+1]=p[1];a[i+2]=p[2]+.006;a[i+3]=yaw
    a[i+4]=x;a[i+5]=y;a[i+6]=density;a[i+7]=lamp
    a[i+8]=tail;a[i+9]=amber
  }
  architecture({doors={},openings={},display={},cafe=[],roof=true}={}){
    const roomLights=this.lights.uRooms,shopLights=this.lights.uShop
    for(const m of this.arch){
      const large=m.dynamic==='shutter'||m.dynamic==='wind'
      if(!this.visible(m.p,large?4.7:2.33,3.34))continue
      const part={matrix:m.base,p:m.p,casts:false,ground:m.p[2],shade:.08}
      if(m.homeID){
        const id=homeIndex(m.homeID)*4
        part.circuit=Math.max(roomLights[id],roomLights[id+1]*.726)
      }else if(m.shop||m.doorID){
        const shop=m.shop||m.doorID
        part.circuit=shopLights[shopIndex[shop]]??.067
        part.warmth=shop==='bakery'?.817:.39
      }
      switch(m.dynamic){
        case 'door':{
          const a=clamp(doors[m.doorID]||0)
          part.moving=a>.0001&&a<.99999
          if(a>.0001){
            if(m.slideMetres)part.matrix=affine(point(m.base,[a*m.slideMetres,0,0]),m.r[2])
            else part.matrix=affine(m.p,m.r[2]+m.swing*Math.PI*.5*a)
          }
          const t=part.matrix
          part.hinge=[t[3],t[7],t[0],t[4]]
          part.shade=m.doorID==='terrace'?.21:.734
          part.room=.291+.433*a
          part.circuit*=.439
          part.contact=.32
          break
        }
        case 'wind':
        case 'shutter':{
          const fold=m.dynamic==='wind'
          const win=openings[m.homeID+'-'+m.windowID]
          const fraction=clamp((fold?win?.curtain:win?.blind)??m.restingFraction,.015,1)
          if(Math.abs(fraction-m.restingFraction)>.001){
            const scale=fold?[fraction,1,1]:[1,1,fraction]
            part.matrix=affine(m.p,m.r[2],0,0,scale)
          }
          part.room=fold?.586:.113
          part.contact=0
          part.wind=fold?.015:0
          part.reflect=false
          part.shade=fold?.635:.185
          part.circuit*=fold?.964:.134
          break
        }
        case 'movable':{
          const d=display[m.shop]?.[m.slot]
          if(d===false||d?.hidden)continue
          if(d?.p){
            part.p=d.p
            part.matrix=affine(d.p,d.yaw||0,d.pitch||0)
            part.room=d.indoor||0
          }
          part.shade=m.shop==='market'?.527:.073
          part.circuit*=.382
          part.casts=true;part.reflect=true
          const cart=m.shop==='market'
          const a=d?.yaw||0
          part.ground=part.p[2]
          this.ellipse(part.p,a,cart?1.32:.835,cart?.683:.61,.417)
          for(const sx of [-1,1])for(const sy of [-1,1]){
            const p=point(part.matrix,[sx*(cart?.796:.461),cart?sy*.377:sy*.308-.11,.006])
            this.ellipse(p,a,.155,.138,.584)
          }
          if(!cart)for(const x of [-.231,.238]){
            this.ellipse(point(part.matrix,[x,-.307,.005]),a,.314,.273,.451)
          }
          break
        }
        case 'furniture':{
          if(m.homeID?!roof:cafe[m.slot]===false)continue
          part.circuit*=.37
          part.casts=true;part.ground=m.p[2]+.753
          break
        }
      }
      this.add(m,part)
    }
  }
  pack(){
    const gl=this.gl,data=this.bones,day=this.state
    let row=0
    for(const m of this.batches){
      m.offset=row;m.casts=false;m.reflect=false
      for(const part of m.queue){
        const start=row++*STRIDE
        if(part.pose){
          if(part.pose.length>56)throw Error('Maximum 56 joints per rig')
          for(let k=0;k<part.pose.length;k++)data.set(part.pose[k]||identity,start+k*12)
        }else data.set(part.matrix||identity,start)
        const site=part.p||m.p
        let min=Infinity,closest=this.lamps[0]
        if(day.lamp>.001)for(const l of this.lamps){
          const d=(l[0]-site[0])**2+(l[1]-site[1])**2
          if(d<min){min=d;closest=l}
        }
        const i=start+168*4
        data[i]=part.ground??site[2];data[i+1]=part.room||0
        data[i+2]=part.circuit||0;data[i+3]=part.shade||0
        data[i+4]=closest[0];data[i+5]=closest[1];data[i+6]=closest[2]
        data[i+7]=day.lamp*(1.-(part.room||0))
        data[i+8]=part.sun??-1;data[i+9]=part.warmth??.54
        data[i+10]=part.wind||0;data[i+11]=part.contact??1
        data.fill(0,i+12,start+STRIDE)
        if(part.palette){
          const colours=part.palette
          for(let j=1;j<colours.length&&j<15;j++){
            const c=colours[j]
            if(!c)continue
            const k=i+12+j*4
            data[k]=c[0];data[k+1]=c[1];data[k+2]=c[2];data[k+3]=c[3]??1
          }
        }
        if(part.vehicle)data.set(part.vehicle,start+186*4)
        if(part.hinge)data.set(part.hinge,start+187*4)
        if(part.casts!==false&&(part.room||0)<.66)m.casts=true
        if(part.reflect!==false&&(part.room||0)<.15)m.reflect=true
      }
    }
    gl.bindTexture(gl.TEXTURE_2D,this.poses.id)
    if(row)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,COLS,row,gl.RGBA,gl.FLOAT,data,0)
    gl.bindTexture(gl.TEXTURE_2D,null)
    // Keep architectural row numbers fixed as street actors arrive and leave.
    this.batches.sort((a,b)=>b.set.info.name.localeCompare(a.set.info.name)||a.start-b.start)
  }
  programs(pass){
    return pass.use().uniforms(this.field.uniforms).uniforms(this.state.u)
      .uniforms(this.motion).uniforms(this.lights).maps(this.field.optics)
      .map('poses',this.poses).map('stoneTex',this.field.stone)
      .map('cityTex',this.environmentMap.image).set('uStation',this.environmentMap.origin)
      .set('uProbeCurve',this.environmentMap.curve)
  }
  render(program,kind){
    const gl=this.gl
    const casting=kind===-1,glass=kind===1,mirror=kind===2
    let set=null
    for(const m of this.batches){
      const count=glass?m.glassIndices:m.opaque
      if(!count||(casting&&!m.casts)||(mirror&&!m.reflect))continue
      if(m.set!==set){set=m.set;gl.bindVertexArray(set.vao)}
      const start=m.start+(glass?m.opaque:0)
      program.set('uFirst',m.offset)
      if(this.inspect&&program===this.mesh)program.set('uProbe',glass?3:m.dynamic==='probe'?1:2)
      gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_INT,start*4,m.queue.length)
      this.draws++;this.triangles+=count/3*m.queue.length
    }
    gl.bindVertexArray(null)
  }
  submit(kind){
    if(!this.inspect&&this.coverage?.draw(kind))return
    if(kind===-1)this.render(this.programs(this.cast),-1)
    else this.render(this.programs(this.mesh).set('uBias',this.field.compact?.047:.025)
      .set('uProbe',0).set('uPass',kind),kind)
  }
  shadows(){
    const gl=this.gl
    const factor=this.quality.shadowScale??.628
    const w=Math.max(1,Math.round(gl.drawingBufferWidth*factor))
    const h=Math.max(1,Math.round(gl.drawingBufferHeight*factor))
    if(!this.fbo||this.fbo.width!==w||this.fbo.height!==h){
      this.fbo?.free()
      this.mask=texture(gl,w,h,{format:gl.RGBA8,channels:gl.RGBA})
      this.fbo=framebuffer(gl,w,h,[this.mask])
    }
    this.fbo.bind()
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.blendEquation(gl.MAX)
    if(this.state.direct>.046&&this.quality.cast!==false)this.submit(-1)
    if(this.contactCount){
      this.programs(this.contact)
      gl.bindVertexArray(this.splat)
      gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.ellipses,0,this.contactCount*10)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,this.contactCount)
      gl.bindVertexArray(null)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.apply.use().map('maskTex',this.mask)
      .set('softness',clamp(this.view.pxPerMetre*.024*factor,.515,2.1)).quad()
  }
  draw(){
    const gl=this.gl
    if(!this.count)return
    this.pack()
    this.coverage?.begin()
    if(this.inspect){
      gl.clearColor(0,0,0,1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }else if(this.contactCount||this.state.direct>.046)this.shadows()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
    gl.depthMask(true)
    if(!this.inspect&&this.state.weather.wet>.021&&this.quality.mirror!==false)this.submit(2)
    this.submit(0)
    gl.depthMask(false)
    if(this.inspect)gl.blendFunc(gl.ZERO,gl.SRC_COLOR)
    this.submit(1)
    gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND)
  }
  dispose(){
    for(const s of this.sets)s.dispose()
    for(const p of [this.mesh,this.cast,this.contact,this.apply])p.dispose()
    this.environmentMap?.image.free()
    this.coverage?.dispose()
    this.poses.free();this.fbo?.free()
    this.gl.deleteBuffer(this.vbo);this.gl.deleteVertexArray(this.splat)
  }
}
