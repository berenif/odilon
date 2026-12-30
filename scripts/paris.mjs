// Vérification volontaire, séparée des tests hors ligne et du jeu.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {archive,current,compare} from '../docs/controle/paris.js';

const dir=new URL('../dist/controle/paris/',import.meta.url);
await mkdir(dir,{recursive:true});
const save=async(name,report)=>{
  await writeFile(new URL(name+'.json',dir),JSON.stringify(report,null,2)+'\n');
  console.log(name,report.clear?{clair:report.clear.summary,couvert:report.overcast.summary}:report);
};
if(process.argv.includes('--fichiers')){
  const data=await Promise.all(['prevision.json','satellite.json'].map(async name=>
    JSON.parse(await readFile(new URL(name,dir),'utf8'))));
  await save('comparaison',compare(...data));
}else{
  for(const [name,fn] of [['maintenant',current],['comparaison',archive]]){
    try{await save(name,await fn())}
    catch(e){console.error(name,'·',e.message,e.cause?.message??'');process.exitCode=1}
  }
}
