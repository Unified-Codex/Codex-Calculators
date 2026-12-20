
(()=>{'use strict';
const chooser=document.getElementById('codexTimezone');
const field=document.getElementById('codexTimezoneSearch');
const picker=document.getElementById('codexZonePicker');
const results=document.getElementById('codexTimezoneResults');
const toggle=document.getElementById('codexTimezoneToggle');
if(!chooser||!field||!picker||!results||!toggle)return;
const KEY='codex-timezone-preference-v1';
const clock=document.getElementById('codexClockFormat');
const browser=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{return 'UTC'}})();
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const alias={'America/New_York':'eastern est edt newyork nyc','America/Chicago':'central cst cdt','America/Denver':'mountain mst mdt','America/Los_Angeles':'pacific pst pdt la','America/Phoenix':'arizona mst','America/Toronto':'eastern canada','America/Vancouver':'pacific canada','Europe/London':'britain uk england bst gmt','Europe/Dublin':'ireland','Asia/Kolkata':'india ist','Asia/Tokyo':'japan jst','Asia/Singapore':'sgt','Asia/Dubai':'uae gulf','Australia/Sydney':'australia aest aedt','Pacific/Auckland':'new zealand nzst nzdt'};
// IANA zone.tab country codes and backward links. Keep distinct cities even at equal offsets.
// https://data.iana.org/time-zones/tzdb/zone.tab
const locations=`AD Europe/Andorra
AE Asia/Dubai
AF Asia/Kabul
AG America/Antigua
AI America/Anguilla
AL Europe/Tirane
AM Asia/Yerevan
AO Africa/Luanda
AQ Antarctica/McMurdo
AQ Antarctica/Casey
AQ Antarctica/Davis
AQ Antarctica/DumontDUrville
AQ Antarctica/Mawson
AQ Antarctica/Palmer
AQ Antarctica/Rothera
AQ Antarctica/Syowa
AQ Antarctica/Troll
AQ Antarctica/Vostok
AR America/Argentina/Buenos_Aires
AR America/Argentina/Cordoba
AR America/Argentina/Salta
AR America/Argentina/Jujuy
AR America/Argentina/Tucuman
AR America/Argentina/Catamarca
AR America/Argentina/La_Rioja
AR America/Argentina/San_Juan
AR America/Argentina/Mendoza
AR America/Argentina/San_Luis
AR America/Argentina/Rio_Gallegos
AR America/Argentina/Ushuaia
AS Pacific/Pago_Pago
AT Europe/Vienna
AU Australia/Lord_Howe
AU Antarctica/Macquarie
AU Australia/Hobart
AU Australia/Melbourne
AU Australia/Sydney
AU Australia/Broken_Hill
AU Australia/Brisbane
AU Australia/Lindeman
AU Australia/Adelaide
AU Australia/Darwin
AU Australia/Perth
AU Australia/Eucla
AW America/Aruba
AX Europe/Mariehamn
AZ Asia/Baku
BA Europe/Sarajevo
BB America/Barbados
BD Asia/Dhaka
BE Europe/Brussels
BF Africa/Ouagadougou
BG Europe/Sofia
BH Asia/Bahrain
BI Africa/Bujumbura
BJ Africa/Porto-Novo
BL America/St_Barthelemy
BM Atlantic/Bermuda
BN Asia/Brunei
BO America/La_Paz
BQ America/Kralendijk
BR America/Noronha
BR America/Belem
BR America/Fortaleza
BR America/Recife
BR America/Araguaina
BR America/Maceio
BR America/Bahia
BR America/Sao_Paulo
BR America/Campo_Grande
BR America/Cuiaba
BR America/Santarem
BR America/Porto_Velho
BR America/Boa_Vista
BR America/Manaus
BR America/Eirunepe
BR America/Rio_Branco
BS America/Nassau
BT Asia/Thimphu
BW Africa/Gaborone
BY Europe/Minsk
BZ America/Belize
CA America/St_Johns
CA America/Halifax
CA America/Glace_Bay
CA America/Moncton
CA America/Goose_Bay
CA America/Blanc-Sablon
CA America/Toronto
CA America/Iqaluit
CA America/Atikokan
CA America/Winnipeg
CA America/Resolute
CA America/Rankin_Inlet
CA America/Regina
CA America/Swift_Current
CA America/Edmonton
CA America/Cambridge_Bay
CA America/Inuvik
CA America/Vancouver
CA America/Creston
CA America/Dawson_Creek
CA America/Fort_Nelson
CA America/Whitehorse
CA America/Dawson
CC Indian/Cocos
CD Africa/Kinshasa
CD Africa/Lubumbashi
CF Africa/Bangui
CG Africa/Brazzaville
CH Europe/Zurich
CI Africa/Abidjan
CK Pacific/Rarotonga
CL America/Santiago
CL America/Coyhaique
CL America/Punta_Arenas
CL Pacific/Easter
CM Africa/Douala
CN Asia/Shanghai
CN Asia/Urumqi
CO America/Bogota
CR America/Costa_Rica
CU America/Havana
CV Atlantic/Cape_Verde
CW America/Curacao
CX Indian/Christmas
CY Asia/Nicosia
CY Asia/Famagusta
CZ Europe/Prague
DE Europe/Berlin
DE Europe/Busingen
DJ Africa/Djibouti
DK Europe/Copenhagen
DM America/Dominica
DO America/Santo_Domingo
DZ Africa/Algiers
EC America/Guayaquil
EC Pacific/Galapagos
EE Europe/Tallinn
EG Africa/Cairo
EH Africa/El_Aaiun
ER Africa/Asmara
ES Europe/Madrid
ES Africa/Ceuta
ES Atlantic/Canary
ET Africa/Addis_Ababa
FI Europe/Helsinki
FJ Pacific/Fiji
FK Atlantic/Stanley
FM Pacific/Chuuk
FM Pacific/Pohnpei
FM Pacific/Kosrae
FO Atlantic/Faroe
FR Europe/Paris
GA Africa/Libreville
GB Europe/London
GD America/Grenada
GE Asia/Tbilisi
GF America/Cayenne
GG Europe/Guernsey
GH Africa/Accra
GI Europe/Gibraltar
GL America/Nuuk
GL America/Danmarkshavn
GL America/Scoresbysund
GL America/Thule
GM Africa/Banjul
GN Africa/Conakry
GP America/Guadeloupe
GQ Africa/Malabo
GR Europe/Athens
GS Atlantic/South_Georgia
GT America/Guatemala
GU Pacific/Guam
GW Africa/Bissau
GY America/Guyana
HK Asia/Hong_Kong
HN America/Tegucigalpa
HR Europe/Zagreb
HT America/Port-au-Prince
HU Europe/Budapest
ID Asia/Jakarta
ID Asia/Pontianak
ID Asia/Makassar
ID Asia/Jayapura
IE Europe/Dublin
IL Asia/Jerusalem
IM Europe/Isle_of_Man
IN Asia/Kolkata
IO Indian/Chagos
IQ Asia/Baghdad
IR Asia/Tehran
IS Atlantic/Reykjavik
IT Europe/Rome
JE Europe/Jersey
JM America/Jamaica
JO Asia/Amman
JP Asia/Tokyo
KE Africa/Nairobi
KG Asia/Bishkek
KH Asia/Phnom_Penh
KI Pacific/Tarawa
KI Pacific/Kanton
KI Pacific/Kiritimati
KM Indian/Comoro
KN America/St_Kitts
KP Asia/Pyongyang
KR Asia/Seoul
KW Asia/Kuwait
KY America/Cayman
KZ Asia/Almaty
KZ Asia/Qyzylorda
KZ Asia/Qostanay
KZ Asia/Aqtobe
KZ Asia/Aqtau
KZ Asia/Atyrau
KZ Asia/Oral
LA Asia/Vientiane
LB Asia/Beirut
LC America/St_Lucia
LI Europe/Vaduz
LK Asia/Colombo
LR Africa/Monrovia
LS Africa/Maseru
LT Europe/Vilnius
LU Europe/Luxembourg
LV Europe/Riga
LY Africa/Tripoli
MA Africa/Casablanca
MC Europe/Monaco
MD Europe/Chisinau
ME Europe/Podgorica
MF America/Marigot
MG Indian/Antananarivo
MH Pacific/Majuro
MH Pacific/Kwajalein
MK Europe/Skopje
ML Africa/Bamako
MM Asia/Yangon
MN Asia/Ulaanbaatar
MN Asia/Hovd
MO Asia/Macau
MP Pacific/Saipan
MQ America/Martinique
MR Africa/Nouakchott
MS America/Montserrat
MT Europe/Malta
MU Indian/Mauritius
MV Indian/Maldives
MW Africa/Blantyre
MX America/Mexico_City
MX America/Cancun
MX America/Merida
MX America/Monterrey
MX America/Matamoros
MX America/Chihuahua
MX America/Ciudad_Juarez
MX America/Ojinaga
MX America/Mazatlan
MX America/Bahia_Banderas
MX America/Hermosillo
MX America/Tijuana
MY Asia/Kuala_Lumpur
MY Asia/Kuching
MZ Africa/Maputo
NA Africa/Windhoek
NC Pacific/Noumea
NE Africa/Niamey
NF Pacific/Norfolk
NG Africa/Lagos
NI America/Managua
NL Europe/Amsterdam
NO Europe/Oslo
NP Asia/Kathmandu
NR Pacific/Nauru
NU Pacific/Niue
NZ Pacific/Auckland
NZ Pacific/Chatham
OM Asia/Muscat
PA America/Panama
PE America/Lima
PF Pacific/Tahiti
PF Pacific/Marquesas
PF Pacific/Gambier
PG Pacific/Port_Moresby
PG Pacific/Bougainville
PH Asia/Manila
PK Asia/Karachi
PL Europe/Warsaw
PM America/Miquelon
PN Pacific/Pitcairn
PR America/Puerto_Rico
PS Asia/Gaza
PS Asia/Hebron
PT Europe/Lisbon
PT Atlantic/Madeira
PT Atlantic/Azores
PW Pacific/Palau
PY America/Asuncion
QA Asia/Qatar
RE Indian/Reunion
RO Europe/Bucharest
RS Europe/Belgrade
RU Europe/Kaliningrad
RU Europe/Moscow
UA Europe/Simferopol
RU Europe/Kirov
RU Europe/Volgograd
RU Europe/Astrakhan
RU Europe/Saratov
RU Europe/Ulyanovsk
RU Europe/Samara
RU Asia/Yekaterinburg
RU Asia/Omsk
RU Asia/Novosibirsk
RU Asia/Barnaul
RU Asia/Tomsk
RU Asia/Novokuznetsk
RU Asia/Krasnoyarsk
RU Asia/Irkutsk
RU Asia/Chita
RU Asia/Yakutsk
RU Asia/Khandyga
RU Asia/Vladivostok
RU Asia/Ust-Nera
RU Asia/Magadan
RU Asia/Sakhalin
RU Asia/Srednekolymsk
RU Asia/Kamchatka
RU Asia/Anadyr
RW Africa/Kigali
SA Asia/Riyadh
SB Pacific/Guadalcanal
SC Indian/Mahe
SD Africa/Khartoum
SE Europe/Stockholm
SG Asia/Singapore
SH Atlantic/St_Helena
SI Europe/Ljubljana
SJ Arctic/Longyearbyen
SK Europe/Bratislava
SL Africa/Freetown
SM Europe/San_Marino
SN Africa/Dakar
SO Africa/Mogadishu
SR America/Paramaribo
SS Africa/Juba
ST Africa/Sao_Tome
SV America/El_Salvador
SX America/Lower_Princes
SY Asia/Damascus
SZ Africa/Mbabane
TC America/Grand_Turk
TD Africa/Ndjamena
TF Indian/Kerguelen
TG Africa/Lome
TH Asia/Bangkok
TJ Asia/Dushanbe
TK Pacific/Fakaofo
TL Asia/Dili
TM Asia/Ashgabat
TN Africa/Tunis
TO Pacific/Tongatapu
TR Europe/Istanbul
TT America/Port_of_Spain
TV Pacific/Funafuti
TW Asia/Taipei
TZ Africa/Dar_es_Salaam
UA Europe/Kyiv
UG Africa/Kampala
UM Pacific/Midway
UM Pacific/Wake
US America/New_York
US America/Detroit
US America/Kentucky/Louisville
US America/Kentucky/Monticello
US America/Indiana/Indianapolis
US America/Indiana/Vincennes
US America/Indiana/Winamac
US America/Indiana/Marengo
US America/Indiana/Petersburg
US America/Indiana/Vevay
US America/Chicago
US America/Indiana/Tell_City
US America/Indiana/Knox
US America/Menominee
US America/North_Dakota/Center
US America/North_Dakota/New_Salem
US America/North_Dakota/Beulah
US America/Denver
US America/Boise
US America/Phoenix
US America/Los_Angeles
US America/Anchorage
US America/Juneau
US America/Sitka
US America/Metlakatla
US America/Yakutat
US America/Nome
US America/Adak
US Pacific/Honolulu
UY America/Montevideo
UZ Asia/Samarkand
UZ Asia/Tashkent
VA Europe/Vatican
VC America/St_Vincent
VE America/Caracas
VG America/Tortola
VI America/St_Thomas
VN Asia/Ho_Chi_Minh
VU Pacific/Efate
WF Pacific/Wallis
WS Pacific/Apia
YE Asia/Aden
YT Indian/Mayotte
ZA Africa/Johannesburg
ZM Africa/Lusaka
ZW Africa/Harare`.split('\n').map(line=>line.split(' '));
const oldNames={"Australia/ACT":"Australia/Sydney","Australia/LHI":"Australia/Lord_Howe","Australia/NSW":"Australia/Sydney","Australia/North":"Australia/Darwin","Australia/Queensland":"Australia/Brisbane","Australia/South":"Australia/Adelaide","Australia/Tasmania":"Australia/Hobart","Australia/Victoria":"Australia/Melbourne","Australia/West":"Australia/Perth","Australia/Yancowinna":"Australia/Broken_Hill","Brazil/Acre":"America/Rio_Branco","Brazil/DeNoronha":"America/Noronha","Brazil/East":"America/Sao_Paulo","Brazil/West":"America/Manaus","Canada/Atlantic":"America/Halifax","Canada/Central":"America/Winnipeg","Canada/Eastern":"America/Toronto","Canada/Mountain":"America/Edmonton","Canada/Newfoundland":"America/St_Johns","Canada/Pacific":"America/Vancouver","Canada/Saskatchewan":"America/Regina","Canada/Yukon":"America/Whitehorse","Chile/Continental":"America/Santiago","Chile/EasterIsland":"Pacific/Easter","Mexico/BajaNorte":"America/Tijuana","Mexico/BajaSur":"America/Mazatlan","Mexico/General":"America/Mexico_City","US/Alaska":"America/Anchorage","US/Aleutian":"America/Adak","US/Arizona":"America/Phoenix","US/Central":"America/Chicago","US/East-Indiana":"America/Indiana/Indianapolis","US/Eastern":"America/New_York","US/Hawaii":"Pacific/Honolulu","US/Indiana-Starke":"America/Indiana/Knox","US/Michigan":"America/Detroit","US/Mountain":"America/Denver","US/Pacific":"America/Los_Angeles","US/Samoa":"Pacific/Pago_Pago","America/Buenos_Aires":"America/Argentina/Buenos_Aires","America/Catamarca":"America/Argentina/Catamarca","America/Cordoba":"America/Argentina/Cordoba","America/Indianapolis":"America/Indiana/Indianapolis","America/Jujuy":"America/Argentina/Jujuy","America/Knox_IN":"America/Indiana/Knox","America/Louisville":"America/Kentucky/Louisville","America/Mendoza":"America/Argentina/Mendoza","America/Virgin":"America/Puerto_Rico","Pacific/Samoa":"Pacific/Pago_Pago","Africa/Timbuktu":"Africa/Abidjan","America/Argentina/ComodRivadavia":"America/Argentina/Catamarca","America/Atka":"America/Adak","America/Coral_Harbour":"America/Atikokan","America/Ensenada":"America/Tijuana","America/Fort_Wayne":"America/Indiana/Indianapolis","America/Montreal":"America/Toronto","America/Nipigon":"America/Toronto","America/Pangnirtung":"America/Iqaluit","America/Porto_Acre":"America/Rio_Branco","America/Rainy_River":"America/Winnipeg","America/Rosario":"America/Argentina/Cordoba","America/Santa_Isabel":"America/Tijuana","America/Shiprock":"America/Denver","America/Thunder_Bay":"America/Toronto","America/Yellowknife":"America/Edmonton","Antarctica/South_Pole":"Pacific/Auckland","Asia/Choibalsan":"Asia/Ulaanbaatar","Asia/Chongqing":"Asia/Shanghai","Asia/Harbin":"Asia/Shanghai","Asia/Kashgar":"Asia/Urumqi","Asia/Tel_Aviv":"Asia/Jerusalem","Atlantic/Jan_Mayen":"Europe/Berlin","Australia/Canberra":"Australia/Sydney","Australia/Currie":"Australia/Hobart","Europe/Belfast":"Europe/London","Europe/Tiraspol":"Europe/Chisinau","Europe/Uzhgorod":"Europe/Kyiv","Europe/Zaporozhye":"Europe/Kyiv","Pacific/Enderbury":"Pacific/Kanton","Pacific/Johnston":"Pacific/Honolulu","Pacific/Yap":"Pacific/Port_Moresby","Africa/Asmera":"Africa/Asmara","America/Godthab":"America/Nuuk","Asia/Ashkhabad":"Asia/Ashgabat","Asia/Calcutta":"Asia/Kolkata","Asia/Chungking":"Asia/Shanghai","Asia/Dacca":"Asia/Dhaka","Asia/Istanbul":"Europe/Istanbul","Asia/Katmandu":"Asia/Kathmandu","Asia/Macao":"Asia/Macau","Asia/Rangoon":"Asia/Yangon","Asia/Saigon":"Asia/Ho_Chi_Minh","Asia/Thimbu":"Asia/Thimphu","Asia/Ujung_Pandang":"Asia/Makassar","Asia/Ulan_Bator":"Asia/Ulaanbaatar","Atlantic/Faeroe":"Atlantic/Faroe","Europe/Kiev":"Europe/Kyiv","Europe/Nicosia":"Asia/Nicosia","Pacific/Ponape":"Pacific/Pohnpei","Pacific/Truk":"Pacific/Chuuk"};
const canonical=id=>oldNames[id]||id;
const countries=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
const previous=new Map();
for(const [old,id] of Object.entries(oldNames)){
  if(!previous.has(id))previous.set(id,[]);
  previous.get(id).push(old);
}
let date=new Date();
function offset(id){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:id,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(date);
  const p=Object.fromEntries(parts.map(x=>[x.type,+x.value]));
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)/60000-Math.floor(date.getTime()/60000);
}
// Name searches do not need a formatter for every city.
function describe(id,cc){
  const city=id.split('/').pop().replaceAll('_',' ');
  const country=cc?(countries?.of(cc)||cc):'';
  const place=id==='UTC'?'Coordinated Universal Time':city+(country&&country!==city?', '+country:'');
  const search=normal([id,...(previous.get(id)||[]),alias[id],cc,place].join(' '));
  return {value:id,label:place,place,city,search,id};
}
function withOffset(item){
  if(!item?.id||item.stamp===date)return item;
  for(const value of [item.id,...(previous.get(item.id)||[])]){
    let delta;
    try{delta=offset(value)}catch{continue}
    const abs=Math.abs(delta);
    const utc='UTC'+(delta<0?'-':'+')+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0');
    return Object.assign(item,{value,delta,utc,label:'('+utc+') '+item.place,stamp:date});
  }
}
// Only resolve the detected and saved zones at startup.
// Keep the original guest zone readable in older tabs. Signed-in clients
// share one synced time preference, with a prefix only for explicit formats.
const CLOCK_KEY='codex-clock-format-v1';
function readSetting(fallback){
  let zone='auto',cycle='auto';
  try{
    zone=localStorage.getItem(KEY)||'auto';
    if(window.codexMemory){
      const match=/^(h12|h23)\/(.+)$/.exec(zone);
      if(match){cycle=match[1];zone=match[2]}
    }else{
      const saved=localStorage.getItem(CLOCK_KEY);
      if(saved==='h12'||saved==='h23')cycle=saved;
    }
  }catch{if(fallback)return fallback}
  return {zone,cycle};
}
let {cycle,zone:pref}=readSetting();
clock.value=cycle;
const list=[],byName=new Map(),regions=new Map(locations.map(([cc,id])=>[id,cc]));
function addZone(id){
  if(!id||id==='auto')return;
  const name=canonical(id);
  if(typeof name!=='string')return;
  if(byName.has(name))return byName.get(name);
  const item=describe(name,regions.get(name));
  byName.set(name,item);list.push(item);
  return item;
}
const resolve=id=>typeof id==='string'?withOffset(addZone(id))?.value:undefined;
const detected=withOffset(addZone(browser));
pref=resolve(pref)||'auto';
const zones=[{value:'auto',label:'Auto ('+(detected?.city||browser)+')'},...list];
let complete=false;
function prepareZones(){
  if(complete)return;
  complete=true;
  addZone('UTC');
  for(const [,id] of locations)addZone(id);
  for(const id of preferred)addZone(id);
  zones.splice(1,zones.length-1,...list);
  populate();
}
// Pick one familiar location per current offset. Keep the full catalog for named
// searches and saved values, since matching offsets can diverge with daylight saving.
const preferred=[
  'UTC','Pacific/Honolulu','Pacific/Pago_Pago','America/Anchorage',
  'America/Los_Angeles','America/Denver','America/Chicago','America/New_York',
  'America/Halifax','America/St_Johns','America/Argentina/Buenos_Aires',
  'America/Noronha','Atlantic/Cape_Verde','Europe/London','Europe/Paris',
  'Europe/Athens','Europe/Moscow','Asia/Dubai','Asia/Kabul','Asia/Karachi',
  'Asia/Tehran','Africa/Algiers','Asia/Kolkata','Asia/Kathmandu','Asia/Dhaka','Asia/Yangon','Asia/Bangkok',
  'Asia/Singapore','Asia/Tokyo','Australia/Adelaide','Australia/Sydney',
  'Pacific/Auckland','Pacific/Chatham','Pacific/Kiritimati',
  'America/Phoenix','Pacific/Pitcairn','America/Puerto_Rico','Europe/Berlin',
  'Africa/Johannesburg','Australia/Darwin','Australia/Brisbane','Pacific/Noumea',
  'Australia/Eucla','Australia/Lord_Howe','Pacific/Norfolk','Pacific/Fiji','Pacific/Tongatapu','Pacific/Marquesas','Pacific/Gambier'
];
const featured=new Set(preferred);
function representatives(items,selected){
  const groups=new Map();
  for(const item of items){
    const old=groups.get(item.delta),priority=preferred.indexOf(item.id);
    // Keep the chosen city visible even when a featured city shares its offset.
    if(old?.value===selected)continue;
    if(!old||item.value===selected||priority>=0&&(preferred.indexOf(old.id)<0||priority<preferred.indexOf(old.id)))groups.set(item.delta,item);
  }
  return [...groups.values()];
}
// Keep the hidden select as the canonical preference for older integrations.
function populate(){
chooser.replaceChildren();
for(const item of zones){const option=document.createElement('option');option.value=item.value;option.textContent=item.label;chooser.append(option)}
chooser.value=pref;
}
populate();
function zone(){return pref==='auto'?browser:pref}
const formats=new Map();
// Only change clock labels. Date-only labels, offsets and schedule math use
// their own formatting rules regardless of the selected display cycle.
function clockOptions(options){
  if(cycle==='auto'||(!options.hour&&!options.timeStyle))return options;
  const opts={...options,hourCycle:cycle};
  delete opts.hour12;
  if(opts.hour)opts.hour=cycle==='h23'?'2-digit':'numeric';
  return opts;
}
function format(date,options={},language){
  let loc=language||document.documentElement.lang||'en';
  if(loc==='zh')loc='zh-CN';if(loc==='pt')loc='pt-BR';
  const opts={...clockOptions(options),timeZone:zone()};
  try{
    const key=JSON.stringify([loc,opts]);
    if(!formats.has(key)){
      if(formats.size>=32)formats.delete(formats.keys().next().value);
      formats.set(key,new Intl.DateTimeFormat(loc,opts));
    }
    return formats.get(key).format(new Date(date));
  }catch{return new Date(date).toUTCString()}
}
window.codexTime={zone,format,clockOptions,cycle:()=>cycle,detected:browser,city:id=>list.find(z=>z.value===canonical(id)||z.value===id)?.city||id};
function bindPicker({chooser,field,picker,results,toggle,zones,pref,commit}){
let matches=[];let active=-1;let isOpen=false;
const current=()=>zones.find(z=>z.value===pref)||zones[0];
function reflect(){
  const item=withOffset(current())||zones[0];
  field.value=item.label;field.title=item.label;
  if(item.id&&!Array.from(chooser.options).some(o=>o.value===item.value))chooser.add(new Option(item.label,item.value));
  chooser.value=item.value;
}
function place(){
  if(!isOpen)return;
  results.style.left='0px';
  const box=results.getBoundingClientRect();
  const adjusted=Math.max(8-box.left,Math.min(0,window.innerWidth-8-box.right));
  results.style.left=adjusted+'px';
}
function setActive(n){
  if(!matches.length){active=-1;field.removeAttribute('aria-activedescendant');return}
  const visible=matches.length;active=(n+visible)%visible;
  for(const element of results.querySelectorAll('[role="option"]'))element.classList.toggle('codex-zone-active',Number(element.dataset.index)===active);
  const item=results.querySelector('[data-index="'+active+'"]');
  if(item){field.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'})}
}
function matchZone(item,search){
  if(!search)return true;
  if(/^utc[+-]/.test(search))return item.utc?.toLowerCase().startsWith(search);
  return item.id?item.search.includes(search):normal(item.label).includes(search);
}
function render(query=''){
  const raw=query.trim().toLowerCase().replace('−','-').replace(/^gmt([+-])/,'utc$1');
  const search=/^utc[+-]/.test(raw)?raw.replace(/^utc([+-])(\d)(?=:|$)/,'utc$10$2'):normal(raw);
  if(!search||/^utc[+-]/.test(search)){
    const choices=zones.filter(z=>z.id&&(featured.has(z.id)||z.value===pref))
      .map(withOffset).filter(z=>z&&matchZone(z,search)).sort((a,b)=>a.delta-b.delta);
    matches=representatives(choices,pref);
    if(!search)matches.unshift(zones[0]);
  }else{
    matches=zones.filter(z=>matchZone(z,search)).map(withOffset).filter(Boolean);
    const rank=z=>{const city=normal(z.city);return z.value.toLowerCase()===search?0:city===search?1:city.startsWith(search)?2:alias[z.value]?.split(' ').includes(search)?3:4};
    matches.sort((a,b)=>rank(a)-rank(b)||a.label.localeCompare(b.label));
  }
  results.replaceChildren();
  const shown=matches;
  for(let i=0;i<shown.length;i++){
    const item=shown[i];
    const btn=document.createElement('button');
    btn.type='button';btn.className='codex-zone-option';btn.role='option';btn.id=field.id+'Option'+i;
    btn.dataset.index=String(i);btn.dataset.zone=item.value;
    btn.setAttribute('aria-selected',String(item.value===pref));
    const name=document.createElement('span');name.textContent=item.label;btn.append(name);
    if(item.value===pref){const selected=document.createElement('span');selected.className='codex-zone-selected';selected.textContent='Selected';btn.append(selected)}
    results.append(btn);
  }
  if(!matches.length){const empty=document.createElement('div');empty.className='codex-zone-empty';empty.textContent='No matching timezone. Try searching by city or region.';results.append(empty)}
  active=-1;field.removeAttribute('aria-activedescendant');
  if(search&&shown.length)setActive(0);
  place();
}
function open(query=''){
  if(!isOpen){
    prepareZones();
    if(Date.now()-date.getTime()>=900000)date=new Date();
    document.dispatchEvent(new Event('codex-timezone-open'));
    isOpen=true;results.scrollTop=0;results.hidden=false;field.setAttribute('aria-expanded','true');toggle.setAttribute('aria-expanded','true');
  }
  render(query);
}
function close(restore=true){
  if(!isOpen&&(!restore||field.value===current().label))return;
  isOpen=false;results.hidden=true;
  field.setAttribute('aria-expanded','false');toggle.setAttribute('aria-expanded','false');
  field.removeAttribute('aria-activedescendant');active=-1;
  if(restore)reflect();
}
function choose(value){
  if(!zones.some(z=>z.value===value))return;
  const changed=value!==pref;
  pref=value;field.focus({preventScroll:true});close(false);reflect();
  if(changed)commit(value);
}
field.addEventListener('focus',()=>{field.value='';open()});
field.addEventListener('click',()=>{if(!isOpen){field.value='';open()}});
field.addEventListener('input',()=>open(field.value));
field.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    if(!isOpen)open();
    if(matches.length){setActive(active<0?(event.key==='ArrowDown'?0:matches.length-1):active+(event.key==='ArrowDown'?1:-1));}
  }else if(event.key==='Enter'&&isOpen){
    event.preventDefault();
    if(active>=0)choose(matches[active].value);
    else if(matches.length)close();
  }else if(event.key==='Escape'&&isOpen){event.preventDefault();close()}
  else if(event.key==='Tab')close();
});
toggle.addEventListener('click',()=>{
  if(isOpen){close();field.blur()}
  else{field.focus();if(!isOpen)open();field.select()}
});
results.addEventListener('mousedown',event=>{if(event.target.closest('[data-zone]'))event.preventDefault()});
document.addEventListener('codex-theme-open',()=>close());
results.addEventListener('click',event=>{const item=event.target.closest('[data-zone]');if(item)choose(item.dataset.zone)});
document.addEventListener('pointerdown',event=>{if(isOpen&&!picker.contains(event.target))close()});
field.addEventListener('blur',()=>{queueMicrotask(()=>{if(!picker.contains(document.activeElement))close()})});
window.addEventListener('resize',place);
chooser.addEventListener('change',()=>choose(chooser.value));
reflect();
return (value,label,hint)=>{
  zones[0].label=label;field.placeholder=hint;
  pref=resolve(value)||zones[0].value;
  close();reflect();
};
}
function saveSetting(field,value){
  const current=readSetting({zone:pref,cycle});
  current[field]=value;
  if(window.codexMemory){
    const zone=resolve(current.zone)||'auto';
    window.codexPreferences.write(KEY,current.cycle==='auto'?zone:current.cycle+'/'+zone);
  }else window.codexPreferences.write(field==='zone'?KEY:CLOCK_KEY,value);
  applySetting(current);
}
const reflectZone=bindPicker({chooser,field,picker,results,toggle,zones,pref,commit:value=>saveSetting('zone',value)});
clock.addEventListener('change',()=>saveSetting('cycle',clock.value));
function applySetting(setting){
  const next=resolve(setting.zone)||'auto';
  if(next===pref&&cycle===setting.cycle)return;
  clock.value=cycle=setting.cycle;
  if(next!==pref){
    pref=next;
    if(!zones.some(z=>z.value===pref))zones.push(addZone(setting.zone));
    reflectZone(pref,zones[0].label,field.placeholder);
  }
  document.dispatchEvent(new Event('codex-timezone-change'));
}
const restoreSetting=()=>applySetting(readSetting());
window.codexPreferences.watch(KEY,restoreSetting);
if(!window.codexMemory)window.codexPreferences.watch(CLOCK_KEY,restoreSetting);
window.codexTime.bindComparison=(picker,commit)=>{
  prepareZones();
  const chooser=picker.querySelector('select');
  const options=[{value:'',label:''},...zones.slice(1)];
  chooser.replaceChildren(...options.map(z=>new Option(z.label,z.value)));
  return bindPicker({chooser,picker,field:picker.querySelector('input'),results:picker.querySelector('[role=listbox]'),toggle:picker.querySelector('button'),zones:options,pref:'',commit});
};
})();
