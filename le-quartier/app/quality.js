import {clamp} from './math.js'

// A slow display can reduce the number of drawn pixels, the resolution of
// the penumbra and the tessellation of the cast. Time and admission to the
// street always belong to the simulation.
export function settings(name,device,limits={}){
  const {mobile,software,small}=device,auto=name==='auto'
  const light=name==='light'||auto&&(mobile||software||small)
  const preferPixels=mobile?1.79:2
  const soft=software&&name!=='high'
  const detail=light?1920:4800
  return {name,compact:light,field:limits.field||detail,
    cacheStreet:limits.cache??(software||mobile&&light),
    noReflection:limits.noReflection,coverage:limits.coverage??software,taps:limits.taps||4,
    dpr:soft?1:light&&mobile?1.66:preferPixels,
    maxPixels:limits.pixels||(soft?1198080:light?2332800:8294400),
    high:!light,sharpen:light?.319:.431,cast:true,mirror:true,
    rainScale:soft?.491:light?.762:1,closeSlots:light?12:16,shadowScale:light?.52:.716,
    interval:soft?4931:light?2419:1371,software:soft,
    minScale:soft?.555:light?.658:.718,target:mobile?30:60}
}
export class Governor{
  constructor(){this.reset()}
  reset(){
    this.times=[];this.scale=1;this.slow=0;this.fast=0;this.last=null
  }
  observe(ms,q){
    const was=this.last
    this.last=ms
    if(q.name!=='auto'||was===null||ms<=was||(ms-was>1800&&!q.software))return false
    this.times.push(ms-was)
    if(this.times.length<(q.software?8:65))return false
    const clock=this.times.sort((a,b)=>a-b)
    const median=clock[Math.floor(clock.length*.5)]
    const high=clock[Math.floor(clock.length*.9)]
    this.times=[]
    const dt=1000/q.target
    const before=this.scale
    if(median>1.17*dt||high>2.25*dt){
      this.fast=0
      if(++this.slow>=(q.software?1:2)){
        this.scale=clamp(this.scale*Math.max(.703,Math.sqrt(dt/median)*.97),q.minScale,1)
        this.slow=0
      }
    }else if(median<=1.044*dt&&high<1.38*dt){
      this.slow=0
      if(++this.fast>7){this.scale=Math.min(1,this.scale+.061);this.fast=0}
    }else {this.fast=0;this.slow=0}
    return Math.abs(before-this.scale)>.001
  }
}
export function dimensions(w,h,dpr,q,scale){
  const factor=Math.min(dpr,q.dpr,Math.sqrt(q.maxPixels/(w*h)),8192/w,8192/h)*scale
  return [Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor))]
}

