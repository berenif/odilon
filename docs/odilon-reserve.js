// Le HTML autonome contient déjà les douze mois. Sur le site, ne conserver
// en mémoire que les octets compressés de la saison visible et du soir.
const cacheName=scope=>'odilon-balcon-v1 · '+scope;
const modulePath=/^(?:odilon-[a-z]+|lumiere\/horizon|shared\/(?:[\w-]+\/)*[\w-]+)\.js$/;
const layers=(lo,hi)=>['ciel','versants','mur','nuages','relief','veille','eau','logement','circuits','annee',
  ...[lo,hi].flatMap(k=>['soleil-'+k+'-0','soleil-'+k+'-1'])];

export async function cachePage(root){
  if(!window.isSecureContext||!navigator.serviceWorker||!window.caches)return;
  // Le serveur reste prioritaire à la réouverture. Seuls les fichiers publics
  // du jeu sont admis, jamais les bulletins ou le contenu du carnet.
  const registration=await navigator.serviceWorker.register(new URL('balcon-sw.js',root));
  if(!registration)return;
  await navigator.serviceWorker.ready;
  const cache=await caches.open(cacheName(root));
  const names=new Set(['presence.css','mark.svg','vendor/inter.woff2',...(
    document.documentElement.dataset.city==='new-york'?
      ['new-york/index.html','odilon-central.js','lumiere/masques.webp']:
      ['index.html','presence.html','presence.js','vendor/three.core.min.js','vendor/three.module.min.js'])]);
  for(const el of document.querySelectorAll('img[src],audio[src]')){
    if(el.src.startsWith(root)&&/^odilon(-[a-z]+)?\.(webp|mp3)$/.test(el.src.slice(root.length)))
      names.add(el.src.slice(root.length));
  }
  // Les modules déjà mesurés peuvent partir dans le premier lot. Les
  // imports restent la liste de référence si le navigateur n'en dit rien.
  for(const entry of performance.getEntriesByType?.('resource')??[]){
    if(!entry.name.startsWith(root))continue;
    const name=entry.name.slice(root.length);
    if(modulePath.test(name))names.add(name);
  }
  const queue=Array.from(names);
  async function run(){
    while(queue.length){
      const url=root+queue.shift();
      const response=await fetch(url,{cache:'force-cache',credentials:'omit',redirect:'error'});
      if(!response.ok)continue;
      // Suivre les imports de la page, même quand les mesures de performance
      // ont été désactivées ou tronquées par le navigateur.
      if(url.endsWith('.js')&&!url.startsWith(root+'vendor/')){
        const text=await response.clone().text();
        // Une dépendance de shared/ peut importer sa voisine ou remonter
        // d'un dossier. Résoudre chaque chemin depuis le module qui le cite.
        const from=/\b(?:from\s*|import\s*(?:\(\s*)?)['"](\.{1,2}\/[\w./-]+\.js)['"]/g;
        for(const [,path] of text.matchAll(from)){
          const target=new URL(path,url).href;
          if(!target.startsWith(root))continue;
          const name=target.slice(root.length);
          if(!modulePath.test(name)||names.has(name))continue;
          queue.push(name);
          names.add(name);
        }
      }
      await cache.put(url,response);
    }
  }
  await Promise.all(Array.from({length:10},run));
  return cache;
}

export function reserve(path){
  const root=new URL('./',document.baseURI).href;
  const stored=new Map();
  const standard=path==='lumiere/'||path==='new-york/lumiere/';
  const texture=id=>(standard&&id==='nuages'?'lumiere/':path)+id+'.webp';
  const inline=!!document.getElementById('source-ciel');
  let previous,cache,stamp=0,retry=0,generation=0,coarse=false;
  async function getBlob(url){
    if(navigator.onLine===false&&navigator.serviceWorker?.controller&&window.caches){
      const saved=await (await caches.open(cacheName(root))).match(url);
      if(saved)return saved.blob();
      throw Error('Couche absente de la réserve');
    }
    const response=await fetch(url,{credentials:'omit',redirect:'error'});
    if(!response.ok)throw Error('Texture inaccessible · '+url.pathname);
    return response.blob();
  }
  function bytes(id){
    if(!stored.has(id)){
      const url=new URL(texture(id),root);
      if(url.origin!==location.origin)throw Error('Adresse de texture extérieure');
      const get=getBlob(url).catch(e=>{stored.delete(id);throw e});
      stored.set(id,get);
    }
    return stored.get(id);
  }
  async function image(id){
    const pic=new Image();
    pic.decoding='async';
    let src;
    if(inline)src='data:image/webp;base64,'+document.getElementById('source-'+id).textContent;
    else{
      try{src=URL.createObjectURL(await bytes(id))}
      catch(error){
        const part=/^soleil-(\d+)-([01])$/.exec(id);
        if(!part)throw error;
        // Une autre saison peut être demandée longtemps après la dernière
        // ouverture du site. L'angle reste exact sur la grille de secours.
        src=URL.createObjectURL(await bytes('annee'));
        pic.tile=[Number(part[2]),Number(part[1])];
        coarse=true;
        previous=undefined;
      }
    }
    try{
      pic.src=src;
      await pic.decode();
      return pic;
    }finally{if(!inline)URL.revokeObjectURL(src)}
  }
  async function prepare(lo,hi){
    if(inline||!standard||navigator.connection?.saveData||navigator.onLine===false)return;
    const pair=lo+'/'+hi;
    if(pair===previous||performance.now()<retry)return;
    previous=pair;
    const key=++stamp,ids=layers(lo,hi);
    for(const id of stored.keys())if(!ids.includes(id))stored.delete(id);
    // Le premier dessin a déjà été présenté. La pluie peut maintenant
    // laisser passer une éclaircie sans avoir à redemander les ombres.
    cache??=cachePage(root).catch(()=>undefined);
    try{
      for(let i=0;i<ids.length;i+=4){
        if(key!==stamp)return;
        await Promise.all(ids.slice(i,i+4).map(bytes));
      }
      if(coarse){generation++;coarse=false}
      const shelf=await cache;
      if(!shelf||key!==stamp)return;
      for(let i=0;i<ids.length;i+=5){
        if(key!==stamp)return;
        await Promise.all(ids.slice(i,i+5).map(async id=>{
          const response=new Response(await bytes(id),{headers:{'Content-Type':'image/webp'}});
          await shelf.put(root+texture(id),response);
        }));
      }
    }catch{
      if(key===stamp){previous=undefined;retry=performance.now()+60000}
    }
  }
  if(!inline&&standard)window.addEventListener('online',()=>{retry=0});
  return {image,prepare,get generation(){return generation},get coarse(){return coarse}};
}
