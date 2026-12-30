// Les deux études sont tirées à 25 images/s. Le premier film pilote le
// curseur. À l'arrêt, viser l'intérieur de chaque image, loin de sa limite.
function pairedPlayer({first,count,step,display,error}){
  const get=id=>document.getElementById(id);
  const play=get('play'),bar=document.querySelector('input[type="range"]');
  const speed=get('speed'),warning=get('warning');
  const videos=[get('a'),get('b')];
  let frame=first,playing=false,anim=0,epoch=0;
  function show(n){
    frame=Math.max(0,Math.min(n,count-1));
    bar.value=frame;
    display(frame);
  }
  function align(video){
    if(video.readyState>=1&&Number.isFinite(video.duration))video.currentTime=(frame+.35)/25;
  }
  function seek(n=frame){
    epoch++;playing=false;
    cancelAnimationFrame(anim);
    show(n);
    play.textContent='Play';
    for(const v of videos){v.pause();align(v)}
  }
  function tick(){
    if(!playing)return;
    const [a,b]=videos;
    if(a.ended||b.ended||a.currentTime>=count/25-.01){seek(count-1);return}
    const i=Math.floor(a.currentTime*25+.00001);
    if(frame!==i)show(i);
    if(Math.abs(b.currentTime-a.currentTime)>.065&&!b.seeking)b.currentTime=a.currentTime;
    anim=requestAnimationFrame(tick);
  }
  async function toggle(){
    if(playing){seek();return}
    if(frame===count-1)seek(0);
    const ticket=++epoch;
    playing=true;
    warning.hidden=true;
    play.textContent='Pause';
    try{
      await Promise.all(videos.map(v=>v.play()));
      if(ticket===epoch)tick();
    }catch{
      if(ticket===epoch)fault();
    }
  }
  function fault(){
    seek();
    warning.hidden=false;
    warning.textContent=error;
  }
  function load(sources,pair){
    seek();
    warning.hidden=true;
    videos.forEach((v,i)=>{
      const n=pair[i];
      if(v.dataset.source!==String(n)){
        v.dataset.source=n;
        v.src=sources[n];
        v.load();
        v.playbackRate=Number(speed.value);
      }
    });
  }
  for(const v of videos){
    v.onloadedmetadata=()=>{align(v);v.playbackRate=Number(speed.value)};
    v.onerror=fault;
  }
  bar.oninput=()=>seek(Number(bar.value));
  bar.max=count-1;
  speed.onchange=()=>videos.forEach(v=>v.playbackRate=Number(speed.value));
  play.onclick=toggle;
  get('next').onclick=()=>seek(frame+1);
  get('back').onclick=()=>seek(frame-1);
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select'))return;
    if(e.code==='Space'&&!e.target.matches('button,a')){e.preventDefault();toggle()}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();seek(frame+(e.shiftKey?step:1)*(e.key==='ArrowLeft'?-1:1));
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)seek()});
  return {load,seek,get frame(){return frame}};
}
