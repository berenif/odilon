import {demo,library,merge,observation,overlaps,parseTime} from './library.js';
import {normalizeProfile} from './profile.js';
import {runner} from './jobs.js';
import {theatre,editor,$,fmt,clock,element} from './panels.js';
import {setupClip} from './clip.js';

const initial=JSON.parse($('initial')?.textContent||'null')??{study:demo};
const review=runner(initial.worker),street=theatre(initial.worker);
const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',day:'numeric',month:'short',year:'numeric',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const statuses={inside:'Within range',insufficient:'Too few samples',review:'Check difference'};
const key='odilon.vie.1/'+location.pathname;
const clips=new Map();
let study=library(initial.study),report=initial.report,selected,tab='lab',busy=false,videoURL;
const remembered=study.observations.every(o=>o.kind==='synthetic'&&o.id.startsWith('demo-'));
const current=()=>study.observations.find(row=>row.id===selected);
const result=id=>report?.results.find(x=>x.id===id);
const plural=n=>n===1?' crossing':' crossings';
const time=o=>stamp.format(o.at*1000);
const label=o=>o.kind==='synthetic'?'Synthetic':o.confirmed?'Checked':'Unverified';
const version=o=>o.split==='holdout'?'Holdout':'Calibration';
function notify(message=''){
  $('notice').textContent=message;
  $('notice').hidden=!message;
}
function download(name,data){
  const file=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=file;link.download='odilon-'+name+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(file),2000);
}
function save(){
  if(!remembered){$('storage').textContent='Export to keep edits to this report';return}
  try{
    localStorage.setItem(key,JSON.stringify({study,report,selected}));
    $('storage').textContent='Study saved locally · Video files excluded';
  }catch{$('storage').textContent='Local storage unavailable · Export to keep changes'}
}
if(remembered){
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved){
      study=library(saved.study);selected=saved.selected;
      report=saved.report?.results?.length===study.observations.length?saved.report:null;
    }
  }catch{notify('Could not read the previous study. Showing the included examples.')}
}else $('storage').textContent='Standalone report · Export to keep edits';
if(!current())selected=study.observations[0]?.id;
$('seed').value=report?.seed??71129;$('runs').value=report?.runs??5;
const panel=editor(initial.worker,p=>{
  replace({...study,profile:p},selected);
  go('lab');notify('Profile applied. Review all windows to update the comparisons.');
},download,notify);

