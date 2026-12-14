// Resolve the palette before styles load so browser defaults cannot flash over a saved choice.
const PAL=[['','Tenno Void','#b39cff'],['gold','Orokin Gold','#e6b94a'],['red','Stalker Red','#e0364a'],['corpus','Corpus Blue','#3fb4ff'],['grineer','Grineer Rust','#d4812e'],['infested','Infested','#8fd14f'],['sentient','Sentient','#7fd6ff'],['lotus','Lotus Light','#6b4fd8'],['wally','Wallys Domain','#888e98']];
function applyPalette(k){
  const root=document.documentElement;
  root.dataset.theme=k==='lotus'?'light':'dark';
  if(k)root.dataset.pal=k;else delete root.dataset.pal;
  window.codexChromePalette?.(k);
}
{
  let saved=null;
  try{
    const id=localStorage.getItem('rc-pal');
    // Legacy installations wrote an empty ID automatically. A manual empty ID is Tenno Void.
    if(PAL.some(([k])=>k===id)&&(id!==''||localStorage.getItem('rc-pal-manual')==='1'))saved=id;
  }catch{}
  applyPalette(saved??(window.matchMedia('(prefers-color-scheme: dark)').matches?'wally':'lotus'));
}
