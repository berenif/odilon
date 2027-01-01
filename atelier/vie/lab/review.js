import {LIMITS,normalizeProfile} from '../profile.js';
import {compareStreet,sampleStreet} from './index.js';

const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const flow='crossingsPerMinute';
const speed='medianSpeedMps';
const value=(s,key)=>key===flow?s.crossings*60/s.durationS:s.medianSpeedMps;

// Écart absolu relatif, moyenné par mesure puis par extrait. Une fenêtre
// vide reste informative. On prend au moins un passage au dénominateur.
function error(row,key,prediction,reference){
  if(reference==null||prediction==null)return reference===prediction?0:1;
  const floor=key===flow?60/row.durationS:.1;
  return Math.abs(prediction-reference)/Math.max(reference,floor);
}
function score(rows){
  return mean(rows.map(({row,metrics})=>
    mean(metrics.map(m=>error(row,m.key,m.median,m.observed)))));
}

// Un pas par axe, sur les mêmes graines. Une forte divergence ne permet
// pas de déplacer arbitrairement un réglage après un seul extrait.
function proposal(profile,rows,key){
  const field=key===flow?'flowScale':'speedScale';
  const [min,max,step]=LIMITS[field],base=profile[field];
  const ratios=[];
  for(const {row,metrics} of rows){
    const m=metrics.find(m=>m.key===key);
    if(!m||m.median==null)continue;
    const offset=key===flow?60/row.durationS:0;
    if(m.median+offset>0)ratios.push((m.observed+offset)/(m.median+offset));
  }
  if(!ratios.length)return profile;
  ratios.sort((a,b)=>a-b);
  const i=Math.floor(ratios.length/2);
  const ratio=(ratios[i]+ratios[ratios.length-1-i])/2;
  const limit=key===flow?.5:.15;
  const delta=Math.max(-limit,Math.min(limit,Math.max(.25,base)*(ratio-1)));
  const n=Number((base+Math.round(delta/step)*step).toFixed(6));
  const setting=Math.max(min,Math.min(max,n));
  return setting===base?profile:normalizeProfile({...profile,[field]:setting});
}

// Le cas central est proche des médianes simulées. L'autre s'écarte
// le plus de la prise observée. En cas d'égalité, garder deux graines.
function examples(row,samples,metrics){
  const distance=(s,target)=>mean(metrics.map(m=>error(row,m.key,value(s,m.key),m[target])));
  let typicalSeed,outlierSeed,min=Infinity,max=-Infinity;
  for(const sample of samples){
    const central=distance(sample,'median'),actual=distance(sample,'observed');
    if(central<min){min=central;typicalSeed=sample.seed}
    if(actual>=max){max=actual;outlierSeed=sample.seed}
  }
  return {typicalSeed,outlierSeed};
}

export function runReview({profile,observations,seed=71129,runs=5,fit=false},onProgress=()=>{},memo=new Map()){
  profile=normalizeProfile(profile);
  if(!Number.isInteger(seed)||seed<1||seed>2147483647)throw new RangeError('Invalid initial seed.');
  if(!Number.isInteger(runs)||runs<1||runs>5000)throw new RangeError('Expected 1 to 5000 runs.');
  const eligible=fit?observations.filter(row=>row.confirmed===true&&row.split==='calibration'&&
    (row.kind==='footage'||row.kind==='manual')):[];
  if(fit&&!eligible.length)throw new Error('Fitting requires confirmed, non-synthetic calibration observations.');
  const trials=Math.min(3,runs),axes=[flow];
  if(eligible.some(row=>row.medianSpeedMps!=null))axes.push(speed);
  let done=0,total=observations.length*runs+axes.length*eligible.length*trials;
  function measure(row,settings,n,previous=[]){
    const samples=[...previous];
    for(let i=samples.length;i<n;i++){
      const {at,durationS}=row;
      const trial=1+(seed-1+i)%2147483647;
      // Une correction du comptage filmé ne change pas la circulation simulée.
      const key=JSON.stringify([at,durationS,trial,settings.gateM,settings.soleneDelaySeconds,
        settings.flowScale,settings.speedScale]);
      if(!memo.has(key)){
        const {crossings,medianSpeedMps}=sampleStreet({profile:settings,at,durationS,seed:trial});
        if(memo.size>=10000)memo.delete(memo.keys().next().value);
        memo.set(key,{at,durationS,seed:trial,crossings,medianSpeedMps});
      }
      // On ne conserve ni les poses, ni les traces. Le couple date/graine
      // et le profil suffisent pour redemander les prises choisies.
      samples.push(memo.get(key));
      onProgress({done:++done,total});
    }
    return {row,samples,...compareStreet(row,samples)};
  }
  const cache=new Map();
  let selection=null;
  if(fit){
    const evaluate=settings=>eligible.map(row=>measure(row,settings,trials));
    let rows=evaluate(profile);
    const baselineScore=score(rows),baselineProfile=profile;
    let best=baselineScore;
    for(const key of axes){
      const next=proposal(profile,rows,key);
      if(next===profile||best===0){
        total-=eligible.length*trials;
        onProgress({done,total});
        continue;
      }
      const candidate=evaluate(next),candidateScore=score(candidate);
      if(best-candidateScore>=Math.max(.01,.05*best)){
        profile=next;rows=candidate;best=candidateScore;
      }
    }
    for(const {row,samples} of rows)cache.set(row,samples);
    selection={profile,baselineProfile,baselineScore,score:best,runs:trials,ids:eligible.map(row=>row.id)};
  }
  const results=observations.map(row=>{
    const {samples,status,metrics}=measure(row,profile,runs,cache.get(row));
    const flags=[];
    if(status!=='inside')flags.push(status);
    if(!row.confirmed&&row.warnings?.some(w=>!w.startsWith('Uncalibrated view.')))flags.push('check-detection');
    return {id:row.id,status,metrics,flags,...examples(row,samples,metrics)};
  });
  const queue=results.filter(r=>r.flags.length).map(r=>r.id);
  return {profile,seed,runs,results,queue,fit:selection};
}
