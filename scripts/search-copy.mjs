// Search text stays in the static build. Reuse the same translation maps as the
// hub. Only override compact labels and summaries that need more context.
import {readFileSync} from 'node:fs';
import tools from '../tools.json' with {type:'json'};
import titles from '../i18n/search-titles.json' with {type:'json'};
import descriptions from '../i18n/search-descriptions.json' with {type:'json'};
import guides from '../i18n/search-guides.json' with {type:'json'};
import {locales} from './languages.mjs';
import {buildLocales} from './locales.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replaceAll('\r\n','\n');
let compiled;

export function searchCopy(id,lang,localeMaps){
  if(!Object.hasOwn(tools,id)||!locales.includes(lang))
    throw Error('Unknown search tool or language '+id+'/'+lang);
  const tool=tools[id];
  const map=lang==='en'?null:(localeMaps??(compiled??=buildLocales(read,()=>{})))[lang];
  const translate=key=>lang==='en'?key:map?.[key];
  const title=Object.hasOwn(titles,id)?titles[id][lang]:translate(id==='riven'?'Riven Stat Range Calculator':tool.title);
  const description=Object.hasOwn(descriptions,id)?descriptions[id][lang]:translate(tool.description);
  const guide=guides[id]?.[lang];
  if(![title,description,guide].every(text=>typeof text==='string'&&text.trim()))
    throw Error('Missing search copy '+id+'/'+lang);
  return {title,description,guide};
}
