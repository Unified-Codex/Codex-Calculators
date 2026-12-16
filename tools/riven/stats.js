const st={w:0,c:3,rank:8,sel:[],bow:false};
// The underlying Riven modifier scales with (rank + 1), before display rounding.
const rivenRankScale=(state=st)=> (state.rank+1)/9;

const STAT_INDEX=new Map(S.map((stat,i)=>[stat[0],i]));
const avail=(i,w)=>Number.isInteger(i)&&i>=0&&i<S.length&&Number.isInteger(w)&&w>=0&&w<W.length&&S[i][w+1]!==null;
function fix(){
  const cfg=C[st.c]||C[3],need=cfg.p+cfg.n,out=[];
  for(let k=0;k<need;k++){
    let v=st.sel[k];
    if(v===-1||(v===undefined&&st.cleared)){out.push(-1);continue}
    if(!isSelectableStat(v,st.w,k,cfg,out)){
      v=null;
      const pref=k<cfg.p?['Damage / Melee Damage','Critical Chance','Critical Damage','Multishot','Status Chance','Fire Rate / Attack Speed']:['Weapon Recoil','Zoom','Status Duration','Ammo Maximum','Reload Speed'];
      for(const n of pref){const i=STAT_INDEX.get(n);if(isSelectableStat(i,st.w,k,cfg,out)){v=i;break}}
      if(v===null)for(let i=0;i<S.length;i++)if(isSelectableStat(i,st.w,k,cfg,out)){v=i;break}
    }
    out.push(v===null?-1:v);
  }
  st.sel=out;
}
function fmt(x,u,neg){
  if(u==='x')return '\u00d7'+(1+x).toFixed(2);
  if(u==='%')return x.toFixed(1)+'%';
  if(u==='s'||u==='m')return x.toFixed(2)+u;
  return x.toFixed(1);
}
const CALCULATOR_SITE_URL=typeof location==='object'&&/^https?:/.test(location.href)?
  new URL('./',location.href).href:'https://unified-tools.com/';
