import {readFile,writeFile} from 'node:fs/promises';
import {data} from './modules.mjs';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root));
const text=async path=>(await read(path)).toString('utf8');

// Une page légère pour le dossier décompressé, une autre sans dépendances.
export async function publishPair({page,values,names,local,standalone,out=new URL('dist/controle/',root)}){
  let html=(await text('atelier/bilan/'+page+'.html'))
    .replaceAll('MARK_SVG',data('image/svg+xml',await read('docs/mark.svg')))
    .replace('INTER_TYPE',data('font/woff2',await read('docs/vendor/inter.woff2')))
    .replace('/* TRANSPORT */',await text('atelier/bilan/lecteur.js'))
    .replace('OFL_LICENSE',await text('docs/vendor/inter-LICENSE.txt'));
  for(const [key,value] of Object.entries(values)){
    html=html.replace(key,()=>JSON.stringify(value).replaceAll('<','\\u003c'));
  }
  async function assemble(name,sources){
    const content=html.replace('VIDEO_SOURCES',()=>JSON.stringify(sources));
    await writeFile(new URL(name,out),content);
    console.log(name+' · '+Buffer.byteLength(content)+' octets');
  }
  await assemble(local,names);
  const movies=await Promise.all(names.map(async name=>data('video/mp4',await readFile(new URL(name,out)))));
  await assemble(standalone,movies);
}
