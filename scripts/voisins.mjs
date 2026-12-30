import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {data,lights,modules} from './modules.mjs';

const root=new URL('../',import.meta.url),dir=new URL('atelier/voisins/',root);
const read=name=>readFileSync(new URL(name,dir));
const {entry,imports}=modules(root,'atelier/voisins/carnet.js');
const css=read('carnet.css').toString().replace('../../docs/vendor/inter.woff2',
  data('font/woff2',read('../../docs/vendor/inter.woff2')));
const html=read('index.html').toString()
  .replace("connect-src 'self'","connect-src 'none'")
  .replace("worker-src 'self' blob:","worker-src blob:")
  .replace('<link rel="stylesheet" href="carnet.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="carnet.js"></script>',()=>
    lights(new URL('docs/',root))+'\n<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
    '<script type="module">import "'+entry+'";</script>\n'+
    '<script type="text/plain" id="licence">'+read('../../docs/vendor/inter-LICENSE.txt')+'</script>');
mkdirSync(new URL('dist/',root),{recursive:true});
writeFileSync(new URL('dist/Voisins.html',root),html);
console.log('dist/Voisins.html · '+Buffer.byteLength(html)+' octets');
