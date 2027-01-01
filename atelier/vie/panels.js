import {runner} from './jobs.js';
import {playback} from './replay.js';
import {LIMITS,PARIS,normalizeProfile} from './profile.js';

export const $=id=>document.getElementById(id);
export function element(tag,text,cls=''){
  const node=document.createElement(tag);
  node.textContent=text;node.className=cls;return node;
}
export const fmt=n=>n==null?'—':Number(n.toFixed(2)).toString();
export const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');

export function theatre(entry){
  const task=runner(entry),player=playback($('street'));
  let running=false,last,now=0,frame,scene,key;
  function seek(t){
    now=Math.min(t,scene.durationS);
    player.seek(now);$('time').value=now;$('clock').value=clock(now);
  }
  function pause(){
    cancelAnimationFrame(frame);running=false;$('play').textContent='Play';
  }
  function tick(stamp){
    seek(now+Math.min(.2,(stamp-last)/1000)*Number($('rate').value));
    last=stamp;
    if(now>=scene.durationS)pause();
    else frame=requestAnimationFrame(tick);
  }
  $('play').onclick=()=>{
    if(running)return pause();
    if(!scene)return;
    if(now>=scene.durationS)seek(0);
    $('play').textContent='Pause';running=true;last=performance.now();
    frame=requestAnimationFrame(tick);
  };
  $('time').oninput=()=>{pause();if(scene)seek(Number($('time').value))};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  function stop(){
    pause();task.cancel();key=null;scene=null;player.stop();
    $('loading').hidden=false;
    $('play').disabled=$('time').disabled=true;
    $('time').value=0;$('clock').value='00:00';$('replayInfo').textContent='';
  }
  async function show(params,empty='Add an observation to begin.'){
    const target=JSON.stringify(params);
    if(target&&target===key)return;
    stop();
    if(!params){$('loading').textContent=empty;return}
    key=target;$('loading').textContent='Reconstructing the street…';
    try{
      const replay=await task.run('replay',params);
      if(!replay)return;
      scene=replay;player.load(scene);
      $('time').max=scene.durationS;
      const first=scene.passages[0];
      seek(first?Math.max(0,first.at-scene.at-.65):0);
      $('loading').hidden=true;$('play').disabled=$('time').disabled=false;
      $('replayInfo').textContent='Seed '+scene.seed+' · '+scene.crossings+(scene.crossings===1?' crossing':' crossings')+' · Simulated weather';
    }catch(error){key=null;$('loading').textContent=error.message}
  }
  return {show,pause,stop};
}

const controls={
  flowScale:['Passing foot traffic',n=>fmt(n)+'×'],
  speedScale:['Preferred walking speed',n=>fmt(n)+'×'],
  gateM:['Counting line',n=>n+' m'],
  soleneDelaySeconds:['Solène’s bakery delay',n=>fmt(n/60)+' min']
};
export function editor(entry,apply,download,notify){
  const task=runner(entry);
  let timer;
  function cancel(){clearTimeout(timer);task.cancel()}
  function values(){
    const changes={name:$('name').value};
    for(const k of Object.keys(controls))changes[k]=Number($(k).value);
    return normalizeProfile(changes);
  }
  function measure(){
    cancel();
    $('bakery').textContent='Checking eight weeks of visits…';
    timer=setTimeout(async()=>{
      const profile={soleneDelaySeconds:Number($('soleneDelaySeconds').value)};
      try{
        const result=await task.run('bakery',{profile,runs:Number($('histories').value)});
        if(!result)return;
        const bars=[result.base,result.trial].map((s,i)=>{
          const row=element('div','','row'),legend=element('div','','spread'),bar=element('div','','bar');
          const n=s.levels[4],fill=element('i','');
          fill.style.width=100*n/s.runs+'%';bar.append(fill);
          legend.append(element('span',i?'Your schedule · +'+fmt(profile.soleneDelaySeconds/60)+' min':'Paris schedule'),
            element('span',n+' / '+s.runs,'figure'));
          row.append(legend,bar,element('p','Median days with overlapping visits in the past 49 days · '+s.medianOverlapDays,'meta'));
          return row;
        });
        $('bakery').replaceChildren(...bars);
      }catch(e){$('bakery').textContent=e.message}
    },140);
  }
  function sync(k){
    $(k+'Value').value=controls[k][1](Number($(k).value));
    $(k).setAttribute('aria-valuetext',$(k+'Value').value);
  }
  for(const [k,[name]] of Object.entries(controls)){
    const label=element('label',''),row=element('span',name,'spread'),output=element('output','');
    const input=document.createElement('input');
    input.id=k;input.type='range';
    const [min,max,step]=LIMITS[k];
    Object.assign(input,{min,max,step});
    output.id=k+'Value';output.setAttribute('for',k);
    row.append(output);label.append(row,input);$('dials').append(label);
    input.oninput=()=>{sync(k);if(k==='soleneDelaySeconds')measure()};
  }
  function load(p){
    $('name').value=p.name;
    for(const k of Object.keys(controls)){
      const [min,,step]=LIMITS[k];
      $(k).step=Math.abs((p[k]-min)/step-Math.round((p[k]-min)/step))<1e-6?step:'any';
      $(k).value=p[k];sync(k);
    }
    measure();
  }
  $('reset').onclick=()=>load(PARIS);
  $('five').onclick=()=>{$('soleneDelaySeconds').value=300;sync('soleneDelaySeconds');measure()};
  $('histories').onchange=measure;
  $('saveProfile').onclick=()=>{try{download('profile',values())}catch(e){notify(e.message)}};
  $('profile').onsubmit=e=>{e.preventDefault();try{apply(values())}catch(err){notify(err.message)}};
  return {load,cancel};
}
