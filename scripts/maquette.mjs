// Préparer la vue et le tracé à partir du même rendu Cycles et de son tampon Z.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {objectif,chaussee,cadrage} from '../atelier/cadrage/optique.js';
import {frameOf} from '../docs/odilon-stage.js';

const src=new URL('../dist/camera/',import.meta.url);
const out=new URL('../atelier/cadrage/',import.meta.url);
const survey=JSON.parse(await readFile(new URL('../blender/cadrage/prise.json',import.meta.url)));
const project=objectif(survey);
const write=(image,folder,name)=>image.toFile(fileURLToPath(new URL(name,folder)));
const {data:rgb,info:{width:w,height:h}}=await sharp(fileURLToPath(new URL('ville.png',src)))
  .ensureAlpha().raw().toBuffer({resolveWithObject:true});
const bytes=await readFile(new URL('distance.f32',src));
const depth=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
assert.equal(depth.length,w*h);
assert.equal(w/h,2.4);
assert(depth.some(x=>x>1760&&x<1900));
// Vérifier une ligne dans la partie visible de la chaussée, à 10 % du
// trottoir est. Au milieu, l'angle de la terrasse cache une partie de la rue.
const offset=({photo:[x,y]})=>Math.floor(y*h/4416)*w+Math.floor(w/2+(x-1656)*h/4416);
const roadTolerance=Math.max(1.25,3000/h);
const depths=[];
for(let v=310;v<=552;v++){
  const p=project(chaussee(survey,v,.9));
  const error=Math.abs(depth[offset(p)]-p.depth);
  assert(error<roadTolerance,`Masque sur la chaussée à V = ${v} m, écart de profondeur ${error} m`);
  depths.push(error);
}
const checks={road:{count:depths.length,tolerance:roadTolerance,maxDepthError:Math.max(...depths)}};
// Une arête peut tomber entre deux échantillons de la passe Z. Chercher à
// 1,5 px du repère à l'échelle de l'écran, sans déplacer le point projeté.
const radius=Math.max(1,Math.round(h/600));
checks.visible=survey.landmarks.map(([label,u,v,z])=>{
  const p=project([u,v,z]),origin=offset(p);
  let error=Infinity;
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
    error=Math.min(error,Math.abs(depth[origin+w*dy+dx]-p.depth));
  }
  assert(error<2.5,`Repère masqué · ${label} · écart de profondeur ${error} m`);
  return {label,expectedDepth:p.depth,minDepthError:error};
});
for(const [width,height] of [[1600,900],[390,844]]){
  const f=frameOf(width,height),crop=cadrage(f);
  const result=checks[width+'x'+height]={shift:crop.shift,scale:f.seam/4416};
  for(const key of ['landmarks','street','holdouts']){
    result[key]=survey[key].map(([label,u,v,z,x,y])=>{
      const xy=project([u,v,z]).photo;
      const delta=[(xy[0]-x)*result.scale,y==null?null:(xy[1]-y)*result.scale];
      return {label,screen:crop.point(xy),delta,error:Math.hypot(...delta)};
    });
  }
}
await writeFile(new URL('mesures.json',src),JSON.stringify(checks,null,2)+'\n');
const rgba=Buffer.alloc(4*w*h),lines=Buffer.alloc(4*w*h);
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const sky=[113,155,183],horizon=[239,233,219];
for(let y=0;y<h;y++){
  const t=clamp(1.95*(y+.5)/h);
  const air=sky.map((c,k)=>lerp(c,horizon[k],1-(1-t)**1.13));
  for(let x=0;x<w;x++){
    const i=y*w+x,j=i*4;
    const d=depth[i],alpha=rgb[j+3]/255;
    const near=Math.min(d,depth[i-w]??d,depth[i+w]??d,x?depth[i-1]:d,x+1<w?depth[i+1]:d);
    const visible=d<3000?d:near;
    const fog=1-Math.exp(-.00023*Math.max(0,visible-96));
    for(let k=0;k<3;k++){
      const city=lerp(rgb[j+k],lerp(air[k],horizon[k],.16),fog);
      rgba[j+k]=Math.round(lerp(air[k],city,alpha));
    }
    rgba[j+3]=255;
    // Un seul côté d'une rupture de profondeur donne un trait de largeur constante.
    const delta=Math.max(x?Math.abs(depth[i-1]-d):0,y?Math.abs(depth[i-w]-d):0);
    const edge=delta/Math.max(2,near*.048);
    const significant=near>580&&near<665||near>1720&&near<1900;
    const color=significant?[232,87,42]:[0,143,161];
    for(let k=0;k<3;k++)lines[j+k]=color[k];
    lines[j+3]=Math.round(235*clamp((edge-.45)/.85));
  }
}
// Dessiner les vraies bordures dans les seules portions qui passent le test Z.
for(const side of [0,1]){
  for(let v=300;v<552;v+=.15){
    const p=project(chaussee(survey,v,side));
    const y=p.photo[1];
    if(y>=4416||Math.abs(depth[offset(p)]-p.depth)>7)continue;
    const j=4*offset(p);
    lines.set([0,151,166,240],j);
  }
}
// Conserver la lisibilité d'un trait d'un pixel en redescendant à 900 px.
if(h>=1400){
  const edges=Buffer.from(lines);
  for(let i=w+1;i<w*(h-1)-1;i++){
    const j=i*4;
    if(edges[j+3]||i%w===0)continue;
    const best=edges[j-1]>edges[j-w*4+3]?j-4:j-w*4;
    if(!edges[best+3])continue;
    lines[j]=edges[best];lines[j+1]=edges[best+1];lines[j+2]=edges[best+2];
    lines[j+3]=Math.round(edges[best+3]*clamp(h/900-1));
  }
}
const raw={width:w,height:h,channels:4};
const model=sharp(rgba,{raw});
const outline=sharp(lines,{raw});
await write(model.clone().webp({quality:93,effort:5}),out,'ville.webp');
await write(outline.clone().webp({lossless:true}),out,'traces.webp');
const scene=await model.clone().png().toBuffer();
const trace=await outline.clone().png().toBuffer();
const photo=await sharp(fileURLToPath(new URL('../references/rue-laffitte.jpg',import.meta.url)))
  .resize({height:h}).png().toBuffer();
await write(sharp(scene).composite([{input:photo},{input:trace}]).png(),src,'controle.png');
console.log(w+' × '+h+' · vue, tracé et superposition');
