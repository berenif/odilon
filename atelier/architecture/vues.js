// Conserver seulement les vues en cours à pleine résolution sur le téléphone.
const pending=new Map(),layers=new Map();
export const $=id=>document.getElementById(id);
export const buttons=group=>document.querySelectorAll('[data-'+group+']');
export function select(group,value){
  for(const button of buttons(group))
    button.setAttribute('aria-pressed',String(button.dataset[group]===value));
}
export function bind(group,action){
  for(const button of buttons(group))button.onclick=()=>action(button.dataset[group]);
}
function image(name){
  if(pending.has(name))return pending.get(name);
  const el=$('vue-'+name);
  el.src=el.dataset.src;
  const ready=el.decode().then(()=>el,err=>{pending.delete(name);throw err});
  pending.set(name,ready);
  return ready;
}
function release(){
  const retained=new Set(Array.from(layers.values()).flat());
  for(const name of pending.keys()){
    if(retained.has(name))continue;
    $('vue-'+name).removeAttribute('src');
    pending.delete(name);
  }
}

// Le cadre et la loupe se partagent les mêmes fichiers. Écarter les réponses
// en retard quand deux boutons sont actionnés presque en même temps.
export function loader(target,onError){
  let current=0;
  return async(names,done)=>{
    const ticket=++current;
    target.setAttribute('aria-busy','true');
    const before=layers.get(target)||[];
    layers.set(target,[...before,...names]);
    try{
      const views=await Promise.all(names.map(image));
      if(ticket!==current)return;
      done(...views);
      layers.set(target,names);
    }catch(error){
      if(ticket!==current)return;
      layers.set(target,before);
      onError(error);
    }finally{
      if(ticket===current){
        target.setAttribute('aria-busy','false');
        release();
      }
    }
  };
}
export const suns={jour:'Jour voilé',est:'Sud-est',ouest:'Sud-ouest',brume:'Brume'};
