// Fixed alert-tool contract, bundled before the shared controllers. Adding a
// tracker requires an explicit client adapter and a strict server adapter.
// Neither payloads nor preferences can register a scope or a navigation URL.
((root)=>{
  'use strict';
  const tools={
    fissures:{key:'codex-fissure-favorites-v1',field:'nodes',title:4,extraKeys:[]},
    bounties:{key:'codex-bounties-v1',field:null,title:5,extraKeys:['codex-bounties-v1-hidden']},
    arbitrations:{key:'codex-arbitrations-v1',field:'favorites',title:6,extraKeys:[]},
    teshin:{key:'codex-teshin-v1',field:'favorites',title:11,extraKeys:[]}
  };
  const list=value=>Array.isArray(value)?value:[];
  const select=(item,fields)=>Object.fromEntries(fields.filter(key=>typeof item?.[key]==='string').map(key=>[key,item[key]]));
  // The monitor only needs the IDs. PCM stays in the lazy tracker views.
  const clips=Object.freeze(['zarium','cache','duviri','clem','ordis','wally','arbiter']);
  root.codexAlertClipIds=clips;
  const tone=value=>['void','sonar','orokin','surge','custom'].includes(value)||clips.includes(value);
  // These pure adapters read only their public favorite and sound settings.
  // Server validation remains separate and authoritative. The local monitor
  // retains each tracker's existing audio rules, including local-only bounties.
  const honors=new Set(['umbra','kuva','kitgun','forma','zaw','endo','rifle','shotgun']);
  const adapters={
    fissures:{
      watch:[],
      sanitize:values=>list(values).filter(x=>[0,1,2].includes(x?.mode)&&typeof x.node==='string').map(({mode,node})=>({mode,node})),
      monitor:(value,read,desktop)=>!!(Array.isArray(value?.nodes)&&value.nodes.length&&(desktop||tone(value.sound??'void')))
    },
    bounties:{
      watch:['codex-bounties-v1-audio'],
      sanitize:values=>list(values).filter(x=>x?.mission&&x.tier&&!['daily','heist'].includes(x.tier)&&!['Critter','Corporate','Garden'].includes(x.mission))
        .map(x=>select(x,['board','tier','mission','task','path','search'])),
      monitor:(value,read,desktop)=>!!(Array.isArray(value)&&value.some(row=>row?.mission&&row.tier)&&
        (desktop||tone(read('codex-bounties-v1-audio')?.sound)))
    },
    arbitrations:{
      watch:[],
      sanitize:values=>list(values).filter(value=>typeof value==='string'),
      monitor(value,read,desktop){
        if(!Array.isArray(value?.favorites)||!value.favorites.length)return false;
        const tones=new Map(Array.isArray(value.tones)?value.tones.filter(Array.isArray):[]);
        return desktop||value.favorites.some(id=>tone(tones.get(id)??value.sound));
      }
    },
    teshin:{
      watch:[],
      sanitize:values=>[...new Set(list(values).filter(id=>honors.has(id)))],
      monitor:(value,read,desktop)=>list(value?.favorites).some(id=>honors.has(id))&&
        (desktop||value.sound!=='custom'&&tone(value.sound??'void'))
    }
  };
  for(const tool of Object.values(tools)){Object.freeze(tool.extraKeys);Object.freeze(tool)}
  for(const adapter of Object.values(adapters)){Object.freeze(adapter.watch);Object.freeze(adapter)}
  root.codexAlertTools=Object.freeze(tools);
  root.codexAlertAdapters=Object.freeze(adapters);
})(typeof window==='object'?window:globalThis);
