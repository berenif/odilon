// Les coupes, les parements et la palette sont communs au dessin de la
// rue et aux planches du carnet. Les indices restent stables à l'export.
export const coupes=[
  // Nom, saison, longueur sous la hanche, aisance aux épaules, détail
  ['Blouson de toile','mid',.045,0,'bord'],
  ['Veste de travail','mid',.13,.008,'poche'],
  ['Vareuse du dimanche','mid',.09,.016,'col'],
  ['Veste de cérémonie','mid',.16,-.004,'revers'],
  ['Chemise en lin','summer',.036,-.012,'col'],
  ['Tunique légère','summer',.15,-.008,'poche'],
  ['Marinière','summer',.044,-.009,'rayures'],
  ['Pardessus','winter',.34,.021,'revers'],
  ['Caban','winter',.19,.027,'col'],
  ['Doudoune','winter',.10,.038,'bord'],
  ['Imperméable','mid',.29,.018,'capuche'],
  ['Parka doublée','winter',.24,.033,'capuche']
];
export function vestiaire(p){
  return coupes.flatMap(([label,outfit,hem,ease,detail],cut)=>
    p.wardrobe.map((coat,tone)=>({code:cut*4+tone,label,coat,accent:p.accent,outfit,hem,ease,detail})));
}
export function choisirTenue(p,day,flow,usage){
  const n=day+p.person,weekend=[0,6].includes((day+4)%7);
  const feel=flow.temperature-3*flow.rain-Math.max(0,(flow.gust??0)-5)*.4;
  const wet=flow.rain>.18||flow.snow>.1;
  const cut=wet?(feel<9?11:10):feel<9?7+n%3:feel>21?4+n%3:
    usage==='fete'?3:usage==='travail'?1:weekend?2:0;
  // Rotation sans répétition sur deux jours successifs. Le vert de la
  // restauratrice reste reconnaissable en hiver.
  const tone=p.i===132&&feel<9?0:n%4;
  const [label,outfit,hem,ease,detail]=coupes[cut];
  return {code:cut*4+tone,label,coat:p.wardrobe[tone],outfit,hem,ease,detail};
}
