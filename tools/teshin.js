
(()=>{'use strict';
const app=document.getElementById('teshinApp');if(!app)return;
const $=id=>document.getElementById(id);
const WEEK=7*24*60*60*1000;
// Verified against Warframe's weekly World State on Nov 2, 2026 (Shotgun Riven Mod).
// Monday at 00:00 UTC is the authoritative rotation boundary; never use local Mondays.
const REFERENCE=Date.UTC(2026,10,2,0,0,0);
const REWARDS=[
 {name:'Umbra Forma Blueprint',price:150},
 {name:'50,000 Kuva',price:55},
 {name:'Kitgun Riven Mod',price:75},
 {name:'3× Forma',price:75},
 {name:'Zaw Riven Mod',price:75},
 {name:'30,000 Endo',price:150},
 {name:'Rifle Riven Mod',price:75},
 {name:'Shotgun Riven Mod',price:75}
];
const TEXT={
 en:{title:'Steel Path Honors',subtitle:'Teshin’s eight-week reward rotation. Weekly reset: Monday 00:00 UTC.',cycle:'8-week rotation',current:'This week’s reward',next:'Next week’s reward',essence:'Steel Essence',mark:'Mark as purchased this week',marked:'Purchased this week',reset:'Rotation changes in',schedule:'Eight-week schedule',scheduleDesc:'Current week and the next seven rewards',umbra:'Umbra Forma',thisWeek:'Available this week',inWeeks:'In {n} weeks',week:'Week {n}',now:'Now',upNext:'Next',note:'One featured reward may be purchased per week. Purchase tracking stays on this device and resets with the weekly offering.',source:'Warframe Wiki · The Steel Path',zone:'Timezone'},
 es:{title:'Honores de la Senda de Acero',subtitle:'Rotación de recompensas de Teshin cada ocho semanas. Reinicio: lunes a las 00:00 UTC.',cycle:'Rotación de 8 semanas',current:'Recompensa de esta semana',next:'Recompensa de la próxima semana',essence:'Esencia de Acero',mark:'Marcar como comprado esta semana',marked:'Comprado esta semana',reset:'La rotación cambia en',schedule:'Calendario de ocho semanas',scheduleDesc:'Esta semana y las siete próximas',umbra:'Forma Umbra',thisWeek:'Disponible esta semana',inWeeks:'En {n} semanas',week:'Semana {n}',now:'Ahora',upNext:'Próxima',note:'La recompensa destacada se puede comprar una vez por semana. El seguimiento se guarda en este dispositivo y se reinicia cada semana.',source:'Wiki de Warframe · La Senda de Acero',zone:'Zona horaria'},
 pt:{title:'Honras do Percurso de Aço',subtitle:'Rotação de recompensas de Teshin a cada oito semanas. Reinício: segunda-feira às 00:00 UTC.',cycle:'Rotação de 8 semanas',current:'Recompensa desta semana',next:'Recompensa da próxima semana',essence:'Essência de Aço',mark:'Marcar como comprado nesta semana',marked:'Comprado nesta semana',reset:'A rotação muda em',schedule:'Calendário de oito semanas',scheduleDesc:'Esta semana e as próximas sete',umbra:'Forma Umbra',thisWeek:'Disponível nesta semana',inWeeks:'Em {n} semanas',week:'Semana {n}',now:'Agora',upNext:'Próxima',note:'A recompensa especial pode ser comprada uma vez por semana. O registro fica neste dispositivo e é reiniciado semanalmente.',source:'Wiki do Warframe · O Percurso de Aço',zone:'Fuso horário'},
 fr:{title:'Honneurs de la Route de l’Acier',subtitle:'Rotation des récompenses de Teshin sur huit semaines. Réinitialisation : lundi à 00 h 00 UTC.',cycle:'Cycle de 8 semaines',current:'Récompense de cette semaine',next:'Récompense de la semaine prochaine',essence:'Essence d’acier',mark:'Marquer comme acheté cette semaine',marked:'Acheté cette semaine',reset:'Prochain changement dans',schedule:'Calendrier de huit semaines',scheduleDesc:'Cette semaine et les sept suivantes',umbra:'Forma Umbra',thisWeek:'Disponible cette semaine',inWeeks:'Dans {n} semaines',week:'Semaine {n}',now:'Actuelle',upNext:'Suivante',note:'Une seule récompense vedette peut être achetée par semaine. Le suivi est conservé sur cet appareil et réinitialisé chaque semaine.',source:'Wiki Warframe · La Route de l’Acier',zone:'Fuseau horaire'},
 de:{title:'Stahlpfad-Ehrungen',subtitle:'Teshins Belohnungsrotation im Acht-Wochen-Takt. Wechsel: Montag um 00:00 UTC.',cycle:'8-Wochen-Rotation',current:'Belohnung dieser Woche',next:'Belohnung nächster Woche',essence:'Stahl-Essenz',mark:'Als diese Woche gekauft markieren',marked:'Diese Woche gekauft',reset:'Nächster Wechsel in',schedule:'Acht-Wochen-Übersicht',scheduleDesc:'Diese und die nächsten sieben Wochen',umbra:'Umbra-Forma',thisWeek:'Diese Woche erhältlich',inWeeks:'In {n} Wochen',week:'Woche {n}',now:'Aktuell',upNext:'Nächste',note:'Das wöchentliche Sonderangebot kann einmal gekauft werden. Der Kaufstatus bleibt auf diesem Gerät und wird jede Woche zurückgesetzt.',source:'Warframe-Wiki · Der Stahlpfad',zone:'Zeitzone'},
 it:{title:'Onori della Via d’Acciaio',subtitle:'Rotazione delle ricompense di Teshin su otto settimane. Ripristino: lunedì alle 00:00 UTC.',cycle:'Rotazione di 8 settimane',current:'Ricompensa di questa settimana',next:'Ricompensa della prossima settimana',essence:'Essenza d’Acciaio',mark:'Segna come acquistato questa settimana',marked:'Acquistato questa settimana',reset:'Cambio rotazione tra',schedule:'Calendario di otto settimane',scheduleDesc:'Questa settimana e le sette successive',umbra:'Forma Umbra',thisWeek:'Disponibile questa settimana',inWeeks:'Tra {n} settimane',week:'Settimana {n}',now:'Adesso',upNext:'Prossima',note:'La ricompensa speciale può essere acquistata una volta a settimana. Lo stato viene salvato su questo dispositivo e si azzera ogni settimana.',source:'Wiki Warframe · La Via d’Acciaio',zone:'Fuso orario'},
 pl:{title:'Nagrody Drogi Stali',subtitle:'Ośmiotygodniowa rotacja nagród Teshina. Reset: poniedziałek o 00:00 UTC.',cycle:'Rotacja 8-tygodniowa',current:'Nagroda w tym tygodniu',next:'Nagroda w przyszłym tygodniu',essence:'Stalowa Esencja',mark:'Oznacz jako kupione w tym tygodniu',marked:'Kupione w tym tygodniu',reset:'Zmiana rotacji za',schedule:'Plan na osiem tygodni',scheduleDesc:'Obecny i siedem kolejnych tygodni',umbra:'Forma Umbra',thisWeek:'Dostępna w tym tygodniu',inWeeks:'Za {n} tygodni',week:'Tydzień {n}',now:'Teraz',upNext:'Następna',note:'Wyróżnioną nagrodę można kupić raz w tygodniu. Status zakupu jest zapisywany na tym urządzeniu i resetowany co tydzień.',source:'Wiki Warframe · Droga Stali',zone:'Strefa czasowa'},
 ru:{title:'Награды Стального Пути',subtitle:'Восьминедельная ротация наград Тешина. Сброс: понедельник, 00:00 UTC.',cycle:'Цикл 8 недель',current:'Награда этой недели',next:'Награда следующей недели',essence:'Эссенция стали',mark:'Отметить покупку на этой неделе',marked:'Куплено на этой неделе',reset:'До смены ротации',schedule:'Расписание на восемь недель',scheduleDesc:'Текущая и следующие семь недель',umbra:'Форма: Умбра',thisWeek:'Доступно на этой неделе',inWeeks:'Через {n} нед.',week:'Неделя {n}',now:'Сейчас',upNext:'Далее',note:'Особую награду можно купить один раз в неделю. Отметка хранится на этом устройстве и сбрасывается еженедельно.',source:'Вики Warframe · Стальной Путь',zone:'Часовой пояс'},
 zh:{title:'钢铁之路荣誉奖励',subtitle:'Teshin 的八周奖励轮换。每周一 00:00 UTC 刷新。',cycle:'八周轮换',current:'本周奖励',next:'下周奖励',essence:'钢铁精华',mark:'标记本周已购买',marked:'本周已购买',reset:'距离下次轮换',schedule:'八周轮换日历',scheduleDesc:'本周和未来七周',umbra:'Umbra Forma',thisWeek:'本周可兑换',inWeeks:'{n} 周后',week:'第 {n} 周',now:'本周',upNext:'下周',note:'每周精选奖励限购一次。购买记录仅保存在本设备上，每周自动重置。',source:'Warframe Wiki · 钢铁之路',zone:'时区'},
 ja:{title:'鋼の道の栄誉報酬',subtitle:'Teshinの8週間報酬ローテーション。毎週月曜日00:00 UTCに更新。',cycle:'8週間ローテーション',current:'今週の報酬',next:'来週の報酬',essence:'スティール・エッセンス',mark:'今週購入済みにする',marked:'今週購入済み',reset:'次の更新まで',schedule:'8週間の予定',scheduleDesc:'今週とこれからの7週間',umbra:'Umbra Forma',thisWeek:'今週入手可能',inWeeks:'あと{n}週間',week:'第{n}週',now:'今週',upNext:'来週',note:'週替わり報酬は毎週1回だけ購入できます。購入記録はこの端末に保存され、毎週リセットされます。',source:'Warframe Wiki · 鋼の道',zone:'タイムゾーン'},
 ar:{title:'مكافآت مسار الفولاذ',subtitle:'دورة مكافآت تيشين على مدى ثمانية أسابيع. التجديد يوم الاثنين الساعة 00:00 بالتوقيت العالمي.',cycle:'دورة من 8 أسابيع',current:'مكافأة هذا الأسبوع',next:'مكافأة الأسبوع القادم',essence:'جوهر الفولاذ',mark:'تحديد أنها اشتريت هذا الأسبوع',marked:'تم شراؤها هذا الأسبوع',reset:'موعد التغيير بعد',schedule:'جدول الأسابيع الثمانية',scheduleDesc:'هذا الأسبوع والأسابيع السبعة التالية',umbra:'أمبرا فورما',thisWeek:'متاحة هذا الأسبوع',inWeeks:'بعد {n} أسابيع',week:'الأسبوع {n}',now:'الآن',upNext:'التالي',note:'يمكن شراء المكافأة المميزة مرة واحدة كل أسبوع. تُحفظ حالة الشراء على هذا الجهاز وتُصفّر أسبوعيًا.',source:'ويكي Warframe · مسار الفولاذ',zone:'المنطقة الزمنية'}
};
function lang(){return TEXT[document.documentElement.lang]||TEXT.en}
function t(key){return lang()[key]||TEXT.en[key]||key}
function date(ts,opts){
 try{if(window.codexTime?.format)return window.codexTime.format(ts,opts);
   return new Intl.DateTimeFormat(document.documentElement.lang||'en',{...opts,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}).format(new Date(ts));}
 catch{return new Date(ts).toUTCString()}
}
const dateOpts={weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'};
const shortOpts={month:'short',day:'numeric'};
const stateAt=now=>{
 const delta=Math.floor((now-REFERENCE)/WEEK);
 return {number:((7+delta)%8+8)%8,start:REFERENCE+delta*WEEK, end:REFERENCE+(delta+1)*WEEK};
};
let currentWeek=Number.NaN;
const PURCHASE_KEY='codex-teshin-weekly-purchase-v1';
function purchased(week){try{const data=JSON.parse(localStorage.getItem(PURCHASE_KEY)||'{}');return data.start===week&&data.bought===true;}catch{return false}}
function savePurchase(start,bought){try{localStorage.setItem(PURCHASE_KEY,JSON.stringify({start,bought}))}catch{}}
function el(tag,cls,txt){const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node}
function formatDuration(ms){let left=Math.max(0,Math.ceil(ms/1000));const days=Math.floor(left/86400);left%=86400;const hours=Math.floor(left/3600);left%=3600;const minutes=Math.floor(left/60),secs=left%60;
 return `${days}d ${String(hours).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m ${String(secs).padStart(2,'0')}s`;
}
function render(){
 const now=Date.now(),w=stateAt(now),n=REWARDS[w.number],next=REWARDS[(w.number+1)%8];currentWeek=w.start;
 $('teshinTitle').textContent=t('title');$('teshinSubtitle').textContent=t('subtitle');$('teshinCycleTag').textContent=t('cycle');
 $('teshinCurrentHeading').textContent=t('current');$('teshinNextHeading').textContent=t('next');
 $('teshinCurrentName').textContent=rivenUi(n.name);$('teshinNextName').textContent=rivenUi(next.name);
 $('teshinCurrentCost').textContent=String(n.price);$('teshinNextCost').textContent=String(next.price);
 $('teshinEssenceLabel').textContent=t('essence');$('teshinNextEssenceLabel').textContent=t('essence');
 $('teshinWeekNumber').textContent=t('week').replace('{n}',String(w.number+1));
 $('teshinResetLabel').textContent=t('reset');$('teshinScheduleTitle').textContent=t('schedule');$('teshinScheduleDesc').textContent=t('scheduleDesc');
 $('teshinResetDate').textContent=date(w.end,dateOpts);$('teshinCurrentDates').textContent=date(w.start,shortOpts)+' – '+date(w.end,shortOpts);
 $('teshinNote').textContent=t('note');$('teshinSourceLink').textContent=t('source');
 $('teshinTimezone').textContent=t('zone')+': '+(window.codexTime?.zone?.()||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC').replaceAll('_',' ');
 const purchasedBox=$('teshinPurchased');purchasedBox.checked=purchased(w.start);$('teshinPurchasedLabel').textContent=t(purchasedBox.checked?'marked':'mark');
 const umbra=(8-w.number)%8;
 $('teshinNextUmbra').textContent=t('umbra')+': '+(umbra===0?t('thisWeek'):t('inWeeks').replace('{n}',String(umbra)));
 const grid=$('teshinWeeks');grid.replaceChildren();
 for(let step=0;step<8;step++){
  const i=(w.number+step)%8,reward=REWARDS[i],start=w.start+step*WEEK;
  const card=el('article','teshin-week'+(step===0?' current':step===1?' next':''));
  const head=el('div','teshin-week-header');head.append(el('span','',t('week').replace('{n}',String(i+1))));
  if(step<=1)head.append(el('b','',t(step===0?'now':'upNext')));
  card.append(head,el('div','teshin-week-name',rivenUi(reward.name)));
  const price=el('div','teshin-week-price');price.append(el('strong','',String(reward.price)),document.createTextNode(t('essence')));card.append(price);
  card.append(el('div','teshin-week-date',date(start,dateOpts)));grid.append(card);
 }
 tick();
}
function tick(){const now=Date.now();if(!Number.isFinite(currentWeek)||stateAt(now).start!==currentWeek){render();return}
 $('teshinCountdown').textContent=formatDuration(stateAt(now).end-now);
}
$('teshinPurchased').addEventListener('change',event=>{
 const w=stateAt(Date.now());if(w.start!==currentWeek){render();return}
 savePurchase(w.start,!!event.target.checked);$('teshinPurchasedLabel').textContent=t(event.target.checked?'marked':'mark');
});
document.addEventListener('codex-language-changed',render);
document.addEventListener('codex-timezone-change',render);
document.addEventListener('calculator-view-change',event=>{if(event.detail?.view==='teshin')render()});
render();setInterval(()=>{if(document.documentElement.getAttribute('data-calculator-view')==='teshin')tick()},1000);
})();
