// Les anciennes clés d’Odilon avaient un préfixe suivi d’une barre oblique.
// En cas d’ambiguïté, ne pas choisir un carnet selon l’ordre du navigateur.
// Seule la valeur demandée est lue. La prochaine sauvegarde utilise la clé courte.
export function previousEntry(db,key){
  let match=null;
  for(let i=0;i<db.length;i++){
    const name=db.key(i);
    if(!name?.endsWith('/'+key)||name.split('/').length!==2||name.startsWith('/'))continue;
    if(match)return null;
    match=name;
  }
  return match?db.getItem(match):null;
}