function go(next){
  tab=next;
  for(const name of ['lab','library','editor'])$(name).hidden=name!==next;
  for(const button of document.querySelectorAll('nav button'))button.setAttribute('aria-pressed',String(button.dataset.go===next));
  if(tab!=='lab')street.pause();
  if(tab!=='library')$('take').pause();
  if(tab!=='editor')panel.cancel();
  if(tab==='editor')panel.load(study.profile);
  if(tab==='library')list();
  if(tab==='lab')lab();
}
for(const button of document.querySelectorAll('[data-go]'))button.onclick=()=>go(button.dataset.go);
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
function replace(next,id){
  const checked=library(next);
  stopReview();
  study=checked;report=null;selected=id;
  if(!current())selected=study.observations[0]?.id;
  $('case').value='typicalSeed';$('fit').checked=false;$('flagged').setAttribute('aria-pressed','false');
  save();summary();notify();
}
function summary(){
  const rows=study.observations;
  $('mode').textContent=initial.local?'Local studio · OpenCV':'Offline study';
  $('count').textContent=rows.length;
  $('choose').replaceChildren(...rows.map((o,i)=>new Option((result(o.id)?.flags?.length?'! ':'')+
    String(i+1).padStart(2,'0')+' · '+o.source+' · '+clock(o.startS),o.id)));
  $('choose').disabled=!rows.length;
  const eligible=rows.filter(o=>o.split==='calibration'&&o.confirmed&&o.kind!=='synthetic').length;
  $('fit').disabled=eligible===0;
  $('eligibility').textContent=eligible?
    'Tune traffic and speed on '+eligible+' checked calibration window'+(eligible===1?'':'s')+'. Holdouts stay separate.':
    'Check a real calibration window in Observations to enable fitting.';
  $('run').disabled=!rows.length;
  $('case').disabled=!report;
}
function metrics(row,res){
  const status=res?.status;
  const uncertain=res?.flags?.includes('check-detection')&&status==='inside';
  $('verdict').textContent=uncertain?'Verify detection':status?statuses[status]:'Not yet reviewed';
  $('verdict').dataset.state=uncertain?'review':status||'none';
  $('metrics').replaceChildren();$('basis').textContent='';
  if(!row)return;
  const table=element('table',''),head=table.createTHead().insertRow();
  for(const title of ['Measure',row.kind==='synthetic'?'Example':'Observed','Sim. median','Sim. range'])
    head.append(element('th',title));
  const body=table.createTBody();
  for(const [name,value,key] of [['Crossings/min',60*row.crossings/row.durationS,'crossingsPerMinute'],
    ['Speed (m/s)',row.medianSpeedMps,'medianSpeedMps']]){
    const m=res?.metrics.find(a=>a.key===key),tr=body.insertRow();
    const range=m?.low==null?'—':fmt(m.low)+' – '+fmt(m.high);
    tr.append(element('td',name),element('td',fmt(value),m?.status==='review'?'mark':''),
      element('td',fmt(m?.median)),element('td',m?.status==='insufficient'?'Too few':range));
  }
  $('metrics').append(table);
  const count=report?.runs;
  const detail=count?count+' runs per window · '+(count<10?'Full range':'10% trimmed from each end, rounded down')+
    ' · First seed '+report.seed+'. ':'Run the review to compare this window with the simulation. ';
  $('basis').textContent=detail+(row.kind==='synthetic'?'Synthetic example only. No real footage was used as evidence.':
    !row.confirmed?'Unverified. Inspect the count and any warnings in Observations.':
    row.medianSpeedMps==null?'Only counts are compared.':'Speed is compared using medians at the line.');
}
function lab(){
  const row=current(),res=result(selected),p=study.profile;
  $('profileTitle').textContent=p.name;
  $('settings').textContent='Traffic '+fmt(p.flowScale)+'× · Pace '+fmt(p.speedScale)+'× · Gate '+p.gateM+' m';
  $('choose').value=selected??'';
  $('where').textContent=row?label(row)+' / '+version(row):'No observations';
  $('windowTitle').textContent=row?.source??'Start a study';
  $('when').textContent=row?time(row)+' · '+fmt(row.durationS)+' s · Shop side, both directions':'Import a recording or count pedestrians by hand.';
  metrics(row,res);
  const fit=report?.fit;
  $('fitted').hidden=!fit;
  if(fit)$('fitted').textContent='Calibration error '+fmt(fit.baselineScore)+' → '+fmt(fit.score)+
    ' across '+fit.ids.length+' checked windows, using '+fit.runs+' runs each. '+
    (fit.score<fit.baselineScore?'Selected settings applied to this study.':'Original settings retained.');
  if(busy)return street.show(null,'Review in progress…');
  const seed=res?.[$('case').value]??Number($('seed').value);
  street.show(row?{at:row.at,durationS:row.durationS,seed,profile:p}:null);
}
$('choose').onchange=e=>{selected=e.target.value;lab();save()};
$('case').onchange=lab;

