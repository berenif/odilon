import {Library} from './app/assets.js'
import {context,gpuName,assertGPU} from './app/gpu.js'
import {View} from './app/view.js'
import {LightField,motionUniforms} from './app/light-field.js'
import {WeatherPass} from './app/weather-pass.js'
import {MeshPass} from './app/dynamic.js'
import {affine} from './app/pose.js'
import {DetailCache} from './app/tiles.js'
import {MATCH,datesOfLight,fromParis} from './app/time.js'
import {fixture} from './app/weather.js'
import {atmosphere,lightStudy} from './app/radiance.js'
const options=new URLSearchParams(location.search)
async function init(){
  const start=performance.now()
  const library=new Library()
  const scene=await library.json('scene.json')
  const canvas=document.getElementById('scene')
  canvas.width=innerWidth;canvas.height=innerHeight
  const gl=context(canvas,options.has('aa'))
  const view=new View(scene.camera,innerWidth,innerHeight)
  const quality={compact:!options.has('full'),field:+options.get('field')||1600,sharpen:.49}
  const field=new LightField(gl,library,scene,quality)
  const weatherPass=new WeatherPass(gl,field)
  const base=atmosphere(MATCH,fixture('clear')(MATCH),scene)
  await field.prepare(base)
  const meshes=options.has('meshes')?new MeshPass(gl,library,field):null
  if(meshes)await meshes.prepare(true)
  const tiles=options.has('tiles')?new DetailCache(gl,library,field):null
  if(tiles)await tiles.prepare()
  const info={gpu:gpuName(gl),time:performance.now()-start,bytes:library.bytes,megabytes:field.memory/1e6,
    maxUnits:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),maxSize:gl.getParameter(gl.MAX_TEXTURE_SIZE)}
  let last=''
  const review={gl,view,library,field,scene,canvas,info,async draw(ms=MATCH,weather='clear',t=0,mode='still'){
    const state=atmosphere(ms,fixture(weather)(ms),scene)
    let k=ms+' '+weather+' '+String(review.lockShop)
    const light=lightStudy(state)
    if(review.lockShop)light.uShop=review.lockShop
    if(last!==k){
      await field.changePair(state)
      field.relight(state,light,true);last=k
    }
    const motion=motionUniforms(view,state,t,mode==='still')
    field.draw(view,state,motion)
    if(review.dynamic)review.dynamic(state,motion,t,light)
    if(!meshes?.inspect)weatherPass.draw(view,state,motion)
    assertGPU(gl,'Preview')
    return {altitude:state.sun.altitude,azimuth:state.sun.azimuth,time:state.local,weather:state.weather}
  }}
  if(meshes){
    review.meshes=meshes
    review.config={}
    review.probes=[]
    review.dynamic=(state,motion,t,light)=>{
      meshes.start(view,state,motion,light)
      meshes.architecture(review.config)
      for(const ob of review.probes){
        const {p,room=0,circuit=0,yaw=0}=ob
        meshes.add('Borne mobile',{p,matrix:affine(p,yaw),room,circuit})
        meshes.ellipse(p,yaw,.352,.351,.423)
      }
      meshes.draw()
    }
    if(options.has('point'))review.probes=[{p:[1.85,-10.25,-.125]}]
  }
  review.tiles=tiles
  review.fromParis=fromParis
  review.sunDates=datesOfLight
  review.grab=async({time=MATCH,weather='clear',t=0,mode='still',probes=[],config={},centre,inspect=false,save=true})=>{
    if(centre)view.centre(...centre)
    else view.reset()
    if(tiles)await tiles.ready(view)
    review.config=config
    review.probes=probes
    if(meshes)meshes.inspect=inspect
    const clock=await review.draw(time,weather,t,mode)
    let coverage=null
    if(inspect){
      const pixels=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let clear=0,pane=0,door=0
      for(let j=0;j<pixels.length;j+=4){
        if(pixels[j+2]<249)continue
        if(pixels[j+1]<10&&pixels[j]>249)clear++
        if(pixels[j]<10&&pixels[j+1]>249)pane++
        if(pixels[j]<10&&pixels[j+1]<10)door++
      }
      coverage={clear,pane,door,total:pane+clear+door}
    }
    const stats=meshes?{instances:meshes.count,draws:meshes.draws,triangles:meshes.triangles}:null
    return {clock,coverage,stats,rect:view.uv,url:save?canvas.toDataURL('image/png'):null}
  }
  await review.draw()
  window.review=review
  document.documentElement.dataset.loaded='true'
  console.log('READY',JSON.stringify(info))
}
init().catch(error=>{
  console.error(error.stack)
  window.failure=error.message;document.documentElement.dataset.loaded='error'
})
