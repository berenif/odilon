import {clamp, ease, mix, random, TAU, mod} from './math.js'
import {DAY,HOUR, LOCATION, localSeconds} from './time.js'
import {hourlyRain} from '../../shared/weather.js'
export const PRESETS={
  clear:{cloud:.024,rain:0,fog:.023,wind:2.26,temperature:21},
  cloud:{cloud:.94,rain:0,fog:.111,wind:3.58,temperature:14},
  fog:{cloud:.78,rain:0,fog:.92,wind:.76,temperature:9},
  rain:{cloud:.98,rain:4.7,fog:.236,wind:5.2,temperature:13},
  wind:{cloud:.26,rain:0,fog:.04,wind:12.45,temperature:12}
}
const KEYS=['cloud','rain','fog','wind','temperature']
const cacheKey='le-quartier:meteo-v1'
const transition=110000
export function blend(a,b,f){
  if(f<=0)return {...a}
  if(f>=1)return {...b}
  return {cloud:mix(a.cloud,b.cloud,f),rain:mix(a.rain,b.rain,f),fog:mix(a.fog,b.fog,f),
    wind:mix(a.wind,b.wind,f),temperature:mix(a.temperature,b.temperature,f)}
}
function weatherKey(seed,i){
  const u=random(seed,i,384), w=random(seed,i,385), cloud=ease(.17,.8,u)
  const rain=ease(.729,.94,u)*(.87+5.25*random(seed,i,386))
  return {cloud:.046+.932*cloud, rain, wind:.93+6.6*w*w+.6*cloud,
    fog:.022+.132*cloud+ease(.89,.993,random(seed,i,387))*.69*(1-w),
    temperature:7*random(seed,i,388)-3.5}
}
export function localWeather(ms,seed=173618){
  const t=ms/(HOUR*3.71)
  const k=Math.floor(t)
  const a=blend(weatherKey(seed,k),weatherKey(seed,k+1),ease(.05,.95,t-k))
  const season=Math.cos(TAU*((ms-Date.UTC(2026,6,24))/(DAY*365.2425)))
  const heat=Math.sin(TAU*(localSeconds(ms)/86400-.371))
  a.temperature+=12+9*season+3.45*heat
  a.fog*=1-.62*ease(-.32,.68,heat)
  a.cloud=clamp(a.cloud-.09*season)
  return a
}
export function validateReport(data,now=Date.now()){
  const c=data?.current
  if(!c||!['time','precipitation','wind_speed_10m','temperature_2m','cloud_cover','weather_code'].every(k=>Number.isFinite(c[k])))return null
  const t=c.time*1000
  if(t>now+900000||t<now-2*HOUR||c.cloud_cover>100||c.cloud_cover<0||
    c.wind_speed_10m<0||c.wind_speed_10m>90||c.temperature_2m< -45||c.temperature_2m>57||
    c.precipitation<0||c.precipitation>120||c.weather_code<0||c.weather_code>99)return null
  // Open-Meteo's "current" precipitation is the sum over its stated interval.
  const interval=Number.isFinite(c.interval)&&c.interval>0?c.interval:900
  const rain=Math.min(45,hourlyRain(c.precipitation,interval))
  const cloud=c.cloud_cover*.01
  const fog=[45,48].includes(c.weather_code)?.84:clamp(.015+cloud*.064+.14*ease(0,4,rain))
  return {observed:t,cloud,rain,fog,temperature:c.temperature_2m,wind:c.wind_speed_10m}
}
export function urlFor(place=LOCATION){
  const url=new URL('https://api.open-meteo.com/v1/forecast')
  url.search=new URLSearchParams({latitude:String(place.latitude),longitude:String(place.longitude),
    current:'temperature_2m,precipitation,weather_code,cloud_cover,wind_speed_10m',
    wind_speed_unit:'ms',timeformat:'unixtime',timezone:'UTC',forecast_days:'1'}).toString()
  return url.href
}
export class Weather {
  constructor({seed=173618,mode='auto',hosted=false,place=LOCATION,storage,fetcher,now=Date.now,timeout=4300,history=[]}={}){
    this.seed=seed;this.hosted=hosted;this.place=place;this.now=now;this.timeout=timeout
    this.fetcher=fetcher||((...args)=>fetch(...args))
    this.mode=mode;this.storage=storage;this.events=history.slice()
    this.status=hosted?'local':'offline';this.transition=null;this.version=0;this.pavement=new Map()
    if(hosted&&storage&&!history.length)this.restore()
  }
  restore(){
    try{
      const events=JSON.parse(this.storage.getItem(cacheKey))
      if(!Array.isArray(events))return
      this.events=events.filter(e=>Number.isFinite(e.t)&&e.t<=this.now()&&e.t>=this.now()-8*HOUR&&
        (!e.value||KEYS.every(k=>Number.isFinite(e.value[k]))&&Number.isFinite(e.value.observed)&&
          e.value.cloud>=0&&e.value.cloud<=1&&e.value.rain>=0&&e.value.rain<=45&&e.value.wind>=0&&e.value.wind<91))
      if(this.fresh())this.status='cached'
    }catch{}
  }
  fresh(ms=this.now()){
    const last=this.events.at(-1)
    return !!(last?.value&&last.value.observed>=ms-HOUR*1.3&&last.t<=ms)
  }
  record(t,value){
    this.events=this.events.filter(e=>e.t<t&&e.t>=t-8*HOUR)
    this.events.push({t,value})
    this.pavement.clear();this.version++
    try{this.storage?.setItem(cacheKey,JSON.stringify(this.events))}catch{}
  }
  async poll(){
    if(!this.hosted||this.pending)return false
    this.pending=true
    const c=new AbortController()
    const timer=setTimeout(()=>c.abort(),this.timeout)
    try{
      const response=await this.fetcher(urlFor(this.place),{signal:c.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
      if(!response.ok)throw new Error('weather response '+response.status)
      const report=validateReport(await response.json(),this.now())
      if(!report)throw new Error('unusable report')
      this.record(this.now(),report)
      this.status='live'
      return true
    }catch{
      if(this.fresh())this.status='cached'
      else{
        // A failure is an event as well. A valid cached observation is retained.
        if(this.events.at(-1)?.value)this.record(this.now(),null)
        this.status='local'
      }
      return false
    }finally{clearTimeout(timer);this.pending=false}
  }
  conditions(t,mode=this.mode,reportTime=t){
    if(mode in PRESETS)return {...PRESETS[mode]}
    let state=localWeather(t,this.seed)
    if(mode!=='auto')return state
    for(const entry of this.events){
      if(entry.t>reportTime)break
      const amount=ease(entry.t,entry.t+transition,reportTime)
      if(!entry.value){
        state=blend(state,localWeather(t,this.seed),amount)
        continue
      }
      // An observation expires softly, independent of whether polling continues.
      const strength=1-ease(1.3*HOUR,2.1*HOUR,reportTime-entry.value.observed)
      if(strength>0)state=blend(state,entry.value,amount*strength)
    }
    return state
  }
  departures(utcSeconds){
    const t=utcSeconds*1000
    // A report may change a future departure. It must not retract a
    // pedestrian already crossing the road. Traffic demand uses reports
    // known at the planning horizon. Manual fixtures remain instantaneous.
    if(this.mode!=='auto')return this.conditions(t)
    const lead=28*60*1000
    return this.conditions(t,this.mode,t-lead)
  }
  switch(mode,t,instant=false){
    if(!['auto','local',...Object.keys(PRESETS)].includes(mode))throw new Error('Unknown weather')
    const value=this.at(t)
    this.mode=mode
    this.transition=instant?null:{t,from:value}
    this.version++;this.pavement.clear()
  }
  seek(){this.transition=null;this.pavement.clear();this.version++}
  water(w,start,end){
    if(end<=start)return w
    const q=this.conditions((start+end)*.5)
    const gain=Math.min(1,q.rain/3.2)/56
    const dry=(.00046+.00044*(1-q.cloud)+.000056*q.wind+.000016*Math.max(0,q.temperature))*(1-.65*q.fog)
    const k=gain+dry
    return mix(gain/k,w,Math.exp(-k*(end-start)/1000))
  }
  wet(t){
    // Integrate a bounded, UTC-aligned history. A seek or suspended tab can
    // reconstruct the same film of water without replaying screen frames.
    const delta=90000
    const step=Math.floor(t/delta)
    const target=step*delta
    let amount=this.pavement.get(step)
    const origin=this.transition
    if(amount===undefined){
      let a=target-120*delta
      amount=0
      if(origin&&origin.t>=a&&origin.t<=t){a=origin.t;amount=origin.from.wet}
      while(a<target){
        const next=Math.min(target,(Math.floor(a/delta)+1)*delta)
        amount=this.water(amount,a,next);a=next
      }
      if(this.pavement.size>1440)this.pavement.clear()
      this.pavement.set(step,amount)
    }
    return this.water(amount,origin&&origin.t>target&&origin.t<=t?origin.t:target,t)
  }
  at(ms){
    let state=this.conditions(ms)
    if(this.transition&&ms>=this.transition.t&&ms<this.transition.t+4300)
      state=blend(this.transition.from,state,ease(0,4300,ms-this.transition.t))
    return {...state,wet:this.wet(ms)}
  }
}
export function fixture(mode,phase=0){
  if(mode==='mix'){
    const state=new Weather({mode:'local',seed:441+phase})
    return ms=>state.at(ms)
  }
  if(!(mode in PRESETS))throw new Error('Unknown fixture')
  const value={...PRESETS[mode],wet:mode==='rain'?.945:0}
  return ()=>value
}