function pending(value){
  busy=value;$('review').hidden=value;$('busy').hidden=!value;
}
function stopReview(){review.cancel();pending(false)}
$('cancel').onclick=()=>{stopReview();lab();notify('Stopped. The study is unchanged.')};
async function reviewAll(){
  if(busy||!study.observations.length)return;
  notify();pending(true);
  $('work').textContent='Preparing runs…';$('progress').removeAttribute('value');
  street.stop();$('loading').textContent='Review in progress…';
  try{
    const outcome=await review.run('review',{...study,runs:Number($('runs').value),
      seed:Number($('seed').value),fit:$('fit').checked},({done,total})=>{
      $('progress').max=total;$('progress').value=done;
      $('work').textContent=done+' / '+total+' runs';
    });
    if(!outcome)return;
    report=outcome;study={...study,profile:normalizeProfile(report.profile)};
    const issues=report.queue;
    if(tab==='lab')selected=issues[0]??selected;
    $('flagged').setAttribute('aria-pressed','false');
    $('case').value='typicalSeed';$('fit').checked=false;
    pending(false);save();summary();
    notify('Review complete. Flagged windows · '+issues.length+' of '+report.results.length+'.');
  }catch(e){pending(false);notify(e.message)}
  if(tab==='lab')lab();
  if(tab==='library')list(true);
}
$('review').onsubmit=e=>{e.preventDefault();reviewAll()};

function movie(row){
  const video=$('take');
  video.pause();video.removeAttribute('src');video.load();
  if(videoURL)URL.revokeObjectURL(videoURL);
  videoURL=null;
  $('movie').hidden=!row?.events;
  if(!row?.events)return;
  const file=clips.get(row.recordingId??row.source);
  video.hidden=!file;
  $('guide').style.display=file&&row.line?'block':'none';
  if(row.line)row.line.forEach((v,i)=>$('guide').firstElementChild.setAttribute(['x1','y1','x2','y2'][i],v*100+'%'));
  if(file){
    videoURL=URL.createObjectURL(file);video.src=videoURL;
    video.currentTime=row.startS;
  }
  $('attach').textContent=file?'Change linked video':'Link local video';
  $('eventLabel').textContent='Detected crossings · '+row.events.length+' · Source timestamps';
  $('events').replaceChildren(...row.events.map(event=>{
    const t=row.startS+event.t;
    const button=element('button',clock(t)+(event.direction===1?' →':' ←'));
    button.title=t.toFixed(2)+' s'+(event.speedMps==null?'':' · '+fmt(event.speedMps)+' m/s');
    button.onclick=()=>{
      if(!file)return $('attachFile').click();
      video.currentTime=Math.max(0,t-1.25);
      video.play().catch(()=>notify('Unable to preview this format in this browser.'));
    };
    return button;
  }));
}
$('attach').onclick=()=>$('attachFile').click();
$('attachFile').onchange=e=>{
  const row=current(),file=e.target.files[0];e.target.value='';
  if(row&&file){clips.set(row.recordingId??row.source,file);movie(row)}
};
function list(keepDraft=false){
  const row=current();
  const filtered=$('flagged').getAttribute('aria-pressed')==='true';
  $('flagged').hidden=!report?.queue?.length;
  $('flagged').textContent=filtered?'Show all windows':'Flagged only · '+(report?.queue?.length??0);
  const windows=study.observations.filter(o=>!filtered||report?.queue.includes(o.id));
  $('windows').replaceChildren(...windows.map(o=>{
    const b=element('button','','window'),res=result(o.id),state=res?.status;
    const uncertain=res?.flags?.includes('check-detection')&&state==='inside';
    const flag=element('span',uncertain?'Verify detection':statuses[state]??label(o),'tag');
    flag.dataset.state=uncertain?'review':state??'none';
    b.append(element('strong',o.source),flag,element('span',time(o)+' · '+fmt(o.durationS)+' s · '+version(o)+' · '+label(o),'meta'),
      element('span',o.crossings+plural(o.crossings),'meta'));
    b.setAttribute('aria-pressed',String(o===row));
    b.onclick=()=>{selected=o.id;save();list()};
    return b;
  }));
  if(keepDraft)return;
  $('loadExamples').hidden=study.observations.length>0;
  $('evidence').hidden=!row;movie(row);
  if(!row)return;
  $('origin').textContent=label(row)+' / '+version(row);
  $('source').textContent=row.source;
  $('method').textContent=row.method+' · '+time(row)+(row.originalCrossings==null?'':' · Raw count '+row.originalCrossings);
  $('warnings').replaceChildren(...row.warnings.map(w=>element('p',w,'warning')));
  $('crossings').value=row.crossings;$('speed').value=row.medianSpeedMps??'';
  $('notes').value=row.notes??'';$('confirmed').checked=row.confirmed;
  $('confirmed').parentElement.hidden=row.kind==='synthetic';
}
$('flagged').onclick=()=>{
  const active=$('flagged').getAttribute('aria-pressed')!=='true';
  $('flagged').setAttribute('aria-pressed',String(active));
  if(active&&!report.queue.includes(selected))selected=report.queue[0];
  list();
};
$('correct').onsubmit=e=>{
  e.preventDefault();
  try{
    const row=current(),crossings=Number($('crossings').value);
    const update=observation({...row,crossings,notes:$('notes').value.trim(),confirmed:$('confirmed').checked,
      originalCrossings:crossings!==row.crossings?row.originalCrossings??row.crossings:row.originalCrossings,
      medianSpeedMps:$('speed').value===''?null:Number($('speed').value)});
    replace({...study,observations:study.observations.map(o=>o===row?update:o)},selected);
    list();notify('Saved. Run the lab again to compare the corrected measurements.');
  }catch(err){notify(err.message)}
};
$('remove').onclick=()=>{
  const row=current();
  if(!row||!confirm('Remove this window from the study? The original recording will stay on disk.'))return;
  replace({...study,observations:study.observations.filter(o=>o!==row)});
  list();
};
$('loadExamples').onclick=()=>{replace(demo);list()};
$('manual').onclick=()=>{$('entryError').textContent='';$('countDialog').showModal()};
$('entry').onsubmit=e=>{
  e.preventDefault();
  try{
    const f=Object.fromEntries(new FormData(e.target)),id='note-'+Date.now();
    const row={...f,id,kind:'manual',method:'Manual count',at:parseTime(f.at),confirmed:true,
      durationS:Number(f.durationS),crossings:Number(f.crossings),medianSpeedMps:f.speed?Number(f.speed):null};
    replace(merge(study,[row]),id);
    e.target.reset();$('countDialog').close();list();
  }catch(err){$('entryError').textContent=err.message}
};

