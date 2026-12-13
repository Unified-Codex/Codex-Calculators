// Called directly from a user gesture in either storage mode. No clipboard reads.
window.codexCopyText=async function(text){
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      return;
    }
  }catch{} // Some browsers expose writeText but disallow it in embedded views.
  const focus=document.activeElement;
  const host=focus?.closest('dialog[open]')||document.querySelector('dialog[open]')||document.body;
  const field=document.createElement('textarea');
  field.readOnly=true;
  field.value=text;
  field.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px';
  host.append(field);
  try{
    field.focus({preventScroll:true});
    field.select();
    field.setSelectionRange(0,text.length);
    if(!document.execCommand('copy'))throw Error('Clipboard unavailable');
  }finally{
    field.remove();
    focus?.focus({preventScroll:true});
  }
};
