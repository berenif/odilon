// Préparer la passe nocturne fixe au format de la fenêtre. La rue est déjà
// étalonnée par boulevard.mjs. Le petit dôme conserve le détourage du jeu.
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const docs=name=>fileURLToPath(new URL('../docs/odilon-'+name,import.meta.url));
const dst=new URL('../dist/boulevard/',import.meta.url);
await mkdir(dst,{recursive:true});
const source=await readFile(docs('boulevard.js'),'utf8');
const path=source.match(/\bdome\s*=\s*new Path2D\(['"]([^'"]+)['"]\)/)?.[1];
if(!path)throw Error('Profil du petit dôme introuvable dans odilon-boulevard.js');
const width=1672,height=941,left=260,top=500;
const mask=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="261" height="188"
  viewBox="1356 728 261 188"><path fill="white" d="${path}"/></svg>`);
const dome=await sharp(docs('jour.webp')).extract({left:1356,top:728,width:261,height:188})
  .ensureAlpha().composite([
    {input:{create:{width:261,height:188,channels:4,background:{r:12,g:17,b:32,alpha:.78}}}},
    {input:mask,blend:'dest-in'}
  ]).png().toBuffer();
const street=await sharp(docs('lanternes.webp')).composite([
  {input:dome,left:1356-left,top:728-top}
]).png().toBuffer();
const clipped=await sharp(street).extract({left:0,top:0,width:1599-left,height:904-top})
  .png().toBuffer();
// Dans la fenêtre du jeu, le bord 904 est projeté à .961 H + .5. Toute la
// partie non transparente de la rue est alors décalée d'un pixel en bas.
const shift=Math.round(height*.961+.5-904);
await sharp({create:{width,height,channels:4,background:'#00000000'}})
  .composite([{input:clipped,left,top:top+shift}])
  .png().toFile(fileURLToPath(new URL('boulevard-cadre.png',dst)));
