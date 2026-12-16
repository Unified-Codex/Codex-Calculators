// Both ends of the private channel bound the public content before using it.
// Tool-specific decoders still validate their own formats before preview or save.
function validShareBody(kind,payload){
  const limits={riven:1004,arbitrations:4096,plan:512,loadout:48000};
  return typeof kind==='string'&&Object.hasOwn(limits,kind)&&
    typeof payload==='string'&&payload.length>0&&payload.length<=limits[kind]&&
    new TextEncoder().encode(payload).length<=limits[kind];
}
function validShareReview(item){
  return !!item&&typeof item.id==='string'&&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(item.id)&&
    typeof item.from==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(item.from)&&
    Number.isSafeInteger(item.created)&&item.created>0&&validShareBody(item.kind,item.payload);
}
