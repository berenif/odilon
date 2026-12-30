// Une seule demande en vol. Libérer les images déjà dépassées, même
// pendant la fermeture d'une étude ou si le navigateur supprime un fil.
export function closeImages(frame){
  if(frame)for(const part of Object.values(frame))part?.close?.();
}
export function transfer(status,parts){
  const result={status},images=[];
  for(const [name,canvas] of Object.entries(parts))if(canvas){
    result[name]=canvas.transferToImageBitmap();
    images.push(result[name]);
  }
  self.postMessage(result,images);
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
