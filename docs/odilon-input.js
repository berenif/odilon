// Seuls les contrôles du navigateur et de la fenêtre sont interactifs.
// Ni position du pointeur ni coordonnées tactiles ne parviennent à Odilon.
export function shortcuts(panel,enabled,action){
  window.addEventListener('keydown',e=>{
    if(!enabled()||e.repeat||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||
      e.isComposing||e.target.matches?.('input, select, textarea'))return;
    const key=e.key.toLowerCase();
    if(key==='escape'&&!panel.open){action(key);return}
    if(!['g','p',' ','f','s','?','r'].includes(key))return;
    if(key===' '&&e.target.matches?.('a,button,summary'))return;
    e.preventDefault();
    if(panel.open){
      if(key==='g'||key==='?')panel.close();
      else if(key!==' ')action(key);
    }else action(key);
  });
}
