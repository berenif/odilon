// Comparer les volumes à échelle constante. Pendant la marche la caméra
// suit la trajectoire sur le rebord, jamais la tête ni la poitrine.
import {renderStudy} from './pose-study.mjs';
const shots={stand:[0,5,10,15,23,36,50,73,93],walk:[6,14,20,24,28,32,38,44,50],
  preen:[7,15,22,28,35,40,46,57,78],watch:[0,12,24,36,48,60,72,84,95]};
await renderStudy('body',shots,({alternate})=>{
  const {Odilon,createWorld,frameOf,randomSource,stamp,bird,camera,renderer,scene,ctx,c}=window.study;
  window.take=name=>{
    const walk=name==='walk',preen=name==='preen',watch=name==='watch';
    const w=createWorld(stamp),f=frameOf(1600,900);
    w.mode='balcon';
    w.bird={site:'pierre',x:walk?-.32:0,z:0,face:1};
    const life=new Odilon(w,f,{now:()=>stamp,observe:false,random:randomSource(71129)});
    life.check=life.delay=life.streetAt=Infinity;
    if(walk){
      life.task={kind:'pas',alt:2};
      life.sequence=[{go:{x:.27,z:0},pose:{},face:1}];
      life.advance();
    }else{
      life.begin({kind:preen?'toilette':'guet',alt:0,at:stamp});
      const skip=preen?104:watch?Math.round((life.current.time-.4)*60):0;
      for(let j=0;j<skip;j++)life.update(1/60);
    }
    const width=watch?409:562;
    camera.left=-width/2;camera.right=width/2;camera.top=width*520/1280;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    let last=0;
    window.draw=(i,clip)=>{
      for(;last<i;last++)life.update(1/60);
      const {a}=life.sample(bird);
      const view=alternate?(preen?-.83:.86):watch?.83:preen?.21:walk?.03:.08;
      const angle=view-a.turn;
      const center=bird.body().set(watch?24:-23,watch?183:145,0);
      camera.position.set(Math.sin(angle),alternate?.29:.077,Math.cos(angle)).multiplyScalar(1450).add(center);
      camera.lookAt(center);
      renderer.render(scene,camera);
      ctx.fillRect(0,0,c.width,c.height);
      const shadow=(x,y,r,h,alpha)=>{
        ctx.save();ctx.translate(x,y);ctx.scale(r,h);
        const grad=ctx.createRadialGradient(0,0,0,0,0,1);
        grad.addColorStop(0,'rgba(39,34,32,'+alpha+')');grad.addColorStop(1,'rgba(39,34,32,0)');
        ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
      };
      for(const foot of bird.toeEnds()){
        const center=foot[0].clone().lerp(foot[2],.54),lift=Math.max(0,center.y);
        center.y=0;center.project(camera);
        const x=320*(1+center.x),y=260*(1-center.y);
        shadow(x,y,100,10,.21);
        shadow(x,y,52,4,.65/(1+lift*.28));
      }
      ctx.drawImage(renderer.domElement,0,0,c.width,c.height);
      return {image:clip?c.toDataURL('image/webp',.94):c.toDataURL(),time:life.t,lean:a.lean,
        weight:a.weight,stride:a.stride,head:bird.head(),chest:bird.body(),preen:a.preen,
        grip:a.comb,draw:a.draw,breath:a.breath,look:a.look,patch:a.patch};
    };
  };
});
