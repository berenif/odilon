// Planche de contrôle des vrais maillages. Projection orthographique pour
// comparer les tailles, les appuis et les coupes sans perspective de rue.
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {programme} from '../docs/odilon-routines.js';
import {pieton} from '../docs/odilon-trottoir.js';
import {traveller} from '../docs/odilon-passants.js';
import {pigments} from '../docs/odilon-phares.js';
import {tenue} from '../docs/odilon-vestiaire.js';
import {familiers} from '../docs/odilon-figures.js';
import {seed,since} from '../atelier/voisins/prises.js';
import {habitants} from '../docs/odilon-voisins.js';

const dir='dist/style';
await mkdir(dir,{recursive:true});
const time=Date.UTC(2026,4,22,10)/1000;
const {people,plan}=programme(seed,time,since);
function draw(actor,angle,scale){
  const {vertices:v,faces:f,normals:n}=traveller(actor);
  const palette=pigments(actor);
  const width=800,height=850;
  const pixels=Buffer.alloc(width*height*4);
  const depth=new Float32Array(width*height).fill(-Infinity);
  const c=Math.cos(angle),s=Math.sin(angle);
  const k=scale*(actor.height??1.76)/1.76;
  const points=[];
  for(let i=0;i<v.length;i+=3){
    const x=v[i],y=v[i+1],z=v[i+2],d=x*s+y*c;
    points.push([400+k*(x*c-y*s),772-k*(z-.09*d),d+.09*z]);
  }
  for(let i=0,j=0;i<f.length;i+=4,j+=3){
    const [x,y,z]=points[f[i]],[u,v,w]=points[f[i+1]],[a,b,h]=points[f[i+2]];
    const det=(u-x)*(b-y)-(a-x)*(v-y);
    if(Math.abs(det)<.001)continue;
    const l=Math.max(0,Math.ceil(Math.min(x,u,a))),r=Math.min(width-1,Math.floor(Math.max(x,u,a)));
    const t=Math.max(0,Math.ceil(Math.min(y,v,b))),bottom=Math.min(height-1,Math.floor(Math.max(y,v,b)));
    const sign=Math.sign(n[j]*s+n[j+1]*c+n[j+2]*.09);
    const light=.78+.62*Math.max(0,sign*(n[j]*(-.5*c+.37*s)+n[j+1]*(.5*s+.37*c)+n[j+2]*.78));
    const rgb=palette[f[i+3]].map(q=>Math.min(255,Math.round(255*Math.sqrt(q*light))));
    for(let py=t;py<=bottom;py++)for(let px=l;px<=r;px++){
      const m=((px-x)*(b-y)-(py-y)*(a-x))/det;
      const p=((py-y)*(u-x)-(px-x)*(v-y))/det;
      if(m<0||p<0||m+p>1)continue;
      const d=z+m*(w-z)+p*(h-z),index=py*width+px;
      if(d<depth[index])continue;
      depth[index]=d;
      pixels.set(rgb,index*4);pixels[index*4+3]=255;
    }
  }
  return sharp(pixels,{raw:{width,height,channels:4}}).resize(400,425).png().toBuffer();
}
async function sheet(name,title,rows,cols){
  const cell=cols===5?236:392,width=cols*cell+100,height=rows.length/cols*465+138;
  let labels='<text x="54" y="58" font-family="Georgia" font-size="35">'+title+'</text>'+
    '<text x="55" y="91" font-size="15" letter-spacing="3">ODILON   /   RUE LAFFITTE     •     22 MAI 2026</text>';
  const images=[];
  for(const [i,[name,person,temp,angle,rain=0]] of rows.entries()){
    const x=50+(i%cols+.5)*cell,y=108+Math.floor(i/cols)*465;
    const a=person.type?{...person,speed:3,distance:1,pedal:.12}:
      {...pieton({...person,x:333,id:person.person}),time,gait:.15+.21*i,distance:1,angle:0,type:'walk'};
    a.lookbook=tenue(a,plan,{temperature:temp,rain});
    const input=await draw(a,angle,cols===5?364:314);
    const crop=Math.min(cell,400);
    images.push({input:await sharp(input).extract({left:(400-crop)/2,top:0,width:crop,height:425}).png().toBuffer(),
      left:x-crop/2,top:y});
    labels+='<ellipse cx="'+x+'" cy="'+(y+386)+'" rx="50" ry="6" fill="#ddd7ca"/>'+
      '<text text-anchor="middle" x="'+x+'" y="'+(y+433)+'" font-size="21">'+name+'</text>';
  }
  const svg='<svg width="'+width+'" height="'+height+'" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#f5f2ea"/><g font-family="Arial" fill="#203634">'+labels+'</g></svg>';
  await sharp(Buffer.from(svg)).composite(images).png().toFile(dir+'/'+name+'.png');
}
await sheet('voisins','Les vingt voisins',habitants.map(({slug,nom},i)=>[nom,
  {...people[slug],kind:slug==='nora'?'run':'walk'},[15,18,23,16][i%4],i%2?.41:-.43]),5);
const child=familiers(seed)[73];
await sheet('mobilite','À pied et à deux roues',[
  ['École',child,15,.36],['Bureau',familiers(seed)[0],16,-.33],['Averse',familiers(seed)[0],14,-.33,.75],
  ['Vélo',{type:'bike',id:892},18,-1.2],['Trottinette',{type:'kick',id:214},19,.96],
  ['Livraison',{type:'scooter',id:27,courier:true},15,-1.22]
],3);
