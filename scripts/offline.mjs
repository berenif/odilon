// Une seule page avec les images, les sons et les modules utilisés sur le balcon.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {posix} from 'node:path';

const docs=new URL('../docs/',import.meta.url);
const file=name=>readFileSync(new URL(name,docs));
const text=name=>file(name).toString('utf8');
const data=(mime,bytes)=>'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64');
const imports={};
function bundle(file){
  // Conserver une seule copie de chaque dépendance, en particulier de Three.js.
  const key='odilon/'+file;
  if(Object.hasOwn(imports,key))return key;
  assert(!posix.isAbsolute(file)&&!file.startsWith('..')&&file.endsWith('.js'));
  imports[key]='';
  const source=text(file).replace(/(\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])(\.{1,2}\/[^'"]+\.js)\2/g,
    (_,before,q,path)=>before+q+bundle(posix.join(posix.dirname(file),path))+q);
  imports[key]=data('text/javascript',source);
  return key;
}

const entry=bundle('presence.js');
const css=text('presence.css').replace('vendor/inter.woff2',data('font/woff2',file('vendor/inter.woff2')));
const license=['three','inter'].map(name=>text('vendor/'+name+'-LICENSE.txt')).join('\n\n');
const html=text('index.html')
  .replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'">')
  .replace(/^\s*<(?:meta property="og:[^>]+|meta name="twitter:[^>]+|link rel="modulepreload"[^>]+)>\r?\n/gm,'')
  .replace('<link rel="stylesheet" href="presence.css">',()=>'<style>'+css+'</style>')
  .replace('href="mark.svg"','href="'+data('image/svg+xml',file('mark.svg'))+'"')
  .replace(/src="(odilon(?:-[a-z]+)?\.(webp|mp3))"/g,(_,name,ext)=>
    'src="'+data(ext==='webp'?'image/webp':'audio/mpeg',file(name))+'"')
  .replace('<script type="module" src="presence.js"></script>',()=>
    '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
    '<script type="module">import "'+entry+'";</script>\n'+
    '<script type="text/plain" id="licences">'+license+'</script>');
assert(!/\bsrc="(?!data:)|\bhref="(?!https:|data:)|modulepreload/.test(html));
assert(html.includes('type="importmap"')&&html.includes('three.core.min.js'));
const dist=new URL('../dist/',import.meta.url);
mkdirSync(dist,{recursive:true});
writeFileSync(new URL('Odilon.html',dist),html);
console.log('dist/Odilon.html · '+Buffer.byteLength(html)+' octets');
