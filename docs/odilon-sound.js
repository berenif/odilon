// Une seule bande de bruitages secs. Les départs, la position stéréo et la
// hauteur dépendent du pas, de la prise ou du battement d'aile à l'écran.
export const masterLevel=.94;
const cues={
  caw:[[.045,.56,.42,.90],[.044,.54,.39,.855]],
  rustle:[[.885,.82,.25,1],[2.12,.93,.32,.95],[3.22,.84,.29,1.05]],
  preen:[[2.24,.31,.29,1],[3.47,.24,.21,1.08],[2.65,.29,.26,.92]],
  leaf:[[4.41,.46,.39,.87],[4.69,.42,.33,.98]],
  // Passages isolés du son de la rue. Leur source est sous la fenêtre.
  street:[[32.45,1.57,.54,.97],[.3,1.74,.61,1.02],[17.31,2.24,.44,.95],[26.24,2.85,.35,.92]],
  step:[[1.914,.13,.16,.81],[5.505,.16,.26,.91],[6.054,.16,.19,.85]],
  beak:[[1.917,.13,.32,.89],[6.056,.16,.35,.86]],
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
    const levels=[.19*street,.46*rain*(.92+.08*Math.abs(wind))];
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
      const buffer=track.buffer=await c.decodeAudioData(data);
      // Fondre la fin de chaque ambiance dans son amorce avant de la
      // boucler. La lecture suivante reprend juste après le fondu.
      const n=Math.min(Math.round(buffer.sampleRate*.24),Math.floor(buffer.length/3));
      for(let channel=0;channel<buffer.numberOfChannels;channel++){
        const samples=buffer.getChannelData(channel),start=buffer.length-n;
        for(let i=0;i<n;i++){
          const a=Math.PI*.5*i/n;
          samples[start+i]=samples[start+i]*Math.cos(a)+samples[i]*Math.sin(a);
        }
      }
      track.seam=n/buffer.sampleRate;
      track.offset=track.seam+Math.random()*(buffer.duration-track.seam);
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
    source.loopStart=track.seam;
    track.start=c.currentTime;
    node.gain.value=0;
    node.gain.setTargetAtTime(track.volume,track.start,.58);
    // La pièce étouffe les aigus du trafic, moins ceux des gouttes
    // proches. Les bruits ponctuels passent au premier plan du fond.
    const air=c.createBiquadFilter();
    air.type='lowpass';air.Q.value=-.8;
    air.frequency.value=track===this.room[0]?1560:6700;
    source.connect(air).connect(node).connect(this.master);
    source.onended=()=>{source.disconnect();air.disconnect();node.disconnect()};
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
        track.offset=track.seam+(track.offset-track.seam+(now-track.start)*track.rate)%
          (track.buffer.duration-track.seam);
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
    const clip=cue==='street'?this.room[0].buffer:this.buffer;
    if(!clip)return;
    const [start,duration,volume,rate]=list[Math.floor(Math.random()*list.length)];
    const voice=c.createBufferSource(),amp=c.createGain(),pan=c.createStereoPanner();
    voice.buffer=clip;
    const speed=rate*(.92+Math.random()*.15);
    voice.playbackRate.value=speed;
    const at=c.currentTime,end=at+duration/speed;
    const side=Math.min(.83,Math.max(-.83,x*.7));
    const level=volume*gain;
    // Le même battement perd ses aigus et se décale vers le côté
    // du départ à mesure que l'oiseau rejoint les toits.
    const arrival=cue==='in',leaving=cue==='out';
    let send=voice;
    if(cue==='street'){
      const filter=c.createBiquadFilter();
      filter.type='lowpass';filter.Q.value=-1;
      filter.frequency.value=3100;
      send=voice.connect(filter);
      pan.pan.setValueAtTime(side*.64,at);
      pan.pan.linearRampToValueAtTime(side*.23,end);
      amp.gain.setValueAtTime(0,at);
      amp.gain.linearRampToValueAtTime(level,at+.18);
      amp.gain.exponentialRampToValueAtTime(Math.max(.0001,level*.06),end-.05);
    }else if(arrival||leaving){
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
      amp.gain.setValueAtTime(0,at);
      amp.gain.linearRampToValueAtTime(level,at+.005);
      amp.gain.setValueAtTime(level,end-(cue==='preen'||cue==='leaf'?.09:.03));
    }
    amp.gain.linearRampToValueAtTime(0,end);
    send.connect(amp).connect(pan).connect(this.master);
    voice.onended=()=>{
      this.active.delete(voice);
      voice.disconnect();
      if(send!==voice)send.disconnect();
      amp.disconnect();pan.disconnect();
    };
    this.active.add(voice);
    voice.start(at,start,duration);
  }
}
