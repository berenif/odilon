import {parseTime} from './library.js';

const clamp=n=>Math.min(1,Math.max(0,n));
const coords=(value)=>{
  const cells=value.split(',');
  if(cells.length!==4||cells.some(c=>!c.trim()||!(+c>=0&&+c<=1)))return null;
  return cells.map(Number);
};
const rectangle=([a,b,c,d])=>[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)];

// Le fichier ne quitte pas la machine. L'aperçu utilise le décodeur du
// navigateur, la mesure utilise celui d'OpenCV sur le serveur local.
export function setupClip(host,{onRows}){
  host.innerHTML=`
    <form class="clip-picker">
      <fieldset>
        <div class="clip-grid">
          <label>Fixed-camera video
            <input name="file" type="file" required accept=".mp4,.mov,.webm,.m4v,.mkv,.avi">
          </label>
          <label>Recording start with UTC offset
            <input name="at" type="text" required placeholder="2026-05-22T08:30:00+02:00" autocomplete="off">
          </label>
        </div>
        <div class="clip-preview" hidden>
          <div class="clip-modes">
            <button type="button" data-shape="roi" aria-pressed="true">1 · Sidewalk</button>
            <button type="button" data-shape="line" aria-pressed="false">2 · Counting line</button>
          </div>
          <p class="clip-hint"></p>
          <div class="clip-screen">
            <div class="clip-frame">
              <video muted playsinline preload="auto"></video>
              <svg xmlns="http://www.w3.org/2000/svg" aria-label="Sidewalk and counting line">
                <rect class="clip-roi" />
                <line class="clip-gate" />
              </svg>
            </div>
          </div>
          <label class="clip-seek">Preview start
            <input name="seek" type="range" min="0" max="60" step="0.1" value="0">
            <output>0.0 s</output>
          </label>
        </div>
        <details>
          <summary>Enter coordinates manually</summary>
          <p>Use fractions of the frame from 0 to 1, measured from the top left.</p>
          <div class="clip-grid">
            <label>Sidewalk · left, top, right, bottom
              <input name="roi" type="text" placeholder="0.1,0.65,0.9,0.95" autocomplete="off">
            </label>
            <label>Counting line · x1, y1, x2, y2
              <input name="line" type="text" placeholder="0.5,0.65,0.5,0.95" autocomplete="off">
            </label>
          </div>
        </details>
        <div class="clip-grid clip-times">
          <label>Start offset (s)<input name="start" type="number" min="0" max="86400" step="any" value="0" required></label>
          <label>Seconds per window<input name="duration" type="number" min="1" max="180" value="60" required></label>
          <label>Windows<input name="windows" type="number" min="1" max="600" value="1" required></label>
        </div>
        <div class="clip-grid">
          <label>Use for<select name="split">
            <option value="calibration">Calibration</option><option value="holdout">Holdout check</option>
          </select></label>
          <label>Metres per pixel near line<input name="scale" type="number" min="0.000001" max="10" step="any" placeholder="Optional · for speed"></label>
        </div>
        <label class="clip-check"><input name="synthetic" type="checkbox"> This video is simulated or staged for testing</label>
        <div class="clip-action">
          <button type="submit" class="primary">Analyze locally</button>
          <span>Detections are cached on this computer.</span>
        </div>
      </fieldset>
      <p class="clip-message" role="status" aria-live="polite"></p>
    </form>`;
  const get=selector=>host.querySelector(selector);
  const form=get('form'), field=name=>form.elements.namedItem(name);
  const preview=get('.clip-preview'),video=get('video'),drawing=get('svg'),status=get('.clip-message');
  const shapeButtons=[...host.querySelectorAll('[data-shape]')];
  const show=text=>{status.textContent=text};
  let url,request,drag,shape;

  function choose(name){
    shape=name;
    for(const button of shapeButtons)button.setAttribute('aria-pressed',String(button.dataset.shape===shape));
    get('.clip-hint').textContent=shape==='roi'?
      'Drag a rectangle around one sidewalk, where pedestrians’ feet touch the ground.':
      'Drag a short line across the sidewalk, perpendicular to the walking direction.';
  }
  for(const button of shapeButtons)button.onclick=()=>choose(button.dataset.shape);
  function draw(){
    const roi=coords(field('roi').value),line=coords(field('line').value);
    function set(node,names,values){
      node.setAttribute('visibility',values?'visible':'hidden');
      values?.forEach((v,i)=>node.setAttribute(names[i],v*100+'%'));
    }
    set(get('rect'),['x','y','width','height'],roi&&[roi[0],roi[1],Math.max(0,roi[2]-roi[0]),Math.max(0,roi[3]-roi[1])]);
    set(get('line'),['x1','y1','x2','y2'],line);
  }
  for(const name of ['roi','line'])field(name).oninput=draw;
  function point(e){
    const {x,y,width,height}=drawing.getBoundingClientRect();
    return [clamp((e.clientX-x)/width),clamp((e.clientY-y)/height)].map(n=>+n.toFixed(5));
  }
  drawing.onpointerdown=e=>{
    if(request||drag||e.button!==0)return;
    drawing.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,from:point(e),value:field(shape).value};
  };
  drawing.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const values=[...drag.from,...point(e)];
    field(shape).value=(shape==='roi'?rectangle(values):values).join(',');
    draw();
  };
  drawing.onpointercancel=e=>{
    if(e.pointerId!==drag?.id)return;
    field(shape).value=drag.value;drag=null;draw();
  };
  drawing.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    drawing.onpointermove(e);
    const [a,b,c,d]=coords(field(shape).value);
    if(shape==='roi'?a===c||b===d:a===c&&b===d)return drawing.onpointercancel(e);
    drag=null;
    if(shape==='roi')choose('line');
    show('');
  };
  function seek(){
    const start=field('start').valueAsNumber;
    if(!Number.isFinite(start)||start<0)return;
    field('seek').value=String(start);
    get('output').textContent=start.toFixed(1)+' s';
    if(video.readyState>=1)video.currentTime=start;
  }
  field('seek').oninput=()=>{field('start').value=field('seek').value;seek()};
  field('start').oninput=seek;
  function release(){
    drag=null;
    preview.hidden=true;
    video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  field('file').onchange=()=>{
    release();show('');
    const file=field('file').files[0];
    if(!file)return;
    if(file.size>512*1024*1024)return show('Use the batch command for files over 512 MiB.');
    url=URL.createObjectURL(file);
    video.src=url;
    choose('roi');draw();
  };
  video.onloadedmetadata=()=>{
    if(!url||video.currentSrc!==url)return;
    if(!video.videoWidth)return video.onerror();
    preview.hidden=false;
    field('seek').max=String(Number.isFinite(video.duration)?Math.max(0,video.duration-.1):86400);
    seek();
  };
  video.onerror=()=>{
    if(!url)return;
    preview.hidden=true;get('details').open=true;
    show('The browser cannot preview this recording. Enter coordinates below to try local decoding.');
  };
  host.closest('dialog')?.addEventListener('close',()=>{
    request?.abort();
    release();form.reset();get('details').open=false;show('');
  });
  form.onsubmit=async e=>{
    e.preventDefault();
    if(request)return;
    const file=field('file').files[0];
    if(!file||!url)return show('Select a recording up to 512 MiB.');
    const controller=new AbortController();
    const {signal}=controller;
    try{
      const at=field('at').value.trim(),start=field('start').valueAsNumber;
      parseTime(at);
      if(Number.isFinite(video.duration)&&start>=video.duration)throw Error('Choose a start before the recording ends.');
      const roi=coords(field('roi').value),line=coords(field('line').value);
      if(!roi||roi[0]>=roi[2]||roi[1]>=roi[3]){
        choose('roi');throw Error('Mark one sidewalk or enter its coordinates.');
      }
      if(!line||line[0]===line[2]&&line[1]===line[3]){
        choose('line');throw Error('Draw the counting line or enter both endpoints.');
      }
      const options={
        source:file.name,at,start,roi,line,split:field('split').value,synthetic:field('synthetic').checked,
        duration:field('duration').valueAsNumber,windows:field('windows').valueAsNumber,
        metersPerPixel:field('scale').value===''?null:field('scale').valueAsNumber
      };
      request=controller;get('fieldset').disabled=true;
      show('Analyzing on this computer. Close this dialog to cancel.');
      const result=await fetch('/analyze',{method:'POST',body:file,signal,
        headers:{'x-odilon-clip':encodeURIComponent(JSON.stringify(options))}});
      const rows=await result.json();
      if(!result.ok||!Array.isArray(rows))throw Error(rows.error||'Unable to analyze this recording.');
      if(!signal.aborted)await onRows(rows,file);
    }catch(error){
      if(!signal.aborted)show(error.message);
    }finally{
      request=null;get('fieldset').disabled=false;
    }
  };
}
