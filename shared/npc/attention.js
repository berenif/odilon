// A window only holds someone's attention when there is time to spare.
// An approaching stranger or a companion still speaking can cut the
// glance short. Both streets supply their own tests for physical space.
export function distraction(person,encounter,speed,crowd=0,character={},speaking=false){
  const curious=character?.curiosity??tirage(person,1880)
  const patience=character?.patience??tirage(person,1881)
  const hurry=smoothstep(1.13,1.67,speed)
  const pull=.61*curious+.26*patience+.27*tirage(encounter,person)
    -.28*hurry-(speaking?.29:0)-Math.min(crowd,3)*.131
  if(pull<.223)return
  return {pause:pull>.537&&crowd<2,hold:1.04+1.623*limit(pull),
    glance:.563+.529*curious,delay:.235+.251*tirage(person,1882)}
}

export function recognition(person,peer,approach,familiar=0){
  const outgoing=tirage(person,1884)
  if(approach<.27||outgoing+.31*familiar<.32)return
  const sees=tirage(person^peer,1885)
  if(familiar===0&&sees<.762)return
  return {delay:.174+.262*tirage(peer,person),wave:outgoing>.525||familiar>1,
    size:.635+.329*outgoing,duration:1.123+.692*tirage(person,peer)}
}

// A target is a bearing in the rider's own frame. Positive is left on the
// avenue, right on Laffitte. Time is measured from noticing the hazard,
// never from the wheel or the crank. The eyes return to the escape line
// between fixations, even when the target is still there.
import {limit,smoothstep} from '../math.js'
import {tirage} from '../random.js'

// The last step onto the apron. Room to spare permits walking straight
// through. A late arrival looks across without trying to dodge in the road.
export function curbChoice(person,bike,seconds,pace,caution=0){
  if(seconds<.86||seconds>6.58)return
  const habit=.37*tirage(person,1864)+.26*tirage(bike,person)
  const urgency=smoothstep(.98,1.71,pace)
  const doubt=smoothstep(6.58,4.23,seconds)*smoothstep(.86,2,seconds)
  const care=limit(.13+habit+.42*caution-.17*urgency)*doubt
  if(care<.14)return
  return {fraction:1-.49*care,aside:.052+care*.119,shorten:.17+.31*care}
}

export function fixation(person,encounter,age,forward,across,urgent=false,tracking=false,braking=false){
  if(age<=0||forward<-.18)return 0
  const glance=tirage(person,1861)
  const first=(urgent?.87:1.28)+.53*glance+.19*tirage(encounter,1862)
  const road=smoothstep(first,first+.34,age)*(braking?
    .64*smoothstep(first+.849,first+.486,age):smoothstep(first+1.14,first+.71,age))
  const rest=first+2.16+1.2*tirage(encounter,1863)
  const check=smoothstep(rest,rest+.41,age)*smoothstep(rest+1.59,rest+.94,age)
  const turn=Math.atan2(across,Math.max(.31,forward))
  const ready=smoothstep(.03,urgent?.32:.43+.13*glance,age)
  return limit(turn*1.12,-.98,.98)*ready*(.94+.06*glance-.86*road-(tracking?.13:.72)*check)*
    smoothstep(-.18,.53,forward)*smoothstep(26,16,forward)
}
