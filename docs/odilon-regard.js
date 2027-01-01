import {clamp} from './odilon-stage.js';
import {sensor} from './odilon-voie.js';

// Recadrer la projection existante. En portrait on garde davantage de
// profondeur de rue, en paysage davantage de chaussée à gauche du porche.
export const porche={x:1812,y:1347};
export function planRue(f,target,crop){
  const aspect=f.w/f.h;
  const h=Math.min(clamp(174/aspect**.45,135,310),crop.w/aspect);
  const w=h*aspect;
  return {
    x:clamp(target.x-.64*w,crop.x0,crop.x0+crop.w-w),
    y:clamp(target.y-.46*h,0,sensor.height-h),
    w,h
  };
}
