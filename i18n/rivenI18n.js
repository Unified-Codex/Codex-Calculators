
(function(){
'use strict';
const KEYS=["Language", "Auto (Browser)", "Themes", "Patch Notes", "Riven Stat Range Calculator", "Pick the weapon type, riven layout and stats to see the exact roll range for each stat.", "Join The Discord!", "Become a Youtube Member", "Weapon name (optional, fills in the weapon type)", "Weapon type", "Riven layout", "Stats on the riven", "Clear All", "Copy Stats", "Save Setup", "Load Setup", "Copy Riven Code", "Import Riven Code", "View Spliced Stats Combos", "Spliced stat combinations", "Search version or keyword…", "Read Older Patchnotes", "Close", "Later", "Update Now", "A calculator update is ready.", "Refresh to use the latest version; your locally saved setups will stay on this device.", "Get Mobile App Version", "Website View Counter", "Saved Configurations", "Rifle", "Shotgun", "Pistol", "Archgun", "Melee / Zaw", "Major Updates", "Chapter Update", "Micro Update", "Search patch notes by version or keyword", "Start typing, e.g. Soma Prime"];
const PACKS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"PACKS")).map(([lang,pack])=>[lang,pack.PACKS]));

const AR_EXTRA={
 'Base stat values':'قيم الإحصائيات الأساسية','Show Base Stat Values':'عرض قيم الإحصائيات الأساسية',
 'Positive Ranges':'النطاقات الموجبة','Negative Ranges':'النطاقات السالبة',
 'Stat':'الإحصائية','Base':'الأساس','Positive':'موجب','Negative':'سالب','Center':'المتوسط',
 'Multishot':'تعدد الطلقات','Critical Chance':'فرصة الضربة الحرجة','Critical Damage':'ضرر الضربة الحرجة',
 'Status Chance':'فرصة الحالة','Status Duration':'مدة الحالة','Status Damage':'ضرر الحالة',
 'Damage / Melee Damage':'الضرر / ضرر القتال القريب','Fire Rate / Attack Speed':'معدل الإطلاق / سرعة الهجوم',
 'Damage':'الضرر','Melee Damage':'ضرر القتال القريب','Fire Rate':'معدل الإطلاق','Attack Speed':'سرعة الهجوم',
 'Heat Damage':'ضرر الحرارة','Cold Damage':'ضرر البرودة','Electricity Damage':'ضرر الكهرباء',
 'Toxin Damage':'ضرر السم','Blast Damage':'ضرر الانفجار','Corrosive Damage':'ضرر التآكل',
 'Gas Damage':'ضرر الغاز','Magnetic Damage':'ضرر المغناطيسية','Radiation Damage':'ضرر الإشعاع','Viral Damage':'ضرر الفيروس',
 'Impact Damage':'ضرر الصدمة','Puncture Damage':'ضرر الثقب','Slash Damage':'ضرر القطع',
 'Weapon Recoil':'ارتداد السلاح','Reload Speed':'سرعة إعادة التلقيم',
 'Projectile Speed':'سرعة المقذوف','Ammo Efficiency':'كفاءة الذخيرة',
 'Reload While Holstered':'إعادة التلقيم أثناء حمل سلاح آخر',
 'Weakpoint Critical Chance':'فرصة الضربة الحرجة لنقطة الضعف','Weakpoint Damage':'ضرر نقطة الضعف',
 'Punch Through':'اختراق الأهداف','Magazine Capacity':'سعة المخزن','Maximum Ammo':'الذخيرة القصوى',
 'Zoom':'التكبير','Initial Combo':'المجموعة الأولية','Combo Duration':'مدة المجموعة',
 'Range':'المدى','Melee Range':'مدى القتال القريب','Heavy Attack Efficiency':'كفاءة الهجوم الثقيل',
 'Finisher Damage':'ضرر الضربة القاضية','Slide Critical Chance':'فرصة الضربة الحرجة أثناء الانزلاق',
 'Damage vs Grineer':'الضرر ضد غرينير','Damage vs Corpus':'الضرر ضد كوربس',
 'Damage vs Infested':'الضرر ضد المصابين','Damage vs Orokin':'الضرر ضد أوروكين',
 'Damage vs Sentient':'الضرر ضد سنتينت','Damage vs Murmur':'الضرر ضد مورمر',
 'Damage vs Techrot':'الضرر ضد تيكروت','Damage vs Scaldra':'الضرر ضد سكالدرَا',
 'How Do Rivens Work?':'كيف تعمل الريفن؟','The whole formula':'المعادلة الكاملة',
 'Final value = base value × layout multiplier':'القيمة النهائية = القيمة الأساسية × معامل التكوين',
 'Layout':'التكوين','What it means':'ما الذي يعنيه',
 'none':'لا يوجد',
 'Switch between positive and negative ranges, then pick a weapon category to see its base values and roll ranges for every riven layout.':'بدّل بين النطاقات الموجبة والسالبة، ثم اختر فئة السلاح لعرض القيم الأساسية ونطاقات اللف لكل تكوين ريفن.',
 '2 pos, 0 neg':'٢ موجب، ٠ سالب','2 pos, 1 neg':'٢ موجب، ١ سالب',
 '3 pos, 0 neg':'٣ موجب، ٠ سالب','3 pos, 1 neg':'٣ موجب، ١ سالب',
 'Positive 1':'موجب ١','Positive 2':'موجب ٢','Positive 3':'موجب ٣','Negative 1':'سالب ١',
 'Major Updates':'إصدار رئيسي','Chapter Update':'تحديث الفصل','Micro Update':'تحديث مصغّر',
 'Select a stat':'اختر إحصائية','Search stats':'ابحث عن إحصائية',
 'Critical Chance is doubled for heavy attacks':'تتضاعف فرصة الضربة الحرجة في الهجمات الثقيلة',
 'Positive ranges are base × layout multiplier × 0.9 to 1.1.':'النطاقات الموجبة = القيمة الأساسية × معامل التكوين × ٠٫٩ إلى ١٫١.',
 'Rifle':'بندقية','Shotgun':'بندقية خرطوش','Pistol':'مسدس','Archgun':'سلاح آرك','Melee / Zaw':'قتال قريب / زاو',
 'Bows have their fire rate base doubled.':'يتضاعف معدل الإطلاق الأساسي للأقواس.',
 'Weapon Recoil is shown the way the game displays it.':'يُعرض ارتداد السلاح بالطريقة نفسها التي يظهر بها داخل اللعبة.'
};
Object.assign(AR_EXTRA, {"Final value = base value × layout multiplier × roll": "القيمة النهائية = القيمة الأساسية × معامل التكوين × قيمة اللفة", "Every riven stat is these three numbers multiplied together. Only the roll is random.": "تُحسب كل خاصية في الريفن بضرب هذه القيم الثلاث بعضها في بعض. قيمة اللفة وحدها عشوائية.", "Step 1: Base value": "الخطوة ١: القيمة الأساسية", "Each stat has a base value that depends on the weapon category. Rifle damage is 198%, rifle critical chance is about 180%, and so on. Shotguns, pistols, archguns and melee weapons each have their own base values, and some stats only exist on certain categories. The full list is in the Show Base Stat Values table.": "لكل خاصية قيمة أساسية تختلف باختلاف فئة السلاح. تبلغ القيمة الأساسية لضرر البنادق 198%، ولفرصة الضربة الحرجة فيها نحو 180%، وهكذا. للبنادق الخرطوشية والمسدسات وأسلحة آرك وأسلحة القتال القريب قيم أساسية خاصة بها، وبعض الخصائص متاحة لفئات محددة فقط. يمكنك الاطلاع على القائمة الكاملة في جدول «عرض القيم الأساسية».", "Step 2: Layout multiplier": "الخطوة ٢: معامل التكوين", "How many positive and negative stats the riven has changes how strong each stat is. The multiplier is the same for every positive stat on the riven, and the negative stat has its own value.": "يؤثر عدد الخصائص الموجبة والسالبة في الريفن على قوة كل خاصية. تتشارك جميع الخصائص الموجبة معاملًا واحدًا، بينما للخاصية السالبة معامل مستقل.", "Each stat is at 99% of base value": "تساوي كل خاصية 99% من قيمتها الأساسية", "Each stat is boosted to 123.75% of base value": "ترتفع كل خاصية إلى 123.75% من قيمتها الأساسية", "Each stat is 75% of base value": "تساوي كل خاصية 75% من قيمتها الأساسية", "Each stat is at 93.75% of base value": "تساوي كل خاصية 93.75% من قيمتها الأساسية", "Adding a negative boosts every positive by 25% compared to the same riven without one: 0.99 × 1.25 = 1.2375 and 0.75 × 1.25 = 0.9375.": "تزيد إضافة خاصية سالبة قوة كل خاصية موجبة بنسبة 25% مقارنة بالتكوين نفسه من دون خاصية سالبة: 0.99 × 1.25 = 1.2375، و0.75 × 1.25 = 0.9375.", "Step 3: The random roll": "الخطوة ٣: اللفة العشوائية", "Each stat rolls between 90% and 110% of its value, independently. That is where the min and max you see in the calculator come from: multiply by 0.9 for the lowest roll and by 1.1 for the highest.": "تتراوح اللفة العشوائية لكل خاصية على حدة بين 90% و110% من قيمتها. ومن هنا يأتي الحد الأدنى والأقصى في الحاسبة: اضرب في 0.9 للحصول على أدنى قيمة، وفي 1.1 للحصول على أعلاها.", "Putting it together": "تطبيق المعادلة", "Take the stat's base value for your weapon category, multiply by the layout multiplier to get the center value, then apply the 0.9 to 1.1 roll for the low and high ends.": "ابدأ بالقيمة الأساسية للخاصية حسب فئة السلاح، واضربها في معامل التكوين للحصول على القيمة الوسطية، ثم طبّق معامل اللفة من 0.9 إلى 1.1 لحساب الحدين الأدنى والأقصى.", "Worked example": "مثال محلول", "A rifle riven with 3 positive and 1 negative stat.": "ريڤن لبندقية يحتوي على ثلاث خصائص موجبة وخاصية سالبة واحدة.", "Positive: damage (198% base)": "خاصية موجبة: الضرر (القيمة الأساسية 198%)", "Negative: a stat with a 108% base": "خاصية سالبة: خاصية قيمتها الأساسية 108%", "198 × 0.9375 = 185.6% center": "198 × 0.9375 = 185.6% قيمة وسطية", "108 × -0.75 = -81% center": "108 × -0.75 = -81% قيمة وسطية", "Low roll: 185.6 × 0.9 = 167.1%": "أدنى لفة: 185.6 × 0.9 = 167.1%", "High roll: 185.6 × 1.1 = 204.2%": "أعلى لفة: 185.6 × 1.1 = 204.2%", "Low roll: -81 × 0.9 = -72.9%": "أدنى لفة: -81 × 0.9 = -72.9%", "High roll: -81 × 1.1 = -89.1%": "أعلى لفة: -81 × 1.1 = -89.1%", "The negative uses its own value from the layout table, which is why it has a separate multiplier from the positives.": "تستخدم الخاصية السالبة معاملها المخصص في جدول التكوين، لذلك يختلف معاملها عن معامل الخصائص الموجبة.", "Negative ranges use the layout's negative multiplier (base × multiplier × 0.9 to 1.1) and are listed from the weakest roll to the strongest.": "تستخدم النطاقات السالبة معامل التكوين السالب (القيمة الأساسية × المعامل × 0.9 إلى 1.1)، وتُعرض من اللفة الأضعف إلى الأقوى.", "Positive ranges are base × layout multiplier × 0.9 to 1.1.": "النطاقات الموجبة = القيمة الأساسية × معامل التكوين × قيمة اللفة من 0.9 إلى 1.1."});
KEYS.push(...Object.keys(AR_EXTRA).filter(k=>!KEYS.includes(k)));
PACKS.ar.push(...[]);
const maps=Object.fromEntries(Object.entries(PACKS).map(([lang,values])=>[lang,Object.fromEntries(KEYS.map((key,i)=>[key,values[i]]))]));
Object.assign(maps.ar,AR_EXTRA);

