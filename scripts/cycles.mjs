// Prépare les passes fixes pour la diffusion hors ligne.
// La ramure mobile reste indépendante des vues photographiques.
import sharp from "sharp";
import {resolve,join} from "node:path";
import {existsSync} from "node:fs";
const folder=resolve(process.argv[2]||"dist/laffitte");
const docs=resolve(process.argv[3]||"docs");
const w=1672,h=941,raw={width:w,height:h,channels:4};
const plate=name=>sharp("references/interieur/"+name+".webp");
const pixels=async name=>plate(name).resize(w,h,{fit:"fill"}).ensureAlpha().raw().toBuffer();
const day=await pixels("jour");
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
for(const [n,name] of ["jour","soleil","pluie","nuit","aurore"].entries()){
  const png=join(folder,name+".png");
  if(!existsSync(png))continue;
  const front=await pixels(name);
  for(let y=0;y<h;y++)for(let x=196;x<1599;x++){
    let i=4*(w*y+x);
    // Masque chromatique identique quelle que soit la lumière.
    let a=0;
    if(x<481&&y<420){
      const l=.21*day[i]+.37*day[i+1]+.42*day[i+2];
      a=smooth((193-l)/41)*smooth((420-y)/40)*smooth((481-x)/12);
    }
    front[i+3]=255*a;
  }
  const room=await sharp(front,{raw}).png().toBuffer();
  const city=await sharp(png).resize(w,h,{fit:"fill"}).png().toBuffer();
  // Conserver le repère de la branche pour la maquette de la pièce.
  // Dans le jeu, la profondeur des branches est recalculée en temps réel.
  for(let y=0;y<420;y++)for(let x=196;x<481;x++)front[4*(w*y+x)+3]=0;
  const mixed=await sharp(city).composite([{input:front,raw}]).removeAlpha().png().toBuffer();
  await sharp(mixed).webp({quality:95,effort:5,smartSubsample:true}).toFile(join(docs,"odilon-"+name+".webp"));
  if(name==="nuit"){
    await sharp(room).toFile(join(folder,"chambre-nuit.png"));
    await sharp(mixed).toFile(join(folder,"apercu.png"));
  }
  console.log("Montmartre",name,w,h);
}
