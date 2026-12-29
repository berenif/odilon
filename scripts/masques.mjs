// Répartition des deux axes de visée dans le plan de la caméra.
// Rouge : premier plan de la butte. Vert : repère de couverture rue Laffitte.
import sharp from "sharp";
const width=1672,height=941;
async function aperture(d,sigma) {
  const shape='<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941"><rect width="100%" height="100%"/><path fill="white" d="'+d+'"/></svg>';
  return sharp(Buffer.from(shape)).flatten().greyscale().blur(sigma).raw().toBuffer();
}
const sky=await aperture('M 620 44 H1020 V435 L988 463 L990 539 L990 593 L981 634 L958 645 L935 628 L904 596 L835 581 L789 575 L763 596 L741 575 L707 594 L675 586 L624 550 Z',4);
const view=await aperture('M 753 82 H1016 V440 L988 461 L994 528 L989 573 L981 640 L950 648 L920 616 L895 594 L823 578 L779 566 L744 532 Z',12);
const facade=await aperture('M 700 160 H1170 V669 H700 Z',21);
const pixels=Buffer.alloc(width*height*3);
for(let k=0;k<sky.length;k++){pixels[3*k]=sky[k];pixels[3*k+1]=view[k];pixels[3*k+2]=facade[k]}
await sharp(pixels,{raw:{width,height,channels:3}}).png().toFile('blender/axes.png');

