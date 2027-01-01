import {navigation} from './navigation.js'
import {MATCH,paris,fromParis} from './time.js'
const id=name=>document.getElementById(name)
const week=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',day:'numeric',month:'short'})
export class Preferences {
  constructor(session){
    this.session=session
    this.dialog=id('settings')
    this.quick=id('quick')
    this.input=id('time');this.date=id('date')
    this.fold=id('fold')
    this.reduced=id('reduced')
    this.media=window.matchMedia('(prefers-reduced-motion: reduce)')
    this.override=false
    this.media.addEventListener('change',()=>{
      if(!this.override)session.setReduced(this.media.matches)
      this.reduced.checked=session.reduced
    })
    this.reduced.checked=session.reduced
    this.reduced.onchange=()=>{
      this.override=true;session.setReduced(this.reduced.checked)
    }
    this.dialog.addEventListener('click',e=>{
      if(e.target!==this.dialog)return
      const {x,y,right,bottom}=this.dialog.getBoundingClientRect()
      if(e.clientX<x||e.clientY<y||e.clientX>right||e.clientY>bottom)this.toggle(false)
    })
    id('home').onclick=id('reset').onclick=()=>this.reset()
    id('close').onclick=()=>this.toggle(false)
    id('open').onclick=()=>this.toggle(true)
    this.quick.addEventListener('focusin',()=>clearTimeout(this.timeout))
    this.quick.addEventListener('focusout',()=>this.autoHide())
    this.dialog.addEventListener('close',()=>session.canvas.focus({preventScroll:true}))
    id('live').onclick=()=>{
      if(!session.clock.live)session.choose({live:true})
      this.sync()
    }
    id('manual').onclick=()=>{
      if(!session.clock.live)return
      session.choose({time:session.clock.read(),live:false})
      this.sync()
    }
    const change=()=>{
      const a=this.date.value,b=this.input.value
      if(!a||!b)return
      const earlier=fromParis(a,b)
      const later=fromParis(a,b,'later')
      id('repeated').hidden=earlier===later
    }
    this.date.oninput=this.input.oninput=change
    id('timing').onsubmit=e=>{
      e.preventDefault()
      const a=this.date.value,b=this.input.value
      if(!a||!b)return
      session.choose({time:fromParis(a,b,this.fold.value),live:false})
      this.sync()
    }
    id('daylight').onclick=()=>{
      session.choose({time:MATCH,live:false,weather:'clear',instant:true})
      this.sync()
    }
    id('quality').onchange=e=>session.setQuality(e.target.value)
    id('weather').onchange=e=>{
      session.choose({weather:e.target.value})
      this.status()
    }
    if(!session.weather.hosted)id('autoWeather').textContent='Local'
    navigation(session.canvas,session.view,this)
  }
  get opened(){return this.dialog.open}
  status(){
    const {weather,clock}=this.session
    const t=clock.read(),ms=paris(t)
    const out=id('clock')
    out.textContent=week.format(t)+' · '+ms.time
    out.dateTime=new Date(t).toISOString()
    const credit=id('attribution')
    const auto=weather.mode==='auto',fresh=weather.fresh()
    credit.hidden=!weather.hosted
    let txt=weather.hosted?'Weather by':'Local weather · Offline'
    if(weather.hosted&&auto&&clock.live){
      txt=fresh?(weather.status==='cached'?'Cached weather from':'Live weather from'):'Local weather · Live data by'
    }
    else if(weather.hosted&&!clock.live&&auto)txt='Local weather · Live data by'
    id('source').textContent=txt
  }
  sync(){
    const {clock,weather,quality,reduced}=this.session
    const t=clock.read(),now=paris(t)
    id('live').setAttribute('aria-pressed',String(clock.live))
    id('manual').setAttribute('aria-pressed',String(!clock.live))
    id('timing').hidden=clock.live
    this.date.value=now.date
    this.input.value=now.time
    const later=fromParis(now.date,now.time,'later')
    this.fold.value=Math.abs(t-later)<60000?'later':'earlier'
    this.input.oninput()
    id('quality').value=quality
    id('weather').value=weather.mode
    this.reduced.checked=reduced
    this.status()
  }
  reveal(){
    if(!this.quick.hidden){this.hide();return}
    this.quick.hidden=false;this.autoHide()
  }
  autoHide(){
    clearTimeout(this.timeout)
    this.timeout=setTimeout(()=>this.hide(),3700)
  }
  hide(){
    clearTimeout(this.timeout)
    this.quick.hidden=true
  }
  toggle(open=!this.opened){
    this.hide()
    if(open){this.sync();this.dialog.showModal()}
    else this.dialog.close()
  }
  reset(){
    this.toggle(false)
    this.session.view.reset()
    this.session.redraw()
  }
  moved(){this.hide();this.session.redraw()}
  resize(){this.session.resize()}
}
