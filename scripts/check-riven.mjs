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
  for(const rank of [-1,9,2.5,'4',null]){
    if(validateSnapshot({...old,rank}))throw Error('Accepted invalid rank '+rank);
  }
  for(const [rank,code] of [[8,'RV1-OCyCnlNvbWEgUHJpbWU1PQ'],[0,'RV2-eCyCnlNvbWEgUHJpbWUegg']]){
    const snap=decodeSharedRivenInput(code);
    if(snap.rank!==rank||snap.weaponName!=='Soma Prime'||encodeRivenCode(snap)!==code)throw Error('Legacy code '+code);
  }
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
  const ranks=Array.from({length:9},(_,rank)=>rank);
  for(const w of W.keys())for(const c of C.keys())for(const rank of ranks){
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
  for(const [name,w,,bow] of WP)for(const c of C.keys())for(const rank of ranks){
    Object.assign(st,{w,c,rank,bow:!!bow,sel:[]});$('wn').value=name;fix();
    const x=setupSnapshot(),code=encodeRivenCode(x),y=decodeRivenCode(code);
    const prefix=rank===8?'RV1-':rank===0?'RV2-':'RV3-';
    if(!code.startsWith(prefix)||y.rank!==rank||y.weaponName!==x.weaponName||y.w!==w||
      y.c!==c||JSON.stringify(y.sel)!==JSON.stringify(x.sel))throw Error('Code '+name);
    codes++;
  }
  for(const rank of ranks){
    const saved={...setupSnapshot(),rank};
    if(!applySnapshot(saved)||st.rank!==rank)throw Error('Saved rank '+rank);
  }
  return {entries,codes};
})()`);
assert(counts.entries>1000&&counts.codes>1000);
const code=run("encodeRivenCode({...setupSnapshot(),rank:4})");
assert.throws(()=>run('decodeRivenCode('+JSON.stringify(code.replace('RV3-','RV1-'))+')'),/newer calculator/);
for(const badRank of [0,8,9,255]){
  const bytes=Buffer.from(code.slice(4),'base64url');
  bytes[1]=badRank;
  bytes.writeUInt16BE(run('rivenCrc16('+JSON.stringify([...bytes.subarray(0,-2)])+')'),bytes.length-2);
  assert.throws(()=>run('decodeRivenCode('+JSON.stringify('RV3-'+bytes.toString('base64url'))+')'),/invalid or incompatible/);
}
// Received values stay independent of active selections and stale saved names.
ctx.message='bbedcb46-0088-4204-af43-a2a19ce3667e';
ctx.sender='Friend_1';
const initial=run('JSON.stringify(setupSnapshot())');
for(const payload of ['RV1-OCyCnlNvbWEgUHJpbWU1PQ','RV2-eCyCnlNvbWEgUHJpbWUegg',code]){
  ctx.payload=payload;
  ctx.received=run('receivedRiven(payload,sender,message)');
  assert.equal(ctx.received.sharedBy,ctx.sender);
  assert.equal(ctx.received.shareId,ctx.message);
  assert.equal(run("encodeRivenCode(decodeSharedSetupUrl('#setup='+payload))"),payload);
  const name=run('receivedRivenName(received,[])');
  ctx.previous=[{name:name.toUpperCase()},{name:name+' (2)'}];
  assert.equal(run('receivedRivenName(received,previous)'),name+' (3)');
  const named=run("receivedRiven(payload,sender,message,'Crit > Reload')");
  assert.equal(named.sharedBy,ctx.sender);
  ctx.named=named;
  assert.equal(run('receivedRivenName(named,[])'),'Crit > Reload');
  assert.equal(run("receivedRivenName(named,[{name:'CRIT > reload'}])"),'Crit > Reload (2)');
  ctx.title='a'.repeat(75)+'🌙abc';
  assert.equal(run("receivedRivenName(receivedRiven(payload,sender,message,title),[{name:title}])"),'a'.repeat(75)+' (2)');
  for(const bad of [null,'',' name','a'.repeat(81),'a\nb','b\u202eabc','<script>']){
    ctx.title=bad;
    assert.throws(()=>run('receivedRiven(payload,sender,message,title)'),/Invalid Riven title/);
  }
  run('received.sel.forEach((v,k)=>buildResultEntry(v,k,C[received.c],received))');
  assert.equal(run('JSON.stringify(setupSnapshot())'),initial);
  assert.throws(()=>run("receivedRiven(payload+'~Name',sender,message)"));
  assert.throws(()=>run("receivedRiven(payload,'<b>',message)"));
  assert.throws(()=>run("receivedRiven(payload,sender,'not-an-id')"));
}
console.log('Riven grade and code checks',counts);
