import {clamp} from './odilon-stage.js';
import {sensor} from './odilon-voie.js';

// Recadrer la projection existante. En portrait on garde davantage de
// profondeur de rue, en paysage davantage de chaussée à gauche du porche.
// Le capteur fixe le cadre, même si le tirage précédent est plus étroit.
export const porche={x:1812,y:1347};
export function planRue(f,target){
  const aspect=f.w/f.h;
  const h=Math.min(clamp(174/aspect**.45,135,310),sensor.width/aspect);
  const w=h*aspect;
  return {
    x:clamp(target.x-.64*w,0,sensor.width-w),
    y:clamp(target.y-.46*h,0,sensor.height-h),
    w,h
  };
}
