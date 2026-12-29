// Préparer les deux éclairages et les caches d'occultation du rendu Cycles.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const src=n=>fileURLToPath(new URL('../dist/boulevard/'+n+'.png',import.meta.url));
const file=n=>fileURLToPath(new URL('../docs/odilon-'+n+'.webp',import.meta.url));
const w=1360,h=440,raw={width:w,height:h,channels:4};
for(const night of [false,true]){
  const buf=await sharp(src(night?'nuit':'jour')).resize(w,h).ensureAlpha().raw().toBuffer();
  const keys=Buffer.alloc(buf.length);
  for(let i=0;i<buf.length;i+=4){
    const l=Math.max(0,buf[i]-109)*.94;
    keys[i]=l;keys[i+1]=l*.62;keys[i+2]=l*.26;keys[i+3]=255;
  }
  const scatter=async sigma=>sharp(keys,{raw}).blur(sigma).raw().toBuffer();
  const [mid,far]=await Promise.all([scatter(2.4),scatter(8.7)]);
  let seed=5365;
  for(let i=0;i<buf.length;i+=4){
    if(buf[i+3]===0)continue;
    const y=Math.floor(i/(4*w))+500;
    const z=(y-660)/245;
    const grain=((seed=Math.imul(seed,16807)>>>0)/4294967296-.5);
    for(let k=0;k<3;k++){
      const n=k+i,incoming=buf[n];
      const v=night?incoming*.94+[10,12,17][k]+.52*mid[n]+.56*far[n]+grain*7:
        incoming*(.64+.1*z)+[58,62,70][k]-z*22+grain*14;
      buf[n]=Math.max(1,Math.min(255,Math.round(v)));
    }
  }
  await sharp(buf,{raw}).blur(.92).webp({quality:95,alphaQuality:97,smartSubsample:true}).toFile(file(night?'lanternes':'rue'));
}
for(const [name,target] of [['masque','proche'],['arbres','lointain']]){
  await sharp(src(name)).resize(w,h).extract({left:400,top:250,width:960,height:160})
    .extractChannel(3).png().toBuffer().then(async alpha=>{
      await sharp({create:{width:960,height:160,channels:3,background:'#000'}}).joinChannel(alpha)
        .webp({lossless:true}).toFile(file(target));
    });
}

