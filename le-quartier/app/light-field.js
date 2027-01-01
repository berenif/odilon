import {inBatches} from './assets.js'
import {SCREEN,Program,texture,updateLayer,mips,framebuffer,assertGPU} from './gpu.js'
import {SUN_FRAG,LIGHT_FRAG,DISPLAY_FRAG,STILL_FRAG,WIND_FRAG} from './shading.js'
import {solarPair} from './radiance.js'
import {string2,clamp} from './math.js'

export function cameraUniforms(scene){
  const c=scene.camera
  return {uBasis:[...c.right,...c.up,...c.back],uEye:c.eye,
    uStrips:scene.street.warningStrips.flatMap(([p,a])=>[p[0],p[1],Math.cos(a),Math.sin(a)]),
    uFilm:[c.width*(c.panBounds[2]-c.panBounds[0]),c.height*(c.panBounds[3]-c.panBounds[1])]}
}
const emptySlots=new Int32Array(40).fill(-1)
export function motionUniforms(view,state,seconds,reduced=false){
  return {uTime:seconds%12000,uBreeze:reduced?0:Math.min(3.61,.083+state.weather.wind*.292),uRect:view.uv}
}
export class LightField {
  constructor(gl,library,scene,quality){
    this.gl=gl;this.library=library;this.scene=scene;this.quality=quality
    this.compact=quality.compact||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4800
    this.suffix=this.compact?'-s':''
    this.uniforms=cameraUniforms(scene)
    this.light=new Program(gl,'Lighting',SCREEN,LIGHT_FRAG)
    if(quality.cacheStreet){
      this.still=new Program(gl,'Facades and wet street',SCREEN,STILL_FRAG)
      this.show=new Program(gl,'Moving crowns and detail',SCREEN,WIND_FRAG)
    }else this.show=new Program(gl,'Projection',SCREEN,DISPLAY_FRAG)
    this.copies=0
    this.sun=new Program(gl,'Solar',SCREEN,SUN_FRAG)
    this.textures={}
    this.loadedPair=-1
    this.tick=0
    this.epoch=0
    this.delay=false
    this.pages=null
  }
  async prepare(state){
    const {gl,library,compact,suffix,textures}=this
    const [solar,lights]=await Promise.all([library.json('bakes/sun.json'),library.json('bakes/lights.json')])
    this.settings=solar;this.lights=lights
    const div=compact?2:1,sw=solar.width/div,sh=solar.height/div
    this.rays=texture(gl,sw,sh,{format:gl.RGBA8UI,layers:8,smooth:false,channels:gl.RGBA_INTEGER})
    this.visibility=texture(gl,sw,sh,{format:gl.R8,channels:gl.RED})
    this.shadowFbo=framebuffer(gl,sw,sh,[this.visibility])
    const [w,h]=this.scene.lighting.surface[compact?'preview':'size']
    const prepareSun=this.changePair(state,true)
    const list=[...Object.keys(lights.groups),'surface','glass','bare','vectors','shelter']
    const bytes=await inBatches(list,compact?3:4,async k=>{
      let value
      if(k==='shelter'){
        const data=await library.binary('bakes/shelter.gz',1536*1536*4)
        value=texture(gl,1536,1536,{data:new Uint16Array(data.buffer,data.byteOffset,data.byteLength/2),
          format:gl.RG16UI,channels:gl.RG_INTEGER,type:gl.UNSIGNED_SHORT,smooth:false})
      }else if(lights.groups[k]){
        const record=lights.groups[k]
        const im=await library.picture('bakes/'+record.files[compact?1:0])
        value=texture(gl,im.width,im.height,{image:im})
        im.close()
      }else{
        const data=await library.binary('bakes/'+k+suffix+'.gz',w*h*4)
        value=texture(gl,w,h,{data,smooth:false})
      }
      textures[(k==='vectors'?'vector':k)+'Tex']=value
      return value.w*value.h*4
    })
    await prepareSun
    this.memory=bytes.reduce((a,b)=>a+b,0)+sw*sh*33
    const target=Math.min(this.compact?1920:4800,this.quality.field)
    this.stone=texture(gl,target,target*9/16,{levels:4})
    this.branches=texture(gl,target,target*9/16,{levels:4})
    this.bakeFbo=framebuffer(gl,target,target*9/16,[this.stone,this.branches])
    this.empty=texture(gl,1,1,{layers:1})
    this.memory+=target**2*9/16*8*1.328125
    this.optics={surfaceTex:textures.surfaceTex,glassTex:textures.glassTex,
      bareTex:textures.bareTex,vectorTex:textures.vectorTex,visibilityTex:this.visibility}
    assertGPU(gl,'Light field setup')
    return this
  }
  async loadRays(slot){
    const {w,h}=this.rays
    const bytes=await this.library.binary('bakes/sun-'+string2(slot)+this.suffix+'.gz',4*w*h*4)
    const words=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
    for(let i=0;i<words.length;i+=w){
      let last=words[i]
      for(let j=i+1,end=i+w;j<end;j++){
        last^=words[j];words[j]=last
      }
    }
    return bytes
  }
  async changePair(state,force=false){
    const pair=solarPair(this.settings,state.sun)
    if(!force&&this.loadedPair===pair.first){
      this.epoch++
      this.requested=this.loadedPair
      return
    }
    if(!force&&this.requested===pair.first&&this.next)return this.next
    const token=++this.epoch
    this.requested=pair.first
    this.next=Promise.all([this.loadRays(pair.first),this.loadRays(pair.second)]).then(items=>{
      if(token!==this.epoch||this.disposed)return
      for(let j=0;j<2;j++)updateLayer(this.gl,this.rays,j*4,items[j],4)
      this.loadedPair=pair.first;this.last=null;this.next=null
    })
    return this.next
  }
  relight(state,switches,force=false){
    if(this.disposed)return
    const gl=this.gl
    const pair=solarPair(this.settings,state.sun)
    if(pair.first!==this.loadedPair&&!force){
      this.changePair(state)
      return
    }
    this.shadowFbo.bind()
    this.sun.use().map('rays',this.rays).uniforms({
      hour:pair.angle,blendWeight:[pair.hourFraction,pair.seasonFraction]}).quad()
    const {winterTex,winterNightTex,skyTex,streetTex}=this.textures
    this.bakeFbo.bind()
    this.light.use().maps({...this.textures,
      winterTex:winterTex||skyTex,winterNightTex:winterNightTex||streetTex,
      visibilityTex:this.visibility})
      .uniforms(this.uniforms).uniforms(state.u).uniforms(switches)
      .set('uGloss',1+.13*state.weather.wet)
      .set('uWinter',winterTex?1:0).quad()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    mips(gl,this.stone);mips(gl,this.branches)
    this.last=state.ms;this.tick++
  }
  ground(state,motion){
    const gl=this.gl,W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
    const tag=[this.tick,W,H,...motion.uRect].join('/')
    if(this.lastCopy===tag)return
    if(!this.copy||this.copy.w!==W||this.copy.h!==H){
      this.copyFbo?.free()
      this.copy=texture(gl,W,H,{smooth:false})
      this.copyFbo=framebuffer(gl,W,H,[this.copy])
    }
    this.copyFbo.bind()
    this.still.use().map('stoneTex',this.stone).map('branchTex',this.branches)
      .uniforms(this.uniforms).uniforms(state.u).uniforms(motion)
      .set('uSharp',this.quality.sharpen).quad()
    this.lastCopy=tag
    this.copies++
  }
  draw(view,state,motion){
    const gl=this.gl
    if(this.still)this.ground(state,motion)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true)
    gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT)
    const pages=this.pages
    this.show.use()
    if(this.copy)this.show.map('stillTex',this.copy)
    else this.show.map('stoneTex',this.stone)
    this.show.map('branchTex',this.branches)
      .map('closeTex',pages?pages.array:this.empty)
      .uniforms(this.uniforms).uniforms(state.u).uniforms(motion).uniforms({
        page:pages?pages.slots:emptySlots,uTile:pages?pages.area:[1,1,0,0],
        uDetail:pages?pages.amount:0,uSharp:this.quality.sharpen,
        uResolution:[gl.drawingBufferWidth,gl.drawingBufferHeight]
      }).quad()
  }
  dispose(){
    this.disposed=true;this.epoch++
    for(const t of Object.values(this.textures))t.free()
    this.bakeFbo?.free();this.shadowFbo?.free()
    this.empty?.free();this.rays?.free()
    this.light.dispose();this.show.dispose();this.sun.dispose()
    this.still?.dispose();this.copyFbo?.free()
    this.pages?.dispose()
  }
}
