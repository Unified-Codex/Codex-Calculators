// Rotation models shared by the Dashboard and the two weekly calendar views.
// The alert Worker includes only the Honors calendar, without the Circuit catalog.
if(window.codexGenesisWeeks)window.codexCircuitRotation=(()=>{
// Source-checked October 2026 rotation; local date arithmetic avoids relying on a third-party API.
// Reference week: Monday 2026-10-26T00:00:00Z = Steel Path I, Normal 7.
const ANCHOR=Date.UTC(2026,9,26), WEEK=7*86400000;
const NORMAL=[
 ['Excalibur','Trinity','Ember'],['Loki','Mag','Rhino'],['Ash','Frost','Nyx'],
 ['Saryn','Vauban','Nova'],['Nekros','Valkyr','Oberon'],['Hydroid','Mirage','Limbo'],
 ['Mesa','Chroma','Atlas'],['Ivara','Inaros','Titania'],['Nidus','Octavia','Harrow'],
 ['Gara','Khora','Revenant'],['Garuda','Baruuk','Hildryn']
];
const STEEL=window.codexGenesisWeeks;
const CYCLE={normal:NORMAL.length,steel:STEEL.length}, BASE={normal:6,steel:8};
const weekIndex=(date=Date.now())=>Math.floor((date-ANCHOR)/WEEK);
const rot=(type,rel)=>((BASE[type]+rel)%CYCLE[type]+CYCLE[type])%CYCLE[type];
function getGroups(type){return type==='normal'?NORMAL:STEEL}

  const STORE='codex-circuit-wishlist-v1';
  window.codexCircuitNow=type=>{
    const saved=window.codexPreferences.readJSON(STORE,{})?.[type];
    return getGroups(type)[rot(type,weekIndex())].map(name=>({name,wanted:Array.isArray(saved)&&saved.includes(name)}));
  };
  return {ANCHOR,WEEK,CYCLE,weekIndex,rot,getGroups,STORE};
})();
window.codexHonorsRotation=(()=>{
const WEEK=7*24*60*60*1000;
// Verified against Warframe's weekly World State on Nov 2, 2026 (Shotgun Riven Mod).
// Monday at 00:00 UTC is the authoritative rotation boundary; never use local Mondays.
const REFERENCE=Date.UTC(2026,10,2,0,0,0);
const REWARDS=[
 {id:'umbra',name:'Umbra Forma Blueprint',price:150},
 {id:'kuva',name:'50,000 Kuva',price:55},
 {id:'kitgun',name:'Kitgun Riven Mod',price:75},
 {id:'forma',name:'3× Forma',price:75},
 {id:'zaw',name:'Zaw Riven Mod',price:75},
 {id:'endo',name:'30,000 Endo',price:150},
 {id:'rifle',name:'Rifle Riven Mod',price:75},
 {id:'shotgun',name:'Shotgun Riven Mod',price:75}
];
const stateAt=now=>{
 const delta=Math.floor((now-REFERENCE)/WEEK);
 return {number:((7+delta)%8+8)%8,start:REFERENCE+delta*WEEK, end:REFERENCE+(delta+1)*WEEK};
};
const PURCHASE_KEY='codex-teshin-weekly-purchase-v1';
function purchased(week){try{const data=JSON.parse(localStorage.getItem(PURCHASE_KEY)||'{}');return data.start===week&&data.bought===true;}catch{return false}}
window.codexHonorsNow=()=>{
  const week=stateAt(Date.now());
  return {...REWARDS[week.number],end:week.end,bought:purchased(week.start)};
};

  return {WEEK,REWARDS,stateAt,PURCHASE_KEY,purchased};
})();
