import {runReview} from './lab/review.js';
import {bakerySweep} from './lab/index.js';
import {makeReplay} from './replay.js';
import {PARIS} from './profile.js';

const previous=new Map();
self.onmessage=({data:{job,params}})=>{
  try{
    let value;
    if(job==='review')value=runReview(params,progress=>postMessage({progress}),previous);
    else if(job==='replay')value=makeReplay(params);
    else if(job==='bakery'){
      const base=bakerySweep({...params,profile:PARIS});
      value={base,trial:bakerySweep(params)};
    }else throw Error('Unknown experiment.');
    postMessage({value});
  }catch(e){postMessage({error:e.message})}
};
