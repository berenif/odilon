// Une révolution d'épaule. Les pistes partagent une horloge mais les
// poignets remontent avant la main et les rémiges finissent le geste.
// Les angles du poignet sont relatifs à l'avant-bras, en radians.
import {mix,smooth} from './odilon-stage.js';

// Spline cubique périodique. Les quatre contrôles voisins donnent une
// vitesse et une accélération continues, y compris au retour en haut.
function cycleAt(cycles){
  const t=(cycles-Math.floor(cycles))*16,i=Math.floor(t),u=t-i,v=1-u;
  const a=v*v*v/6,b=(4-6*u*u+3*u*u*u)/6,c=(4-6*v*v+3*v*v*v)/6,d=u*u*u/6;
  return p=>a*p[(i+15)%16]+b*p[i]+c*p[(i+1)%16]+d*p[(i+2)%16];
}

//      sommet                 milieu de descente           point bas             remontée
const height=[ .79, .76, .64, .48, .26, .03,-.21,-.44,-.64,-.79,-.79,-.56,-.11, .38, .68, .80];
const speed= [-.09,-.46,-.75,-.91,-.99,-1.0,-.96,-.85,-.63,-.25, .31, .87,1.08, .93, .57, .22];
const hinge= [ .37, .08,-.06,-.09,-.08,-.06,-.04,-.05,-.09,-.14,-.11, .28, .93,1.46,1.38, .91];
const sweep= [ .33, .18, .08,-.01,-.04,-.04,-.03,-.02, .02, .12, .25, .39, .50, .43, .46, .48];
const gather=[ .30, .11, .02,   0,   0,   0,   0,   0,   0, .03, .19, .45, .78,1.05, .87, .56];
const load=  [-.33, .05, .42, .70, .91,1.03,1.04, .94, .75, .48, .10,-.38,-.72,-.83,-.76,-.60];

export function flightStroke(trip,time,effort){
  const {kind,bird,variation,wind}=trip,out=kind==='depart';
  const cruise=out?smooth(.17,.37,time):smooth(.152,.414,time);
  const air=wind*bird.face;
  const hz=3.81+.105*variation-.09*air;
  const cycles=(out?1:-1)*(hz*time+.233*(1-effort))+(out?-.17:.302);
  const f=cycles-Math.floor(cycles),split=.66-.092*effort;
  const phase=Math.PI*(f<split?f/split:1+(f-split)/(1-split));
  const beat=Math.cos(phase)*(.74+.21*effort)-.13+.18*effort;
  const v=-Math.sin(phase),flex=v*(2*Math.abs(v)-v*v);
  if(!cruise)return {beat,flex,glide:0};

  // La variation de cadence est bornée et calculée à partir du temps
  // absolu. Une sous-image ou une pause ne décale jamais la battue.
  const breeze=Math.sin(6.31*time+3*variation);
  const clock=cycles+.036*cruise*breeze;
  const at=cycleAt(clock);
  // Au retour il plane en perdant de l'altitude. À l'aller, il continue
  // à battre contre le vent. Partir du bas d'une battue, déployer la
  // main à hauteur du corps, puis repartir en levant les deux carpes.
  const sail=!out||air>-.14;
  const entry=out?2.54:-4.46,exit=(out?3.66:-2.34)+.05*variation;
  const resume=smooth(exit,exit+.34,clock);
  const glide=sail?smooth(entry,entry+.27,clock)*(1-resume):0;
  const open=sail?smooth(entry-.09,entry+.07,clock)*(1-smooth(exit+.11,exit+.45,clock)):0;
  const trim=Math.sin(8.7*time+variation*4.4);
  const depth=1+.088*effort+.046*Math.sin(9.2*time-variation)-.047*air;
  const lift=mix(at(height)*depth,-.042+.018*trim,glide);
  const fold=at(gather)*(1-open);
  const drive=at(speed)*(1-glide);
  const pressure=mix(at(load),.49+.063*breeze,glide);
  const earlier=mix(cycleAt(clock-.048)(load),.49+.063*breeze,glide);
  return {beat:mix(beat,lift,cruise),flex:mix(flex,drive,cruise),glide,
    wing:{cruise,fold,pressure,earlier,glide,
      hinge:mix(at(hinge),.037+.018*trim,open),
      sweep:mix(at(sweep),.054,open),
      twist:drive*.219-.069*lift,
      trim:.014*trim+.021*wind+.016*glide*breeze},
    roll:cruise*(.036*breeze+.023*variation*trim+.069*glide*trim),
    carry:cruise*(.047*pressure+.079*glide),
    heave:mix(beat,1.47*lift-.31*pressure,cruise)};
}

// Le bassin oscille un peu plus que le regard. Les rectrices amortissent
// le tangage et restent légèrement ouvertes lors du passage au plané.
export function balanceFlight(pose,stroke){
  if(!stroke.wing)return pose;
  const {cruise,fold,pressure,glide}=stroke.wing;
  pose.wingMotion=stroke.wing;
  pose.bank+=stroke.roll;
  pose.lean+=cruise*(.031*pose.flex+.011*pressure);
  pose.fan+=stroke.carry-.064*fold*cruise;
  pose.tail+=cruise*(.055*pose.beat-.051*pose.flex-.04*glide);
  pose.lift=cruise*(6.1*stroke.heave+3.4*pose.flex);
  pose.nod+=cruise*(.032*pose.flex+.024*glide);
  return pose;
}
