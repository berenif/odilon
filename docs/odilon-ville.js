import {optics} from './odilon-optique.js';

export const cities={
  paris:{zone:'Europe/Paris',lat:48.870943,lon:2.336815,altitude:63.337188,
    bearing:optics.bearing,street:optics.street},
  'new-york':{zone:'America/New_York',lat:40.7652,lon:-73.973,altitude:26,
    bearing:359,street:29}
};
export const preference='odilon-ville';
function selection(){
  if(typeof document==='undefined'||!document.getElementById('ville'))return 'paris';
  const query=new URL(location.href).searchParams.get('city');
  let saved;
  try{saved=localStorage.getItem(preference)}catch{}
  return (query??saved)==='new-york'?'new-york':'paris';
}
export const cityId=selection();
export const ny=cityId==='new-york';
export const localKey=key=>ny?key+'-new-york':key;
