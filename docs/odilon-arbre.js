import {age} from './odilon-generations.js';
import {vestiaire} from './odilon-vestiaire.js';

const couleur=n=>'#'+n.toString(16).padStart(6,'0');
const node=(tag,text='')=>{
  const el=document.createElement(tag);el.textContent=text;return el;
};

// Petite gravure commune au répertoire, à la penderie et aux souvenirs.
export function portrait(p,coat=p.coat,code=0,years=p.initial??30){
  const c=node('canvas');c.width=180;c.height=210;c.setAttribute('aria-hidden','true');
  const g=c.getContext('2d'),accent=couleur(p.accent),ink='#303b39';
  const cut=Math.floor(code/4);
  const skin=['#e6b894','#b97950','#edbf97','#935c41','#cd906b'][p.person%5];
  const hair=years>=65?'#afa99c':['#583c30','#312e2d','#996347','#423b32'][p.person%4];
  function oval(fill,x,y,w,h){
    g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
  }
  function path(fill,...xy){
    g.beginPath();
    for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);
    g.closePath();g.fillStyle=fill;g.fill();
  }
  oval('#ebe3d0',90,110,86,96);
  oval('#cec4af',90,190,43,5);
  if(years<16){const k=Math.min(1,.58+years*.026);g.translate(90*(1-k),190*(1-k));g.scale(k,k)}
  const w=30+(p.person%8)+(cut>=7?5:0),hem=[128,140,132,147,127,144,128,165,148,135,159,153][cut];
  for(const s of [-1,1]){
    path(ink,90+s*2,121,90+s*25,121,90+s*22,188,90+s*8,188);
    oval('#322e28',93+s*16,188,12,4);
    oval(skin,90+s*(w+3),137,6,9);
  }
  const tone=couleur(coat);
  path(tone,90-w,80,90-10,70,100,70,90+w,80,95+w,133,85+w,135,84+w,107,
    90+w,hem,90-w,hem,96-w,107,95-w,135,85-w,133);
  path('#0002',90,78,90+w,80,84+w,107,90+w,hem,90,hem);
  if(cut===6)for(let y=87;y<124;y+=10){g.fillStyle='#fffc';g.fillRect(64,y,52,4)}
  if(cut===1||cut===5){g.fillStyle=accent;g.fillRect(99,93,15,16)}
  if(cut===3||cut===7)path('#fff8',68,75,90,104,111,75,90,83);
  if(cut===0||cut===9){g.fillStyle=accent;g.fillRect(90-w,hem-6,w*2,6)}
  if(cut===9)for(let y=88;y<130;y+=12){g.fillStyle='#0003';g.fillRect(90-w,y,w*2,2)}
  if(cut>=10)oval(tone,90,53,32,36);
  if(cut===2||cut===4||cut===8)path(accent,69,76,80,90,91,78,100,90,110,76);
  if(cut!==6)for(let y=96;y<hem-6;y+=12)oval('#ebd8a8',91,y,1.8,1.8);
  oval(skin,90,57,20,23);oval(hair,89,41,22,14);
  oval(hair,73,53,6,13);oval(hair,107,52,5,11);
  oval(ink,85,58,1.7,2);oval(ink,102,57,1.7,2);
  path('#8b493b',90,69,99,68,95,71);
  if(p.signature==='bun')oval(hair,77,29,12,12);
  if(p.signature==='hat'||p.signature==='cap'){
    oval(accent,90,38,23,14);oval(accent,p.signature==='hat'?90:102,46,p.signature==='hat'?34:22,4);
  }
  if(p.signature==='scarf'){
    path(accent,67,71,92,76,111,70,109,84,86,87,68,82);
    path(accent,81,77,95,82,82,119,68,113);
  }
  if(p.signature==='pack'){
    for(const s of [-1,1])path(accent,90+s*21,76,90+s*27,78,90+s*22,125,90+s*17,122);
    oval(accent,90-w,108,10,26);
  }
  if(p.signature==='satchel'){
    path('#644332',70,77,75,75,125,133,119,134);
    g.fillStyle=accent;g.fillRect(98,120,40,31);g.fillStyle='#0003';g.fillRect(98,121,40,14);
    g.fillStyle='#e2ba6e';g.fillRect(115,132,6,6);
  }
  return c;
}

export function arbre(root,registry,p,day,{go,known=()=>true,label=q=>q.name,look}={}){
  const {members}=registry;
  const rows=[];
  const related=ids=>[...new Set(ids)].map(id=>members.get(id)).filter(q=>q&&q.arrival<=day&&known(q));
  const parents=related(p.parents);
  function add(tag,group){
    if(group.length)rows.push({tag,group});
  }
  add('Grands-parents',related(parents.flatMap(q=>q.parents)));
  add('Parents',parents);
  const partner=day>=p.union?related([p.partner]):[];
  const siblings=related(p.siblings);
  add(partner.length?'Couple':siblings.length?'Fratrie':'Portrait',[p,...partner,...siblings]);
  const children=related(p.children);
  add('Enfants',children);
  add('Petits-enfants',related(children.flatMap(q=>q.children)));
  if(rows.length===1&&!partner.length&&!siblings.length)return;
  const tree=node('section');tree.className='genealogie';
  tree.append(node('h3','Famille de '+label(p)));
  for(const {tag,group} of rows){
    const row=node('div');row.className='branche';
    row.append(node('strong',tag));
    const cards=node('div');
    for(const q of group){
      const years=age(q,day);
      const card=node(go&&q!==p?'button':'div');
      card.className='parent';
      if(q===p)card.classList.add('sujet');
      const tenue=look?.(q);
      card.append(portrait(q,tenue?.coat,tenue?.code,years),node('b',label(q)));
      if(go)card.append(node('small',day>=q.departure?'A quitté la rue':years===0?'Moins d’un an':years+' ans'));
      if(go&&q!==p)card.onclick=()=>go(q);
      cards.append(card);
    }
    row.append(cards);tree.append(row);
  }
  root.append(tree);
}

export function planche(root,p,day){
  const panel=node('details');panel.className='penderie';
  panel.append(node('summary','Garde-robe · 48 tenues'));
  const outfits=vestiaire(p),grid=node('div');
  for(let i=0;i<outfits.length;i+=4){
    const tile=node('div'),choices=node('div');
    const icon=portrait(p,p.coat,i,age(p,day));
    tile.append(icon,node('b',outfits[i].label),choices);
    for(const o of outfits.slice(i,i+4)){
      const swatch=node('button');
      swatch.setAttribute('aria-label',o.label+' · nuance '+(o.code%4+1));
      swatch.setAttribute('aria-pressed',String(o.code===i));
      swatch.style.backgroundColor=couleur(o.coat);
      swatch.onclick=()=>{
        for(const e of choices.children)e.setAttribute('aria-pressed',String(e===swatch));
        tile.firstChild.replaceWith(portrait(p,o.coat,o.code,age(p,day)));
      };
      choices.append(swatch);
    }
    grid.append(tile);
  }
  panel.append(grid);root.append(panel);
}
