import {Library} from './assets.js'
import {Clock,MATCH} from './time.js'
import {bookmark} from './takes.js'
import {View} from './view.js'
import {Weather} from './weather.js'
import {Booking} from './booking.js'
import {Renderer} from './renderer.js'
import {Preferences} from './preferences.js'
import {atmosphere} from './radiance.js'

const el=k=>document.getElementById(k)
const options=new URLSearchParams(location.search)
const review=options.has('review')
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
function progress(amount){
  const line=el('line')
  line.hidden=false
  line.setAttribute('aria-valuenow',String(Math.round(amount*100)))
  line.firstElementChild.style.transform='scaleX('+amount+')'
}
function completed(){
  el('line').hidden=true
  el('dawn').style.opacity='0'
  setTimeout(()=>{
    el('dawn').hidden=true
    el('dawn').style.backgroundImage='none'
  },480)
}
function failure(e){
  console.error(e)
  el('line').hidden=true
  el('error').hidden=false
  el('error').querySelector('p').textContent=String(e).includes('WebGL')?
    'This view needs WebGL 2. Check hardware acceleration in your browser and try again.':
    'Part of the neighbourhood could not load. Check the files or the connection and try again.'
  el('retry').onclick=()=>location.reload()
  document.body.dataset.ready='error'
}

class WindowSeat {
  constructor(scene,calendar,library){
    this.canvas=el('scene')
    this.library=library;this.scene=scene;this.calendar=calendar
    this.view=new View(scene.camera,innerWidth,innerHeight)
    this.clock=new Clock()
    const hosted=!library.local&&/^https?:$/.test(location.protocol)
    let storage
    if(hosted)try{storage=localStorage}catch{}
    this.weather=new Weather({seed:calendar.seed,place:scene.location,hosted,storage})
    this.booking=new Booking(scene,calendar,this.weather)
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    this.quality='auto'
    this.redraw=this.redraw.bind(this)
    this.requested=0;this.paused=false;this.ready=false
    this.generation=0;this.refreshing=null;this.setup=false
    if(review){
      // Headless capture controls are opt-in. The normal opening is live.
      if(options.has('quality'))this.quality=options.get('quality')
      this.take=bookmark(options.get('take'))
      if(this.take){
        const {ms,focus,mode}=this.take
        this.clock.set(ms,false,0)
        this.weather.switch(mode,ms,true)
        if(focus)this.view.centre(...focus)
      }else if(options.has('match')){
        this.clock.set(MATCH,false)
        this.weather.switch('clear',MATCH,true)
      }
      this.paused=options.has('still')
    }
    this.still=this.clock.read()
    this.ui=new Preferences(this)
    this.canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault()
      this.lost=true
      progress(.25)
    })
    this.canvas.addEventListener('webglcontextrestored',()=>{
      this.lost=false
      this.render=new Renderer(this.canvas,library,scene,this.view,this.redraw,this.limits)
      this.refresh(true)
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){cancelAnimationFrame(this.requested);this.requested=0;return}
      if(!this.setup)return
      this.render.governor.reset()
      this.still=this.clock.read()
      this.refresh()
      if(Date.now()>this.nextWeather)this.poll()
    })
    this.limits=review?{noReflection:options.has('no-reflect'),noTiles:options.has('no-tiles'),noAA:options.has('no-aa'),
      coverage:options.has('native')?false:options.has('blocks')?true:undefined,
      cache:options.has('no-cache')?false:options.has('cache')?true:undefined,
      taps:options.has('single')?1:4,
      low:options.has('fine')?false:options.has('simple')?true:undefined,
      dpr:+options.get('dpr')||0,field:+options.get('field')||0}: {}
  }
  async poll(){
    if(!this.weather.hosted||this.weather.pending)return
    this.nextWeather=Date.now()+12*60*1000
    const version=this.weather.version
    await this.weather.poll()
    if(this.ready&&this.weather.mode==='auto'&&this.weather.version!==version){
      this.booking.revise(true)
      if(!this.reduced)this.redraw()
    }
    if(this.ui.opened)this.ui.status()
  }
  instant(){return this.paused||this.reduced?this.still:this.clock.read()}
  state(ms){return atmosphere(ms,this.weather.at(ms),this.scene)}
  async open(){
    progress(.116)
    this.poll()
    this.render=new Renderer(this.canvas,this.library,this.scene,this.view,this.redraw,this.limits)
    const update=()=>{
      if(document.hidden)return
      if(this.ui.opened)this.ui.status()
      if(this.weather.hosted&&Date.now()>this.nextWeather)this.poll()
    }
    this.timer=setInterval(update,1000)
    this.setup=true
    await this.refresh(true)
    return this
  }
  async refresh(rebuild=false){
    if(!this.setup)return
    this.renew=!!(this.renew||rebuild)
    this.generation++
    this.ready=false
    if(this.refreshing)return this.refreshing
    this.refreshing=(async()=>{
      try{
        let token
        do{
          token=this.generation
          const ms=this.instant(),state=this.state(ms)
          const plan=this.booking.prepare(ms)
          if(this.renew){
            this.renew=false
            progress(.193)
            await this.render.prepare(state,this.quality,progress)
            this.resize()
          }else{
            await this.render.field.changePair(state)
          }
          await plan
          if(this.lost)return
        }while(token!==this.generation||!this.booking.ready(this.instant()))
        const start=this.take
        if(start&&this.render.tiles.live)await this.render.tiles.ready(this.view)
        this.ready=true
        this.force=true
        this.paint(this.instant())
        if(start){
          // Begin the clock at the bookmarked frame even after a slow load.
          this.clock.set(start.ms,false)
          this.take=null
        }
        completed()
        document.body.dataset.ready='true'
        if(!this.reduced&&!this.paused)this.redraw()
      }catch(e){if(!this.lost)failure(e);throw e}
      finally{this.refreshing=null}
    })()
    return this.refreshing
  }
  choose({time,live=this.clock.live,weather,instant=false}={}){
    const t=time??(live?Date.now():this.clock.read())
    if(time!==undefined||this.clock.live!==live){
      this.clock.set(t,live)
      this.weather.seek()
    }
    if(weather!==undefined)this.weather.switch(weather,t,instant||this.reduced||this.paused)
    this.still=t
    this.booking.revise()
    this.ui.status()
    this.render.governor.reset()
    return this.refresh()
  }
  setQuality(name){
    if(this.quality===name)return this.refreshing
    this.quality=name
    return this.refresh(true)
  }
  setReduced(on){
    this.still=this.clock.read()
    this.reduced=on
    if(on)this.weather.transition=null
    if(this.render)this.render.governor.reset()
    return this.refresh()
  }
  resize(){
    this.view.resize(innerWidth,innerHeight)
    this.render?.resize()
    this.redraw()
  }
  paint(ms){
    const state=this.state(ms)
    const world=this.booking.frame(state)
    const result=this.render.draw(state,world,this.reduced,this.force)
    this.force=false
    return result
  }
  redraw(){
    if(this.requested||!this.ready||this.lost||document.hidden)return
    this.requested=requestAnimationFrame(at=>{
      this.requested=0
      if(this.lost||!this.ready)return
      if(!this.render.idle()){this.redraw();return}
      try{
        const ms=this.instant()
        if(!this.booking.ready(ms)){this.refresh();return}
        this.booking.planAhead(ms)
        if(!this.paused&&!this.reduced&&this.render.governor.observe(at,this.render.q))this.render.resize()
        this.paint(ms)
        if(!this.reduced&&!this.paused)this.redraw()
      }catch(e){this.ready=false;failure(e)}
    })
  }
}

