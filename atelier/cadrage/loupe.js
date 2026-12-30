import survey from '../../blender/cadrage/prise.json' with {type:'json'};
import {objectif} from './optique.js';

// Échantillonner directement le cliché et le rendu, même si le repère
// tombe en dehors du recadrage du téléphone. Aucun mouvement de caméra.
export function loupe({model,reference,outline}){
  const site=document.querySelector('#site'),canvas=document.querySelector('#detail');
  const g=canvas.getContext('2d',{alpha:false});
  const buttons=document.querySelectorAll('[data-detail]');
  const project=objectif(survey);
  const number=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
  const points=[];
  for(const [key,name] of [['landmarks','Calage · Églises et butte'],['street','Calage · Rue Laffitte'],['holdouts','Contrôle indépendant · Toits']]){
    const group=document.createElement('optgroup');
    group.label=name;
    for(const [label,u,v,z,x,y] of survey[key]){
      if(y===null)continue; // Les verticales sans point mesuré en hauteur restent hors de la loupe.
      group.append(new Option(label,points.length));
      points.push({label,x,y,xy:project([u,v,z]).photo,control:key==='holdouts'});
    }
    site.append(group);
  }
  const {width:w,height:h}=canvas;
  const [pw,ph]=survey.image;
  let mode='trace',frame;
  const draw=()=>{
    const {label,x,y,xy:[a,b],control}=points[site.value];
    const k=w/(control?550:880);
    const ox=Math.min(pw-w/k,Math.max(0,x-w*.5/k));
    const oy=Math.min(ph-h/k,Math.max(0,y-h*.33/k));
    g.setTransform(k,0,0,k,-ox*k,-oy*k);
    g.imageSmoothingQuality='high';
    const width=ph*model.naturalWidth/model.naturalHeight;
    if(mode==='model')g.drawImage(model,(pw-width)/2,0,width,ph);
    else g.drawImage(reference,0,0);
    if(mode==='trace'){
      g.drawImage(outline,(pw-width)/2,0,width,ph);
      g.setTransform(1,0,0,1,0,0);
      const mark=color=>{
        g.lineWidth=7;
        g.strokeStyle='#131c20e0';g.stroke();
        g.lineWidth=3;
        g.strokeStyle=color;g.stroke();
      };
      g.beginPath();
      g.arc((x-ox)*k,(y-oy)*k,21,0,Math.PI*2);
      mark('white');
      const u=(a-ox)*k,v=(b-oy)*k;
      g.beginPath();
      g.moveTo(u-12,v);g.lineTo(u+12,v);
      g.moveTo(u,v-12);g.lineTo(u,v+12);
      mark('#ffe145');
    }
    for(const el of buttons)el.setAttribute('aria-pressed',String(el.dataset.detail===mode));
    canvas.setAttribute('aria-label',label+' · '+document.querySelector('[data-detail][aria-pressed=true]').textContent);
    document.querySelector('#symbols').hidden=mode!=='trace';
    const delta=number.format(Math.hypot(a-x,b-y)*frame.seam/ph);
    document.querySelector('#error').textContent=(control?'Contrôle indépendant':'Calage')+
      ' · Écart de '+delta+' px au format '+frame.w+' × '+frame.h;
  };
  site.onchange=draw;
  for(const btn of buttons)btn.onclick=()=>{mode=btn.dataset.detail;draw()};
  return f=>{frame=f;draw()};
}
