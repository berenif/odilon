import {solar,leafColour,paris} from './time.js'
import {clamp, ease, mix, lerp3, scale, dot, random, DEG} from './math.js'

// All light scaling is linear. The colour transform is applied just once in GLSL.
export function atmosphere(ms,weather,scene){
  const sun=solar(ms,scene.location)
  const local=paris(ms), autumn=leafColour(sun)
  const a=sun.altitude,day=ease(-6,11,a),mid=ease(0,55,a)
  const ref=scene.lighting.reference.direction
  const overcast=clamp((weather.cloud-.024)/.976)
  const fog=clamp((weather.fog-.023)/.977)
  const night=1-ease(-8.8,.85,a)
  const twilight=ease(-10,-2.8,a)*(1-ease(-1,15,a))
  const gold=ease(-5.3,-.48,a)*(1-ease(3.2,21,a))*(1-overcast*.86)
  const atmosphere=ease(-14,4,a)
  const fill=lerp3([.022,.038,.078],[.52,.64,.856],ease(-12,10,a))
  let sky=lerp3(fill,[1,1,1],mid)
  sky=lerp3(sky,[.77,.426,.321],gold*.52)
  sky=lerp3(sky,scale([1,1,1],Math.max(.049,(.83+day*.28)*atmosphere)),overcast*.6)
  sky=scale(sky,1+day*(.39*overcast-.068*clamp(weather.rain)-.18*fog)+night*.17*overcast)
  const direct=ease(-.8,4.7,a)*(.39+.61*ease(1,48,a))*(1-.978*ease(.08,1,overcast))*(1-.965*fog)
  const colour=lerp3([1.66,.657,.282],[1,1,1],ease(0,39,a))
  const key=scale(colour,direct)
  const sunMatch=ease(.77,.99995,dot(sun.direction,ref))**2*autumn.leaf
  const exposure=.86+.19*(1-mid)+.379*twilight+.665*night
  const lamp=ease(5,-3,a)
  const haze=lerp3([.107,.145,.224],[.811,.793,.773],ease(-9,9,a))
  const scatter=lerp3(haze,[.901,.586,.403],gold*.54)
  return {sun,local,sky,direct,key,sunMatch,lamp,day,night,weather,ms,
    u:{uSky:sky,uKey:key,uDir:sun.direction,uRef:ref,uSunMatch:sunMatch,uStreet:lamp,
      uExposure:exposure,uLeaves:[autumn.leaf,autumn.gold,autumn.spring],
      uAir:[weather.wet,weather.rain,fog,weather.wind],uHaze:scatter,
      uHour:local.second/3600,uDay:day,uNight:night,uNo:local.day%997}}
}
export function solarPair(settings,sun){
  const dec=settings.declinations
  const u=clamp((sun.declination-dec[0])/(dec.at(-1)-dec[0]))*(dec.length-1)
  const a=Math.min(dec.length-2,Math.floor(u))
  const [low,high,n]=settings.hourAngles
  const v=clamp((sun.hourAngle-low)/(high-low))*(n-1)
  const i=Math.min(n-2,Math.floor(v))
  return {first:a,second:a+1,angle:i,hourFraction:v-i,seasonFraction:u-a}
}
// Calibrated all-hours review fixture used while checking the architecture,
// before household and shop schedules drive these exact same shader controls.
export function lightStudy(state) {
  const local=state.local,hour=local.second/3600
  const night=state.lamp
  const rooms=new Float32Array(16*4)
  for(let i=0;i<16;i++){
    const o=i*4, bed=21.4+random(173618,i,3)*3.25
    const occupied=hour<bed&&hour>6.05+random(173618,i,2)*1.83
    const lit=occupied?night:0
    rooms[o]=.79*lit*(random(173618,i,4)>.4?1:0)
    rooms[o+1]=.69*lit*(random(173618,i,5)>.74?1:0)
    rooms[o+2]=rooms[o]*(i%3===0?.73:0)
  }
  const shop=(a,b)=>hour>=a&&hour<b?1:.046
  return {uRooms:rooms,uShop:[shop(4.8,20.2),shop(8.7,20),shop(7,20.67),shop(6.23,22.3)]}
}
