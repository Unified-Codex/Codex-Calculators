// Content-Length is optional in browser requests. Bound the bytes actually
// received instead of assuming every HTTP/2 or streamed body has that header.
export async function readJSON(request,limit=49152){
  const declared=request.headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||!Number.isSafeInteger(Number(declared))||
     Number(declared)<=0||Number(declared)>limit))return;
  const reader=request.body?.getReader();
  if(!reader)return;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',length=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>limit){await reader.cancel();return}
      text+=decoder.decode(value,{stream:true});
    }
    const value=JSON.parse(text+decoder.decode());
    return value&&typeof value==='object'&&!Array.isArray(value)?value:undefined;
  }catch{
    await reader.cancel().catch(()=>{});
  }finally{reader.releaseLock()}
}
