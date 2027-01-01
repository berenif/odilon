import {smoothstep} from './math.js'

// The first pulse starts when the driver signals, independent of trip length.
export const indicatorPulse = elapsed => elapsed>=0 && elapsed%.78<.39

// Solar elevation in degrees. Precipitation and obscuration are fractions.
export function runningLights(altitude,rain=0,snow=0,fog=0){
  return Math.max(1-smoothstep(-2.8,5.1,altitude),.68*rain,.66*snow,.82*fog)
}

// Positive curvature and side both point into the same turn. The front
// tyres steer around a common instantaneous centre on the rear axle.
export const steeringAngle = (curvature,wheelbase,track,side) =>
  Math.atan2(curvature*wheelbase,1-side*track*curvature)

// Extra longitudinal distance of a front wheel relative to its rear wheel.
export const frontArc = (rear,across,sign=1) => sign*Math.hypot(rear,across)-rear

// Keep the driver's gaze independent of wheel rotation while waiting.
export const driverGlance = (time,curvature,wheelbase) =>
  Math.sin(.71*time+.21)*.065+Math.max(-.45,Math.min(.45,curvature*wheelbase))