for(const [lang,entries] of Object.entries(RIVEN_LONG_EXTRA)){Object.assign(maps[lang],entries);}
for(const key of ["The whole formula", "Final value = base value × layout multiplier × roll", "Every riven stat is these three numbers multiplied together. Only the roll is random.", "Step 1: Base value", "Each stat has a base value that depends on the weapon category. Rifle damage is 198%, rifle critical chance is about 180%, and so on. Shotguns, pistols, archguns and melee weapons each have their own base values, and some stats only exist on certain categories. The full list is in the Show Base Stat Values table.", "Step 2: Layout multiplier", "How many positive and negative stats the riven has changes how strong each stat is. The multiplier is the same for every positive stat on the riven, and the negative stat has its own value.", "What it means", "Each stat is at 99% of base value", "Each stat is boosted to 123.75% of base value", "Each stat is 75% of base value", "Each stat is at 93.75% of base value", "Adding a negative boosts every positive by 25% compared to the same riven without one: 0.99 × 1.25 = 1.2375 and 0.75 × 1.25 = 0.9375.", "Step 3: The random roll", "Each stat rolls between 90% and 110% of its value, independently. That is where the min and max you see in the calculator come from: multiply by 0.9 for the lowest roll and by 1.1 for the highest.", "Putting it together", "Take the stat's base value for your weapon category, multiply by the layout multiplier to get the center value, then apply the 0.9 to 1.1 roll for the low and high ends.", "Worked example", "A rifle riven with 3 positive and 1 negative stat.", "Positive: damage (198% base)", "Negative: a stat with a 108% base", "The negative uses its own value from the layout table, which is why it has a separate multiplier from the positives.", "Positive ranges are base × layout multiplier × 0.9 to 1.1.", "Negative ranges use the layout's negative multiplier (base × multiplier × 0.9 to 1.1) and are listed from the weakest roll to the strongest.", "Positive ranges are base × layout multiplier × 0.9 to 1.1. Bows have their fire rate base doubled. Weapon Recoil is shown the way the game displays it.", "Low roll: 185.6 × 0.9 = 167.1%", "High roll: 185.6 × 1.1 = 204.2%", "Low roll: -81 × 0.9 = -72.9%", "High roll: -81 × 1.1 = -89.1%"]){if(!KEYS.includes(key))KEYS.push(key);}


