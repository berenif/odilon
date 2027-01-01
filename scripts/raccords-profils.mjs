// Diagnostic strips only. Pose the very same actors in a moving orthographic
// frame to inspect the hands and the ground contact hidden behind a car.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {film} from './film.mjs';

const [run,name='line']=process.argv.slice(2);
const dir='dist/raccords/'+run;
const load=key=>import(pathToFileURL((process.env.SNAPSHOT||'.')+'/docs/odilon-'+key+'.js'));
const {quartier}=await load('quartier');
const {timeOutside,illumination}=await load('paris');
const {traveller}=await load('passants');
const {shadeFor}=await load('phares');
const {relief}=await load('relief');
const meta=JSON.parse(await readFile(dir+'/rue-'+name+'.json','utf8'));
const {seed,entries,start}=meta;
if(process.argv[4])meta.frames=Math.round(Number(process.argv[4])*meta.fps);
const mode=process.argv[5]||'profils'
const fixes=mode==='appuis',trio=mode==='trio'
const arrets=new Map()
const group=trio?[2363,2364,154]:{
  family:[1505486648,2907275674],morning:[3456514855,3788048984,2761746388],
  bakery:[1365165171,1053601280,3258109462],friends:[2363,2364],busy:[2363,2364],
  pair:[2860513481,3583889342],pass:[2363,2364],phone:[1486511988]
}[name];
const ids=group||entries.filter(a=>a.type==='bike').map(a=>a.id);
const world=quartier(seed,entries?(_,m)=>entries.filter(o=>Math.floor(o.at/60)===m):undefined);
const weather=illumination(timeOutside(start),0);
const p={sun:[.65,.25,.71],sky:[1.06,1.14,1.22],horizon:[.7,.75,.8],lamps:0,beam:[.85,.81,.74]};
const w=group?386:fixes?268:198,h=group?242:192,k=91,width=(group?1:ids.length)*w*2,height=4*h;
const paper={};
globalThis.OffscreenCanvas=class{
  getContext(){return {createImageData:(w,h)=>({data:paper.pixels=new Uint8ClampedArray(4*w*h)})}}
};
let focus;
const directions=(group?[2.98,1.98]:[.57,Math.PI*.5]).map(theta=>{
  const c=Math.cos(theta),s=Math.sin(theta),depression=.09;
  const forward=[-s,-c,-depression];
  const camera={right:[-c,s,0],down:[s*depression,c*depression,-1],forward,
    width:w,height:h,pixelsPerMeter:k,box:{x:0,y:0,w,h},
    project:(u,v,z)=>{
      const x=focus?u-focus.u:0,y=focus?v-focus.v:0;
      return {x:w*.5+k*(-c*x+s*y),y:h-(group?38:10)+k*(depression*(s*x+c*y)-(focus?z-focus.z:0)),depth:10-s*x-c*y,k};
    }};
  const pass=relief(2,camera);
  pass.develop(new Float32Array(w*h).fill(50));pass.save();
  return {pass,pixels:paper.pixels,view:{x:-s,y:-c,z:-depression,sun:1,depth:1}};
});
const key='rue-'+name+'-'+mode;
await film(dir+'/'+key,{...meta,key,ids,diagnostic:group?'Two oblique views of the same walkers. Neutral light.':fixes?'Fixed at the stopping position through the first metre of travel.':'Top front quarter / bottom side. Local frame. Neutral light.',width,height},async(i,ms)=>{
  const rgb=Buffer.alloc(width*height*3);
  const {actors}=world(ms*.001,weather);
  const visible=ids.map(id=>actors.find(a=>a.id===id)).filter(Boolean);
  for(const [col,person] of (group?[visible]:visible).entries()){
    const people=group?person:[person];
    if(group&&visible.length){
      const centre=trio?visible.filter(p=>p.id!==154):visible
      const mean=key=>centre.reduce((sum,a)=>sum+a[key],0)/centre.length;
      if(centre.length)focus={u:mean('u'),v:mean('v'),z:mean('z')};
    }else if(fixes&&person){
      if(person.speed===0&&!arrets.has(person.id))arrets.set(person.id,{v:person.v,u:person.u,z:person.z})
      const stop=arrets.get(person.id)
      focus=stop?{...stop,v:Math.max(stop.v,person.v-.98)}:person
    }
    const models=people.map(a=>[a,traveller(a,undefined,true)]);
    for(const [row,{pass,pixels,view}] of directions.entries()){
      pass.clear();
      for(const [a,mesh] of models)
        pass.draw(mesh,a,a.height?a.height/1.76:1,shadeFor(a,null,p,weather,ms*.001,view).shade);
      let src=0;
      for(let y=0;y<2*h;y++){
        let at=((row*2*h+y)*width+col*2*w)*3;
        const tint=y>=2*h-20?204:y===0?183:239;
        for(let x=0;x<2*w;x++,src+=4){
          const value=x===0?183:tint;
          if(pixels[src+3]){
            rgb[at++]=pixels[src];rgb[at++]=pixels[src+1];rgb[at++]=pixels[src+2];
          }else{rgb[at++]=value;rgb[at++]=value;rgb[at++]=value-4}
        }
      }
    }
  }
  return rgb;
},true);
