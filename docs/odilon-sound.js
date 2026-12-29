// Une seule bande de bruitages secs. Les départs, la position stéréo et la
// hauteur dépendent du pas, de la prise ou du battement d'aile à l'écran.
export const masterLevel=.94;
const cues={
  caw:[[.045,.56,.42,.90],[.044,.54,.39,.855]],
  rustle:[[.885,.82,.39,1],[2.12,.93,.49,.95],[3.22,.84,.48,1.05]],
  flutter:[[6.626,1.21,.58,1.06]],
  step:[[1.86,.19,.25,.81],[5.458,.18,.36,.91],[6.006,.17,.22,.85]],
  iron:[[1.859,.18,.32,1.09],[6.018,.19,.35,1.22]],
  beak:[[1.853,.17,.43,.89],[6.019,.18,.52,.86]],
  scratch:[[4.41,.78,.61,1.08],[5.36,.63,.58,.98]],
  in:[[6.92,1.54,.80,1.11]],
  out:[[6.61,2.77,.88,1.09]]
};
async function read(src){
  if(!src.startsWith('data:'))return (await fetch(src)).arrayBuffer();
  const encoded=src.slice(src.indexOf(',')+1);
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer;
  const raw=atob(encoded),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes.buffer;
}
export class Foley {
  constructor(source,street,rain){
    this.src=source.src;
    this.room=[
      {src:street?.src,rate:.98,offset:0,volume:0},
      {src:rain?.src,rate:1.04,offset:0,volume:0}
    ];
    this.enabled=true;
    this.silent=false;
    this.active=new Set();
    this.last={};
  }
  // Les deux plans sonores ont des durées et des phases distinctes.
  // Une visite commencée dans le silence n'ouvre aucun contexte audio.
  outside({street,rain,wind}){
    const levels=[.285*street,.54*rain*(.92+.08*Math.abs(wind))];
    for(const [i,track] of this.room.entries()){
      if(Math.abs(levels[i]-track.volume)<.003)continue;
      track.volume=levels[i];
      if(track.voice)track.volumeNode.gain.setTargetAtTime(track.volume,this.ctx.currentTime,.55);
    }
  }
  async prepare(track){
    const c=this.ctx;
    if(!track.src)return;
    try{
      const data=await read(track.src);
      track.buffer=await c.decodeAudioData(data);
      track.offset=Math.random()*track.buffer.duration;
      this.listen(track);
    }catch{track.unavailable=true}
  }
  listen(track){
    const c=this.ctx;
    if(!track.buffer||track.voice||this.silent||!this.enabled||c.state!=='running')return;
    const source=track.voice=c.createBufferSource(),node=track.volumeNode=c.createGain();
    source.buffer=track.buffer;
    source.playbackRate.value=track.rate;
    source.loop=true;
    track.start=c.currentTime;
    node.gain.value=0;
    node.gain.setTargetAtTime(track.volume,track.start,.58);
    source.connect(node).connect(this.master);
    source.onended=()=>{source.disconnect();node.disconnect()};
    source.start(track.start,track.offset);
  }
  async unlock(){
    if(!this.enabled||this.failed)return;
    try{
      if(!this.ctx){
        const ctx=this.ctx=new AudioContext();
        this.master=ctx.createGain();
        this.master.gain.value=masterLevel;
        this.master.connect(ctx.destination);
        this.ready=read(this.src).then(bytes=>ctx.decodeAudioData(bytes))
          .then(buffer=>{this.buffer=buffer;this.flush()});
        ctx.onstatechange=()=>this.flush();
        for(const track of this.room)this.prepare(track);
      }
      // Firefox peut laisser resume() en attente si le périphérique audio
      // est occupé. Le décodage et le prochain geste restent indépendants.
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{this.failed=true});
      await this.ready;
    }catch{this.failed=true}
  }
  mute(silent){
    this.silent=silent;
    if(silent||!this.enabled){
      this.queued=null;
      for(const voice of this.active)voice.stop();
      this.active.clear();
      for(const track of this.room){
        if(!track.voice)continue;
        const now=this.ctx.currentTime;
        track.offset=(track.offset+(now-track.start)*track.rate)%track.buffer.duration;
        track.volumeNode.gain.cancelScheduledValues(now);
        track.volumeNode.gain.setTargetAtTime(0,now,.012);
        track.voice.stop(now+.063);
        track.voice=null;
      }
    }else{
      for(const track of this.room)this.listen(track);
    }
  }
  flush(){
    for(const track of this.room)this.listen(track);
    if(!this.buffer||this.ctx.state!=='running'||!this.queued)return;
    const {cue,x,gain,at}=this.queued;
    this.queued=null;
    if(performance.now()-at<350)this.play(cue,x,gain);
  }
  play(cue,x=0,gain=1){
    const c=this.ctx,list=cues[cue];
    if(!c||!this.enabled||this.silent||!list||this.failed)return;
    if(!this.buffer||c.state!=='running'){
      // Garder le dernier bruit le temps de décoder la bande.
      this.queued={cue,x,gain,at:performance.now()};
      return;
    }
    if(this.last[cue]!=null&&c.currentTime-this.last[cue]<.085)return;
    this.last[cue]=c.currentTime;
    const [start,duration,volume,rate]=list[Math.floor(Math.random()*list.length)];
    const voice=c.createBufferSource(),amp=c.createGain(),pan=c.createStereoPanner();
    voice.buffer=this.buffer;
    const speed=rate*(.92+Math.random()*.15);
    voice.playbackRate.value=speed;
    const at=c.currentTime,end=at+duration/speed;
    const side=Math.min(.83,Math.max(-.83,x*.7));
    const level=volume*gain;
    // Le même battement perd ses aigus et se décale vers le côté
    // du départ à mesure que l'oiseau rejoint les toits.
    const arrival=cue==='in',leaving=cue==='out';
    let send=voice;
    if(arrival||leaving){
      const edge=Math.sign(x)*.87;
      const start=arrival?edge:side*.39,finish=arrival?side*.47:edge;
      const land=arrival?Math.min(end-.11,at+1.23):at+.16;
      const filter=c.createBiquadFilter();
      filter.type='lowpass';filter.Q.value=-.8;
      filter.frequency.setValueAtTime(arrival?1880:12400,at);
      filter.frequency.exponentialRampToValueAtTime(arrival?9200:1730,arrival?land:end);
      send=voice.connect(filter);
      pan.pan.setValueAtTime(start,at);
      pan.pan.linearRampToValueAtTime(finish,arrival?land:Math.min(end,at+1.42));
      amp.gain.setValueAtTime(level*(arrival?.092:1),at);
      amp.gain.exponentialRampToValueAtTime(level*(arrival?.85:1),land);
      amp.gain.exponentialRampToValueAtTime(level*(arrival?.52:.046),end-.03);
    }else{
      pan.pan.value=side;
      amp.gain.setValueAtTime(level,at);
      amp.gain.setValueAtTime(level,end-.03);
    }
    amp.gain.linearRampToValueAtTime(0,end);
    send.connect(amp).connect(pan).connect(this.master);
    voice.onended=()=>this.active.delete(voice);
    this.active.add(voice);
    voice.start(at,start,duration);
  }
}
