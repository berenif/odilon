// Seconds and signed turns in the walker's local frame. Both simulations
// can sample these gestures after seeking, without consuming planner entropy.
import {lerp,smoothstep} from '../math.js'
import {tirage} from '../random.js'

const ease=smoothstep
const envelope=u=>ease(0,.24,u)*ease(1,.72,u)
const active=(age,duration)=>ease(0,.27,age)*ease(duration,duration-.35,age)

export function weightShift(person,trip,age,left=Infinity){
  const u=age/(2.8+2.7*tirage(person,681)),i=Math.floor(u)
  const side=tirage(person,682)>.5?1:-1
  const leg=n=>side*(n%2===0?1:-1)*(.46+.49*tirage(trip,689+n))
  const transfer=.18+.19*tirage(trip,697+i)
  return lerp(i?leg(i-1):0,leg(i),ease(0,transfer,u-i))*ease(0,.82,left)
}

// The first person waits for the door sweep. Farther down the line the
// cue is the previous customer's departure, not the cashier's clock.
export function queueResponse(person,encounter,door=false,absorbed=false){
  const alert=tirage(person,646)
  const late=absorbed||alert<.38
  const settle=.21+.19*tirage(encounter,1868)+.22*(1-alert)
  const delay=(door?1.014:0)+settle+(late?.61+.45*tirage(person,1869):0)
  return {delay,late}
}

export function waitingGesture(person,trip,age,left=Infinity,queue=false){
  const patience=tirage(person,646),period=6.4+2.3*patience
  const i=Math.floor(age/period),u=age-i*period
  const duration=1.32+.77*tirage(person,653),end=ease(.04,.44,left)
  const watch=u-.23-(queue?.8*tirage(trip,659):0)
  if((!queue||patience<.48)&&(i===0||i===1&&patience<.32)&&watch>=0&&watch<duration){
    return {gesture:'watch',expression:envelope(watch/duration)*end,look:0}
  }
  const start=2.28+1.6*tirage(trip,654+3*i)
  const glance=(u-start)/(.94+1.47*tirage(trip,655+3*i))
  if(glance>0&&glance<1){
    const side=2*tirage(trip,656+3*i)-1,expression=envelope(glance)*end
    return {gesture:'look',expression,look:Math.sign(side)*(.26+.53*Math.abs(side))*expression}
  }
}

// Use a single clock for both people, including the end of the visit.
export function conversation(age,left,voice,speakers=2){
  if(left<1.6)return {gesture:'farewell',expression:envelope(1-left/1.6),look:0}
  const phrase=age/3.18,expression=envelope(phrase%1)
  const gesture=Math.floor(phrase)%speakers===voice?'talk':'listen'
  return {gesture,expression,look:.24*expression*Math.sin(phrase*3.1)}
}

export function speakingTurn(group,turn,pace){
  return {duration:1.84+tirage(group,1294+turn*2)*1.91,pause:(.7+tirage(group,1295+turn*2)*4.5)*pace}
}

// The listener turns a little later. During long sentences people look
// ahead to check their path before making eye contact a second time.
export function walkingSpeech(person,age,duration,speaker,side,attention){
  const v=speaker?age:age-.17-.27*tirage(person,1231)
  const amount=active(v,duration)*attention
  if(!amount)return
  const again=duration>2.65&&tirage(person,1261)>.32
  const first=active(v,again?1.32:speaker?duration*.66:duration*.78)
  const second=again?active(v-duration+.96,.93):0
  const look=side*(speaker?.82:.97)*(first+.81*second)*attention
  const twist=look*(speaker?.36:.24)*ease(.12,.48,v)
  const expression=amount*(speaker?ease(.09,.42,v)*(.74+.12*Math.cos(v*5.2)):.5-.18*Math.cos(v*4.6))
  return {gesture:speaker?'talk':'listen',expression,look,twist}
}

// Watch the near lane on entry, glance across the far lane, then look
// straight ahead before the kerb. A yielding driver gets a short nod.
export function crossingLook(progress,nearSide,yieldingSide=0){
  const first=envelope(progress/.46),second=envelope((progress-.43)/.48)
  const nod=yieldingSide?envelope((progress-.12)/.19):0
  const look=(yieldingSide||nearSide)*.76*first-nearSide*.5*second
  return {look,twist:.21*look,gaze:.221*nod}
}

function periodic(time,period,on,fade){
  const u=time-period*Math.floor(time/period)
  return ease(0,fade,u)*ease(on,on-fade,u)
}
export const dogGlance=time=>periodic(time,6.52,2.4,.783)
export const phoneCheck=time=>periodic(time,19.5,6.7,1.22)

// One contact height for both arms. The parent looks down first and the
// child looks up a moment later, with just enough overlap for eye contact.
export function familyWalk(time,adultHeight,childHeight,group=0,steps=0){
  // The two elbows share a small arc. Its pace comes from the walking
  // parent. The child's extra steps only add a little vertical movement.
  const swing=Math.sin(steps*2*Math.PI-.34)
  const rise=Math.sin(steps*2*Math.PI*adultHeight/childHeight)
  const span=6.216+.685*tirage(group,1891)
  const u=time+.194*Math.sin(.63*time)
  const reply=.242+.172*tirage(group,1892)
  return {
    adult:periodic(u,span,2.193,.704),child:periodic(u-reply,span,1.941,.582),
    forward:.114+.069*swing,height:.425*adultHeight+.128*childHeight+.011*swing+.006*rise
  }
}
