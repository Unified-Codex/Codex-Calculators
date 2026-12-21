// Fresh visits already have a localized document. Installed visits and
// signed-in frames start with the common, integrity-checked offline shell.
(()=>{
  let box=document.querySelector('[data-search-guide]');
  if(!box&&!window.codexStart.entryLanguage)return;
  const canonical=document.querySelector('link[rel="canonical"]');
  const description=document.querySelector('meta[name="description"]');
  const root=document.documentElement.dataset.newSite;
  const alternates=Array.from(document.querySelectorAll('link[hreflang]'));
  const structured=document.querySelector('script[type="application/ld+json"]');
  const graph=structured&&JSON.parse(structured.textContent);
  function metadata(id,lang,title,text){
    const url=id?root+'?tool='+id+'&lang='+lang:root;
    const name=id?title+' · Warframe | Unified Tools':'Unified Tools';
    document.title=name;
    canonical.href=url;
    description.content=text;
    for(const [field,value] of [['og:title',name],['twitter:title',name],['og:url',url],['og:description',text]]){
      const meta=document.querySelector('meta[property="'+field+'"],meta[name="'+field+'"]');
      if(meta)meta.content=value;
    }
    if(!id){
      for(const link of alternates)link.remove();
      structured?.remove();
      return;
    }
    // Reuse pre-rendered head elements across same-document navigation.
    for(const link of alternates){
      const code=link.hreflang;
      link.href=root+'?tool='+id+'&lang='+(code==='zh-Hans'?'zh':code==='x-default'?'en':code);
      if(!link.isConnected)document.head.append(link);
    }
    if(graph){
      Object.assign(graph,{url,name,description:text,inLanguage:lang==='zh'?'zh-Hans':lang});
      Object.assign(graph.breadcrumb.itemListElement[1],{name:title,item:url});
      structured.textContent=JSON.stringify(graph);
      if(!structured.isConnected)document.head.append(structured);
    }
  }
  function display(){
    const id=document.documentElement.dataset.calculatorView,lang=window.codexResolvedLanguage();
    const entry=window.codexToolEntries[lang]?.[id];
    if(!entry){
      if(box)box.hidden=true;
      metadata(null,lang,null,document.querySelector('.home-description').textContent.trim());
      return;
    }
    // Keep the static translation intact while its language pack is loading.
    if(box?.dataset.searchGuide===id&&!box.hidden&&
      (document.getElementById('rivenLanguage').hasAttribute('aria-busy')||
       canonical.href===root+'?tool='+id+'&lang='+lang))return;
    const [title,tip,summary]=entry;
    const card=document.querySelector('[data-open-calculator="'+id+'"] .choice-description');
    const text=summary||card.textContent.trim();
    if(!box){
      box=document.createElement('aside');
      box.dataset.localized='';
      const heading=document.createElement('h2'),link=document.createElement('a');
      link.href='./';link.textContent='Unified Tools';
      heading.append(link,document.createTextNode(''));
      box.append(heading,document.createElement('p'),document.createElement('p'));
      document.body.append(box);
    }
    box.hidden=false;
    box.dataset.searchGuide=id;
    box.firstElementChild.lastChild.textContent=' '+title;
    box.children[1].textContent=text;
    box.children[2].textContent=tip;
    metadata(id,lang,title,text);
  }
  document.addEventListener('calculator-view-change',display);
  document.addEventListener('codex-language-changed',display);
  display();
})();