$('save').onclick=()=>download('study',{...study,report});
$('open').onclick=()=>$('files').click();
$('files').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';
  if(!files.length)return;
  try{
    const inputs=await Promise.all(files.map(async file=>JSON.parse((await file.text()).replace(/^\uFEFF/,''))));
    const first=inputs[0];
    if(inputs.length===1&&first?.name&&'gateM' in first){
      const profile=normalizeProfile(first);
      go('editor');panel.load(profile);notify('Profile loaded. Apply it to use these settings in the lab.');return;
    }
    if(inputs.length===1&&first?.profile&&Array.isArray(first.observations)){
      const next=library(first);
      if(study.observations.some(o=>o.kind!=='synthetic')&&!confirm('Replace your current study with this file?'))return;
      replace(next);
    }else{
      const rows=inputs.flatMap(x=>library(x).observations);
      replace(merge(study,rows),rows[0]?.id);
    }
    go('library');notify('Imported. Run a review to calculate fresh comparisons.');
  }catch(error){notify(error.message)}
};

if(initial.local){
  setupClip($('clip'),{notify,onRows(rows,file){
    const ids=new Set(rows.map(o=>o.id));
    const keep=study.observations.filter(o=>!ids.has(o.id)&&!rows.some(r=>overlaps(r,o)));
    const next=merge({...study,observations:keep},rows);
    if(keep.length!==study.observations.length&&!confirm('Replace the overlapping measurements and their corrections with this analysis?'))return;
    replace(next,rows[0].id);
    clips.set(rows[0].recordingId,file);
    $('importVideo').close();go('lab');
    if($('review').reportValidity())reviewAll();
  }});
}else{
  $('clip').append(element('p','Video detection uses the local OpenCV studio. Run this command in the Odilon project folder.'),
    element('code','npm run paris'),element('p','Open the local address it prints. You can also import the resulting JSON here or add a manual count in Observations.'));
}
$('addVideo').onclick=()=>{$('importVideo').showModal();street.pause()};
summary();go('lab');
