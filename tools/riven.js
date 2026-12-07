
function codexEquipmentName(name,lang=rivenLang()){
  const labels=CODEX_EQUIPMENT_NAMES[lang];
  return labels&&Object.hasOwn(labels,name)?labels[name]:name;
}
const weaponNameKey=name=>String(name||'').trim().normalize('NFC').toLowerCase();
const weaponSearchKey=name=>weaponNameKey(name).normalize('NFD').replace(/\p{M}/gu,'');
const WM=new Map(WP.map(weapon=>[weaponNameKey(weapon[0]),weapon]));
const LEGACY_WEAPON_CATEGORIES=new Map([['Coda Bubonico',0]]);
const weaponSlotLabels={"pt":["Primária","Secundária"],"ru":["Основное","Вторичное"]};
function weaponDisplayName(name,lang=rivenLang()){
  const parts=name.match(/^(.*) \((primary|secondary|Zaw strike)\)$/);
  if(!parts)return codexEquipmentName(name,lang);
  const [,base,kind]=parts;
  const slot=kind==='Zaw strike'?kind:(weaponSlotLabels[lang]?.[kind==='primary'?0:1]
    ||rivenUi(kind==='primary'?'Primary':'Secondary'));
  return codexEquipmentName(base,lang)+' ('+slot+')';
}
function weaponInputName(name){
  return Object.hasOwn(weaponSlotLabels,rivenLang())?weaponDisplayName(name):name;
}
const weaponAliases=new Map();
for(const weapon of WP){
  for(const lang of Object.keys(weaponSlotLabels)){
    const key=weaponNameKey(weaponDisplayName(weapon[0],lang));
    if(!weaponAliases.has(key))weaponAliases.set(key,weapon);
    else if(weaponAliases.get(key)!==weapon)weaponAliases.set(key,null);
  }
}
