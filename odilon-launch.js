// Temps en secondes, zéro au dernier contact des griffes avec la pierre.
import {clamp,mix,smooth} from './odilon-stage.js';
import {pulse} from './odilon-attitude.js';

// L'accélération des tarses se prolonge dans la trajectoire du bassin.
// La pente finale de p²(3-p)/2 vaut 1,5. Ne pas freiner au lâcher.
export function leap(t,launch){
  const climb=launch==='climb';
  const pushTime=climb?.103:.096,forward=climb?39:45,rise=climb?36:28,drop=climb?1.37:1.21;
  const p=clamp(1+t/pushTime),push=p*p*(3-p)/2;
  const speed=1.5/pushTime,free=Math.max(0,t);
  const carry=1-smooth(.03,.38,t);
  return {
    crouch:drop*smooth(-.329,-.116,t)*(1-push),
    travel:(20*smooth(-.301,-.098,t)+forward*push)*carry,
    lift:rise*push*carry,
    dx:free*speed*forward,
    dy:free*speed*(rise+24*drop)-510*free*free
  };
}

export function launchPose(t,jump,stroke,effort,steer,skew,edge,bank){
  // Le bec précède la poitrine. La queue se relève pendant la flexion,
  // puis les rectrices s'écartent sous la première poussée des ailes.
  const lean=mix(.62*smooth(-.317,-.086,t),.846,smooth(.038,.426,t));
  const flight=smooth(-.166,.021,t);
  const beat=mix(.31+.69*smooth(-.079,.012,t),stroke.beat,smooth(-.004,.028,t));
  const flex=stroke.flex*smooth(.039,.071,t);
  return {launch:t,contact:null,skew,bank,flight,beat,flex,
    lean,crouch:jump.crouch,travel:jump.travel,pushLift:jump.lift,
    surge:28*pulse(t,-.238,-.091,.012,.233),
    nod:.057*pulse(t,-.334,-.15,-.119,-.007)-.143*steer-.044*pulse(t,-.087,.01,.054,.21),
    fan:smooth(-.022,.152,t)*(.115+.31*effort+.085*steer),
    tail:lean*(.27+.62*smooth(-.052,.199,t)),open:.014*flight,
    legs:smooth(.093,.385,t),grip:edge?1-smooth(-.079,-.009,t):0};
}

// Le coussinet quitte l'appui avant la griffe médiane. Le tarse se
// déplie sur cette charnière. Les pieds restent pendants un battement.
export function toeRoll(t,side,turn){
  const lag=.007*side*Math.cos(turn);
  const pitch=1.04*smooth(-.083+lag,.012,t)+.46*smooth(.012,.091+lag,t);
  const trail=smooth(0,.098+lag,t);
  return {pitch,trail,curl:.8*smooth(.039+lag,.18+lag,t)};
}
