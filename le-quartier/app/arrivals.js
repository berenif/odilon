// The first riders released in a wave have a booked gate time. They can
// be seen from the apron before the remaining traffic negotiates its place.
// Their *departure* is known, their braking is solved after the footfalls.
import {keyOf,random} from './math.js'
import {dayAt,demand} from './calendar.js'
import {fromParis,localDay,MATCH} from './time.js'
import {rainIntensity} from '../../shared/weather.js'
import {cruiseSpeed,roadGrip} from '../../shared/driving.js'

export const waveSeconds=240
export const gripAt=w=>roadGrip(rainIntensity(w.rain,w.snow),w.snow)
export const crayon=['saloon','compact','estate','compact','saloon']
const origin=localDay(MATCH)
export function lunchSecond(day){
  const n=day-origin
  return fromParis(day,'12:42')/1000+Math.round(421*Math.sin(2.293*n)+161*Math.sin(.703*n))
}
export function lunchRide(day,grip){
  const id='midday/cycle/'+day,speed=3.717*grip
  const x=11.436+3.625*Math.sin(2.27*(day-origin))
  return {id,asset:'cycle',west:true,seed:keyOf(id),grip,rider:'thomas',speed,
    start:lunchSecond(day)-(53-x)/speed}
}
export function arrival(seed,weather,k,slot){
  const u=c=>random(seed^slot,k,990+c)
  const i=Math.floor(slot/14),west=slot%14>=7,j=slot%7
  const start=k*waveSeconds+i*60+2.42+5.661*j+u(0)*3.29
  const w=weather(start),rider=j===1||j===5
  const active=rider?(w.rain>.741?.25:.52):.901
  if(u(1)>=active*demand(start,'motor',w))return
  const asset=rider?'cycle':u(2)<.108?'scooter':u(3)<.142?'van':crayon[Math.floor(u(4)*crayon.length)]
  const grip=gripAt(w),speed=cruiseSpeed(asset,u(5))*grip,id='avenue/'+k+'/'+slot
  const booked=j===1&&i===2&&Math.abs(start-lunchSecond(dayAt(start)))>173
  return {id,asset,speed,grip,west,start,seed:keyOf(id,seed),colour:1+Math.floor(u(6)*9),booked,
    rider:rider?u(7)<.576?'thomas':'marie':asset==='scooter'?'marcel':null}
}
export function visibleRide(seed,weather,time){
  const day=dayAt(time),noon=lunchSecond(day)
  if(Math.abs(time-noon)<14)return lunchRide(day,gripAt(weather(noon)))
  const k=Math.floor(time/waveSeconds),age=time-k*waveSeconds
  if(age<128||age>156)return
  for(const slot of [29,36]){
    const a=arrival(seed,weather,k,slot)
    if(a?.booked&&time>=a.start&&time-a.start<54/a.speed)return a
  }
}
