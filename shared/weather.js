import {smoothstep} from './math.js'

// Reports give an accumulation over the last interval. Quartier keeps mm/h
// for surface water. Street actors in both scenes use the same 0..1 scale.
export const hourlyRain = (mm, seconds) => mm * 3600 / seconds
export const rainIntensity = (rate, snow=0) =>
  (1 - Math.exp(-.57 * Math.max(0,rate))) * (1 - smoothstep(.015,.23,snow))
