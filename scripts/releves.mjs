// Mesures d'albédo pour les matériaux de la ville. Les formes originales et
// le diaphragme restent dans le fichier de calage. Aucun fond photographique.
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const src=fileURLToPath(new URL('../references/rue-laffitte.jpg',import.meta.url));
const dest=file=>fileURLToPath(new URL('../blender/architecture/'+file,import.meta.url));
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const byte=x=>Math.round(clamp(x,0,255));

// Mesurer trois surfaces mates, loin des fenêtres, des retours et des ombres.
// Les trois canaux de grain.png sont des scalaires indépendants, non sRGB.
const stones=[
  [56,1998,300,306], // enduit du pignon
  [3207,3355,101,314], // pierre à droite du pilastre, entre deux lits
  [2966,2101,199,230] // ardoises
];
const n=512,atlas=Buffer.alloc(n*n*3);
for(const [k,[left,top,width,height]] of stones.entries()){
  const source=sharp(src).extract({left,top,width,height}).greyscale();
  const raw=await source.clone().raw().toBuffer();
  const mean=await source.clone().blur(k===2?11:21).raw().toBuffer();
  const data=Float32Array.from(raw,(a,i)=>Math.log((a+1)/(mean[i]+1)));
  const sd=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length);
  const reflect=(i,d)=>d-1-Math.abs((i%(2*d))-(d-.5))+.5;
  const at=(x,y)=>data[Math.floor(reflect(x,width))+width*Math.floor(reflect(y,height))];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*width*2/n,v=y*height*2/n,px=Math.floor(u),py=Math.floor(v),fx=u-px,fy=v-py;
    const a=at(px,py)*(1-fx)+at(px+1,py)*fx;
    const b=at(px,py+1)*(1-fx)+at(px+1,py+1)*fx;
    atlas[(x+y*n)*3+k]=byte(128+33*(a*(1-fy)+b*fy)/sd);
  }
}
await sharp(atlas,{raw:{width:n,height:n,channels:3}}).png().toFile(dest('grain.png'));

// Butte seulement. Le rapport aux moyennes locales enlève l'éclairement
// diffus du jour de prise de vue. Les façades proches, les terrasses et
// le clocher de Lorette ne fournissent aucun motif à cette couche.
const width=3312,height=2520;
const original=sharp(src).extract({left:0,top:0,width,height}).removeAlpha();
const [pixels,mid,large]=await Promise.all([
  original.clone().raw().toBuffer(),original.clone().blur(5).greyscale().raw().toBuffer(),
  original.clone().blur(31).greyscale().raw().toBuffer()
]);
const silhouette=[[0,1700],[350,1750],[445,1888],[930,2017],[1078,2350],
  [1110,2370],[1220,2370],[1320,2200],[1380,2110],[1450,2110],[1560,2228],
  [1630,2500],[2270,2480],[2490,2320],[2645,2180],[2800,1910],[2890,1785],[3080,1785],[3312,2030]];
const cut=x=>{
  let i=1;
  while(x>silhouette[i][0])i++;
  const [a,y]=silhouette[i-1],[b,z]=silhouette[i];
  return y+(z-y)*(x-a)/(b-a);
};
for(let x=0;x<width;x++){
  const limit=cut(x);
  for(let y=0;y<height;y++){
    const j=y*width+x,i=3*j;
    const l=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
    const spec=clamp((225-l)/38,0,1);
    const mask=spec*clamp((limit-y)/99,0,1)*clamp((y-438)/156,0,1)*clamp(Math.min(x,width-x)/356,0,1);
    const fine=l-mid[j],structure=mid[j]-large[j];
    const contrast=clamp(.0158*fine+.008*structure,-.95,.526);
    for(let k=0;k<3;k++){
      const colour=clamp((pixels[i+k]-l)*.0106,-.182,.182);
      pixels[i+k]=byte(145*(1+mask*(contrast+colour)));
    }
  }
}
await sharp(pixels,{raw:{width,height,channels:3}}).jpeg({quality:95,chromaSubsampling:'4:4:4'})
  .toFile(dest('details-butte.jpg'));
console.log('Granulométrie de trois surfaces et détails diffus de la butte extraits.');
