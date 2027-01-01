import {clamp} from './odilon-stage.js';

// Une observation par image présentée. Les dessins en pause, les réveils
// d'onglet et les captures de l'atelier ne rentrent pas dans la mesure.
// La cadence volontaire de 15 Hz en mouvements réduits n'est pas une panne.
export class VisualQuality {
  constructor(mode){
    this.reset(mode);
  }
  reset(mode=this.mode){
    this.mode=mode==='standard'||mode==='performance'?mode:'ultra';
    this.detail=1;
    this.compact=false;
    this.slow=0;
    this.fast=0;
    this.birdFast=0;
    this.pressure=false;
    this.transfer=0;
    this.software=false;
  }
  observe(work,interval,reduced=false,bird=0){
    if(this.mode!=='standard'||!(interval>0))return;
    // Les copies WebGL et la composition peuvent finir après draw().
    // Tolérer une dalle à 30 Hz et un retard isolé du navigateur.
    const dt=Math.min(interval*.001,.25);
    const late=work>31||!reduced&&interval>39;
    const early=work<22&&(reduced||interval<35);
    const repeated=this.slow>0;
    this.slow=clamp(this.slow+dt*(late?1:-.7));
    this.fast=clamp(this.fast+dt*(early?1:-3),0,3);
    if(late&&repeated&&this.slow>=.15){
      this.pressure=true;
      this.fast=0;
    }
    // Une fenêtre vide ne suffit pas pour conclure que les copies WebGL
    // ont retrouvé leur vitesse. Attendre des images de l'oiseau lui-même.
    if(this.software&&bird>0)this.birdFast=clamp(this.birdFast+dt*(early?1:-3),0,1.5);
    if(this.fast>=1.5){
      this.pressure=false;
      if(!this.software||this.birdFast>=1.5){
        this.compact=false;
        this.software=false;
        this.transfer=this.birdFast=0;
      }
    }
    // D'abord fondre les petits détails lointains. Si la charge persiste,
    // économiser les surfaces des plumes, jamais les poses du squelette.
    // Certains navigateurs émulent WebGL sur le processeur. Mesurer
    // le coût réel de la copie des plumes, sans interroger le matériel.
    if(bird>0)this.transfer=clamp(this.transfer+(bird>65?1:-1),0,5);
    if(this.pressure){
      this.detail=clamp(this.detail-dt/.4);
      if(this.detail===0&&this.slow>=.78){
        this.compact=true;
        if(this.transfer>=3)this.software=true;
      }
    }else this.detail=clamp(this.detail+dt/1.8);
  }
}