// v4.3.4: complete-phrase translations for all supported languages.
const RIVEN_FULL_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"RIVEN_FULL_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.RIVEN_FULL_TRANSLATIONS]));

for(const [lang,entries] of Object.entries(RIVEN_FULL_TRANSLATIONS)){
  Object.assign(maps[lang],entries);
  for(const [key,value] of Object.entries(RIVEN_SPLICE_EXACT[lang]||{}))if(!maps[lang][key]||maps[lang][key]===key)maps[lang][key]=value;
  for(const [i,key] of RIVEN_BASE_TERMS.entries())if(!maps[lang][key]||maps[lang][key]===key)maps[lang][key]=RIVEN_STAT_TERMS[lang]?.[i]||key;
  for(const [i,key] of RIVEN_COMMON_KEYS.entries())if(!maps[lang][key]||maps[lang][key]===key)maps[lang][key]=RIVEN_COMMON_PACKS[lang]?.[i]||key;
  // Main type/category labels already have expert translations in PACKS.
  for(const key of ['Rifle','Shotgun','Pistol','Archgun','Melee / Zaw']){
    const index=KEYS.indexOf(key);
    if(index>=0 && PACKS[lang]?.[index])maps[lang][key]=PACKS[lang][index];
  }
}
// Display-friendly translations for additional category/optics labels.
Object.assign(maps.zh,{'Archgun':'Archwing 重型武器'});
Object.assign(maps.de,{'Archgun':'Archwing-Waffe','Zoom':'Vergrößerung'});
Object.assign(maps.es,{'Zoom':'Acercamiento'});
for(const key of Object.keys(RIVEN_FULL_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
const RIVEN_DIALOG_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"RIVEN_DIALOG_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.RIVEN_DIALOG_TRANSLATIONS]));

for(const [lang,items] of Object.entries(RIVEN_DIALOG_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of Object.keys(RIVEN_DIALOG_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
const RIVEN_COPY_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"RIVEN_COPY_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.RIVEN_COPY_TRANSLATIONS]));

for(const [lang,items] of Object.entries(RIVEN_COPY_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of Object.keys(RIVEN_COPY_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
const RIVEN_CARD_TYPE_LABELS={"ar":"بطاقة ريفن","es":"MOD RIVEN","pt":"MOD RIVEN","fr":"MOD RIVEN","de":"RIVEN-MOD","it":"MOD RIVEN","ru":"МОД РАЗЛОМА","pl":"MOD RIVEN","zh":"RIVEN 裂罅 MOD","ja":"Riven MOD"};
for(const [lang,value] of Object.entries(RIVEN_CARD_TYPE_LABELS))maps[lang]['RIVEN MOD']=value;
KEYS.push('RIVEN MOD');



/* Localized Patch Notes metadata. Shared with the normal translation walker. */
const RIVEN_PATCH_META_TRANSLATIONS={"ar":{"Total Visits (GoatCounter; updates may be delayed)":"إجمالي مشاهدات الموقع (GoatCounter؛ قد تتأخر التحديثات)","First Released:":"تاريخ الإصدار الأول:","Current Version:":"الإصدار الحالي:"},"es":{"Total Visits (GoatCounter; updates may be delayed)":"Visitas totales del sitio (GoatCounter; los datos pueden tardar en actualizarse)","First Released:":"Primer lanzamiento:","Current Version:":"Versión actual:"},"pt":{"Total Visits (GoatCounter; updates may be delayed)":"Total de visualizações do site (GoatCounter; a atualização pode demorar)","First Released:":"Primeiro lançamento:","Current Version:":"Versão atual:"},"fr":{"Total Visits (GoatCounter; updates may be delayed)":"Nombre total de vues du site (GoatCounter ; mise à jour parfois différée)","First Released:":"Première publication :","Current Version:":"Version actuelle :"},"de":{"Total Visits (GoatCounter; updates may be delayed)":"Gesamte Seitenaufrufe (GoatCounter; Aktualisierung möglicherweise verzögert)","First Released:":"Erstveröffentlichung:","Current Version:":"Aktuelle Version:"},"it":{"Total Visits (GoatCounter; updates may be delayed)":"Visualizzazioni totali del sito (GoatCounter; gli aggiornamenti potrebbero essere in ritardo)","First Released:":"Prima pubblicazione:","Current Version:":"Versione attuale:"},"ru":{"Total Visits (GoatCounter; updates may be delayed)":"Всего просмотров сайта (GoatCounter; данные могут обновляться с задержкой)","First Released:":"Первый выпуск:","Current Version:":"Текущая версия:"},"pl":{"Total Visits (GoatCounter; updates may be delayed)":"Łączna liczba odsłon strony (GoatCounter; aktualizacje mogą być opóźnione)","First Released:":"Pierwsze wydanie:","Current Version:":"Aktualna wersja:"},"zh":{"Total Visits (GoatCounter; updates may be delayed)":"网站总浏览量（GoatCounter；数据更新可能延迟）","First Released:":"首次发布：","Current Version:":"当前版本："},"ja":{"Total Visits (GoatCounter; updates may be delayed)":"サイト総閲覧数（GoatCounter・更新には時間差があります）","First Released:":"初回公開：","Current Version:":"現在のバージョン："}};
const RIVEN_SHARE_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"RIVEN_SHARE_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.RIVEN_SHARE_TRANSLATIONS]));

for(const [lang,items] of Object.entries(RIVEN_PATCH_META_TRANSLATIONS))Object.assign(maps[lang],items);
for(const [lang,items] of Object.entries(RIVEN_SHARE_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of Object.keys(RIVEN_PATCH_META_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
for(const key of Object.keys(RIVEN_SHARE_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
const CALC_VIEW_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"CALC_VIEW_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.CALC_VIEW_TRANSLATIONS]));

const RIVEN_GRADE_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"RIVEN_GRADE_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.RIVEN_GRADE_TRANSLATIONS]));

for(const [lang,items] of Object.entries(CALC_VIEW_TRANSLATIONS))Object.assign(maps[lang],items);
const CODEX_DEFAULT_TRANSLATIONS={"es":{"Set as default page":"Establecer como página predeterminada"},"pt":{"Set as default page":"Definir como página padrão"},"fr":{"Set as default page":"Définir comme page par défaut"},"ru":{"Set as default page":"Сделать страницей по умолчанию"},"de":{"Set as default page":"Als Standardseite festlegen"},"it":{"Set as default page":"Imposta come pagina predefinita"},"pl":{"Set as default page":"Ustaw jako stronę domyślną"},"zh":{"Set as default page":"设为默认页面"},"ja":{"Set as default page":"既定のページに設定"},"ar":{"Set as default page":"تعيين كصفحة افتراضية"}};
for(const [lang,entries] of Object.entries(CODEX_DEFAULT_TRANSLATIONS))Object.assign(maps[lang],entries);
if(!KEYS.includes("Set as default page"))KEYS.push("Set as default page");

for(const [lang,items] of Object.entries(RIVEN_GRADE_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of Object.keys(RIVEN_GRADE_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
for(const key of Object.keys(CALC_VIEW_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);

for(const [lang,items] of Object.entries(WEEKLY_LAUNCH_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of Object.keys(WEEKLY_LAUNCH_TRANSLATIONS.ar))if(!KEYS.includes(key))KEYS.push(key);
const CIRCUIT_HOME_TRANSLATIONS={"es":{"Circuit Calendar":"Calendario del Circuito","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Consulta rotaciones del Circuito normal y la Senda de Acero, y guarda tu lista de deseos."},"pt":{"Circuit Calendar":"Calendário do Circuito","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Veja rotações do Circuito Normal e do Caminho de Aço e salve sua lista de desejos."},"fr":{"Circuit Calendar":"Calendrier du Circuit","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Consultez les rotations du Circuit normal et de la Route de l’Acier et enregistrez vos souhaits."},"de":{"Circuit Calendar":"Circuit-Kalender","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Sieh dir kommende Rotationen des normalen Circuit und des Stählernen Pfads an und speichere deine Merkliste."},"it":{"Circuit Calendar":"Calendario Circuito","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Consulta le rotazioni del Circuito normale e del Percorso d’Acciaio e salva i preferiti."},"pl":{"Circuit Calendar":"Kalendarz Obwodu","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Sprawdź rotacje Obwodu zwykłego i Stalowej Ścieżki oraz zapisz listę życzeń."},"ru":{"Circuit Calendar":"Календарь Цепи","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"Просматривайте ротации обычной Цепи и Стального Пути и сохраняйте список желаний."},"zh":{"Circuit Calendar":"回廊轮换日历","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"查看普通回廊与钢铁之路回廊的轮换，并保存愿望清单。"},"ja":{"Circuit Calendar":"サーキットカレンダー","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"通常と鋼の道のりのローテーションを確認し、欲しい報酬を保存できます。"},"ar":{"Circuit Calendar":"تقويم الحلبة","See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.":"اطّلع على دورات الحلبة العادية والمسار الفولاذي واحفظ قائمة الرغبات."}};
for(const [lang,items] of Object.entries(CIRCUIT_HOME_TRANSLATIONS))Object.assign(maps[lang],items);
for(const key of ['Circuit Calendar','See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.'])if(!KEYS.includes(key))KEYS.push(key);
const RELIC_LAUNCH_TRANSLATIONS={"es":{"Relic Probability":"Probabilidad de reliquias","Calculate rare drop odds and compare Radshares with relic staggering.":"Calcula las probabilidades y compara Radshare con apertura escalonada."},"pt":{"Relic Probability":"Probabilidade de Relíquias","Calculate rare drop odds and compare Radshares with relic staggering.":"Calcule chances e compare Radshare com aberturas escalonadas."},"fr":{"Relic Probability":"Probabilités des reliques","Calculate rare drop odds and compare Radshares with relic staggering.":"Calculez les chances et comparez Radshare et ouverture échelonnée."},"de":{"Relic Probability":"Relikt-Wahrscheinlichkeit","Calculate rare drop odds and compare Radshares with relic staggering.":"Berechne Chancen und vergleiche Radshare mit Staffelung."},"it":{"Relic Probability":"Probabilità Reliquie","Calculate rare drop odds and compare Radshares with relic staggering.":"Calcola le probabilità e confronta Radshare e aperture a turni."},"pl":{"Relic Probability":"Szanse z reliktów","Calculate rare drop odds and compare Radshares with relic staggering.":"Oblicz szanse i porównaj Radshare z otwieraniem po kolei."},"ru":{"Relic Probability":"Шансы реликвий","Calculate rare drop odds and compare Radshares with relic staggering.":"Рассчитайте шансы и сравните Radshare с поочерёдным вскрытием."},"zh":{"Relic Probability":"遗物概率","Calculate rare drop odds and compare Radshares with relic staggering.":"计算掉落概率，比较全员同时开与轮流开。"},"ja":{"Relic Probability":"レリック確率","Calculate rare drop odds and compare Radshares with relic staggering.":"ドロップ確率を計算し同時開封と順番開封を比較。"},"ar":{"Relic Probability":"احتمالات الآثار","Calculate rare drop odds and compare Radshares with relic staggering.":"احسب الاحتمالات وقارن الفتح الجماعي بالفتح بالتناوب."}};
for(const [locale,items] of Object.entries(RELIC_LAUNCH_TRANSLATIONS))Object.assign(maps[locale],items);
for(const key of ['Relic Probability','Calculate rare drop odds and compare Radshares with relic staggering.'])if(!KEYS.includes(key))KEYS.push(key);
for(const [locale,wording] of Object.entries(GUNCO_HOME_TRANSLATIONS))Object.assign(maps[locale],wording);for(const key of ["Galvanized Gunco Chart", "Search weapon GunCO effects, damage interactions, and melee stance values.", "Type a weapon name (e.g. Acceltra, Cernos)...", "Timezone"])if(!KEYS.includes(key))KEYS.push(key);
// Homepage tool registry: every title and description is required in all supported languages.
const CODEX_TOOL_HOME_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"CODEX_TOOL_HOME_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.CODEX_TOOL_HOME_TRANSLATIONS]));

for(const [language,translations] of Object.entries(CODEX_TOOL_HOME_TRANSLATIONS))Object.assign(maps[language],translations);
for(const key of ["Rivens", "Calculate weapon Riven stat ranges, spliced combinations, and saved builds.", "Melee Duplicate", "Find the crit chance that maximizes average damage with Melee Duplicate.", "Weekly Tracker", "Check off Warframe weeklies, track shared Search Pulses, and automatically start fresh after each weekly reset.", "Relic Probability", "Calculate rare drop odds and compare Radshares with relic staggering.", "Circuit Calendar", "See current and upcoming Normal and Steel Path Circuit rotations, and save a reward wishlist.", "Coin Toss", "Lotus or Natah. Flip once or ten times.", "Nightwave Rank ETA", "Estimate when you'll reach your target Nightwave rank."])if(!KEYS.includes(key))KEYS.push(key);
const TESHIN_HOME_TRANSLATIONS=
{"es":{"Steel Path Honors":"Honores de la Senda de Acero","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Sigue las recompensas semanales de Teshin, su coste en Esencia de Acero y los reinicios."},"pt":{"Steel Path Honors":"Honras do Caminho de Aço","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Acompanhe as recompensas semanais de Teshin, os custos em Essência de Aço e as reinicializações."},"fr":{"Steel Path Honors":"Honneurs de la Route de l’Acier","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Suivez les récompenses hebdomadaires de Teshin, leurs coûts en Essence d’acier et les réinitialisations."},"de":{"Steel Path Honors":"Stahlpfad-Ehrungen","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Verfolge Teshins wöchentliche Belohnungen, Stahl-Essenz-Kosten und Zurücksetzungen."},"it":{"Steel Path Honors":"Onori della Via d’Acciaio","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Segui le ricompense settimanali di Teshin, i costi in Essenza d’Acciaio e i reset."},"pl":{"Steel Path Honors":"Nagrody Drogi Stali","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Śledź cotygodniowe nagrody Teshina, koszty Stalowej Esencji i reset."},"ru":{"Steel Path Honors":"Награды Стального Пути","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Отслеживайте еженедельные награды Тешина, стоимость в Стальной эссенции и сбросы."},"zh":{"Steel Path Honors":"钢铁之路荣誉奖励","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"追踪 Teshin 的每周奖励、钢铁精华价格和刷新时间。"},"ja":{"Steel Path Honors":"鋼の道の栄誉報酬","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"Teshinの週間報酬、スティール・エッセンスの必要数と更新時刻を確認。"},"ar":{"Steel Path Honors":"مكافآت مسار الفولاذ","Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.":"تابع مكافآت تيشين الأسبوعية وتكلفتها من جوهر الفولاذ ومواعيد التجديد."}};
for(const [language,entries] of Object.entries(TESHIN_HOME_TRANSLATIONS))Object.assign(maps[language],entries);
for(const key of ['Steel Path Honors','Track Teshin’s current and upcoming weekly rewards, Steel Essence costs, and resets.'])if(!KEYS.includes(key))KEYS.push(key);

// Every new tool uses the homepage language choice. Keep translations complete before release.
const CODEX_NEW_TOOL_I18N=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"CODEX_NEW_TOOL_I18N")).map(([lang,pack])=>[lang,pack.CODEX_NEW_TOOL_I18N]));

for(const [code,labels] of Object.entries(CODEX_NEW_TOOL_I18N)){
  Object.assign(maps[code],labels);
  for(const label of Object.keys(labels))if(!KEYS.includes(label))KEYS.push(label);
}

const CODEX_CHALLENGE_TRANSLATIONS=Object.fromEntries(Object.entries(window.codexPacks).filter(([,pack])=>Object.hasOwn(pack,"CODEX_CHALLENGE_TRANSLATIONS")).map(([lang,pack])=>[lang,pack.CODEX_CHALLENGE_TRANSLATIONS]));

for(const [code,labels] of Object.entries(CODEX_CHALLENGE_TRANSLATIONS)){
  Object.assign(maps[code],labels);
  for(const label of Object.keys(labels))if(!KEYS.includes(label))KEYS.push(label);
}
// In-game names reviewed against the English, pt-BR and Russian string IDs.

for(const [code,labels] of Object.entries(CODEX_GAME_TERMS)){
  Object.assign(maps[code]??={},labels);
  for(const label of Object.keys(labels))if(!KEYS.includes(label))KEYS.push(label);
}
window.rivenLongTranslate = text => (maps[active]||{})[text] || text;
window.rivenLocalizeCodeError=msg=>{if(active==='en')return msg;return maps[active]?.[msg]||maps[active]?.['Could not import this code. Check the code and calculator version.']||msg;};
const select=document.getElementById('rivenLanguage');
const STORAGE='riven-language-preference';
let preferred='auto';try{preferred=localStorage.getItem(STORAGE)||'auto'}catch(e){}
if(!['auto','en',...Object.keys(PACKS)].includes(preferred))preferred='auto';
select.value=preferred;
function browserLang(){const choices=[...(navigator.languages||[]),navigator.language||'en'];for(const value of choices){const lang=String(value).toLowerCase().split('-')[0];if(PACKS[lang]||lang==='en')return lang}return 'en'}
let active=preferred==='auto'?browserLang():preferred;
window.codexResolvedLanguage=()=>active;
window.codexSupportedLanguages=Object.freeze(['en',...Object.keys(PACKS)]);
const original=new WeakMap();
const attrOriginal=new WeakMap();
const skip='script,style,code,pre,textarea,#patchNotesList,#olderPatchNotes,#patchSearchResults,#setupDialogContent,[data-relic-i18n],[data-relic-option],#relicSummary,#relicTakeaway';
function translateText(node){if(!node.parentElement||node.parentElement.closest(skip))return;const originalText=original.has(node)?original.get(node):node.nodeValue;const clean=originalText.trim();if(!KEYS.includes(clean)&&!(active==='ar'&&(/^[+-]?\d+(?:[.,]\d+)?%\s+to\s+[+-]?\d+(?:[.,]\d+)?%$/.test(clean)||/^Positive\s*·\s*base\s*[\d.]+%$/.test(clean)||/^Negative\s*·\s*base\s*[\d.]+%$/.test(clean))))return;if(!original.has(node))original.set(node,originalText);let value=(maps[active]||{})[clean]||clean;if(active==='ar'&&value===clean){if(/^Positive\s*·\s*base\s*[\d.]+%$/.test(clean))value=clean.replace('Positive · base','موجب · الأساس');if(/^Negative\s*·\s*base\s*[\d.]+%$/.test(clean))value=clean.replace('Negative · base','سالب · الأساس');} const result=originalText.replace(clean,value);if(node.nodeValue!==result)node.nodeValue=result}
function translateAttributes(el){if(el.matches(skip)||el.closest(skip))return;let orig=attrOriginal.get(el);if(!orig){orig={};for(const name of ['placeholder','title','aria-label'])if(el.hasAttribute(name))orig[name]=el.getAttribute(name);attrOriginal.set(el,orig)}for(const [name,value] of Object.entries(orig)){const translated=(maps[active]||{})[value]||value;if(el.getAttribute(name)!==translated)el.setAttribute(name,translated)}}
function walk(root){if(root.nodeType===3){translateText(root);return}if(root.nodeType!==1)return;const el=root;if(el.matches('script,style'))return;translateAttributes(el);const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(walker.nextNode())translateText(walker.currentNode);if(el.querySelectorAll)el.querySelectorAll('[placeholder],[title],[aria-label]').forEach(translateAttributes)}
let pending=false;const observer=new MutationObserver(()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;walk(document.body)})});
function update(){active=preferred==='auto'?browserLang():preferred;document.documentElement.lang=active;document.documentElement.dir=active==='ar'?'rtl':'ltr';walk(document.body);select.value=preferred;
const releaseDate=document.getElementById('patchFirstReleasedDate');
if(releaseDate){const locale=({zh:'zh-CN',pt:'pt-BR'}[active]||active);try{releaseDate.textContent=new Intl.DateTimeFormat(locale,{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,9,1)))}catch(e){releaseDate.textContent='October 2026'}}
}
function applyLanguage(){
  update();
  if(typeof render==='function')render();
  if(typeof renderBase==='function'&&!document.getElementById('bp')?.hidden)renderBase();
  if(typeof renderSplice==='function'&&!document.getElementById('spp')?.hidden)renderSplice();
  if(typeof renderPatchNotes==='function')renderPatchNotes();
  if(typeof filterPatchNotes==='function')filterPatchNotes();
  document.dispatchEvent(new CustomEvent('codex-language-changed',{detail:{language:active}}));
}
select.addEventListener('change',()=>{
  preferred=select.value;
  try{localStorage.setItem(STORAGE,preferred)}catch(e){}
  applyLanguage();
});
window.addEventListener('languagechange',()=>{
  if(preferred==='auto'&&browserLang()!==active)applyLanguage();
});
applyLanguage();observer.observe(document.body,{childList:true,subtree:true,characterData:true});
})();
