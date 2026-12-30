import {readWeather,Weather,weatherKey,weatherURL} from './odilon-meteo.js';
import {previousEntry} from './odilon-stockage.js';

const minute=60000;

// Une requête à la fois. L'autonomie de l'oiseau et le démarrage du dessin
// ne dépendent jamais du réseau. La page appelle poll quand elle est visible.
export class Station extends Weather {
  constructor({now=Date.now,enabled=true,storage=()=>localStorage,request=(url,options)=>fetch(url,options),
               online=true,change=()=>{},timeout=9000}={}){
    const t=now();
    super(t,enabled);
    this.now=now;
    this.storage=storage;
    this.request=request;
    this.online=online;
    this.notify=change;
    this.timeout=timeout;
    this.next=0;
    this.failures=0;
    this.saved=0;
    this.restore(t);
  }
  restore(now){
    // Le cache météo ne porte aucune date de visite ni information de jeu.
    try{
      const db=this.storage();
      const raw=db.getItem(weatherKey)??previousEntry(db,weatherKey);
      if(!raw||raw.length>8192)return;
      const {data,water}=JSON.parse(raw);
      const report=readWeather(data,now);
      const stamp=data?.current?.time*1000;
      if(stamp<=now+2*minute&&readWeather(data,stamp))this.lastAt=stamp;
      if(report){
        this.report=report;
        this.data=data;
        this.next=report.at+15*minute+5000;
      }
      if(Number.isSafeInteger(water?.at)&&water.at<=now&&water.at>now-180*minute&&
        ['stone','metal','road'].every(k=>Number.isFinite(water[k])&&water[k]>=0&&water[k]<=1)){
        this.water={at:water.at,stone:water.stone,metal:water.metal,road:water.road};
      }
    }catch{}
  }
  remember(now=this.now()){
    if(!this.enabled)return;
    try{
      this.storage().setItem(weatherKey,JSON.stringify({data:this.data,water:this.water}));
      this.saved=now;
    }catch{}
  }
  status(now=this.now()){
    const weight=this.weight(now);
    const source=!this.enabled?'local':!weight?'simulation':
      !this.online||this.failures||!this.received||weight<1?'cache':'live';
    return {source,at:this.report?.at??this.lastAt??null,online:this.online,pending:!!this.active,
      weight,next:this.next,enabled:this.enabled};
  }
  cancel(){
    const active=this.active;
    if(!active)return;
    this.active=null;
    clearTimeout(active.timer);
    active.controller.abort();
  }
  connect(on){
    if(on===this.online)return;
    this.online=on;
    if(!on)this.cancel();
    else this.next=0;
    this.notify();
  }
  setEnabled(on,now=this.now()){
    if(this.enabled===on)return;
    super.setEnabled(on,now);
    this.cancel();
    this.next=0;
    this.notify();
  }
  poll(now=this.now()){
    if(!this.enabled||!this.online||this.active)return;
    if(now<this.next&&this.next-now<=16*minute)return;
    return this.update();
  }
  async update(){
    const active={controller:new AbortController()};
    this.active=active;
    active.timer=setTimeout(()=>active.controller.abort(),this.timeout);
    this.notify();
    try{
      const response=await this.request(weatherURL,{signal:active.controller.signal,
        mode:'cors',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if(!response.ok)throw Error('Bulletin indisponible');
      const data=await response.json();
      if(this.active!==active)return;
      const t=this.now();
      const report=readWeather(data,t);
      if(!report||active.controller.signal.aborted||!this.record(t,report))throw Error('Bulletin invalide');
      this.received=true;
      this.lastAt=report.at;
      this.data=data;
      this.remember(t);
      this.failures=0;
      this.next=Math.max(t+minute,report.at+15*minute+5000);
    }catch{
      if(this.active!==active)return;
      this.failures=Math.min(5,this.failures+1);
      this.next=this.now()+minute*Math.min(15,2**(this.failures-1));
    }finally{
      clearTimeout(active.timer);
      if(this.active===active){
        this.active=null;
        this.notify();
      }
    }
  }
}
