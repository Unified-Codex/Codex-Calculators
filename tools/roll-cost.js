
(function(){'use strict';
const $=id=>document.getElementById(id), overlay=$('rollCostOverlay');if(!overlay)return;
const dict={
 en:['Calculate Roll Cost','Select your target layout and acceptable stats in each slot. Empty slots accept any eligible stat.','Desired layout','Current cycles','Kuva budget','Adjust physical damage eligibility (Impact / Puncture / Slash)','If you think this weapon cannot roll any of these, check them to exclude them from this model. Exceptions and base-variant inheritance exist. Confirm restrictions independently.','Calculate expected Kuva','Positive','Negative','No restrictions (any eligible stat)','Expected Kuva','Budget success','Direct random rolls','One desired positive locked','Splice first (any recipe)','Cannot be rolled directly: this target contains a spliced-only stat.','Model estimates: uniform selection without replacement; equal probability for four unlocked layouts. Lock/splice plans assume fixed layout after locking, one manual lock, and simplified stage transitions. These are not exact optimal strategies; the splice scenario approximates acquiring both elemental components together and completing the remaining slots without a second manual lock.','Insufficient or impossible target under the selected restrictions.','Chance per roll','Approximate','Check the desired stats and eligible pool.','No positive stat is eligible for manual locking.','Close','Exclude Impact','Exclude Puncture','Exclude Slash'],
 es:['Calcular coste de ciclos','Selecciona la configuración y los atributos aceptables por casilla. Sin selección significa cualquiera.','Configuración','Ciclos actuales','Presupuesto de Kuva','Ajustar elegibilidad de daño físico (Impacto / Perforación / Corte)','Marca las estadísticas que crees que no puede obtener esta arma. Hay excepciones y variantes base.','Calcular Kuva esperado','Positivo','Negativo','Cualquier atributo permitido','Kuva esperado','Éxito con presupuesto','Ciclos aleatorios','Un positivo deseado bloqueado','Primero fusionar (elemental)','Este atributo fusionado no puede obtenerse con un ciclo normal.','Estimaciones basadas en selección uniforme sin repetición. Estrategias de bloqueo/fusión simplificadas, no necesariamente óptimas.','Objetivo imposible con estas restricciones.','Probabilidad por ciclo','Aproximado','Revisa los atributos deseados.','No hay un positivo apto para bloquear.','Cerrar','Excluir Impacto','Excluir Perforación','Excluir Corte'],
 pt:['Calcular custo de ciclos','Selecione a configuração e os atributos aceitáveis em cada espaço. Sem seleção significa qualquer atributo.','Configuração','Ciclos atuais','Orçamento de Kuva','Ajustar elegibilidade de dano físico (Impacto / Perfuração / Corte)','Marque os atributos que esta arma não pode obter. Há exceções e variantes base.','Calcular Kuva esperado','Positivo','Negativo','Qualquer atributo elegível','Kuva esperado','Chance no orçamento','Ciclos aleatórios','Um positivo desejado bloqueado','Fusão primeiro (elemental)','O atributo fundido não pode surgir normalmente.','Estimativas com seleção uniforme sem repetição. Estratégias simplificadas, não necessariamente ideais.','Alvo impossível com estas restrições.','Chance por ciclo','Aproximado','Revise os atributos desejados.','Nenhum positivo elegível para bloquear.','Fechar','Excluir Impacto','Excluir Perfuração','Excluir Corte'],
 fr:['Calculer le coût des cycles','Choisissez la configuration et les stats acceptables par emplacement. Aucun choix signifie toute stat admissible.','Configuration','Cycles actuels','Budget Kuva','Ajuster les dégâts physiques (Impact / Perforation / Tranchant)','Cochez les stats que cette arme ne peut pas obtenir selon vous. Des exceptions existent.','Calculer le Kuva moyen','Positif','Négatif','Toute stat admissible','Kuva moyen','Réussite selon budget','Cycles aléatoires','Une stat positive verrouillée','Fusion d’abord (élémentaire)','Une stat fusionnée ne peut pas apparaître directement.','Estimations selon une sélection uniforme sans répétition. Stratégies simplifiées, non nécessairement optimales.','Objectif impossible avec ces exclusions.','Chance par cycle','Approximatif','Vérifiez vos choix.','Aucune stat positive ne peut être verrouillée.','Fermer','Exclure Impact','Exclure Perforation','Exclure Tranchant'],
 de:['Roll-Kosten berechnen','Wähle Layout und akzeptable Werte pro Platz. Ohne Auswahl gilt jeder erlaubte Wert.','Layout','Aktuelle Zyklen','Kuva-Budget','Physische Schadenswerte anpassen (Einschlag / Durchschlag / Schnitt)','Schließe nach eigener Prüfung unzulässige Werte aus. Ausnahmen und Basisvarianten sind möglich.','Erwartetes Kuva berechnen','Positiv','Negativ','Jeder erlaubte Wert','Erwartetes Kuva','Erfolg im Budget','Zufälliges Rollen','Ein positiver Wert gesperrt','Zuerst verschmelzen (Element)','Verschmolzene Werte können nicht direkt gewürfelt werden.','Schätzungen bei gleichmäßiger Auswahl ohne Wiederholung; vereinfachte Sperr- und Verschmelzungsstrategien.','Ziel unter diesen Einschränkungen unmöglich.','Chance pro Zyklus','Ungefähr','Prüfe die gewünschten Werte.','Kein sperrbarer positiver Wert.','Schließen','Einschlag ausschließen','Durchschlag ausschließen','Schnitt ausschließen'],
 it:['Calcola costo cicli','Seleziona configurazione e statistiche accettabili per ogni posizione. Nessuna selezione significa qualsiasi.','Configurazione','Cicli attuali','Budget Kuva','Modifica danni fisici (Impatto / Perforazione / Taglio)','Escludi quelli che ritieni impossibili. Esistono eccezioni e varianti base.','Calcola Kuva previsto','Positivo','Negativo','Qualsiasi statistica valida','Kuva previsto','Successo nel budget','Cicli casuali','Un positivo bloccato','Prima fusione (elemento)','La statistica fusa non compare direttamente.','Stime con estrazione uniforme senza ripetizioni. Strategie di blocco e fusione semplificate.','Obiettivo impossibile con queste esclusioni.','Probabilità per ciclo','Approssimato','Controlla le statistiche scelte.','Nessun positivo bloccabile.','Chiudi','Escludi Impatto','Escludi Perforazione','Escludi Taglio'],
 pl:['Oblicz koszt losowań','Wybierz układ i akceptowane statystyki w każdym polu. Brak zaznaczenia oznacza dowolną.','Układ','Obecne cykle','Budżet Kuva','Dostosuj obrażenia fizyczne (Obuchowe / Przebijające / Tnące)','Zaznacz niedostępne statystyki. Istnieją wyjątki i dziedziczenie wariantów.','Oblicz oczekiwane Kuva','Dodatnia','Ujemna','Dowolna dozwolona statystyka','Oczekiwane Kuva','Szansa w budżecie','Losowe cykle','Jedna dodatnia zablokowana','Najpierw łączenie (żywioł)','Statystyka łączona nie wypada bezpośrednio.','Szacunki dla równych szans bez powtórzeń. Uproszczone strategie blokowania i łączenia.','Cel niemożliwy przy tych wykluczeniach.','Szansa na cykl','Przybliżenie','Sprawdź wybrane statystyki.','Brak dodatniej statystyki do blokowania.','Zamknij','Wyklucz Obuchowe','Wyklucz Przebijające','Wyklucz Tnące'],
 ru:['Рассчитать стоимость роллов','Выберите раскладку и допустимые характеристики для каждого слота. Пустой выбор означает любую.','Раскладка','Текущие циклы','Бюджет Кувы','Изменить допуск физического урона (Удар / Пронзание / Разрез)','Отметьте характеристики, которые оружие не может получить. Возможны исключения и наследование базовой версии.','Рассчитать ожидаемую Куву','Положительная','Отрицательная','Любая допустимая характеристика','Ожидаемая Кува','Успех в бюджете','Случайные роллы','Одна положительная закреплена','Сначала соединить (элемент)','Соединённая характеристика не выпадает напрямую.','Оценки при равных шансах без повторов. Упрощённые стратегии закрепления и соединения.','Цель невозможна с этими ограничениями.','Шанс за цикл','Приблизительно','Проверьте выбранные характеристики.','Нет доступной положительной характеристики для закрепления.','Закрыть','Исключить Удар','Исключить Пронзание','Исключить Разрез'],
 zh:['计算洗练消耗','选择目标词条布局及每个位置允许的属性。未勾选表示接受所有可用属性。','目标布局','当前洗练次数','赤毒预算','调整物理伤害属性（冲击／穿刺／切割）','勾选你认为此武器无法洗出的属性。基础武器继承与例外情况可能存在。','计算预期赤毒','正面','负面','任意允许的属性','预期赤毒','预算内成功率','完全随机洗练','锁定一条目标正面属性','先融合（元素）','融合属性不能直接洗出。','假设可用属性等概率且不重复。锁定与融合策略为简化估算，并非严格最优。','当前限制下无法达成目标。','每次洗练概率','近似值','请检查所选属性。','没有可锁定的正面属性。','关闭','排除冲击','排除穿刺','排除切割'],
 ja:['ロール費用を計算','目標構成と各枠で許容するステータスを選択します。未選択ならすべて許容します。','目標構成','現在のサイクル数','Kuva予算','物理ダメージ候補の調整（衝撃／貫通／切断）','出現しないと考える属性にチェックしてください。基本武器の継承や例外があります。','期待Kuvaを計算','プラス','マイナス','許可された任意の属性','期待Kuva','予算内の成功率','完全ランダム','目標プラスを1つ固定','先に合成（属性）','合成ステータスは通常のロールでは出ません。','重複なしの一様抽選を仮定した推定。固定・合成戦略は簡略化しており、最適とは限りません。','制限条件では目標を達成できません。','1回あたりの確率','概算','選択した属性をご確認ください。','固定できるプラス属性がありません。','閉じる','衝撃を除外','貫通を除外','切断を除外'],
 ar:['حساب تكلفة التدوير','اختر التوزيع والإحصاءات المقبولة في كل خانة. عدم الاختيار يعني قبول أي إحصاء متاح.','التوزيع المطلوب','عدد التدويرات الحالي','ميزانية كوفا','تعديل أهلية الضرر الجسدي (الصدم / الثقب / القطع)','حدد الإحصاءات التي تعتقد أنها غير متاحة لهذا السلاح. توجد استثناءات ووراثة من السلاح الأساسي.','حساب كوفا المتوقعة','موجب','سالب','أي إحصاء مسموح','كوفا المتوقعة','النجاح ضمن الميزانية','تدوير عشوائي','تثبيت إحصاء موجب واحد','الدمج أولاً (عنصر)','لا يمكن الحصول على الإحصاء المدمج بالتدوير المباشر.','تقديرات بافتراض فرص متساوية دون تكرار؛ استراتيجيات التثبيت والدمج مبسطة وليست مثالية بالضرورة.','الهدف مستحيل مع القيود المختارة.','فرصة لكل تدوير','تقريبي','راجع الإحصاءات المختارة.','لا توجد إحصاءات موجبة مؤهلة للتثبيت.','إغلاق','استبعاد الصدم','استبعاد الثقب','استبعاد القطع']
};
const locale=()=>{let v=$('rivenLanguage')?.value||'auto';if(v==='auto'){v=(window.codexResolvedLanguage?.()||document.documentElement.lang||'en').split('-')[0].toLowerCase();}return dict[v]?v:'en'};
const rollExtras={
 en:['Clear Stats','For example, Verglas Rivens are ','not able',' to roll Impact, Puncture, or Slash.'],
 es:['Borrar atributos','Por ejemplo, los Rivens de Verglas ','no pueden',' obtener Impacto, Perforación ni Corte.'],
 pt:['Limpar atributos','Por exemplo, os Rivens de Verglas ','não podem',' obter Impacto, Perfuração ou Corte.'],
 fr:['Effacer les stats','Par exemple, les Rivens du Verglas ','ne peuvent pas',' obtenir Impact, Perforation ou Tranchant.'],
 de:['Werte löschen','Beispielsweise können Verglas-Rivens ','keine',' Einschlag-, Durchschlags- oder Schnittschaden-Werte erhalten.'],
 it:['Cancella statistiche','Per esempio, i Riven di Verglas ','non possono',' ottenere Impatto, Perforazione o Taglio.'],
 pl:['Wyczyść statystyki','Na przykład Rivenu Verglas ','nie mogą',' mieć Obrażeń od Uderzeń, Przebicia ani Cięcia.'],
 ru:['Очистить характеристики','Например, моды Разлома для Verglas ','не могут',' получить Удар, Пронзание или Разрез.'],
 zh:['清除属性','例如，Verglas 裂罅 Mod ','无法',' 随机获得冲击、穿刺或切割伤害。'],
 ja:['ステータスを消去','たとえば Verglas の Riven には、衝撃・貫通・切断ダメージが ','出現しません','。'],
 ar:['مسح الخصائص','على سبيل المثال، ريفن سلاح Verglas ','لا يمكنه',' الحصول على ضرر الصدم أو الثقب أو القطع.']
};
let t=dict.en, chosen=[], lastFocus=null;
const fmt=n=>!Number.isFinite(n)?'—':n>=1e12?n.toExponential(2):Math.round(n).toLocaleString();
const pct=p=>p<=0?'0%':p>=1?'100%':(100*p).toPrecision(p<.000001?3:4)+'%';
const layouts=[{id:'2/0',p:2,n:0},{id:'2/1',p:2,n:1},{id:'3/0',p:3,n:0},{id:'3/1',p:3,n:1}];
const physical=['Impact Damage','Puncture Damage','Slash Damage'];
const spliced=new Set(SR.map(row=>row[0]));
const isStatEligible=(i,negative,excluded)=>avail(i,st.w)&&!excluded.has(S[i][0])&&(!negative||!NONEG.has(S[i][0]))&&!spliced.has(S[i][0]);
function exclusions(){const x=new Set();physical.forEach(name=>{const i=STAT_INDEX.get(name);if(i!==undefined&&restrictedIPS(i))x.add(name)});$('rollIPChecks').querySelectorAll('input:checked').forEach(el=>x.add(el.value));return x;}
function syncExclusions(){const hidden=physical.map(n=>{const i=STAT_INDEX.get(n);return i!==undefined&&restrictedIPS(i)});$('rollIPChecks').querySelectorAll('input').forEach((el,i)=>{el.checked=hidden[i];el.disabled=hidden[i];el.closest('label').title=hidden[i]?'Verified weapon-specific restriction':''})}
function labels(){
 t=dict[locale()]||dict.en;
 ['rollTitle','rollIntro','rollLayoutLabel','rollCyclesLabel','rollBudgetLabel','rollIPTitle','rollIPInfo','rollCompute'].forEach((id,i)=>{$(id).textContent=t[i]});
 $('rollCostOpen').textContent=t[0];$('rollCostClose').setAttribute('aria-label',t[23]);
 $('rollIPChecks').querySelectorAll('label span').forEach((el,i)=>el.textContent=t[24+i]);
 const parts=rollExtras[locale()]||rollExtras.en;
 $('rollClear').textContent=parts[0];
 const p=$('rollIPExample'),strong=document.createElement('strong');strong.textContent=parts[2];
 p.replaceChildren(document.createTextNode(parts[1]),strong,document.createTextNode(parts[3]));
}

function layout(){return layouts.find(x=>x.id===$('rollLayout').value)||layouts[3]}
function updateSlotExclusivity(){
 // Alternatives for a spliced result must all belong to ONE positive slot.
 // Ordinary stats can similarly be selected in only one slot.
 const owners=new Map();let spliceOwner=-1;
 chosen.forEach((set,k)=>set.forEach(i=>{
  owners.set(i,k);
  if(spliced.has(S[i][0])&&spliceOwner<0)spliceOwner=k;
 }));
 $('rollSlots').querySelectorAll('.roll-slot').forEach((card,k)=>{
  const scroller=card.querySelector('.roll-slot-options');
  const rows=[...scroller.querySelectorAll('label')];
  for(const row of rows){
   const cb=row.querySelector('input[type="checkbox"]'),i=Number(cb.value);
   const selectedElsewhere=owners.has(i)&&owners.get(i)!==k;
   const otherSplice=spliced.has(S[i][0])&&spliceOwner>=0&&spliceOwner!==k;
   cb.disabled=selectedElsewhere||otherSplice;
   cb.title=cb.disabled?'Stat already selected elsewhere':'';
   row.title=cb.title;
   row.style.opacity=cb.disabled?'0.48':'';
   row.style.cursor=cb.disabled?'not-allowed':'';
  }
  // Keep the main dropdown's priority order for available choices.
  // Move unavailable choices to the bottom, retaining their relative order.
  rows.sort((a,b)=>{
   const ca=a.querySelector('input'),cb=b.querySelector('input');
   return Number(ca.disabled)-Number(cb.disabled)||Number(a.dataset.priority)-Number(b.dataset.priority);
  }).forEach(row=>scroller.append(row));
 });
}
function buildSlots(){
 const cfg=layout(),old=chosen;
 chosen=Array.from({length:cfg.p+cfg.n},(_,i)=>old[i]||new Set());
 // Normalize persisted selections: a stat may occupy only one box, and
 // every spliced-stat alternative must share the same positive box.
 const used=new Set();let spliceOwner=-1;
 chosen.forEach((set,k)=>{for(const i of [...set]){
  const isSplice=spliced.has(S[i][0]);
  if(used.has(i)||(isSplice&&(k>=cfg.p||(spliceOwner>=0&&spliceOwner!==k)))){
   set.delete(i);continue;
  }
  used.add(i);if(isSplice)spliceOwner=k;
 }});
 const root=$('rollSlots');root.replaceChildren();const ex=exclusions();
 for(let k=0;k<chosen.length;k++){
  const neg=k>=cfg.p,card=document.createElement('div');card.className='roll-slot';
  const title=document.createElement('strong');title.textContent=(neg?t[9]:t[8])+' '+(neg?k-cfg.p+1:k+1);card.append(title);
  const tip=document.createElement('small');tip.textContent=t[10];card.append(tip);
  const scroller=document.createElement('div');scroller.className='roll-slot-options';
  // Same category-specific priority order as the main Riven dropdowns.
  const allowed=(neg?ORDN:ORD).filter(i=>isStatEligible(i,neg,ex)||(spliced.has(S[i][0])&&avail(i,st.w)&&!neg));
  for(const i of allowed){
   const line=document.createElement('label'),cb=document.createElement('input');line.dataset.priority=String(allowed.indexOf(i));cb.type='checkbox';cb.value=i;cb.checked=chosen[k].has(i);
   cb.addEventListener('change',()=>{if(cb.checked){const otherSplice=spliced.has(S[i][0])&&chosen.some((set,j)=>j!==k&&[...set].some(v=>spliced.has(S[v][0])));const alreadyElsewhere=chosen.some((set,j)=>j!==k&&set.has(i));if(otherSplice||alreadyElsewhere){cb.checked=false;return}chosen[k].add(i)}else{chosen[k].delete(i)}updateSlotExclusivity()});
   const name=document.createElement('span');name.textContent=S[i][0]+(spliced.has(S[i][0])?' ✧':'');line.append(cb,name);scroller.append(line);
  }
  card.append(scroller);root.append(card);
 }
 updateSlotExclusivity();
}
// Positive and negative slots are UNORDERED. Count each distinct set of
// rolled stats once, using uniform draws without replacement.
const probCache=new Map();
function matchesSlots(values,slots){
 if(values.length!==slots.length)return false;
 const used=new Set();
 function go(k){if(k===slots.length)return true;
  for(const v of values){if(used.has(v)||slots[k].size&&!slots[k].has(v))continue;
   used.add(v);if(go(k+1))return true;used.delete(v)}return false;
 }return go(0);
}
function probability(choices,cfg,excluded,fixed=-1){
 const key=[cfg.p,cfg.n,fixed,[...excluded].sort().join('|'),choices.map(x=>[...x].sort((a,b)=>a-b).join(',')).join('/')].join(':');
 if(probCache.has(key))return probCache.get(key);
 const pos=S.map((r,i)=>i).filter(i=>isStatEligible(i,false,excluded));
 const neg=new Set(S.map((r,i)=>i).filter(i=>isStatEligible(i,true,excluded)));
 if(fixed>=0&&!pos.includes(fixed))return 0;
 const draws=cfg.p-(fixed>=0?1:0),pool=pos.filter(i=>i!==fixed);
 if(pool.length<draws)return 0;
 let total=0,count=0;
 const picked=[];
 const visit=(start)=>{
  if(picked.length===draws){count++;
   const all=fixed>=0?[fixed,...picked]:picked;
   if(!matchesSlots(all,choices.slice(0,cfg.p)))return;
   if(!cfg.n){total++;return}
   const candidates=[...neg].filter(i=>!all.includes(i));
   if(!candidates.length)return;
   if(cfg.n===1){const accepted=choices[cfg.p];total+=candidates.filter(i=>!accepted.size||accepted.has(i)).length/candidates.length;return}
   // Future-proof for layouts with multiple negatives.
   let favorable=0,possible=0;
   for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
    possible++;if(matchesSlots([candidates[i],candidates[j]],choices.slice(cfg.p)))favorable++;
   }
   total+=possible?favorable/possible:0;return;
  }
  for(let i=start;i<=pool.length-(draws-picked.length);i++){
   picked.push(pool[i]);visit(i+1);picked.pop();
  }
 };visit(0);
 const result=count?total/count:0;probCache.set(key,result);return result;
}
function anyDrawChance(poolSize,draws,wanted){
 if(!wanted||draws<=0)return 0;let miss=1;
 for(let i=0;i<draws;i++)miss*=(poolSize-wanted-i)/(poolSize-i);
 return Math.max(0,Math.min(1,1-miss));
}
function cost(cycle,locked){return (cycle<1?900:cycle<2?1000:cycle<3?1200:cycle<4?1400:cycle<5?1700:cycle<6?2000:cycle<7?2350:cycle<8?2750:cycle<9?3150:3500)*(locked?2:1)}
function costForExpected(steps,start,locked){if(!Number.isFinite(steps))return Infinity;const count=Math.min(steps,10000);let sum=0,i=0;for(;i<Math.min(20,Math.ceil(count));i++)sum+=Math.max(0,Math.min(1,count-i))*cost(start+i,locked);if(count>i)sum+=(count-i)*cost(start+i,locked);return sum}
function budgetProb(p,budget,start,locked){let tries=0;while(tries<100000&&budget>=cost(start+tries,locked)){budget-=cost(start+tries,locked);tries++}return tries? -Math.expm1(tries*Math.log1p(-p)):0}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// A strategy is a sequence of geometric waiting stages. The DP below keeps
// the probability of occupying each stage at each paid cycle, rather than
// rounding expected stage durations and mispricing subsequent cycles.
function strategyResult(stages,start,budget){
 if(!stages.length||stages.some(s=>!(s.p>0)))return null;
 let states=Array(stages.length+1).fill(0);states[0]=1;
 let expected=0,cycles=0;const cap=14;
 for(let i=0;i<cap;i++){
   let next=Array(states.length).fill(0);
   for(let j=0;j<stages.length;j++){
     expected+=states[j]*cost(start+i,stages[j].lock);
     next[j]+=states[j]*(1-stages[j].p);
     next[j+1]+=states[j]*stages[j].p;
   }
   next[stages.length]+=states[stages.length];states=next;
 }
 // Cycle costs have reached their 3500 Kuva plateau; the expected
 // remaining cost follows exactly from the geometric holding times.
 for(let j=0;j<stages.length;j++){
  let visits=0;for(let k=0;k<=j;k++)visits+=states[k];
  expected+=3500*(stages[j].lock?2:1)*visits/stages[j].p;
 }
 if(budget===null)return {kuva:expected,success:null,stages};
 // Budget success is an exact finite-state DP over stage and Kuva spent.
 // At very large budgets, stop once the remaining failure mass is tiny.
 let dist=new Map([['0,0',1]]), success=0, spentCycle=0;
 const queue=[{stage:0,spent:0,prob:1}];let active=queue;
 for(let i=0;i<20000&&active.length;i++){
  const next=new Map();for(const q of active){
   const price=cost(start+i,stages[q.stage].lock),newSpent=q.spent+price;
   if(newSpent>budget)continue;
   const passed=q.prob*stages[q.stage].p,failed=q.prob-passed;
   if(q.stage===stages.length-1)success+=passed;
   else if(passed>1e-15){const key=(q.stage+1)+','+newSpent;next.set(key,(next.get(key)||0)+passed)}
   if(failed>1e-15){const key=q.stage+','+newSpent;next.set(key,(next.get(key)||0)+failed)}
  }
  if(next.size>250000)break;
  active=[...next].map(([key,prob])=>{let a=key.split(',');return {stage:+a[0],spent:+a[1],prob}});
  if(1-success<1e-11)break;
 }
 return {kuva:expected,success:Math.min(1,success),stages};
}
// Probability of rolling at least one compatible second ingredient while
// preserving the chosen layout, with one manually locked positive OR negative.
function spliceSecondChance(locked,lockNegative,pairs,cfg,positive,negative){
 const complements=new Set();
 for(const pair of pairs){if(pair.a===locked)complements.add(pair.b);if(pair.b===locked)complements.add(pair.a)}
 if(!complements.size)return 0;
 const pSlots=cfg.p-(lockNegative?0:1),nSlots=cfg.n-(lockNegative?1:0);
 if(pSlots<0||nSlots<0)return 0;
 const pPool=positive.filter(i=>i!==locked);
 const nPool=negative.filter(i=>i!==locked);
 if(pPool.length<pSlots)return 0;
 const selected=[];let total=0,good=0;
 const visit=(from)=>{
  if(selected.length===pSlots){
   const negatives=nSlots?nPool.filter(i=>!selected.includes(i)):[-1];
   if(!negatives.length)return;
   const already=selected.some(i=>complements.has(i));
   for(const ni of negatives){total+=1/negatives.length;if(already||(ni>=0&&complements.has(ni)))good+=1/negatives.length}
   return;
  }
  for(let j=from;j<=pPool.length-(pSlots-selected.length);j++){selected.push(pPool[j]);visit(j+1);selected.pop()}
 };visit(0);
 return total?good/total:0;
}
function compute(){
 const cfg=layout(),ex=exclusions(),start=Math.max(0,Math.trunc(+$('rollCycles').value||0)),budget=$('rollBudget').value.trim()===''?null:Math.max(0,+$('rollBudget').value||0),out=$('rollOutput');
 probCache.clear();
 const pos=S.map((r,i)=>i).filter(i=>isStatEligible(i,false,ex));
 const target=chosen.map(x=>new Set(x));
 const recipes=new Map();for(const [result,a,b] of SR){if(!recipes.has(result))recipes.set(result,[]);recipes.get(result).push([a,b]);}
 const spliceRequests=target.slice(0,cfg.p).map((set,k)=>({k,ids:[...set].filter(i=>recipes.has(S[i][0]))})).filter(x=>x.ids.length);
 const plans=[];const notes=[];
 const add=(family,name,stages,detail)=>{
  const result=strategyResult(stages,start,budget);
  if(result&&Number.isFinite(result.kuva))plans.push({family,name,...result,detail});
 };
 const pFull=probability(target,cfg,ex);
 if(pFull>0)add('direct','Direct random rolling',[{p:pFull/4,lock:false}],'Unrestricted layout; all desired stats must appear on the same roll.');
 if(!spliceRequests.length){
  // 'Any desired stat' policy. Targets are unordered; the first matching
  // positive can be locked. This avoids listing Crit Chance and Crit Damage
  // as separate strategies when they have identical odds.
  const wanted=new Set(target.slice(0,cfg.p).flatMap(x=>[...x]).filter(i=>pos.includes(i)));
  const useful=[...wanted];
  const firstP=anyDrawChance(pos.length,cfg.p,useful.length)/4;
  if(firstP>0&&useful.length){
   const finishes=useful.map(i=>({i,p:probability(target,cfg,ex,i)})).filter(x=>x.p>0);
   if(finishes.length){
    // Always choose the candidate with the highest modeled completion
    // probability. When multiple are equally eligible, their identities are
    // intentionally collapsed into one adaptive strategy.
    const best=Math.max(...finishes.map(x=>x.p));
    const equivalent=finishes.filter(x=>Math.abs(x.p-best)<1e-12);
    // Restrict acquisition to candidates giving the same optimal continuation.
    const getP=anyDrawChance(pos.length,cfg.p,equivalent.length)/4;
    if(getP>0)add('lock','Lock any useful positive',[{p:getP,lock:false},{p:best,lock:true}],
      'Accept whichever of '+equivalent.map(x=>S[x.i][0]).join(', ')+' appears first, lock it, then finish the unlocked traits.');
    if(finishes.some(x=>x.p!==best))notes.push('Locking comparison uses the best equivalent group of desirable stats; not all intermediate rolls are optimally exploited.');
   }
  }
 }
 // Multiple accepted splice results in ONE positive slot are alternatives,
 // not multiple splices on the same Riven. Consider every compatible recipe.
 if(spliceRequests.length===1){
  const {k,ids}=spliceRequests[0];
  const remain=target.filter((_,j)=>j!==k),postCfg={p:cfg.p-1,n:cfg.n};
  const finish=probability(remain,postCfg,ex);
  const postPlans=[];
  if(finish>0)postPlans.push({name:'Finish unlocked',stages:[{p:finish,lock:false}]});
  const candidates=[...new Set(remain.slice(0,postCfg.p).flatMap(x=>[...x]).filter(i=>pos.includes(i)))];
  const continuation=candidates.map(i=>({i,p:probability(remain,postCfg,ex,i)})).filter(x=>x.p>0);
  if(continuation.length){
   const best=Math.max(...continuation.map(x=>x.p));
   const equivalent=continuation.filter(x=>Math.abs(x.p-best)<1e-12);
   const first=anyDrawChance(pos.length,postCfg.p,equivalent.length);
   if(first>0)postPlans.push({name:'Lock any useful positive',stages:[{p:first,lock:false},{p:best,lock:true}]});
  }
  const pairs=[];
  for(const id of ids)for(const [a,b] of (recipes.get(S[id][0])||[])){
   const ai=STAT_INDEX.get(a),bi=STAT_INDEX.get(b);
   if(ai===undefined||bi===undefined||ai===bi)continue;
   // A recipe is possible if each ingredient can occupy an allowed sign.
   const possible=(i)=>isStatEligible(i,false,ex)||(cfg.n>0&&isStatEligible(i,true,ex));
   if(possible(ai)&&possible(bi)&&!pairs.some(x=>x.a===ai&&x.b===bi||x.a===bi&&x.b===ai))pairs.push({a:ai,b:bi,name:S[id][0]});
  }
  if(pairs.length){
   // Exact distribution over the *unordered* roll: positive choices are
   // sampled without replacement; an eligible negative is selected from
   // the negative pool excluding the already rolled positives.
   const negative=S.map((_,i)=>i).filter(i=>isStatEligible(i,true,ex));
   const counts=new Map(),completed={weight:0},first=new Map();
   const ingredients=new Set(pairs.flatMap(x=>[x.a,x.b]));
   const selected=[];let sampleTotal=0;
   const process=()=>{
    const negChoices=cfg.n?negative.filter(i=>!selected.includes(i)):[-1];
    if(!negChoices.length)return;
    const w=1/negChoices.length;
    for(const ni of negChoices){
     sampleTotal+=w;
     const present=new Set(selected);if(ni>=0)present.add(ni);
     if(pairs.some(x=>present.has(x.a)&&present.has(x.b))){completed.weight+=w;continue}
     const useful=[...present].filter(i=>ingredients.has(i));
     if(!useful.length)continue;
     // If several ingredients appear without a complete recipe, the user
     // can choose which one to lock. Use the one with best continuation.
     const eligible=useful.map(i=>({i,negative:i===ni,p:spliceSecondChance(i,i===ni,pairs,cfg,pos,negative)}))
       .filter(x=>x.p>0).sort((a,b)=>b.p-a.p);
     if(!eligible.length)continue;
     const best=eligible[0],key=best.i+':'+(best.negative?'N':'P');
     const old=first.get(key)||{weight:0,p:best.p};old.weight+=w;first.set(key,old);
    }
   };
   const choose=(from)=>{if(selected.length===cfg.p){process();return}
    for(let i=from;i<=pos.length-(cfg.p-selected.length);i++){
     selected.push(pos[i]);choose(i+1);selected.pop();
    }
   };choose(0);
   if(sampleTotal>0){
    const together=completed.weight/sampleTotal/4;
    const singles=[...first.values()];
    const singleWeight=singles.reduce((n,x)=>n+x.weight,0);
    const initial=singleWeight/sampleTotal/4;
    // Weighted geometric mean waiting time, respecting each ingredient's
    // positive/negative eligibility and its available complement(s).
    const other=singleWeight?singleWeight/singles.reduce((n,x)=>n+x.weight/x.p,0):0;
    for(const follow of postPlans){
     if(together>0)add('spliceTogether','Splice · any accepted recipe together'+(follow.name==='Finish unlocked'?'':' · then lock'),
      [{p:together,lock:false},...follow.stages],
      'Accept any completed compatible ingredient pair, with positive and negative pools modeled separately; '+follow.name.toLowerCase()+'.');
     if(initial>0&&other>0)add('spliceSequential','Splice · lock any useful ingredient'+(follow.name==='Finish unlocked'?'':' · then lock'),
      [{p:initial,lock:false},{p:other,lock:true},...follow.stages],
      'Accept any ingredient of any selected splice recipe, including an eligible negative ingredient. Lock the most useful ingredient until a complementary stat rolls; '+follow.name.toLowerCase()+'.');
    }
   }
  }
  notes.push('One spliced stat is produced, but any selected splice alternative may satisfy the same positive slot. Positive and negative eligibility are separate: elemental ingredients cannot roll negative; eligible Damage and Multishot ingredients can. A negative ingredient is replaced with a negative stat when spliced.');
  notes.push('Multiple ingredient paths are combined without double-counting completed recipes. Sequential completion is an expected-value approximation after choosing a useful ingredient; intermediate multi-stat opportunities and globally optimal lock decisions remain unmodeled.');
 }else if(spliceRequests.length){notes.push('Several different positive slots request splice results. Only one splice may exist on a Riven, so an exact multi-splice target is impossible.');}
 if(!plans.length){out.textContent=t[18];return}
 // Keep one representative per genuinely different strategy family and
 // continuation policy. Alternate recipes remain eligible for comparison,
 // but don't create pages of near-duplicate rows.
 const dedup=new Map();
 for(const plan of plans){
  const key=plan.family+'|'+plan.name;
  const previous=dedup.get(key);
  if(!previous||plan.kuva<previous.kuva)dedup.set(key,plan);
 }
 const selected=[...dedup.values()].sort((a,b)=>a.kuva-b.kuva);
 const title=document.createElement('p');title.className='roll-resultline';
 title.textContent='Lowest modeled cost: '+selected[0].name+' · '+fmt(selected[0].kuva)+' Kuva';
 const table=document.createElement('table');
 const head=document.createElement('tr');for(const heading of (budget===null?['Strategy',t[11]]:['Strategy',t[11],t[12]])){const th=document.createElement('th');th.textContent=heading;head.append(th)}
 const thead=document.createElement('thead');thead.append(head);table.append(thead);
 const tbody=document.createElement('tbody');
 for(const plan of selected){const tr=document.createElement('tr');for(const val of (budget===null?[plan.name,fmt(plan.kuva)]:[plan.name,fmt(plan.kuva),pct(plan.success)])){const td=document.createElement('td');td.textContent=val;tr.append(td)}tr.title=plan.detail;tbody.append(tr)}table.append(tbody);
 out.replaceChildren(title,table);
}

function open(){lastFocus=document.activeElement;labels();$('rollLayout').value=C[st.c]?.id||'3/1';syncExclusions();chosen=[];const cfg=layout();for(let k=0;k<cfg.p+cfg.n;k++){const i=st.sel[k];chosen.push(new Set(Number.isInteger(i)&&i>=0?[i]:[]))}buildSlots();$('rollOutput').replaceChildren();overlay.hidden=false;document.body.style.overflow='hidden';$('rollCostClose').focus()}
function close(){overlay.hidden=true;document.body.style.overflow='';lastFocus?.focus?.()}
$('rollClear').addEventListener('click',()=>{chosen=chosen.map(()=>new Set());syncExclusions();buildSlots();$('rollOutput').replaceChildren()});$('rollCostOpen').addEventListener('click',open);$('rollCostClose').addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close()});document.addEventListener('keydown',e=>{if(!overlay.hidden&&e.key==='Escape')close()});$('rollLayout').addEventListener('change',buildSlots);$('rollIPChecks').addEventListener('change',buildSlots);$('rollCompute').addEventListener('click',compute);$('rivenLanguage')?.addEventListener('change',()=>{labels();if(!overlay.hidden)buildSlots()});labels();
})();
