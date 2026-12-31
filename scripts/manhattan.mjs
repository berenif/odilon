// Export Cycles, sans rééchantillonnage de la profondeur ou des matériaux.
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {prise} from '../docs/odilon-prise.js';
const source=name=>new URL('../dist/manhattan/'+name,import.meta.url);
const dest=name=>new URL('../docs/lumiere/'+name+'.webp',import.meta.url).pathname;
const {width,height}=prise;
const modes=process.argv.includes('--masques')?[]:['jour','soir'];
for(const mode of modes){
  const img=sharp(await readFile(source(mode+'.png')));
  const meta=await img.metadata();
  if(meta.width!==width||meta.height!==height)throw Error('Dimensions de la prise incorrectes');
  await img.webp({quality:95,alphaQuality:100}).toFile(dest(mode==='jour'?'manhattan':'manhattan-soir'));
}
await sharp(await readFile(source('relief.rgb')),{raw:{width,height,channels:3}})
  .webp({lossless:true,effort:5}).toFile(dest('masques'));
