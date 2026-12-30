// Chaque tirage est adressé par son sujet et son usage. L'ordre des
// observations et le générateur de l'oiseau n'interviennent jamais.
export function cle(id,sel){
  let x=(id^Math.imul(sel,0x9e3779b1))>>>0;
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
export const tirage=(id,sel)=>cle(id,sel)/4294967296;
