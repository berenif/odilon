// Le fond de l'appui et le tableau en amont du vent interceptent une
// partie de la pluie. Les coordonnées sont celles de la pierre, en x et z.
import {clamp,rail,smooth} from './odilon-stage.js';

export function exposure(at,light){
  if(rail(at))return 1;
  const across=clamp((light.cross??7*light.wind)/7,-1,1);
  const inward=clamp(-(light.along??0)/10,-1,1);
  const depth=smooth(-1,.85,at.z);
  const jamb=smooth(.04,.77,Math.abs(at.x));
  const cover=depth*(.84-.18*inward)+jamb*(.17-.29*across*Math.sign(at.x));
  return clamp(1-cover,.03,1);
}

// Une petite cuvette fixe dans le calcaire. Le rendu et le bec prennent
// exactement la même cible, même après un changement de format.
export const basin=Object.freeze({x:-.39,z:.22});

export function refuge(w,f,light){
  let best,score=Infinity;
  const obstacles=Object.entries(w.items).filter(([,p])=>p.active).map(([id,p])=>f.prop(id,p));
  for(const x of [-.78,.78,-.46,.46,0]){
    const face=x<0?1:-1;
    for(const z of [.82,.55]){
      const p=f.safe({site:'pierre',x,z,face},face);
      const foot=f.at(p);
      const blocked=obstacles.some(o=>Math.abs(o.x-foot.x)<o.w/2+29*foot.s&&
        Math.abs(o.y-foot.y)<5*foot.s);
      const cost=exposure(p,light)+.043*Math.abs(p.x-w.bird.x)+(blocked?2:0);
      if(cost<score){best=p;score=cost}
    }
  }
  return best;
}

export function heatLoad(light){
  return smooth(27,36,light.temperature)*light.sunlit;
}

export function needCover(light){
  return Math.max(light.rain,.86*light.snow,.66*heatLoad(light),.78*smooth(10,19,light.gust));
}

// Les vitesses sont des réglages visuels. L'eau sur les plumes a sa propre
// histoire. Elle évolue pendant le vol et après l'averse, jamais au dessin.
export function dampFeathers(wet,light,amount,dt){
  const rain=light.rain*smooth(.06,.97,amount);
  const wind=clamp(light.speed/10),warm=clamp(light.temperature/32);
  const dry=(.004+.008*wind+.01*warm+.024*light.sunlit)*(1-.9*rain);
  const soak=.14*rain;
  const rate=soak+dry;
  return wet+(soak/rate-wet)*-Math.expm1(-rate*dt);
}
