// Les intervalles proviennent de l'horloge réelle. Placer les colonnes sur
// la chronologie de la scène, au même instant que le contrôle des ailes.
export function frameTimes(runs){
  const sea='#bfdece',ochre='#e4c69a',muted='#a9b5b7',coral='#ff907c',white='#e8e6db',shade='#283b48';
  const svg=[
    '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1016" viewBox="0 0 1440 1016" role="img" aria-labelledby="name description">',
    '<title id="name">Odilon · Two minutes of rainy rush hour</title>',
    '<desc id="description">Four frame interval plots for desktop and emulated portrait browsers running Standard and Ultra. The shaded periods mark the five departures and five returns. Coral markers indicate raised wings skipped by the renderer.</desc>',
    '<rect width="1440" height="1016" fill="#12191f"/>',
    '<g font-family="Inter,DejaVu Sans,sans-serif" fill="'+white+'">'
  ];
  const pt=x=>Math.round(x*100)/100;
  const text=(x,y,s,size=16,color=white,align='start',other='')=>svg.push(
    '<text x="'+pt(x)+'" y="'+pt(y)+'" text-anchor="'+align+'" fill="'+color+'" font-size="'+size+'" '+other+'>'+s+'</text>');
  const line=(x,y,r,c='#39474d',w=1)=>svg.push('<path d="M'+x+' '+pt(y)+' H'+r+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>');
  const box=(x,y,w,h)=>svg.push('<rect x="'+pt(x)+'" y="'+y+'" width="'+pt(w)+'" height="'+h+'" fill="'+shade+'"/>');
  const dot=(x,y,r)=>svg.push('<circle cx="'+pt(x)+'" cy="'+y+'" r="'+r+'" fill="'+coral+'"/>');
  const swift=runs.every(row=>row.initial.renderer.includes('SwiftShader'));
  text(48,44,'ODILON    /    RUE LAFFITTE     +     19 OCTOBER 2026     +     19:18 PARIS',13,ochre,'start','letter-spacing="1.7"');
  text(48,103,'Two minutes in the rain',50,white,'start','font-family="Georgia,DejaVu Serif,serif"');
  text(48,141,'Frame intervals in ms'+(swift?' on SwiftShader software graphics':'')+'. Lower marks mean smoother motion.',18,muted);
  box(931,62,21,21);
  text(965,79,'Departure or return',15);
  dot(942,106,4);
  text(965,111,'Missed high-wing pose',15);
  line(1237,68,1256,sea,3);text(1267,73,'Standard',15);
  line(1237,100,1256,ochre,3);text(1267,105,'Ultra',15);
  const left=245,right=1392,x=t=>Math.min(right,left+(right-left)*t/120000);
  const maximum=Math.max(...runs.map(r=>r.summary.frame.max));
  const scale=Math.max(500,Math.ceil(maximum/500)*500);
  for(const [i,row] of runs.entries()){
    const s=row.summary,standard=row.initial.quality.mode==='standard',color=standard?sea:ochre;
    const top=220+160*i+(i>1?52:0),low=top+113;
    if(i%2===0){
      line(48,top-54,1392);
      text(48,top-20,i===0?'1,600 × 900    /    1× desktop':'390 × 844    /    2× portrait emulation',21);
    }
    const y=v=>low-113*Math.log1p(v/55)/Math.log1p(scale/55);
    for(let turn=0;turn<5;turn++)for(const begin of [4,12]){
      const at=(turn*24+begin)*1000;
      box(x(at),top,x(at+2800)-x(at),113);
    }
    for(const mark of [0,100,250,...(scale>1000?[1000]:[]),scale]){
      const level=y(mark);
      line(left,level,right,mark===250?'#47555a':'#334149');
      text(left-12,level+4,mark,13,muted,'end');
    }
    text(48,top+22,standard?'Standard':'Ultra',25,color);
    text(48,top+52,s.fps.toFixed(1)+' fps',17);
    text(48,top+77,Math.round(s.frame.p95)+' ms p95',15,muted);
    text(48,top+100,s.missed+'/'+s.highStrokes+' missed',15,muted);
    // Garder le plus grand intervalle de chaque colonne, même très isolé.
    const bins=new Map();
    for(const q of row.samples){
      const col=Math.round(x(q.t));
      bins.set(col,Math.max(bins.get(col)??0,q.wall));
    }
    const path=Array.from(bins,([col,ms])=>'M'+col+' '+low+' V'+pt(y(ms))).join('');
    svg.push('<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="1.4"/>');
    for(const t of row.missedAt)dot(x(t),top+6,2.8);
    for(const t of [0,24,48,72,96,120])text(x(1000*t),low+21,t+' s',13,muted,t===0?'start':t===120?'end':'middle');
  }
  line(48,918,1392);
  text(48,952,'Each column keeps the longest frame interval in about 105 ms. The vertical scale expands short intervals. The shaded windows cover 2.8 s.',15,muted);
  text(48,979,'High-wing poses are checked against the same animated wing cycle sampled at 100 Hz. The tests ran separately in Chromium.',15,muted);
  svg.push('</g></svg>');
  return svg.join('\n');
}
