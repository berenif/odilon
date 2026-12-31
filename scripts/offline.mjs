// Une seule page avec les images, les sons et les modules utilisés sur le balcon.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {data,lights,modules} from './modules.mjs';

const docs=new URL('../docs/',import.meta.url);
const file=name=>readFileSync(new URL(name,docs));
const text=name=>file(name).toString('utf8').replace(/\r\n/g,'\n');
const {entry,imports}=modules(docs,'presence.js');
const css=text('presence.css').replace('vendor/inter.woff2',data('font/woff2',file('vendor/inter.woff2')));
const license=['three','inter'].map(name=>text('vendor/'+name+'-LICENSE.txt')).join('\n\n');
const dist=new URL('../dist/',import.meta.url);
mkdirSync(dist,{recursive:true});
for(const [page,name] of [['index.html','Odilon.html'],['new-york/index.html','Odilon-New-York.html']]){
  const ny=page.startsWith('new-york/');
  const html=text(page)
    .replace('<base href="../">','')
    .replace(/<a id="ville".*?<\/a>/,'')
    .replace(/connect-src [^;]+;/,"connect-src 'none';")
    .replace('<html lang="fr"','<html lang="fr" data-autonome')
    .replace("worker-src 'self' ","worker-src ")
    .replace(/^\s*<(?:meta property="og:[^>]+|meta name="twitter:[^>]+|link rel="modulepreload"[^>]+)>\r?\n/gm,'')
    .replace('<link rel="stylesheet" href="presence.css">',()=>'<style>'+css+'</style>')
    .replace('href="mark.svg"','href="'+data('image/svg+xml',text('mark.svg'))+'"')
    .replace(/src="(odilon(?:-[a-z]+)?\.(webp|mp3))"/g,(_,name,ext)=>
      'src="'+data(ext==='webp'?'image/webp':'audio/mpeg',file(name))+'"')
    .replace('<script type="module" src="presence.js"></script>',()=>
      lights(docs,file=>file==='nuages.webp'||['manhattan.webp','manhattan-soir.webp','masques.webp'].includes(file)===ny)+'\n<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
      '<script type="module">import "'+entry+'";</script>\n'+
      '<script type="text/plain" id="licences">'+license+'</script>');
  assert(!/\bsrc="(?!data:)|\bhref="(?!https:|data:)|modulepreload/.test(html));
  assert(html.includes('type="importmap"')&&html.includes('three.core.min.js'));
  writeFileSync(new URL(name,dist),html);
  console.log('dist/'+name+' · '+Buffer.byteLength(html)+' octets');
}
