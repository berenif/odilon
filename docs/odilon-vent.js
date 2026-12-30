import {clamp,ease,mix,smooth} from './odilon-stage.js';

export const hash=n=>{
  const v=Math.sin(n*134.351+1.482)*48103.219;
  return v-Math.floor(v);
};
export const fraction=x=>x-Math.floor(x);
export const noise=t=>mix(hash(Math.floor(t)),hash(Math.floor(t)+1),ease(fraction(t)));

// Le front d’air progresse le long de la façade. Les objets souples
// échantillonnent ce même signal avec leur propre inertie.
export function gustAt(t,wind=0,turbulence=1){
  const slow=noise(.243*t+.64);
  const surge=smooth(.14,.79,noise(t*.355+11.17));
  const swirl=2*noise(.91*t+4.94)-1;
  const pulse=.74*(slow-.48)+(.22+.39*surge)*swirl+
    .13*Math.sin(2.07*t+.8*Math.cos(.58*t))+.074*Math.sin(5.4*t+slow*4);
  return clamp(.4*wind+turbulence*pulse,-1,1);
}
