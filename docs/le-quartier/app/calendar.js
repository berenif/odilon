// The only boundary between the Paris civil clock and the street timetable.
// All motion and event durations within the latter use elapsed UTC seconds.
import {fromParis,hms,localDay,weekday,localSeconds,isoDay} from './time.js'
import {random,clamp,mix,ease,keyOf} from './math.js'
import {dailyLook} from '../../shared/npc/wardrobe.js'
const at=(day,wall)=>fromParis(day,wall)/1000
export const dayAt=sec=>localDay(Math.round(sec*1000))
export function span(day,pair){
  const [a,b]=pair.split('-').map(hms)
  return [at(day,a),at(day+(b<=a?1:0),b)]
}
export function commerce(day,key,shop){
  const entry=shop.week[weekday(day)]
  if(!entry)return null
  const [opens,closes]=span(day,entry)
  const first=opens-60*shop.prepare,last=closes+60*shop.close
  const unload=weekday(day)>4&&shop.deliveryWeekend?shop.deliveryWeekend:shop.delivery
  const delivery=unload?at(day,unload):null
  const stock=shop.stock.map(h=>at(day,h*3600)).filter(t=>t>=first&&t<closes)
  return {key,day,opens,closes,first,last,stock,delivery,shop}
}
export const available=(hours,sec)=>!!hours&&sec>=hours.opens&&sec<hours.closes
export function stage(hours,sec){
  if(!hours||sec<hours.first||sec>=hours.last)return 'closed'
  if(sec<hours.opens)return 'preparation'
  return sec<hours.closes?'service':'closing'
}
const flow={
  foot:[[0,.123],[1.2,.045],[3.6,.015],[5.3,.092],[6.633,.524],[7.94,.97],[9.33,.81],[11,.76],[12.68,1.02],[14.843,.66],[16.4,.781],[18.094,.972],[19.17,.816],[21,.471],[22.08,.32],[24,.123]],
  motor:[[0,.274],[2,.121],[4,.071],[5.537,.377],[7.87,1.09],[10.113,.814],[13,.77],[15.4,.69],[18.083,1.079],[20.56,.618],[22.23,.424],[24,.274]],
  bakery:[[0,0],[6,.68],[7.844,1.12],[9.472,.85],[10.72,.465],[12.58,.683],[14.3,.341],[16,.244],[18.112,.586],[20,.093],[24,0]],
  cafe:[[0,0],[6.7,.571],[8.733,.92],[11,.57],[12.87,1.09],[14,.812],[16,.564],[18.44,.78],[20.2,.642],[23,0],[24,0]],
  florist:[[0,0],[9,.183],[10.88,.432],[12.72,.337],[15,.244],[17.885,.491],[20,.098],[24,0]],
  market:[[0,0],[7,.233],[9.884,.714],[12.431,.571],[14.511,.315],[18.231,.686],[20,.17],[24,0]]
}
export function demand(sec,kind,w){
  const h=localSeconds(sec*1000)/3600
  const weekend=weekday(dayAt(sec))>4
  const a=flow[kind]
  let q=0
  for(let i=1;i<a.length;i++)if(h<=a[i][0]){
    const [x,y]=a[i-1],[u,v]=a[i]
    q=mix(y,v,ease(x,u,h));break
  }
  if(weekend){
    q*=kind==='motor'?.656:kind==='foot'?.831:1.074
    if(h<9)q*=.533
    if(h>9&&h<13&&kind!=='motor')q*=1.229
  }
  if(w){
    const rain=ease(.038,2.4,w.rain)
    q*=kind==='motor'?1-.118*rain:1-.351*rain-.169*ease(.24,.96,w.fog)
  }
  return q
}
export class Schedule{
  constructor(calendar,seed=calendar.seed){
    if(calendar.zone!=='Europe/Paris'||calendar.stepMilliseconds!==100)throw Error('Unsupported calendar convention')
    this.data=calendar
    this.seed=seed
    this.cache=new Map()
  }
  day(day){
    if(this.cache.has(day))return this.cache.get(day)
    const shops={},households={}
    for(const [key,shop] of Object.entries(this.data.shops))shops[key]=commerce(day,key,shop)
    for(const [key,value] of Object.entries(this.data.homes))households[key]=this.routine(day,key,value)
    const row={day,date:isoDay(day),weekday:weekday(day),shops,households}
    if(this.cache.size>=16)this.cache.delete(this.cache.keys().next().value)
    this.cache.set(day,row)
    return row
  }
  hours(sec,key){return this.day(dayAt(sec)).shops[key]}
  eligible(key,sec){return available(this.hours(sec,key),sec)}
  routine(day,key,home){
    const weekend=weekday(day)>4
    const base=weekend?home.weekend:home.weekday
    const salt=keyOf(key,this.seed)
    const rnd=k=>random(salt,day,k)
    const shift=k=>Math.round((rnd(k)+rnd(k+1)-1)*1376)
    const wake=at(day,hms(base.wake)+shift(0))
    let sleep=at(day,hms(base.sleep)+shift(2))
    if(sleep<wake)sleep=at(day+1,hms(base.sleep)+shift(2))
    const period=base.out?span(day,base.out):null
    const away=rnd(4)<home.away
    const out=period?period[0]+shift(5):Infinity
    const back=period?period[1]+shift(7):Infinity
    const dinner=at(day,19.68*3600+shift(9)*1.84)
    const water=at(day,(weekend?11.2:18.46)*3600+shift(11)*1.96)
    const look=dailyLook(salt,day,home.look)
    return {key,day,salt,home,look,wake,sleep,weekend,out,back,away,dinner,water}
  }
}

