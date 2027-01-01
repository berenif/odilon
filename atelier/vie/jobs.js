// Chromium interdit les workers de type module sous file://.
let url;
function embedded(source){
  if(!url){
    const bytes=Uint8Array.from(atob(source),c=>c.charCodeAt(0));
    url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  }
  return url;
}
export function runner(entry){
  let active,idle;
  const cancel=()=>{
    if(!active)return;
    active.worker.terminate();
    active.resolve(null);
    active=null;
  };
  function run(job,params,progress=()=>{}){
    cancel();
    return new Promise((resolve,reject)=>{
      const worker=idle??new Worker(entry?embedded(entry):new URL('./task.js',import.meta.url),
        {name:'Odilon · '+job,type:entry?'classic':'module'});
      idle=null;
      active={worker,resolve};
      function finish(result,error){
        if(worker!==active?.worker)return;
        if(job==='review'&&!error)idle=worker;
        else worker.terminate();
        active=null;
        if(error)reject(new Error(error));
        else resolve(result);
      }
      worker.onmessage=({data})=>data.progress?progress(data.progress):finish(data.value,data.error);
      worker.onerror=e=>finish(null,e.message||'The simulation worker could not start.');
      worker.postMessage({job,params});
    });
  }
  return {run,cancel};
}
