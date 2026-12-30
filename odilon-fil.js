// Une seule demande en vol. Libérer les images déjà dépassées, même
// pendant la fermeture d'une étude ou si le navigateur supprime un fil.
export function closeImages(frame){
  if(frame)for(const part of Object.values(frame))part?.close?.();
}
// Un instantané laisse au fil ses surfaces de travail. Un transfert direct
// de chaque canvas force certains moteurs à les réallouer à chaque passage.
// Les couches d'un même instant partent ensemble ou sont toutes écartées.
export async function transfer(status,parts){
  const result={status},images=[];
  const jobs=Object.entries(parts).map(async([name,canvas])=>{
    if(!canvas)return;
    let image;
    try{image=await createImageBitmap(canvas)}
    catch{image=canvas.transferToImageBitmap()}
    images.push(image);
    result[name]=image;
  });
  const finished=await Promise.allSettled(jobs);
  if(finished.every(job=>job.status==='fulfilled')){
    try{self.postMessage(result,images);return}catch{}
  }
  closeImages(result);
  self.postMessage({failed:true});
}

// Les workers n'héritent pas de la table d'imports du document. Dans la
// page autonome, résoudre uniquement les dépendances embarquées du dessin.
function moduleURL(url,urls){
  const prefix='data:text/javascript;base64,';
  if(!url.startsWith(prefix))return url;
  if(urls.has(url))return urls.get(url);
  const bytes=Uint8Array.from(atob(url.slice(prefix.length)),c=>c.charCodeAt(0));
  const source=new TextDecoder().decode(bytes).replace(/\bfrom\s*['"](odilon\/(?:docs\/)?odilon-[a-z]+\.js)['"]/g,
    (_,name)=>'from "'+moduleURL(import.meta.resolve(name),urls)+'"');
  const resolved=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  urls.set(url,resolved);
  return resolved;
}

export function parallel(url,name){
  if(!globalThis.OffscreenCanvas?.prototype.transferToImageBitmap)return;
  const urls=new Map();
  let worker,busy=false,ready=false,latest;
  function release(){
    for(const url of urls.values())URL.revokeObjectURL(url);
    urls.clear();
  }
  function discard(){
    closeImages(latest);
    latest=null;
  }
  function stop(){
    worker?.terminate();
    worker=null;
    release();
    discard();
  }
  try{
    worker=new Worker(moduleURL(url,urls),{type:'module',name});
    worker.onmessage=({data})=>{
      if(data?.failed){stop();return}
      if(!data){
        release();
        ready=true;
        return;
      }
      discard();
      busy=false;
      latest=data;
    };
    worker.onerror=e=>{e.preventDefault();stop()};
    worker.onmessageerror=stop;
  }catch{stop();return}
  function send(message){
    worker?.postMessage(message);
  }
  function take(message){
    if(!worker||!ready)return;
    const frame=latest;
    latest=null;
    if(!busy){
      busy=true;
      worker.postMessage(message);
    }
    return frame;
  }
  return {send,take,stop,get running(){return !!worker}};
}
