import {readFile,writeFile} from 'node:fs/promises';

const captions={
  'laffitte-conversation':'Devant le fournil',
  'laffitte-reponse':'La réponse',
  'laffitte-depart':'Au revoir',
  'laffitte-famille':'Sur le chemin de l’école',
  'laffitte-passage':'Le retour de la boulangerie',
  'laffitte-voisins':'Sous la pluie',
  'laffitte-pas':'Un pas plus tard',
  'laffitte-rue':'Au feu rouge',
  'laffitte-attente':'Les gestes de l’attente',
  'quartier-queue6000':'Deux amis en chemin',
  'quartier-family10000':'En famille',
  'quartier-queue':'À la boulangerie',
  'quartier-queue500':'Une demi-seconde plus tard',
  'quartier-crossing':'La traversée',
  'quartier-cafe':'À la terrasse',
  'quartier-rain':'Les phares sous la pluie',
  'quartier-exchange':'Le marché',
  'quartier-turns':'Dans le virage',
  'quartier-loading':'La livraison'
};

export async function comparison(dir){
  const frames=async name=>new Map(JSON.parse(await readFile(dir+'/'+name+'/frames.json','utf8'))
    .map(([id,time,count=1])=>[id,{time,count}]));
  const [before,after]=await Promise.all([frames('live'),frames('local')]).catch(error=>{
    if(error.code==='ENOENT')return [];
    throw error;
  });
  if(!before||!after)return;
  const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'long',
    hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:1});
  const options=[];
  for(const [id,title] of Object.entries(captions)){
    const ref=before.get(id),local=after.get(id);
    if(!ref||ref.time!==local?.time)continue;
    const count=Math.min(ref.count,local.count);
    options.push('<option value="'+id+'" data-time="'+clock.format(ref.time)+'" data-count="'+count+'">'+
      (id.startsWith('laffitte')?'Rue Laffitte':'Le Quartier')+' · '+title+(count>1?'  ▶':'')+'</option>');
  }
  if(!options.length)return;
  await writeFile(dir+'/index.html',`<!doctype html>
<html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Paris · Les deux fenêtres</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:24px;max-width:1490px;background:#1a1b1b;color:#f5efe3;font:16px/1.5 system-ui}
header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
h1{font:normal clamp(24px,3vw,38px) Georgia,serif;margin:0 auto 0 0}
select,button{background:#292c2c;color:inherit;font:inherit;border:1px solid #646868;padding:8px;max-width:100%;border-radius:5px}
button,select,input{cursor:pointer}time{color:#dac7a4;font-variant-numeric:tabular-nums}
main{margin:12px auto;overflow:auto}
figure{position:relative;margin:auto;aspect-ratio:16/9;max-height:calc(100vh - 206px);--split:50%;overflow:hidden}
main.native figure{width:1440px;height:810px;max-height:none}
img,figure input{display:block;position:absolute;inset:0;width:100%;height:100%;margin:0}
#old{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
figure:after{content:'';position:absolute;left:var(--split);background:white;width:2px;inset-block:0;pointer-events:none}
figure input{opacity:0;cursor:ew-resize;touch-action:pan-y}figure:focus-within{outline:2px solid #efb575;outline-offset:-2px}
figure:before{content:'↔';position:absolute;z-index:1;top:50%;left:var(--split);background:#fff;color:#212627;font-size:20px;line-height:34px;width:34px;text-align:center;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}
figure.single:after,figure.single:before{display:none}
section:not([hidden]){display:flex;align-items:center;gap:12px;margin:10px 0}
section input{flex:1;min-width:0;accent-color:#e4bb77}
button[aria-pressed=true]{border-color:#e4bb77;color:#e4bb77}
@media(max-width:740px),(max-height:480px){body{padding:10px}figure{max-height:none}footer span{order:1;flex-basis:100%}}
footer span{flex:1;text-align:center;color:#cdc9c0}button:hover{border-color:#e4bb77}
</style>
<header><h1>Paris · Les deux fenêtres</h1><select aria-label="Prise">${options.join('')}</select><time></time>
<button id="native" aria-pressed="false">Taille réelle</button></header>
<main><figure><img id="new" alt="Version locale"><img id="old" alt="Version publiée">
<input type="range" min="0" max="100" value="50" aria-label="Part de la version publiée"></figure></main>
<section hidden><button id="play">Lecture</button><input id="frame" type="range" min="0" value="0" aria-label="Instant"><output></output></section>
<footer><button data-x="100">Site publié</button><span>Glissez sur l’image pour comparer les deux prises au zoom maximal.</span>
<button data-x="50">Comparer</button><button data-x="0">Version locale</button></footer>
<script>
const q=s=>document.querySelector(s),choice=q('select'),split=q('figure input'),frame=q('#frame'),play=q('#play');
let timer;
function pause(){clearInterval(timer);timer=null;play.textContent='Lecture'}
function centre(){
  const main=q('main');
  main.scrollLeft=main.scrollWidth*(choice.value.startsWith('laffitte')?.64:.5)-main.clientWidth/2;
}
q('#native').onclick=()=>{
  const on=q('main').classList.toggle('native');
  q('#native').setAttribute('aria-pressed',on);
  centre();
};
function show(){
  const i=+frame.value,name=choice.value+(i?'-'+i+'.jpg':'.png');
  q('#old').src='live/'+name;
  q('#new').src='local/'+name;
  q('output').value='+'+(i*.08).toFixed(2).replace('.',',')+' s';
}
function load(){
  pause();
  const {time,count}=choice.selectedOptions[0].dataset;
  q('time').textContent=time;
  q('section').hidden=count<2;
  frame.max=count-1;frame.value=0;
  centre();show();
}
play.onclick=()=>{
  if(timer)return pause();
  play.textContent='Pause';
  timer=setInterval(()=>{
    if(!q('#old').complete||!q('#new').complete)return;
    frame.value=(+frame.value+1)%(+frame.max+1);
    show();
  },80);
};
frame.oninput=()=>{pause();show()};
function compare(){
  q('figure').style.setProperty('--split',split.value+'%');
  q('figure').classList.toggle('single',split.value==='0'||split.value==='100');
  for(const b of document.querySelectorAll('[data-x]'))b.setAttribute('aria-pressed',b.dataset.x===split.value);
}
choice.onchange=load;split.oninput=compare;
for(const b of document.querySelectorAll('[data-x]'))b.onclick=()=>{split.value=b.dataset.x;compare()};
load();compare();
</script></html>`);
}
