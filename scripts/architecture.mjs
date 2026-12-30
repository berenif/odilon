// L'atelier s'ouvre en file:// et ne modifie ni la page publiée, ni les souvenirs du balcon.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {data,modules} from './modules.mjs';

const root=new URL('../',import.meta.url),dir=new URL('atelier/architecture/',root);
const read=name=>readFileSync(new URL(name,dir));
// Même contenu dans l'archive et dans un dossier Git avec fins de ligne Windows.
const readText=url=>readFileSync(url,'utf8').replace(/\r\n/g,'\n');
const text=name=>readText(new URL(name,dir));
const {entry,imports}=modules(root,'atelier/architecture/atelier.js',readText);
const css=text('atelier.css').replace('../../docs/vendor/inter.woff2',
  data('font/woff2',read('../../docs/vendor/inter.woff2')));
const license=['three','inter'].map(id=>text('../../docs/vendor/'+id+'-LICENSE.txt')).join('\n\n');
const types={webp:'image/webp',jpg:'image/jpeg',svg:'image/svg+xml'};
const html=text('index.html')
  .replace("connect-src 'self'","connect-src 'none'")
  .replace('<link rel="stylesheet" href="atelier.css">',()=>'<style>'+css+'</style>')
  .replace(/(src|href)="([^":]+\.(webp|jpg|svg))"/g,(_,attr,path,ext)=>
    attr+'="'+data(types[ext],read(path))+'"')
  .replace('<script type="module" src="atelier.js"></script>',()=>
    '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
    '<script type="module">import "'+entry+'";</script>\n'+
    '<script type="text/plain" id="licences">'+license+'</script>');
assert(!/\bsrc="(?!data:)|\bhref="(?!https:|data:|#)/.test(html));
assert(html.includes("connect-src 'none'"));
assert(html.includes('type="importmap"')&&html.includes('three.core.min.js'));
const dist=new URL('dist/architecture/',root);
mkdirSync(dist,{recursive:true});
writeFileSync(new URL('Architecture.html',dist),html);
console.log('dist/architecture/Architecture.html · '+Buffer.byteLength(html)+' octets');
