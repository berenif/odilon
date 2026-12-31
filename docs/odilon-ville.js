import {optics} from './odilon-optique.js';

export const cities={
  paris:{zone:'Europe/Paris',lat:48.870943,lon:2.336815,altitude:63.337188,
    bearing:optics.bearing,street:optics.street},
  'new-york':{zone:'America/New_York',lat:40.7652,lon:-73.973,altitude:26,
    bearing:359,street:29}
};
export const ny=typeof document!=='undefined'&&document.documentElement?.dataset?.city==='new-york';
export const cityId=ny?'new-york':'paris';
export const localKey=key=>ny?key+'-new-york':key;
