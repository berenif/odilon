// Une seule copie par module, notamment pour le moteur Three.js.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {posix} from 'node:path';

export const data=(mime,bytes)=>'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64');

export function modules(root,main,readText=url=>readFileSync(url,'utf8').replace(/\r\n/g,'\n')){
  const imports={};
  function bundle(file){
    const key='odilon/'+file;
    if(Object.hasOwn(imports,key))return key;
    assert(!posix.isAbsolute(file)&&!file.startsWith('..')&&/\.js(?:on)?$/.test(file));
    if(file.endsWith('.json')){
      // Une importation JSON native est bloquée par connect-src 'none',
      // même si la source est une URL data: en mémoire.
      const value=JSON.parse(readText(new URL(file,root)));
      imports[key]=data('text/javascript','export default '+JSON.stringify(value)+';');
      return key;
    }
    imports[key]='';
    const source=readText(new URL(file,root)).replace(
      /(\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])(\.{1,2}\/[^'"]+\.js(?:on)?)\2(?:\s+with\s*\{\s*type:\s*['"]json['"]\s*\})?/g,
      (_,before,q,path)=>before+q+bundle(posix.join(posix.dirname(file),path))+q);
    imports[key]=data('text/javascript',source);
    return key;
  }
  const entry=bundle(main);
  return {entry,imports};
}

export function lights(root,include=()=>true){
  const dir=new URL('lumiere/',root);
  return readdirSync(dir).filter(include).filter(file=>file!=='annee.webp'&&/^[\w-]+\.webp$/.test(file)).sort().map(file=>
    '<script type="application/octet-stream" id="source-'+file.slice(0,-5)+'">'+
    readFileSync(new URL(file,dir)).toString('base64')+'</script>').join('\n');
}
