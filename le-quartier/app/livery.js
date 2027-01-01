// Secondary fabrics and vehicle finishes. Leave hand-painted skin, faces,
// shoes, leather accessories and all atelier portraits intact.
import {clamp} from './math.js'
const coats=['293944','ad9882','586250','804234','3f4749','284652','aa8868','53576b','beac93','754559','383234','536061','ddd0b6','495c63','6b563e','85826b']
const pants=['3c3942','413f3f','686665','474d53','aa9169','5e4937','56433d','3d4d60','595a4f','434141','6f523d','283135','786351','565662','817668','343737']
const paint=['93887a','6e777c','212d35','dddcd5','272e3a','505a5d','8b3e31','3b4641','363d45','b5b2ab','e6e2d7','656051']
const fabric=['2e313d','4e3734','2c3433','753e41','272d33','493e4a','848175','59403c','645448','3e4955']
const cache=new Map()
function read(hex,k=1,opacity=1){
  const n=parseInt(hex,16)
  return [clamp((n>>16)*k/255),clamp(((n>>8)&255)*k/255),clamp((n&255)*k/255),opacity]
}
export function outfit(slot,style=0,kind='street'){
  if(!slot)return undefined
  const tag=kind+':'+slot+':'+style
  if(cache.has(tag))return cache.get(tag)
  const p=[]
  if(kind==='street'){
    const n=(style*7+slot*11)%coats.length
    const a=coats[n],b=pants[(n+slot*3+style)%pants.length]
    if(slot%3||slot>6){
      p[8]=read(a,1,.91);p[9]=read(a,.718,.91);p[10]=read(a,1.137,.91)
    }
    p[11]=read(b,1,.896);p[12]=read(b,.755,.896)
  }else if(kind==='umbrella'){
    const a=fabric[slot%fabric.length]
    p[8]=read(a);p[9]=read(a,.76)
  }else{
    const a=paint[(slot+(style||0))%paint.length]
    p[8]=read(a);p[9]=read(a,.783)
  }
  cache.set(tag,p)
  return p
}

