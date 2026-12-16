// Both ends of the private channel bound the public content before using it.
// Tool-specific decoders still validate their own formats before preview or save.
function validShareTitle(kind,title){
  if(title===undefined)return true;
  const limit=['arbitrations','fissures','bounties'].includes(kind)?40:kind==='riven'?80:0;
  return typeof title==='string'&&title.length>0&&title.length<=limit&&title===title.trim()&&
    !/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]|<(?!\s|\d|$)/.test(title);
}
function validShareBody(kind,payload,title){
  const limits={riven:1004,arbitrations:4096,plan:512,loadout:48000,fissures:48000,bounties:48000};
  return typeof kind==='string'&&Object.hasOwn(limits,kind)&&
    typeof payload==='string'&&payload.length>0&&payload.length<=limits[kind]&&
    new TextEncoder().encode(payload).length<=limits[kind]&&validShareTitle(kind,title);
}
function validShareReview(item){
  return !!item&&typeof item.id==='string'&&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(item.id)&&
    typeof item.from==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(item.from)&&
    Number.isSafeInteger(item.created)&&item.created>0&&validShareBody(item.kind,item.payload,item.title);
}
