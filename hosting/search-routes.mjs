import tools from '../tools.json' with {type:'json'};
import {locales} from '../scripts/languages.mjs';

export const toolIds=Object.keys(tools);
export const toolQuery=(id,lang)=>'?tool='+id+'&lang='+lang;
export const toolPage=(id,lang)=>'_search/'+lang+'/'+id+'.html';

// Only constant paths from the tool and language registries can reach the
// binding. Old tool bookmarks keep their automatic or saved UI language.
const pages=new Map();
for(const id of toolIds){
  pages.set('?tool='+id,toolPage(id,'en'));
  for(const lang of locales)pages.set(toolQuery(id,lang),toolPage(id,lang));
}
export function searchPage(query){
  return pages.get(query);
}
