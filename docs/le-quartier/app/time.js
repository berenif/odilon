import {DEG, TAU, mod, string2, mix, clamp, ease} from './math.js'
export const HOUR = 3600000, DAY = 24 * HOUR, PARIS = 'Europe/Paris'
const partsFormatter = new Intl.DateTimeFormat('fr-FR-u-ca-gregory-nu-latn', {
  timeZone:PARIS, hourCycle:'h23', year:'numeric', month:'2-digit',
  day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'
})
const offsets=new Map()
export function offsetAt(ms) {
  // Modern Paris summer-time changes occur on UTC hour boundaries.
  const key=Math.floor(ms/HOUR)
  let off=offsets.get(key)
  if(off===undefined){
    const sample=key*HOUR
    const a=Object.fromEntries(partsFormatter.formatToParts(sample).map(p=>[p.type,+p.value]))
    off=Date.UTC(a.year,a.month-1,a.day,a.hour,a.minute,a.second)-sample
    if(offsets.size>2048)offsets.clear()
    offsets.set(key,off)
  }
  return off
}
export const localDay = ms => Math.floor((ms+offsetAt(ms))/DAY)
export const localSeconds = ms => mod(ms+offsetAt(ms), DAY)/1000
export const weekday = day => mod(day+3,7) // Monday = 0
export const isoDay = day => new Date(day*DAY).toISOString().slice(0,10)
export function hms(clock) {
  if(typeof clock==='number')return clock
  const [h,m=0,s=0]=clock.split(':').map(Number)
  return h*3600+m*60+s
}
export function paris(ms) {
  const offset=offsetAt(ms)
  const day=Math.floor((ms+offset)/DAY)
  const second=mod(ms+offset,DAY)/1000
  const hour=Math.floor(second/3600), minute=Math.floor(second/60)%60
  return {day,second,hour,minute,weekday:weekday(day),date:isoDay(day),
    time:string2(hour)+':'+string2(minute),offset,weekend:weekday(day)>=5}
}
export function fromParis(day,clock,fold='earlier') {
  if(typeof day==='string')day=Date.parse(day+'T00:00:00Z')/DAY
  const wall=day*DAY+hms(clock)*1000
  if(!Number.isFinite(wall))throw new RangeError('Invalid Paris time')
  const before=offsetAt(wall-DAY), after=offsetAt(wall+DAY)
  if(before===after)return wall-before
  const first=wall-Math.max(before,after), last=wall-Math.min(before,after)
  const a=first+offsetAt(first)===wall, b=last+offsetAt(last)===wall
  if(a&&b)return fold==='later'?last:first
  if(a||b)return a?first:last
  // An absent 02:xx on spring Sunday advances by the size of the gap.
  return last
}
export const LOCATION = {latitude:48.87323, longitude:2.33745, xBearing:74}
export const MATCH = Date.parse('2026-06-17T10:42:00Z')
export function solar(ms,location=LOCATION) {
  const h=mod(ms,DAY)/HOUR
  const yr=new Date(ms).getUTCFullYear()
  const g=TAU/365*((ms-Date.UTC(yr,0,1))/DAY-.5)
  const {cos,sin,asin,atan2,tan}=Math
  const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
  const dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
  const ha=DEG*((60*h+eq+4*location.longitude)/4-180)
  const lat=location.latitude*DEG
  const el=asin(sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(ha))
  const az=mod(atan2(sin(ha),cos(ha)*sin(lat)-tan(dec)*cos(lat))/DEG+180,360)
  const a=(az-location.xBearing)*DEG
  return {direction:[cos(el)*cos(a),-cos(el)*sin(a),sin(el)],altitude:el/DEG,azimuth:az,
    declination:dec/DEG,hourAngle:ha/DEG,yearPhase:g,doy:1+Math.floor((ms-Date.UTC(yr,0,1))/DAY)}
}
export function leafColour(sun) {
  const d=sun.doy
  const leaf=ease(75,126,d)*(1-ease(285,343,d))
  return {leaf, gold:ease(241,301,d), spring:1-ease(119,176,d)}
}
export function datesOfLight(day,location=LOCATION){
  const midnight=fromParis(day,0),noon=fromParis(day,12*3600)
  function find(a,b,alt,up){
    for(let i=0;i<25;i++){
      const c=(a+b)*.5
      if((solar(c,location).altitude>alt)===up)b=c
      else a=c
    }
    return Math.round((a+b)*.0005)*1000
  }
  return {rise:find(midnight,noon,-.833,true),gold:find(noon,noon+12*HOUR,4,false),
    set:find(noon,noon+12*HOUR,-.833,false),blue:find(noon,noon+12*HOUR,-5.7,false)}
}
export class Clock {
  constructor(now=Date.now,monotonic=()=>performance.now()){
    this.now=now; this.timer=monotonic; this.live=true; this.speed=1
    this.origin=now(); this.at=monotonic()
  }
  read(t=this.timer()){
    return this.live?this.now():this.origin+(t-this.at)*this.speed
  }
  set(instant,live=false,speed=1){
    this.origin=instant;this.at=this.timer();this.live=live;this.speed=speed
  }
}
