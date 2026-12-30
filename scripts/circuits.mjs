// Index des émissions existantes. Aucune couleur ni ouverture de la ville
// n'est peinte ici. Les deux passes Cycles demeurent la seule source du flux.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {bays} from '../docs/odilon-horaires.js';
import {sensor} from '../docs/odilon-voie.js';

const dir=new URL('../docs/lumiere/',import.meta.url);
const file=name=>fileURLToPath(new URL(name+'.webp',dir));
const {width:w,height:h}=sensor,size=w*h;
async function read(id){
  const {data,info}=await sharp(file(id)).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,w);assert.equal(info.height,h);assert.equal(info.channels,3);
  return data;
}
const depth=await read('relief'),home=await read('logement'),light=await read('veille');
const out=Buffer.alloc(size*3);
const inside=(x,y,x0,y0,x1,y1)=>x>=x0&&y>=y0&&x<x1&&y<y1;
const kind=new Uint16Array(size),area=new Uint16Array(size);
for(const [id,left,top,right,bottom] of bays){
  for(let y=top;y<bottom;y++)kind.fill(id,y*w+left,y*w+right);
}
for(let i=0;i<size;i++){
  const x=i%w,y=i/w|0,z=(depth[3*i]/5.45)**2;
  if(inside(x,y,1090,930,1470,1230))area[i]=1;
  else if(inside(x,y,1550,707,1800,1166)&&z>=570&&z<700)area[i]=2;
  else if(inside(x,y,1554,113,1937,523)&&z>1620)area[i]=3;
  else if(inside(x,y,2056,1293,2140,1428))area[i]=5;
  else if(inside(x,y,1994,672,2170,1440))area[i]=4;
  else if(z<700)area[i]=65535; // rue, consoles, vitrines
}

// Composantes connexes des sources, puis dilatation des étiquettes sur
// les rebonds et le halo. Les vitres voisines se partagent la pénombre.
function labels(data,field,base){
  const fifo=new Uint32Array(size),cores=new Uint8Array(size);
  const dirs=[-w,-1,1,w,-w-1,-w+1,w-1,w+1];
  for(let i=0;i<size;i++)if(!field[i])cores[i]=Math.max(data[3*i],data[3*i+1],data[3*i+2])>=75;
  let last=base;
  for(let seed=0;seed<size;seed++)if(cores[seed]){
    let end=1;
    fifo[0]=seed;
    cores[seed]=0;
    for(let n=0;n<end;n++){
      const i=fifo[n];
      for(const d of dirs){
        const j=i+d;
        if(!cores[j]||Math.abs(i%w-j%w)>1)continue;
        fifo[end++]=j;
        cores[j]=0;
      }
    }
    if(end<3)continue;
    last++;
    for(let k=0;k<end;k++)field[fifo[k]]=last;
  }
  let end=0;
  for(let i=0;i<size;i++)if(field[i]&&field[i]!==65535)fifo[end++]=i;
  let start=0;
  for(let pass=0;pass<21;pass++){
    const before=end;
    for(;start<before;start++){
      const i=fifo[start];
      for(const d of dirs){
        const j=i+d;
        if(j<0||j>=size||field[j]||Math.abs(i%w-j%w)>1)continue;
        field[j]=field[i];
        fifo[end++]=j;
      }
    }
  }
  return last;
}
const houses=labels(home,kind,bays.length),other=labels(light,area,5);
assert(houses<1024&&other<256);
for(let i=0;i<size;i++){
  out[i*3]=kind[i]&255;
  out[i*3+1]=kind[i]>>8;
  out[i*3+2]=area[i]===65535?0:area[i];
}
const {size:bytes}=await sharp(out,{raw:{width:w,height:h,channels:3}})
  .webp({lossless:true,effort:6}).toFile(file('circuits'));
assert(out.equals(await read('circuits')));
console.log(houses,'groupes du soir ·',other-5,'groupes tardifs · 5 circuits proches ·',bytes,'octets');
