// Only the production root publishes localized documents. Every page starts
// with the complete, already-pinned app. No second visit or client redirect.
import {site} from '../hosting/targets.mjs';
import {toolIds,toolPage,toolQuery} from '../hosting/search-routes.mjs';
import {locales} from './languages.mjs';
import {searchCopy} from './search-copy.mjs';
import {social} from '../hosting/social.mjs';

const root=site+'/';
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const code=lang=>lang==='zh'?'zh-Hans':lang;
const toolURL=(id,lang)=>root+toolQuery(id,lang);
const json=data=>JSON.stringify(data).replaceAll('<','\\u003c');

function pageHead(id,lang,{title,description}){
  const url=toolURL(id,lang),name=title+' · Warframe | Unified Tools';
  const canonical=escape(url),heading=escape(name),summary=escape(description);
  const alternates=[...locales,'x-default'].map(key=>
    '<link rel="alternate" hreflang="'+code(key)+'" href="'+escape(toolURL(id,key==='x-default'?'en':key))+'">');
  const graph={
    '@context':'https://schema.org','@type':'WebPage',url,name,description,inLanguage:code(lang),
    isPartOf:{'@type':'WebSite',name:'Unified Tools',url:root},
    breadcrumb:{'@type':'BreadcrumbList',itemListElement:['Unified Tools',title].map((label,index)=>({
      '@type':'ListItem',position:index+1,name:label,item:index?url:root
    }))}
  };
  return [
    '<title data-fixed>'+heading+'</title>',
    '<meta name="description" content="'+summary+'">',
    '<link rel="canonical" href="'+canonical+'">',
    ...alternates,
    social.replace('property="og:title" content="Unified Tools"',()=>'property="og:title" content="'+heading+'"')
      .replace('name="twitter:title" content="Unified Tools"',()=>'name="twitter:title" content="'+heading+'"')
      .replace(/property="og:description" content="[^"]*"/,()=>'property="og:description" content="'+summary+'"')
      .replace('property="og:url" content="'+root+'"','property="og:url" content="'+canonical+'"'),
    '<script type="application/ld+json">'+json(graph)+'</script>'
  ].join('\n');
}

function guide(id,{title,description,guide}){
  return '<aside data-search-guide="'+id+'" data-localized>'+
    '<h2><a href="./">Unified Tools</a> '+escape(title)+'</h2>'+
    '<p>'+escape(description)+'</p><p>'+escape(guide)+'</p></aside>';
}

// Keep the contents useful without JavaScript. With JS enabled the same
// visible text follows the calculator and the existing picker controls it.
const fallback='<noscript><style>body[hidden]{display:block}body>:not([data-search-guide]){display:none!important}'+
  'aside{max-width:40rem;margin:3rem auto;padding:1rem;font:1rem/1.6 system-ui}</style></noscript>';

export function searchPages(html,publish){
  const loc=[root];
  // Preserve the CSP and place the account hint as early as on the regular
  // shell. No player settings, query values or catalog entries enter the head.
  const neutral=html.replace('<title data-fixed>Unified Tools</title>','')
    .replace(/<meta name="description" content="[^"]*">\s*/,'')
    .replace('<link rel="canonical" href="'+root+'">','')
    .replace(social,'');
  if(neutral.includes('rel="canonical"')||neutral.includes('<title data-fixed>')||
     neutral.includes('property="og:title"')||neutral.includes('name="description"'))
    throw Error('Unexpected app metadata in search template');
  for(const lang of locales){
    const template=neutral.replace('<html lang="en"','<html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"')
      .replace(/href="\?tool=([a-z0-9-]+)&amp;lang=en" class="calc-choice"/g,
        (_,target)=>'href="'+escape(toolQuery(target,lang))+'" class="calc-choice"');
    for(const id of toolIds){
      const copy=searchCopy(id,lang);
      const page=template.replace('</head>',()=>pageHead(id,lang,copy)+'\n'+fallback+'\n</head>')
        .replace('</body>',()=>guide(id,copy)+'\n</body>');
      publish(toolPage(id,lang),page);
      loc.push(toolURL(id,lang));
    }
  }
  // Reciprocal hreflang is already present in every HTML head. A single
  // canonical list keeps the sitemap compact and free of duplicate aliases.
  publish('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    loc.map(url=>'<url><loc>'+escape(url)+'</loc></url>').join('\n')+'\n</urlset>\n');
  // Cloudflare can prepend managed policy. Only announce the sitemap here.
  publish('robots.txt','Sitemap: '+root+'sitemap.xml\n');
}