const isBowFireRateStat=(statName,state=st)=>state.bow&&statName.startsWith('Fire Rate');
const isHeavyCritSelection=(slotIndex,statName,state=st)=>state.w===4&&slotIndex>=0&&slotIndex<C[state.c].p&&statName==='Critical Chance';
function getMatchedWeapon(name){
  const key=weaponNameKey(name);
  return WM.get(key)||weaponAliases.get(key)||null;
}
function setWeaponLookupSummary(name){
  const found=getMatchedWeapon(name);
  $('wc').textContent=found?weaponDisplayName(found[0])+' · '+rivenLabel(W[found[1]])+(found[3]?' · '+rivenLabel('Doubled for Bows'):''):'';
  return found;
}
// Conservative, individually verified IPS restrictions. Never infer a blanket
// exclusion from a weapon variant's damage values: Rivens may inherit the base
// weapon's eligibility, and the 25% guideline has documented exceptions.
const VERIFIED_IPS_EXCLUSIONS={
  'verglas':['Impact Damage','Puncture Damage','Slash Damage'],
  'verglas prime':['Impact Damage','Puncture Damage','Slash Damage']
};
const IPS_RESTRICTION_NOTE={
  "ko": "확인된 제한 사항입니다. 베르글라스에는 충격, 관통, 베기 특성이 붙지 않습니다. 다른 무기에는 일반적인 물리 피해 25% 규칙의 예외가 있을 수 있으므로, 확인되지 않은 특성은 계산기에서 자동으로 제외하지 않습니다.",
  "tr": "Kısıtlama doğrulandı. Verglas’ta Darbe, Delme veya Kesme çıkamaz. Diğer silahlarda olağan %25 fiziksel hasar kuralının istisnaları olabilir. Hesaplayıcı, kısıtlaması doğrulanmamış özellikleri otomatik olarak hariç tutmaz.",
  "uk": "Підтверджене обмеження для Verglas — не можуть випасти удар, пробиття чи розріз. Для іншої зброї можливі винятки зі звичайного правила 25% фізичної шкоди. Калькулятор не виключає непідтверджені риси автоматично.",
  "th": "ยืนยันแล้วว่า Verglas สุ่มความเสียหายกระแทก เจาะเกราะ หรือฟันไม่ได้ อาวุธอื่นอาจมีข้อยกเว้นจากกฎความเสียหายกายภาพ 25% ตามปกติ เครื่องคำนวณนี้จะไม่ตัดค่าสถานะที่ยังไม่ยืนยันออกโดยอัตโนมัติ",
  "zh-Hant": "已確認 Verglas 無法取得衝擊、穿刺或切割特性。其他武器可能不適用一般的 25% 物理傷害規則，尚未確認的特性不會自動排除。",

  en:'Verified restriction: Verglas cannot roll Impact, Puncture, or Slash. Other weapons may have exceptions to the usual 25% physical-damage rule; this calculator does not automatically exclude unverified stats.',
  es:'Restricción verificada: Verglas no puede obtener Impacto, Perforación ni Corte. Otras armas pueden tener excepciones a la regla habitual del 25 % de daño físico; no se excluyen estadísticas sin verificar.',
  pt:'Restrição verificada: Verglas não pode obter Impacto, Perfuração nem Corte. Outras armas podem ter exceções à regra usual de 25% de dano físico; atributos não verificados não são excluídos.',
  fr:'Restriction vérifiée : le Verglas ne peut pas obtenir Impact, Perforation ou Tranchant. D’autres armes peuvent faire exception à la règle habituelle des 25 % de dégâts physiques ; les statistiques non vérifiées ne sont pas exclues.',
  de:'Bestätigte Einschränkung: Verglas kann weder Einschlag, Durchschlag noch Schnitt würfeln. Bei anderen Waffen gibt es Ausnahmen von der üblichen 25-%-Regel für physischen Schaden; unbestätigte Werte werden nicht ausgeschlossen.',
  it:'Limitazione verificata: Verglas non può ottenere Impatto, Perforazione o Taglio. Altre armi possono fare eccezione alla consueta regola del 25% dei danni fisici; le statistiche non verificate non vengono escluse.',
  pl:'Potwierdzone ograniczenie: Verglas nie może wylosować Obrażeń Obuchowych, Przebijających ani Tnących. Inne bronie mogą stanowić wyjątek od reguły 25% obrażeń fizycznych; niezweryfikowane statystyki nie są wykluczane.',
  ru:'Подтверждено: на Verglas не выпадают Удар, Пронзание и Разрез. Для другого оружия возможны исключения из обычного правила 25% физического урона; неподтверждённые характеристики не исключаются.',
  zh:'已确认：Verglas 无法洗出冲击、穿刺或切割属性。其他武器可能不遵循通常的 25% 物理伤害规则；未核实的属性不会被自动排除。',
  ja:'確認済み：Verglasでは衝撃・貫通・切断のRiven属性は出現しません。他の武器には通常の物理ダメージ25％ルールの例外があるため、未確認の属性は除外しません。',
  ar:'قيد مؤكد: لا يمكن لـ Verglas الحصول على ضرر الصدم أو الثقب أو القطع. قد توجد استثناءات لقاعدة الضرر الجسدي المعتادة البالغة 25٪ في أسلحة أخرى، لذا لا تُستبعد الإحصاءات غير المؤكدة.'
};
function restrictedIPS(i,weapon=getMatchedWeapon($('wn').value)){
  return !!weapon&&(VERIFIED_IPS_EXCLUSIONS[weapon[0].toLowerCase()]||[]).includes(S[i]?.[0]);
}
function updateIPSNotice(){
  let note=$('verifiedIpsNotice');
  if(!note){note=document.createElement('p');note.id='verifiedIpsNotice';note.style.cssText='font-size:.8rem;line-height:1.45;color:var(--muted);margin:6px 0 10px;';$('wc').insertAdjacentElement('afterend',note);}
  const weapon=getMatchedWeapon($('wn').value);
  note.hidden=!(weapon&&VERIFIED_IPS_EXCLUSIONS[weapon[0].toLowerCase()]);
  if(!note.hidden){const lang=window.codexResolvedLanguage?.()||document.documentElement.lang||'en';note.textContent=IPS_RESTRICTION_NOTE[lang]||IPS_RESTRICTION_NOTE.en;}
}
function countSelectedSpliced(sel,ignoreIndex=-1){return sel.reduce((count,v,i)=>count+((i!==ignoreIndex)&&v>=0&&SPLD.has(S[v][0])?1:0),0)}
// One source of truth for dropdown picks, URL imports and automatic state repairs.
function isSelectableStat(v,w,k,cfg,used,weapon){
  if(!avail(v,w)||used.includes(v)||restrictedIPS(v,weapon))return false;
  const name=S[v][0];
  if(k>=cfg.p&&NONEG.has(name))return false;
  if(SPLD.has(name)&&countSelectedSpliced(used)>0)return false;
  return true;
}
// A received setup can be previewed without touching the active calculator.
function buildResultEntry(v,k,cfg,state=st){
  if(v<0)return null;
  const neg=k>=cfg.p,s=S[v],base=s[state.w+1]*rivenRankScale(state),u=s[6],fl=s[0]==='Weapon Recoil'?-1:1;
  const e=base*(neg?cfg.m:cfg.b)*fl,lo=e*.9,hi=e*1.1;
  const heavyCrit=isHeavyCritSelection(k,s[0],state),bowRate=isBowFireRateStat(s[0],state);
  const doubledLabel=heavyCrit?'Doubled for Heavy Attacks':bowRate?'Doubled for Bows':'';
  const doubleRange=doubledLabel?`${fmt(lo*2,u)} ${rivenLabel('to')} ${fmt(hi*2,u)}`:null;
  const rangeText=`${fmt(lo,u)} ${rivenLabel('to')} ${fmt(hi,u)}`;
  return {
    neg,name:s[0],base,u,e,lo,hi,fl,heavyCrit,bowRate,doubledLabel,doubleRange,
    rangeText,
    copyRangeText:doubleRange?`${rangeText} | ${doubleRange} (${rivenLabel(doubledLabel)})`:rangeText
  };
}

