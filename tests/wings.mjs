// Étude des ailes et de la queue avec le modèle, les mouvements et la lumière du balcon.
import {renderStudy} from './pose-study.mjs';
const shots={launch:[11,15,18,21,24,27,30,32,34],flight:[16,19,21,23,26,28,30,33,45],
   land:[50,56,60,62,65,69,75,82,89],fold:[69,72,75,78,81,83,85,87,91]};
await renderStudy('wings',shots,({alternate})=>{
   const {Odilon,createWorld,frameOf,randomSource,stamp,bird,camera,renderer,scene,ctx,c}=window.study;
   window.take=name=>{
     const land=name==='land'||name==='fold',start=name==='launch';
     const secondView=alternate||name==='fold';
     const w=createWorld(stamp),f=frameOf(1600,900);
     w.mode=land?'absent':'balcon';
     w.bird={site:'pierre',x:0,z:0,face:1};
     const life=new Odilon(w,f,{now:()=>stamp,observe:false,random:randomSource(71129)});
     life.weather.wind=.12;
     life.startTrip(land?'retour':'depart',{launch:'climb',approach:'glide',sign:1,site:'pierre',drift:.12});
     const trip=life.trip;
     const origin=trip.start+(land?trip.touchdown-1.04:trip.release+(start?-.31:.085));
     window.draw=(i,clip)=>{
       life.t=origin+i/60;
       const {a}=life.sample(bird);
       const center=bird.body();
       const view=secondView?(start?-.18:land?-.56:Math.PI/2):(start?-.94:land?1.12:-1.22);
       const angle=view-a.turn;
       const elev=secondView?(land?.27:.025):(start?.34:land?.13:1.05);
       camera.position.set(Math.sin(angle)*Math.cos(elev),Math.sin(elev),Math.cos(angle)*Math.cos(elev))
         .multiplyScalar(1450).add(center);
       camera.lookAt(center);
       renderer.render(scene,camera);
       ctx.fillRect(0,0,c.width,c.height);
       ctx.drawImage(renderer.domElement,0,0,c.width,c.height);
       return {image:clip?c.toDataURL('image/webp',.94):c.toDataURL(),contact:a.contact,launch:a.launch,
         turn:a.turn,fan:a.fan,tail:a.tail,beat:a.beat,flex:a.flex,bank:a.bank,motion:a.wingMotion};
     };
   };
});
