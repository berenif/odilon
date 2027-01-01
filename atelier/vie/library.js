// Les observations portent sur une ligne de comptage, jamais sur une identité.
import {normalizeProfile} from './profile.js';

const check=(ok,message)=>{if(!ok)throw new TypeError(message)};
function label(value,name,max=256){
  check(typeof value==='string'&&value.trim()&&value.length<=max&&!/[\u0000-\u001f]/.test(value), 'Invalid '+name+'.');
  return value.trim();
}
function number(value,min,max,name){
  check(Number.isFinite(value)&&value>=min&&value<=max,'Invalid '+name+'.');
  return value;
}
const speed=value=>value==null?null:number(value,0,100,'speed');
function geometry(value,name){
  check(Array.isArray(value)&&value.length===4,'Invalid '+name+'.');
  return value.map(n=>number(n,0,1,name));
}
export function observation(raw){
  check(raw&&typeof raw==='object','Expected a street observation.');
  const {kind,split,at,durationS,crossings}=raw;
  check(['footage','manual','synthetic'].includes(kind),'Unknown observation source.');
  check(['calibration','holdout'].includes(split),'Choose calibration or holdout.');
  number(at,946684800,4102444799.999,'start time (Unix seconds, 2000–2099)');
  number(durationS,.001,180,'window length (up to 180 seconds)');
  check(Number.isSafeInteger(crossings)&&crossings>=0,'Crossings must be a nonnegative integer.');
  const medianSpeedMps=speed(raw.medianSpeedMps);
  check(crossings>0||medianSpeedMps==null,'Remove speed when no one crossed.');
  const row={id:label(raw.id,'observation ID'),source:label(raw.source,'source',512),kind,split,
    at,durationS,crossings,medianSpeedMps,confirmed:kind!=='synthetic'&&raw.confirmed===true,
    method:label(raw.method??kind,'method',512),startS:number(raw.startS??0,0,1e9,'offset')};
  if(raw.recordingId!=null)row.recordingId=label(raw.recordingId,'recording ID');
  if(raw.notes)row.notes=label(raw.notes,'notes',2000);
  for(const key of ['line','roi'])if(raw[key])row[key]=geometry(raw[key],key);
  if(raw.roi)check(row.roi[0]<row.roi[2]&&row.roi[1]<row.roi[3],'Invalid sidewalk region.');
  if(raw.line)check(row.line[0]!==row.line[2]||row.line[1]!==row.line[3],'Draw a counting line.');
  if(raw.metersPerPixel!=null)row.metersPerPixel=number(raw.metersPerPixel,1e-9,1e5,'distance scale');
  if(raw.framesAnalyzed!=null)row.framesAnalyzed=number(raw.framesAnalyzed,0,1e8,'frame count');
  if(raw.originalCrossings!=null)row.originalCrossings=number(raw.originalCrossings,0,1e9,'raw crossings');
  if(raw.events!=null){
    check(Array.isArray(raw.events),'Invalid event list.');
    row.events=raw.events.map(e=>{
      check(e&&[1,-1].includes(e.direction),'Invalid crossing direction.');
      return {t:number(e.t,0,durationS+.001,'crossing time'),direction:e.direction,speedMps:speed(e.speedMps)};
    });
  }
  check(raw.warnings==null||Array.isArray(raw.warnings),'Invalid warning list.');
  row.warnings=(raw.warnings??[]).map(w=>label(w,'warning',1024));
  return row;
}

export function overlaps(a,b){
  if(a.recordingId==null||a.recordingId!==b.recordingId)return false;
  return Math.min(a.startS+a.durationS,b.startS+b.durationS)-Math.max(a.startS,b.startS)>1e-6;
}

// Une prise est réservée en entier au contrôle ou au réglage, même si on la
// découpe en plusieurs fenêtres. La validation précède toute écriture.
export function library(data){
  check(data&&typeof data==='object','Expected a study, a list or one observation.');
  if(data.version!=null)check(data.version===1,'Unknown study version.');
  const rows=Array.isArray(data)?data:data.observations??[data];
  check(Array.isArray(rows),'Expected an observation list.');
  const observations=rows.map(observation),ids=new Set(),splits=new Map(),last=new Map();
  for(const o of [...observations].sort((a,b)=>a.startS-b.startS)){
    check(!ids.has(o.id),'Duplicate observation · '+o.id);
    ids.add(o.id);
    const key=o.recordingId??o.source;
    check(!splits.has(key)||splits.get(key)===o.split,
      'Keep all windows from '+o.source+' in the same split.');
    splits.set(key,o.split);
    if(o.recordingId){
      const previous=last.get(key);
      check(!previous||!overlaps(previous,o),'Overlapping windows from '+o.source+'.');
      last.set(key,o);
    }
  }
  return {version:1,profile:normalizeProfile(data.profile),observations};
}

export function merge(current,incoming){
  const added=library(incoming);
  const discardDemo=added.observations.some(o=>!o.id.startsWith('demo-')||o.kind!=='synthetic')&&
    current.observations.every(o=>o.kind==='synthetic'&&o.id.startsWith('demo-'));
  const previous=discardDemo?[]:current.observations;
  return library({profile:current.profile,observations:[...previous,...added.observations]});
}

// L'heure est toujours explicite, même sur une machine réglée dans un autre fuseau.
export function parseTime(value){
  check(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(value),
    'Include a time zone, e.g. 2026-05-22T08:30:00+02:00.');
  return number(Date.parse(value)/1000,946684800,4102444799.999,'recording time');
}
export const demo=library([
  {id:'demo-morning',kind:'synthetic',split:'calibration',source:'Bakery morning',at:parseTime('2026-05-22T08:07:30+02:00'),
    durationS:60,crossings:8,medianSpeedMps:1.22,method:'Invented test window'},
  {id:'demo-midday',kind:'synthetic',split:'holdout',source:'Lunch rush',at:parseTime('2026-05-23T12:15:00+02:00'),
    durationS:60,crossings:21,medianSpeedMps:1.36,method:'Invented stress test'}
]);
