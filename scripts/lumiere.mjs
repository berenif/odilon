// Épreuve autonome et sans bulletin extérieur. Le moteur et les couches
// proviennent tous du dossier livré avec le jeu.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {data,lights,modules} from './modules.mjs';

const root=new URL('../',import.meta.url),dir=new URL('atelier/lumiere/',root);
const read=name=>readFileSync(new URL(name,dir));
const text=name=>read(name).toString('utf8').replace(/\r\n/g,'\n');
const {entry,imports}=modules(root,'atelier/lumiere/atelier.js');
const css=text('atelier.css').replace('../../docs/vendor/inter.woff2',
  data('font/woff2',read('../../docs/vendor/inter.woff2')));
const license=['three','inter'].map(id=>text('../../docs/vendor/'+id+'-LICENSE.txt')).join('\n\n');
const html=text('index.html')
  .replace("connect-src 'self'","connect-src 'none'")
  .replace('<link rel="stylesheet" href="atelier.css">',()=>'<style>'+css+'</style>')
  .replace(/(src|href)="([^":]+\.(webp|svg))"/g,(_,attr,path,ext)=>
    attr+'="'+(ext==='svg'?data('image/svg+xml',text(path)):data('image/webp',read(path)))+'"')
  .replace('<script type="module" src="atelier.js"></script>',()=>
    lights(new URL('docs/',root))+'\n<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
    '<script type="module">import "'+entry+'";</script>\n'+
    '<script type="text/plain" id="licences">'+license+'</script>');
assert(!/\bsrc="(?!data:)|\bhref="(?!https:|data:|#)/.test(html));
assert(html.includes("connect-src 'none'")&&html.includes('source-soleil-12-1'));
assert(html.includes('type="importmap"')&&html.includes('three.core.min.js'));
const dist=new URL('dist/lumiere/',root);
mkdirSync(dist,{recursive:true});
writeFileSync(new URL('Lumiere.html',dist),html);
console.log('dist/lumiere/Lumiere.html · '+Buffer.byteLength(html)+' octets');
