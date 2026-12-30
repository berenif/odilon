// Planches de lecture à vitesse réelle. Chaque image provient du balcon.
// Les prises de référence, si elles existent, restent dans le dossier avant.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const root=new URL('../dist/crow-study/',import.meta.url);
const original=!!process.env.ODILON_SOURCE;
export async function saveTake(page,view,action,meta,software){
  const dir=new URL((software?'canvas/':'')+(original?'avant/':'apres/'),root);
  await mkdir(dir,{recursive:true});
  const frames=[];
  for(let i=0;i<meta.count;i++){
    const pictures=await page.evaluate(()=>window.studyFrame());
    if(original)pictures.length=1;
    frames.push(pictures);
  }
  const id=view+'-'+action;
  await writeFile(new URL(id+'.json',dir),JSON.stringify({frames,...meta}));
  const pair=frames[action==='profile'?0:Math.floor(.45*frames.length)];
  if(pair.length>1)assert.notEqual(pair[0],pair[1],'La pluie doit modifier le plumage');
  const {width,height}=meta.box;
  const still=pair.map((url,i)=>({input:Buffer.from(url.split(',')[1],'base64'),left:i*(width+4),top:0}));
  const dest=new URL(id+'.png',dir);
  await writeFile(dest,await sharp({create:{width:(width+4)*pair.length-4,height,channels:3,
    background:'#edeae4'}}).composite(still).png().toBuffer());
  console.log(id,frames.length,'images');
  if(!original&&action==='flight'&&view==='phone')await viewer(new URL('../',dir));
}

export async function viewer(dir=root){
  const takes={};
  for(const view of ['desktop','phone'])for(const action of ['profile','walk','landing','flight']){
    const id=view+'-'+action;
    const load=async path=>JSON.parse(await readFile(new URL(path+'/'+id+'.json',dir),'utf8'));
    const take=takes[id]=await load('apres');
    if(action!=='flight'){
      try{
        const old=await load('avant');
        take.original=old.frames.map(p=>p[0]);
      }
      catch(error){if(error.code!=='ENOENT')throw error}
    }
  }
  const html=await readFile(new URL('./plumage.html',import.meta.url),'utf8');
  await writeFile(new URL('Odilon.html',dir),html.replace('/*TAKES*/null',()=>JSON.stringify(takes)));
}
