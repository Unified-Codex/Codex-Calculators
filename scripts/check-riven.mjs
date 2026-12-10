import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>fs.readFileSync(p,'utf8');
const field={hidden:true,value:'',addEventListener(){}};
const ctx=vm.createContext({window:{},document:{getElementById:()=>field},$:()=>field,TextEncoder,TextDecoder,btoa,atob,URL,render(){},rivenLang:()=> 'en',rivenLabel:s=>s,rivenUi:s=>s});
const run=s=>vm.runInContext(s,ctx);for(const p of ['data/riven-stats-and-weapons.js','tools/riven/stats.js','tools/riven/grades.js','i18n/equipment.js','tools/riven.js','tools/riven/saved.js'])run(read(p));
run(read('tools/riven/options.js').split('const tipEl')[0]);run(read('tools/riven/codes.js').split("$('importRivenUrlBtn')")[0]);

const counts=run(`(()=>{
  const old=setupSnapshot();delete old.rank;
  if(validateSnapshot(old)?.rank!==8)throw Error('Legacy rank');
  // Update 45 increases the shared IPS bases by 50%. Tau itself cannot roll.
  for(const name of ['Impact Damage','Slash Damage','Puncture Damage']){
    const row=S[STAT_INDEX.get(name)],pierce=name==='Puncture Damage';
    if(row[1]!== (pierce?215.9946:215.946)||row[4]!==162||row[5]!== (pierce?215.9946:215.46))throw Error(name);
  }
  if(STAT_INDEX.has('Tau Damage'))throw Error('Invalid Tau trait');
  for(const [name,kind] of [['Rauta Prime',1],['Vitrica Prime',4]]){
    const w=getMatchedWeapon(name);
    if(w?.[1]!==kind||w[2]!==1.2)throw Error(name);
  }
  if(getMatchedWeapon('Stena-Zix'))throw Error('Invalid companion Riven');
  let entries=0,codes=0;
  for(const w of W.keys())for(const c of C.keys())for(const rank of [0,8]){
    Object.assign(st,{w,c,rank,sel:[],bow:false});fix();
    for(const v of S.keys())for(const k of [0,C[c].p]){
      if(k===C[c].p&&!C[c].n||!isSelectableStat(v,w,k,C[c],[],null))continue;
      const entry=buildResultEntry(v,k,C[c]);
      for(const factor of entry.doubleRange?[1,2]:[1]){
        const bounds=gradeBoundaries(entry,factor);
        if(bounds[0]!==fmt(entry.lo*factor,entry.u)||bounds.at(-1)!==fmt(entry.hi*factor,entry.u))throw Error('Grade caps');
        const values=bounds.map(label=>Number(label.replace(/[^0-9.-]/g,''))*Math.sign(entry.e));
        if(values.some((n,i)=>!Number.isFinite(n)||i&&n<values[i-1]))throw Error('Reversed grades '+bounds);
        entries++;
      }
    }
  }
  for(const [name,w,,bow] of WP)for(const c of C.keys())for(const rank of [0,8]){
    Object.assign(st,{w,c,rank,bow:!!bow,sel:[]});$('wn').value=name;fix();
    const x=setupSnapshot(),code=encodeRivenCode(x),y=decodeRivenCode(code);
    if(!code.startsWith(rank?'RV1-':'RV2-')||y.rank!==rank||y.weaponName!==x.weaponName||y.w!==w||
      y.c!==c||JSON.stringify(y.sel)!==JSON.stringify(x.sel))throw Error('Code '+name);
    codes++;
  }
  st.rank=0;const saved=setupSnapshot();st.rank=8;
  if(!applySnapshot(saved)||st.rank!==0)throw Error('Saved rank');
  return {entries,codes};
})()`);
assert(counts.entries>1000&&counts.codes>1000);
console.log('Riven grade and code checks',counts);