// Review tools only read the ordinary renderer and simulation. The same calls
// are used for static hosting and a fresh file with its network disabled.
function inspect(s){
  const report=()=>{
    const r=s.render
    return {...r.info(),ms:r.state.ms,local:r.state.local,weather:r.state.weather,source:s.weather.status,
      hosted:s.weather.hosted,live:s.clock.live,mode:s.weather.mode,reduced:s.reduced,
      worker:!!s.booking.worker,bytes:s.library.bytes,loads:s.library.loads,ready:s.ready,
      active:r.world.all.map(q=>({id:q.trip.id,asset:q.trip.asset,edge:q.edge.id,task:q.phase.action,
        p:[q.x,q.y,q.z],yaw:q.yaw,speed:q.speed,roll:q.roll})),
      households:r.world.households,doors:r.world.commerce.doors,
      shutters:r.world.architecture.openings,shop:r.world.commerce.shops,
      shopLight:[...r.world.lights.uShop],rooms:[...r.world.lights.uRooms]}
  }
  return {session:s,report,
    async capture({ms=s.instant(),mode=s.weather.mode,focus,full=false,save=true,reduced=false,reset=false,inspect=false}={}){
      s.paused=true;s.reduced=reduced
      s.still=ms;s.clock.set(ms,false,0)
      if(mode!==s.weather.mode){
        s.weather.switch(mode,ms,true)
        s.booking.revise()
      }else s.weather.transition=null
      if(reset)s.view.reset()
      if(focus)s.view.centre(...focus)
      if(s.refreshing)await s.refreshing
      const state=s.state(ms),r=s.render
      await Promise.all([s.booking.prepare(ms),r.field.changePair(state),
        r.tiles.live?r.tiles.ready(s.view):Promise.resolve()])
      r.meshes.inspect=inspect
      s.force=full
      s.paint(ms)
      const png=save?s.canvas.toDataURL('image/png').split(',')[1]:null
      if(save&&(!png||png.length<300))throw Error('Empty frame')
      r.meshes.inspect=false
      return {png,info:report()}
    },
    play(){s.clock.set(s.still,false);s.paused=false;s.reduced=false;s.redraw()},
    stop(){s.still=s.render.state.ms;s.paused=true},
    async settled(){if(s.refreshing)await s.refreshing;await tick();return report()}
  }
}
async function boot(){
  progress(.047)
  const library=new Library()
  const [scene,calendar]=await Promise.all([library.json('scene.json'),library.json('calendar.json')])
  const s=new WindowSeat(scene,calendar,library)
  await s.open()
  if(review)window.quartier=inspect(s)
}
boot().catch(failure)

