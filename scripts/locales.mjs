import vm from 'node:vm';
import {languages} from './languages.mjs';

export {languages};
export const localeFile=lang=>'i18n/generated-'+lang+'.js';
// Home and the default dashboard used to ship all of these dictionaries
// before the first render. Keep English in home, and attach each translation
// to the same objects as part of the existing offline language pack.
export const startupDictionaries=new Set([
  'fissures','arbitrations','bounties','nightwave','dashboard',
  'fissure-missions','fornax','bounty-details','weekly'
].map(id=>'i18n/tools/'+id+'.js'));
startupDictionaries.add('data/bounties.js');

function toolLocales(tables){
  const scripts=Object.fromEntries(['en',...languages].map(lang=>[lang,'']));
  function dictionary(path,table){
    for(const lang of languages){
      if(!Object.hasOwn(table,lang))throw Error('Missing '+path+' / '+lang);
      scripts[lang]+=path+'['+JSON.stringify(lang)+']='+JSON.stringify(table[lang])+';\n';
    }
    for(const lang of Object.keys(table))if(!Object.hasOwn(scripts,lang))throw Error('Unknown '+path+' / '+lang);
    return Object.hasOwn(table,'en')?{en:table.en}:{};
  }
  function defaults(name,table){
    const path='window.'+name;
    // Mission IDs, task amounts and English search keys are shared.
    if(name==='bountyCatalog')return {...table,labels:dictionary(path+'.labels',table.labels)};
    // Weekly and Nightwave group their tables by section. Nightwave also
    // has a single English default rather than an English row per section.
    if(name==='codex_weekly_strings'||name==='codex_nightwave_strings')
      return Object.fromEntries(Object.entries(table).map(([key,values])=>
        [key,key==='EN'?values:dictionary(path+'.'+key,values)]));
    return dictionary(path,table);
  }
  for(const [name,table] of Object.entries(tables))
    scripts.en+='window.'+name+'='+JSON.stringify(defaults(name,table))+';\n';
  return scripts;
}

export function buildLocales(read,output){
  const context=vm.createContext({window:{}});
  const load=filename=>vm.runInContext(read(filename),context,{filename});
  const sources=[
    'i18n/rivenDisplayTranslations.js',
    ...languages.map(lang=>'i18n/locales/'+lang+'.js'),
    'i18n/riven_long_extra.js','i18n/weekly_launch_translations.js',
    'i18n/gunco_home_translations.js','i18n/codex_game_terms.js'
  ];
  sources.forEach(load);
  // Tracker dictionaries also contribute card labels to the shared packs.
  // Load them after their base packs and before merging the final maps.
  const shared=new Set(Object.keys(context.window));
  startupDictionaries.forEach(load);
  const tools=toolLocales(Object.fromEntries(Object.entries(context.window).filter(([key])=>!shared.has(key))));
  for(const id of ['ehp','invigorations','portau'])load('i18n/tools/'+id+'.js');
  load('scripts/locale-maps.js');
  const controls=JSON.parse(read('i18n/interface.json'));
  const effects=JSON.parse(read('i18n/archimedea.json'));
  output(localeFile('en'),tools.en);
  for(const lang of languages){
    const map=context.window.mergedMaps[lang];
    if(!map||!Object.keys(map).length)throw Error('Empty language '+lang);
    for(const words of [context.window.dashboardWords,context.window.ehpWords,context.window.invigorationsWords,context.window.portauWords]){
      for(const k of ['title','about'])map[words.en[k]]=words[lang][k];
    }
    const nightwave=context.window.codex_nightwave_strings;
    for(const k of ['title','card'])map[nightwave.EN[k]]=nightwave.changes[lang][k];
    for(const [key,translations] of Object.entries(controls)){
      const text=translations[lang];
      if(!text?.trim())throw Error('Missing '+lang+' label '+key);
      map[key]=text;
    }
    // Compile names once for the selected locale. Keep them scoped to the
    // language picker so a player or saved preset named "English" stays intact.
    const names=new Intl.DisplayNames(lang,{type:'language',fallback:'none'});
    for(const id of ['en',...languages]){
      const name=names.of(id==='zh'?'zh-Hans':id);
      if(!name)throw Error('Missing language name '+lang+' / '+id);
      map['language.'+id]=name[0].toLocaleUpperCase(lang)+name.slice(1);
    }
    // The six slot controls need the translated action AND equipment slot.
    // Reuse the visible labels to keep accessible names synchronized.
    for(const slot of ['Warframe','Primary','Secondary','Melee','Companion','Archgun']){
      if(!map.Lock||!map['Reroll ↻']||!map[slot])throw Error('Missing loadout label '+lang+' '+slot);
      map['Lock '+slot]=map.Lock+' · '+map[slot];
      map['Reroll '+slot]=map['Reroll ↻'].replace('↻','').trim()+' · '+map[slot];
    }
    // Keep fallback descriptions in the selected language bundle, indexed by
    // stable modifier IDs so live descriptions are never translated by accident.
    const localized={...effects[lang],AnemicShields:context.window.dashboardWords[lang].anemic};
    output(localeFile(lang),tools[lang]+
      '(window.codexArchimedeaLocales??={})['+JSON.stringify(lang)+'] = '+JSON.stringify(localized)+';\n'+
      'window.codexLocaleMaps['+JSON.stringify(lang)+'] = '+JSON.stringify(map)+';\n');
  }
  return context.window.mergedMaps;
}
