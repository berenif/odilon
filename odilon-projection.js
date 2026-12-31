import {prise} from './odilon-prise.js';

const {width,height,origin,right,down,forward,focal}=prise;
export function project(u,v,z=0){
  const x=u-origin[0],y=v-origin[1],h=z-origin[2];
  const depth=forward[0]*x+forward[1]*y+forward[2]*h;
  const k=focal/depth;
  return {x:width/2+k*(right[0]*x+right[1]*y+right[2]*h),
    y:height/2+k*(down[0]*x+down[1]*y+down[2]*h),depth,k};
}
export const camera={...prise,project,box:{x:0,y:height/6,w:width,h:height-height/6}};
