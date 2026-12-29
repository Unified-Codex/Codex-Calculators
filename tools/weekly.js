
(function () {
  'use strict';
  // The whole tracker is client-side. Game server time is Monday 00:00 UTC.
  const KEY = 'codex-calcs-weekly-tracker-v1';
  const HIDDEN_KEY = 'codex-calcs-weekly-hidden-v1';
const { CATEGORIES, TASKS } = window.codex_weekly_data;

const { MESSAGES, HIDE_TRANSLATIONS, FOOTER_TRANSLATIONS } = window.codex_weekly_strings;

  const $ = id => document.getElementById(id);
  const wrap = $('weeklyApp');
  const list = $('weeklyList');
  const message = $('weeklyMessage');
  let filter = 'all';
  let hidden = new Set();
  let state = {week:'',friday:'',counts:{}};
  // Unsaved actions belong to this tab and reset period only. Never write a
  // stale whole week over a peer's progress when storage becomes available.
  let pending = [];
  const valid = Object.fromEntries(TASKS.map(t=>[t.id,t]));
  const value = task => Math.min(task.max||1,Math.max(0,Number(state.counts[task.id])||0));
  const pulses = () => TASKS.reduce((sum,task)=>sum+(task.cost||0)*value(task),0);
  const allowance = task => task.id==='netracells'
    ? Math.max(0,5 - TASKS.reduce((sum,other)=>other.id==='netracells'?sum:sum+(other.cost||0)*value(other),0))
    : (task.max||1);
  const complete = task => allowance(task)>0 && value(task)>=allowance(task);
  const locale = () => window.codexResolvedLanguage?.()||document.documentElement.lang||'en';
  function tr(v){return HIDE_TRANSLATIONS[locale()]?.[v] || MESSAGES[locale()]?.[v] || window.rivenLongTranslate?.(v) || v}
const { DESCRIPTIONS, OCT_2026_DESCRIPTIONS, WEEKLY_TITLE_TRANSLATIONS_521 } = window.codex_weekly_strings;

const GAME_RESOURCE_NAMES_51={"es":"Tendones palpitantes","pt":"Cordas Palpitantes","fr":"Fibres Palpitantes","de":"Schlagende Herzensfäden","it":"Corde del Cuore Palpitanti","pl":"Bijące Serca","zh":"律动心弦"}; const taskName51=task=>WEEKLY_TITLE_TRANSLATIONS_521[locale()]?.[task.id] || (task.id==="flare" ? "Flare — "+(GAME_RESOURCE_NAMES_51[locale()]||"Beating Heartstrings")+" Kuva" : task.name);
  const benefit = task => OCT_2026_DESCRIPTIONS[locale()]?.[task.id] || DESCRIPTIONS[locale()]?.[task.id] || task.desc;
const { ICEBIND_NOTE_TRANSLATIONS } = window.codex_weekly_strings;
  const taskNote = task => task.note ? (task.id==='icebind' ? (ICEBIND_NOTE_TRANSLATIONS[locale()] || task.note) : task.note) : '';
  function fmt(n){try{return n.toLocaleString(locale())}catch(e){return String(n)}}
  function escape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function periodStart(now,which){
    const d=new Date(now),target=which==='friday'?5:1;
    const days=(d.getUTCDay()-target+7)%7;
    return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-days);
  }
  const period=task=>task.period==='friday'?state.friday:state.week;
  const clear=Symbol('weekly clear');
  const pendingHidden=new Map();
  function restoreHidden(){
    let raw,readable=false;
    try{
      raw=localStorage.getItem(HIDDEN_KEY);readable=true;
      const saved=JSON.parse(raw);
      hidden=new Set(Array.isArray(saved)?saved.filter(id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(valid,id)):[]);
    }catch{if(readable)hidden=new Set()}
    for(const [id,hide] of pendingHidden)if(hide)hidden.add(id);else hidden.delete(id);
    return readable;
  }
  function setHidden(id,hide){
    if(!Object.prototype.hasOwnProperty.call(valid,id))return;
    window.codexPreferences.edit(HIDDEN_KEY,()=>{
      pendingHidden.set(id,hide);
      if(!restoreHidden())window.codexPreferences.warn();
      else if(window.codexPreferences.writeJSON(HIDDEN_KEY,[...hidden]))pendingHidden.clear();
      render();
    });
  }
  function restore(){
    // Removing the saved entry must also clear the previous tab's in-memory copy.
    let raw,saved;
    try{raw=localStorage.getItem(KEY)}catch{validatePeriods();return false}
    try{saved=JSON.parse(raw)}catch{}
    state={week:saved?.week,friday:saved?.friday,counts:{}};
    if(saved?.counts&&typeof saved.counts==='object'&&!Array.isArray(saved.counts)){
      for(const [id,v] of Object.entries(saved.counts))if(Object.hasOwn(valid,id)&&Number.isInteger(v)&&v>=0&&v<=(valid[id].max||1))state.counts[id]=v;
    }
    validatePeriods();
    // No unchecked assumption: clean corrupted counts that exceed the shared five.
    if(pulses()>5)delete state.counts.netracells;
    for(const edit of pending)apply(edit.id,edit.action);
    return true;
  }
  function validatePeriods(){
    const now=Date.now();
    const week=String(periodStart(now,'weekly'));
    const friday=String(periodStart(now,'friday'));
    let changed=false;
    if(state.week!==week){for(const t of TASKS)if(t.period!=='friday')delete state.counts[t.id];state.week=week;changed=true}
    if(state.friday!==friday){for(const t of TASKS)if(t.period==='friday')delete state.counts[t.id];state.friday=friday;changed=true}
    // A peer may already have written the new period while this tab slept.
    // Filter by the action's date even when the stored dates are current.
    if(pending.length)pending=pending.filter(edit=>edit.period===period(valid[edit.id]));
    return changed;
  }
  function inform(text){message.textContent=tr(text)}
  async function transact(action){
    // Keep the same lock as older tabs, including the IndexedDB fallback.
    return window.codexPreferences.edit(KEY,()=>{
      inform('');
      const readable=restore();
      action();
      if(!readable)window.codexPreferences.warn();
      else if(window.codexPreferences.writeJSON(KEY,state))pending=[];
      render();
      // The dashboard also reads this tab's state when storage is unavailable.
      window.dispatchEvent(new Event(KEY));
      return message.textContent;
    },'codex-weekly-lock');
  }
  function record(id,action){
    const task=valid[id];
    if(action==='max')action=!complete(task);
    if(apply(id,action))pending.push({id,action,period:period(task)});
  }
  function update(id,action){return transact(()=>record(id,action))}
  function apply(id,action){
    const task=valid[id];if(!task)return;
    if(action===clear){
      if(!value(task))return;
      delete state.counts[id];
      return true;
    }
    // Never interpret a Netracell action as "use all" or "clear all".
    if(id==='netracells'&&![1,-1,'1','-1'].includes(action))return;
    const limit=allowance(task);
    // Resolve the action only after rolling over the old period.
    const amount=typeof action==='boolean'?(action?limit:0):value(task)+Number(action);
    const next=Math.max(0,Math.min(limit,amount));
    if(next===value(task)){
      if(id==='netracells'&&Number(action)>0&&pulses()>=5)inform('Search Pulse limit reached. Undo another activity to free pulses.');
      return;
    }
    const nextPulse=pulses()+(next-value(task))*(task.cost||0);
    if(nextPulse>5){inform('Search Pulse limit reached. Undo another activity to free pulses.');return}
    state.counts[id]=next;
    return true;
  }
  function markup(task){
    const val=value(task),max=allowance(task),done=complete(task);
    const singleRun=task.id==='netracells';
    const name=escape(taskName51(task));
    const check=singleRun
      ? `<span class="weekly-runs-status" aria-hidden="true">${done?'✓':''}</span>`
      : `<input type="checkbox" id="weekly-check-${task.id}" class="weekly-check" data-w-id="${task.id}" ${done?'checked':''} aria-label="${name}" />`;
    const title=singleRun?`<span class="weekly-task-title">${name}</span>`
      :`<label class="weekly-task-title" for="weekly-check-${task.id}">${name}</label>`;
    const finish=(task.max||1)>1&&!singleRun?`<button class="weekly-done-btn" type="button" data-w-id="${task.id}" data-w-change="max">${escape(tr(done?'Undo':'Mark done'))}</button>`:'';
    const stepper=(task.max||1)>1?`<div class="weekly-steps" role="group" aria-label="${name}">
      <button class="weekly-step" type="button" data-w-id="${task.id}" data-w-change="-1" ${val===0?'disabled':''} aria-label="${escape(tr('Decrease'))} ${name}">−</button>
      <output class="weekly-step-count">${val} / ${max}</output>
      <button class="weekly-step" type="button" data-w-id="${task.id}" data-w-change="1" ${val>=max?'disabled':''} aria-label="${escape(tr('Increase'))} ${name}">+</button>${finish}</div>`:'';
    return `<div class="weekly-task" data-done="${done}" data-weekly-id="${task.id}">
      ${check}
      <div>${title}${task.tag?`<span class="weekly-tag">${escape(tr(task.tag))}</span>`:''}<p class="weekly-task-why">${escape(benefit(task))}</p>${task.note?`<p class="weekly-task-note">${escape(taskNote(task))}</p>`:''}</div><div class="weekly-task-actions">${stepper}<button class="weekly-hide-btn" type="button" data-w-hide="${task.id}" aria-label="${escape(tr('Hide'))}: ${escape(taskName51(task))}">${escape(tr('Hide'))}</button></div>
    </div>`;
  }
  function render(){
    if(document.documentElement.dataset.calculatorView!=='weekly')return;
    const focus=document.activeElement,taskId=focus.dataset?.wId||focus.dataset?.wHide;
    const showing=focus.dataset?.wShow;
    const hiddenIndex=showing?[...$('weeklyHiddenList').children].indexOf(focus.closest('[data-hidden-id]')):-1;
    const prior=taskId?[...list.querySelectorAll('.weekly-task')].findIndex(row=>row.dataset.weeklyId===taskId):-1;
    const active=TASKS.filter(task=>!hidden.has(task.id));
    const done=active.filter(complete).length;
    $('weeklyTotal').textContent=window.codexLtrText(fmt(done)+' / '+fmt(active.length))+' '+tr('completed');
    $('weeklyProgressFill').style.width=(active.length?done/active.length*100:0).toFixed(2)+'%';
    const used=pulses();$('weeklyPulseCount').textContent=`${used} / 5`;
    $('weeklyPulseFill').style.width=(used*20)+'%';
    let html='';
    for(const [group,title,subtitle] of CATEGORIES){
      const all=active.filter(t=>t.group===group);
      const visible=all.filter(t=>filter==='all'||(filter==='done')===complete(t));
      if(!visible.length)continue;
      const marked=all.filter(complete).length;
      html+=`<section class="weekly-group" aria-label="${escape(tr(title))}"><div class="weekly-group-head"><h2 class="weekly-group-title">${escape(tr(title))}</h2><span class="weekly-group-count" dir="ltr">${marked} / ${all.length}</span></div>${visible.map(markup).join('')}</section>`;
    }
    list.innerHTML=html||`<div class="weekly-empty">${escape(tr('Nothing in this view.'))}</div>`;
    const hiddenTasks=TASKS.filter(task=>hidden.has(task.id));
    $('weeklyHiddenCount').textContent=fmt(hiddenTasks.length);
    $('weeklyHiddenList').innerHTML=hiddenTasks.map(task=>{
      const val=value(task),max=allowance(task);
      const status=complete(task)?tr('Completed'):(val>0?window.codexLtrText(fmt(val)+' / '+fmt(max)):'');
      return `<div class="weekly-hidden-row" data-hidden-id="${task.id}"><div class="weekly-hidden-row-name">${escape(taskName51(task))}${status?`<span class="weekly-hidden-row-status" dir="auto">${escape(status)}</span>`:''}</div><button class="weekly-unhide-btn" type="button" data-w-show="${task.id}" aria-label="${escape(tr('Unhide'))}: ${escape(taskName51(task))}">${escape(tr('Unhide'))}</button></div>`;
    }).join('')||`<div class="weekly-hidden-empty">${escape(tr('No hidden weeklies.'))}</div>`;
    wrap.querySelectorAll('[data-wt]:not(.weekly-note)').forEach(el=>{
      if(window.codexAccountText&&el.classList.contains('weekly-subtitle')){el.textContent=window.codexAccountText().weekly;return}
      el.textContent=el.classList.contains('weekly-footer')?(FOOTER_TRANSLATIONS[locale()]||el.dataset.wt):tr(el.dataset.wt)});
    wrap.querySelectorAll('[data-weekly-filter]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.weeklyFilter===filter)));
    tickClock();
    if(prior>=0){
      const rows=list.querySelectorAll('.weekly-task');
      const row=[...rows].find(r=>r.dataset.weeklyId===taskId)||rows[Math.min(prior,rows.length-1)];
      const step=focus.dataset.wHide?row?.querySelector('[data-w-hide]'):
        focus.dataset.wChange&&row?.querySelector('[data-w-change="'+focus.dataset.wChange+'"]:enabled');
      (step||row?.querySelector('.weekly-check,.weekly-step:enabled')||wrap.querySelector('[data-weekly-filter][aria-pressed="true"]'))?.focus({preventScroll:true});
    }else if(hiddenIndex>=0){
      const buttons=$('weeklyHiddenList').querySelectorAll('[data-w-show]');
      const next=[...buttons].find(btn=>btn.dataset.wShow===showing)||buttons[Math.min(hiddenIndex,buttons.length-1)];
      (next||list.querySelector('[data-w-hide="'+showing+'"]')||$('weeklyHiddenPanel').querySelector('summary')).focus();
    }
  }
const CODEX_TIME_NOTE={
  "ko": "워프레임은 월요일 00:00 UTC에 초기화됩니다. 위의 카운트다운은 선택한 시간대를 사용하며 계정 연결은 필요하지 않습니다.",
  "tr": "Warframe’de haftalık sıfırlama pazartesi 00:00 UTC’de gerçekleşir. Yukarıdaki sayaç seçtiğiniz saat dilimini kullanır. Hesap bağlantısı gerekmez.",
  "uk": "Тиждень у Warframe починається в понеділок о 00:00 UTC. Відлік угорі враховує вибраний часовий пояс. Підключати обліковий запис не потрібно.",
  "th": "Warframe รีเซ็ตวันจันทร์เวลา 00:00 UTC ตัวนับถอยหลังด้านบนแสดงตามเขตเวลาที่เลือก ไม่ต้องเชื่อมบัญชี",
  "zh-Hant": "Warframe 每週一 00:00 UTC 重置。上方倒數計時按所選時區顯示，無需連線遊戲帳號。",
"en":"Warframe resets Monday 00:00 UTC. The countdown above shows your selected timezone; no account connection is required.","es":"Warframe se reinicia los lunes a las 00:00 UTC. El contador muestra tu zona horaria seleccionada; no requiere conectar tu cuenta.","pt":"O reinício semanal de Warframe é na segunda às 00:00 UTC. A contagem acima usa o fuso horário selecionado; não exige conectar a conta.","fr":"La réinitialisation hebdomadaire de Warframe a lieu le lundi à 00 h UTC. Le compteur utilise votre fuseau choisi, sans connexion au compte.","de":"Warframe setzt montags um 00:00 UTC zurück. Der Countdown zeigt deine gewählte Zeitzone; keine Kontoverbindung nötig.","it":"Warframe si azzera il lunedì alle 00:00 UTC. Il conto alla rovescia mostra il fuso orario scelto; non serve collegare l’account.","ru":"Еженедельный сброс Warframe — в понедельник в 00:00 UTC. Таймер показывает выбранный часовой пояс; вход в аккаунт не требуется.","pl":"Reset tygodniowy Warframe odbywa się w poniedziałek o 00:00 UTC. Odliczanie używa wybranej strefy czasowej; konto nie jest wymagane.","zh":"Warframe 每周一 00:00 UTC 重置。上方倒计时按所选时区显示，无需连接游戏账号。","ja":"Warframeの週次リセットは月曜00:00 UTCです。上の表示は選択したタイムゾーンに対応し、アカウント連携は不要です。","ar":"تُعاد أنشطة Warframe أسبوعياً يوم الاثنين الساعة 00:00 بالتوقيت العالمي. يظهر العد التنازلي حسب المنطقة الزمنية المختارة دون ربط الحساب."};
  let resetLabelKey='';
  function tickClock(){
    const now=Date.now(), next=periodStart(now,'weekly')+7*24*60*60*1000;
    const diff=Math.max(0,Math.floor((next-now)/1000));
    const days=Math.floor(diff/86400),hrs=Math.floor((diff%86400)/3600),minutes=Math.floor((diff%3600)/60),seconds=diff%60;
    $('weeklyCountdown').textContent=`${days}d ${String(hrs).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m ${String(seconds).padStart(2,'0')}s`;
    const key=[next,locale(),window.codexTime.zone(),window.codexTime.cycle()].join('|');
    if(key===resetLabelKey)return;
    resetLabelKey=key;
    let display='Monday 00:00 UTC';
    try{display=window.codexTime.format(next,{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'},locale())}catch(e){}
    $('weeklyResetDate').textContent=display;const note=document.querySelector('#weeklyApp .weekly-note');if(note)note.textContent=CODEX_TIME_NOTE[locale()]||CODEX_TIME_NOTE.en;
  }
  list.addEventListener('click',e=>{const btn=e.target.closest('[data-w-hide]');if(btn)setHidden(btn.dataset.wHide,true)});
  $('weeklyHiddenList').addEventListener('click',e=>{const btn=e.target.closest('[data-w-show]');if(btn)setHidden(btn.dataset.wShow,false)});
  list.addEventListener('change',e=>{
    if(!e.target.matches('.weekly-check'))return;
    const id=e.target.dataset.wId,task=valid[id];
    update(id,e.target.checked);
    // If pulse cap blocks an update, restore the checkbox immediately.
    e.target.checked=complete(task);
  });
  list.addEventListener('click',e=>{
    const btn=e.target.closest('[data-w-change]');if(!btn)return;
    const task=valid[btn.dataset.wId];if(!task)return;
    // Preserve the action the player clicked even if a reset or another tab
    // changes the value before the write lock is granted.
    const action=btn.dataset.wChange;
    update(task.id,action==='max'?btn.closest('[data-weekly-id]').dataset.done!=='true':action);
  });
  wrap.querySelectorAll('[data-weekly-filter]').forEach(button=>button.addEventListener('click',()=>{filter=button.dataset.weeklyFilter;render()}));
  $('weeklyClear').addEventListener('click',()=>{
    if(!confirm(tr('Clear all checks for the current week?')))return;
    void transact(()=>{for(const t of TASKS)if(t.period!=='friday')record(t.id,clear)});
  });
  function tick(){const reset=validatePeriods();if(reset){inform('');render()}else tickClock()}
  restore();restoreHidden();
  let timer;
  function watchWeek(){
    clearInterval(timer);
    if(document.hidden||document.documentElement.dataset.calculatorView!=='weekly')return;
    validatePeriods();render();timer=setInterval(tick,1000);
  }
  document.addEventListener('visibilitychange',watchWeek);
  document.addEventListener('calculator-view-change',watchWeek);
  document.addEventListener('codex-language-changed',()=>{inform('');render()});document.addEventListener('codex-timezone-change',tickClock);
  window.codexPreferences.watch(KEY,()=>{inform('');restore();render()});
  window.codexPreferences.watch(HIDDEN_KEY,()=>{restoreHidden();render()});
  // The dashboard edits the same validated weekly state, including Friday resets.
  window.codexWeeklies={
    summary(){
      validatePeriods();
      return {pulses:pulses(),increase:tr('Increase'),decrease:tr('Decrease'),end:periodStart(Date.now(),'weekly')+7*86400000,
        tasks:TASKS.filter(t=>!hidden.has(t.id)).map(t=>({
          id:t.id,title:taskName51(t),count:value(t),max:allowance(t),done:complete(t),cost:t.cost||0
        }))};
    },
    adjustNetracells(delta){
      return update('netracells',delta);
    },
    toggle(id,checked){
      if(!Object.hasOwn(valid,id))return;
      // Apply checkbox intent to the latest locked state, even if another tab
      // just checked the same task or the reset crossed while waiting.
      return update(id,typeof checked==='boolean'?checked:'max');
    }
  };
  // Accessible for non-production verification; no destructive public API.
  window.__weeklyTrackerTest={periodStart,tasks:TASKS.map(t=>({id:t.id,max:t.max||1,cost:t.cost||0,period:t.period||'weekly'})),hiddenIds:()=>[...hidden]};
})();
