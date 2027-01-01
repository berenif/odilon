import {context,gpuName,assertGPU,useMSAA,isSoftware} from './gpu.js'
import {LightField,motionUniforms} from './light-field.js'
import {WeatherPass} from './weather-pass.js'
import {MeshPass} from './dynamic.js'
import {DetailCache} from './tiles.js'
import {Ensemble} from './ensemble.js'
import {settings,Governor,dimensions} from './quality.js'

function distance(a,b){
  if(!a||!b)return Infinity
  let d=0
  for(let i=0;i<a.length;i++)d=Math.max(d,Math.abs(a[i]-b[i]))
  return d
}
export class Renderer {
  constructor(canvas,library,scene,view,redraw,limits={}){
    this.canvas=canvas;this.library=library;this.scene=scene;this.view=view
    this.limits=limits;this.redraw=redraw
    this.gl=context(canvas,!limits.noAA&&(limits.coverage===false||useMSAA()))
    this.gpu=gpuName(this.gl)
    this.device={mobile:matchMedia('(pointer:coarse)').matches,
      software:isSoftware(this.gpu),
      small:(navigator.deviceMemory||8)<=4||this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)<4800}
    this.governor=new Governor()
    this.frames=0
  }
  async prepare(state,name,progress=()=>{}){
    const {gl,library,scene,limits}=this
    const q=settings(name,this.device,limits)
    this.q=q
    this.governor.reset()
    this.resize()
    this.weatherPass?.dispose()
    this.tiles?.dispose()
    this.field?.dispose()
    const field=this.field=new LightField(gl,library,scene,q)
    this.weatherPass=new WeatherPass(gl,field)
    let meshes=this.meshes
    if(!meshes)meshes=this.meshes=new MeshPass(gl,library,field)
    else {meshes.field=field;meshes.quality=q}
    const tiles=this.tiles=new DetailCache(gl,library,field,this.redraw)
    const setup=limits.noTiles?Promise.resolve():tiles.prepare()
    const objects=meshes.sets.length?meshes.environment():meshes.prepare()
    await Promise.all([field.prepare(state).then(()=>progress(.78)),objects,setup])
    this.ensemble=new Ensemble(scene,[...meshes.models.values()])
    this.room=null;this.lastState=null;this.lastChange=null
    this.firstFrame=true
    progress(.88)
  }
  idle(){
    if(!this.fence)return true
    const {gl}=this
    if(gl.clientWaitSync(this.fence,0,0)===gl.TIMEOUT_EXPIRED)return false
    gl.deleteSync(this.fence)
    this.fence=null
    return true
  }
  resize(){
    const {q,canvas,view}=this
    if(!q)return
    const [w,h]=dimensions(view.width,view.height,this.limits.dpr||devicePixelRatio||1,q,this.governor.scale)
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
  }
  updateLight(state,lights,force){
    const {field,gl}=this
    const ago=this.lastState?Math.abs(state.ms-this.lastState.ms):Infinity
    const q=this.q
    // Rebuilding the large lighting buffer at display frequency would
    // hide the value of baking it. Rebuild on material illumination changes.
    const delta=distance(lights.uRooms,this.room)
    const weather=state.weather
    const changed=!this.lastState||Math.abs(state.direct-this.lastState.direct)>.012||
      Math.abs(state.lamp-this.lastState.lamp)>.018||
      Math.abs(weather.wet-this.lastState.weather.wet)>.025||
      Math.abs(weather.fog-this.lastState.weather.fog)>.02
    const threshold=changed?.32*q.interval:q.interval
    if(force||!this.lastState||field.last===null||ago>(q.software?59400:17500)||
       (ago>=threshold&&(changed||delta>.038||distance(lights.uShop,this.shop)>.043||Math.abs(state.sun.altitude)<7.8))){
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST)
      field.relight(state,lights,force)
      if(field.last===state.ms){
        this.room=lights.uRooms;this.shop=lights.uShop
        this.lastState=state
      }
    }
  }
  draw(state,world,reduced,force=false){
    const {gl,view,meshes,field,tiles,q}=this
    const motion=motionUniforms(view,state,state.ms*.001,reduced)
    tiles.plan(view)
    this.updateLight(state,world.lights,force)
    field.draw(view,state,motion)
    meshes.start(view,state,motion,world.lights)
    meshes.architecture(world.architecture)
    const scale=gl.drawingBufferWidth/view.width
    const low=this.limits.low??(view.pxPerMetre*scale<56||(q.software&&view.zoom<2.1))
    const packet=this.ensemble.draw(meshes,state,world,low)
    meshes.draw()
    this.weatherPass.draw(view,state,motion)
    if(this.firstFrame||force){
      assertGPU(gl,'Street')
      this.firstFrame=false
    }
    // A CPU WebGL implementation can accept many more requests than
    // it completes. Never build up a queue of old poses on that path.
    if(this.device.software){
      if(this.fence)gl.deleteSync(this.fence)
      this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
    }
    this.frames++;this.state=state;this.world=world;this.packet=packet;this.low=low
    return packet
  }
  info(){
    const {q,gl,field,meshes,tiles,frames}=this
    return {gpu:this.gpu,device:this.device,preset:q.name,quality:q.compact?'compact':'full',
      resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],field:field.stone.w,
      samples:gl.getParameter(gl.SAMPLES),draws:meshes.draws,vertices:meshes.triangles*3,triangles:meshes.triangles,
      instances:meshes.count,frames,relights:field.tick,solar:field.loadedPair,low:this.low,
      zoom:this.view.zoom,rect:this.view.uv,scale:this.governor.scale,
      coverage:!!meshes.coverage,coverageMs:meshes.coverage?.ms,blocks:meshes.coverage?.blocks,
      memoryBytes:field.memory+meshes.memory+(tiles.memory||0)+(meshes.coverage?.memory||0),tiles:tiles.completed,
      tileErrors:tiles.failures.size,stats:this.packet?.stats}
  }
}

