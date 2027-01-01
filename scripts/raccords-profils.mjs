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
const fixes=mode==='appuis',trio=mode==='trio',seuil=mode==='seuil'
const {vitrines}=await load('devantures')
const {lieux}=await load('adresses')
const {section}=await load('voie')
const services=[]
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
const w=seuil?650:group?386:fixes?268:198,h=seuil?298:group?242:192,k=seuil?66:91,width=(group?1:ids.length)*w*2,height=4*h;
const paper={};
globalThis.OffscreenCanvas=class{
  getContext(){return {createImageData:(w,h)=>({data:paper.pixels=new Uint8ClampedArray(4*w*h)})}}
};
let focus;
const directions=(seuil?[-1.59,-1.34]:group?[2.98,1.98]:[.57,Math.PI*.5]).map((theta,row)=>{
  const c=Math.cos(theta),s=Math.sin(theta),depression=seuil?(row?.74:.139):.09;
  const vertical=seuil?Math.sqrt(1-depression*depression):1;
  const forward=[-s*vertical,-c*vertical,-depression];
  const camera={right:[-c,s,0],down:[s*depression,c*depression,-vertical],forward,
    width:w,height:h,pixelsPerMeter:k,box:{x:0,y:0,w,h},
    project:(u,v,z)=>{
      const x=focus?u-focus.u:0,y=focus?v-focus.v:0;
      return {x:w*.5+k*(-c*x+s*y),y:h-(seuil?70:group?38:10)+k*(depression*(s*x+c*y)-vertical*(focus?z-focus.z:0)),depth:10-vertical*(s*x+c*y)-(seuil?depression*(z-focus.z):0),k};
    }};
  const pass=relief(2,camera);
  pass.develop(new Float32Array(w*h).fill(50));pass.save();
  return {pass,pixels:paper.pixels,view:{x:-s,y:-c,z:-depression,sun:1,depth:1}};
});
const key='rue-'+name+'-'+mode;
await film(dir+'/'+key,{...meta,key,ids,diagnostic:seuil?'Two fixed views across the shop. The upper view is near eye level. The lower view shows depth. Service takes place indoors, outside the street mesh.':group?'Two oblique views of the same walkers. Neutral light.':fixes?'Fixed at the stopping position through the first metre of travel.':'Top front quarter / bottom side. Local frame. Neutral light.',width,height,...(seuil?{services}:{})},async(i,ms)=>{
  const rgb=Buffer.alloc(width*height*3);
  const {actors,facades,interieur=[]}=world(ms*.001,weather);
  if(seuil)actors.push(...interieur);
  const shops=seuil&&facades.filter(f=>f.nom==='pain')
  if(seuil){
    const {service,file}=shops[0]
    if(!services.length||services.at(-1).service!==service||services.at(-1).file!==file)
      services.push({t:i/meta.fps,service,file})
  }
  const visible=seuil?actors.filter(a=>a.type==='walk'&&Math.abs(a.v-lieux.pain.v)<6.13&&
    a.u>lieux.pain.u-3.19):ids.map(id=>actors.find(a=>a.id===id)).filter(Boolean);
  for(const [col,person] of (group?[visible]:visible).entries()){
    const people=group?person:[person];
    if(seuil){
      focus={v:lieux.pain.v+.45,u:lieux.pain.u-1.11,z:section(lieux.pain.v).z+.14};
    }else if(group&&visible.length){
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
      if(seuil)vitrines(pass,shops,[],p,weather,ms*.001);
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
