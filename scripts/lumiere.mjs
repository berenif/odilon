// Deux études autonomes utilisant les ressources du jeu. Seul l'atelier
// de contrôle peut demander un bulletin, sur une action explicite.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {data,lights,modules} from './modules.mjs';

const check=process.argv.includes('--controle');
const folder=check?'docs/controle/':'atelier/lumiere/';
const basename=check?'controle':'atelier';
const assets=check?'../':'../../docs/';
const root=new URL('../',import.meta.url),dir=new URL(folder,root);
const read=name=>readFileSync(new URL(name,dir));
const text=name=>read(name).toString('utf8').replace(/\r\n/g,'\n');
const {entry,imports}=modules(root,folder+basename+'.js');
const css=text(basename+'.css').replace(assets+'vendor/inter.woff2',
  data('font/woff2',read(assets+'vendor/inter.woff2')));
const license=['three','inter'].map(id=>text(assets+'vendor/'+id+'-LICENSE.txt')).join('\n\n');
const html=text('index.html')
  .replace("connect-src 'self'",check?'connect-src':"connect-src 'none'")
  .replace("worker-src 'self' blob:","worker-src blob:")
  .replaceAll('href="../"','href="https://berenif.github.io/odilon/"')
  .replace('<link rel="stylesheet" href="'+basename+'.css">',()=>'<style>'+css+'</style>')
  .replace(/(src|href)="([^":]+\.(webp|svg))"/g,(_,attr,path,ext)=>
    attr+'="'+(ext==='svg'?data('image/svg+xml',text(path)):data('image/webp',read(path)))+'"')
  .replace('<script type="module" src="'+basename+'.js"></script>',()=>
    lights(new URL('docs/',root))+'\n<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
    '<script type="module">import "'+entry+'";</script>\n'+
    '<script type="text/plain" id="licences">'+license+'</script>');
assert(!/\bsrc="(?!data:)|\bhref="(?!https:|data:|#)/.test(html));
assert(html.includes(check?'connect-src https://api.open-meteo.com':"connect-src 'none'"));
assert(html.includes('source-soleil-12-1'));
assert(html.includes('type="importmap"')&&html.includes('three.core.min.js'));
const output=check?'dist/controle/Controle.html':'dist/lumiere/Lumiere.html';
const path=new URL(output,root);
mkdirSync(new URL('.',path),{recursive:true});
writeFileSync(path,html);
console.log(output+' · '+Buffer.byteLength(html)+' octets');
