// Réglages d'une expérience, indépendants du carnet et de la météo en direct.
// Les distances suivent la coordonnée v de la rue Laffitte, en mètres.
export const PARIS=Object.freeze({
  name:'Rue Laffitte · Paris',soleneDelaySeconds:0,flowScale:1,speedScale:1,gateM:334
});

// Minimum, maximum et pas conseillé dans l'éditeur. Les multiplicateurs
// gardent la précision d'une mesure importée même entre deux graduations.
export const LIMITS=Object.freeze({
  soleneDelaySeconds:Object.freeze([0,600,30]),
  flowScale:Object.freeze([0,2,.05]),
  speedScale:Object.freeze([.75,1.25,.01]),
  gateM:Object.freeze([280,540,1])
});

export function normalizeProfile(input={}){
  if(input===null||typeof input!=='object'||Array.isArray(input)||
     ![Object.prototype,null].includes(Object.getPrototypeOf(input)))
    throw new TypeError('Expected a neighborhood profile.');
  for(const key of Object.keys(input)){
    if(!Object.hasOwn(PARIS,key))throw new TypeError('Unknown profile setting · '+key);
  }
  const profile={...PARIS,...input};
  if(typeof profile.name!=='string'||!profile.name.trim()||profile.name.length>80||
     /[\u0000-\u001f\u007f-\u009f]/.test(profile.name))
    throw new TypeError('Profile name must have 1–80 printable characters.');
  profile.name=profile.name.trim();
  for(const [key,[min,max]] of Object.entries(LIMITS)){
    const n=profile[key],integer=key==='soleneDelaySeconds'||key==='gateM';
    if(!Number.isFinite(n)||n<min||n>max||integer&&!Number.isInteger(n))
      throw new RangeError(key+' must be '+(integer?'an integer':'a number')+' between '+min+' and '+max+'.');
  }
  return Object.freeze(profile);
}
