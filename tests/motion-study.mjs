import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import assert from 'node:assert/strict';

// Les gros plans ont une largeur de 640 pixels à 60 images par seconde.
export async function motionStudy({folder,names,labels,caption,title,height,focus,zoom,stills,notes,sources}){
const dir=new URL('../dist/'+folder+'/',import.meta.url),clips=[],parts=[];
for(const [i,name] of names.entries()){
  const pair=[];
  for(const step of ['before','final']){
    const data=JSON.parse(await readFile(new URL(step+'/'+name+'.json',dir)));
    assert.equal(data.length,96);
    assert(data.every(frame=>/^data:image\/(?:png|webp);base64,[A-Za-z0-9+/=]+$/.test(frame)));
    pair.push(data);
    if(stills[i]){
      const input=await readFile(new URL(step+'/'+stills[i]+'.png',dir));
      parts.push({input,top:i*(height+4),left:step==='before'?0:644});
    }
  }
  clips.push(pair);
}
await writeFile(new URL('Odilon.png',dir),await sharp({create:{width:1284,height:2*height+4,channels:3,background:'#edeae4'}}).composite(parts).png().toBuffer());
const source=await readFile(new URL('plumage-light.html',import.meta.url),'utf8');
const style=source.slice(source.indexOf('<style>'),source.indexOf('</style>'));
const html=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Odilon · ${title}</title>
${style}
img{transform-origin:${focus}}.close img{transform:scale(${zoom})}
#run{min-width:76px}#prev,#next{padding:7px 12px}output{min-width:6ch}
@media(max-width:720px){.row{gap:5px}.row button,.row select{font-size:13px}input{min-width:95px}#run{min-width:60px}}
</style>
<main><header><h1>Odilon</h1><small>${title}</small></header>
<nav aria-label="Movement">${labels.map(label=>`<button>${label}</button>`).join("")}</nav>
<section>
<figure><figcaption>Before</figcaption><div><img width="640" height="${height}" alt="Original ${caption}"></div></figure>
<figure><figcaption>After three reviews</figcaption><div><img width="640" height="${height}" alt="Revised ${caption}"></div></figure>
</section>
<div class="row"><button id="run">Pause</button>
<button id="prev" aria-label="Previous frame">←</button><button id="next" aria-label="Next frame">→</button>
<input type="range" min="0" max="95" value="0" aria-label="Frame"><output>0.00 s</output>
<select aria-label="Speed"><option value="1">1×</option><option value=".5">½×</option><option value=".25" selected>¼×</option><option value=".125">⅛×</option></select>
<button id="zoom" aria-pressed="false">Close-up</button></div>
<p id="observe"></p>
<footer>Close-ups rendered from the 3D model against a neutral background. Each study uses a fixed camera scale and the same lighting. Step through the 60 frames per second with the arrow buttons.
<p>References &nbsp; ${sources.map(([url,label])=>`<a href="${url}">${label}</a>`).join(" · ")}</p></footer>
</main>
<script>
const clips=${JSON.stringify(clips)};
const find=s=>document.querySelector(s),buttons=[...document.querySelectorAll('nav button')],images=[...document.querySelectorAll('img')];
const bar=find('input'),run=find('#run'),clock=find('output'),speed=find('select'),zoom=find('#zoom');
let playing,clip,then=0,cursor=0,previous=-1;
function show(){
  const i=Math.floor(cursor);
  if(i===previous)return;
  previous=i;bar.value=i;clock.value=(i/60).toFixed(2)+' s';
  images.forEach((img,j)=>img.src=clip[j][i]);
}
function set(index){
  buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===index)));
  clip=clips[index];previous=-1;cursor=0;
  find('#observe').textContent=${JSON.stringify(notes)}[index];show();
}
function toggle(value){playing=value;run.textContent=playing?'Pause':'Play'}
buttons.forEach((button,i)=>button.onclick=()=>set(i));
bar.oninput=()=>{toggle(false);cursor=+bar.value;show()};run.onclick=()=>toggle(!playing);
function step(by){toggle(false);cursor=(Math.floor(cursor)+by+96)%96;show()}
find('#prev').onclick=()=>step(-1);find('#next').onclick=()=>step(1);
zoom.onclick=()=>zoom.setAttribute('aria-pressed',String(find('section').classList.toggle('close')));
function tick(t){if(playing&&then){cursor=(cursor+Math.min(t-then,100)*60*speed.value/1000)%96;show()}then=t;requestAnimationFrame(tick)}
set(0);toggle(!matchMedia('(prefers-reduced-motion: reduce)').matches);requestAnimationFrame(tick);
</script></html>`;
await writeFile(new URL('Odilon-'+folder+'.html',dir),html);
}
