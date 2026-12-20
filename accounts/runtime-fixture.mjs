// Sole outbound target of the isolated workerd account test.
export default {async fetch(req){
  const url=new URL(req.url);
  const proof=/^Bearer (verified|revoked|redirect)-([0-9a-f-]{36})$/.exec(req.headers.get('Authorization'));
  if(url.origin!=='https://fixture.invalid'||req.method!=='GET'||!proof||
    req.headers.get('apikey')!=='runtime-fixture'||req.headers.has('Cookie'))return new Response(null,{status:403});
  const [,mode,id]=proof;
  if(url.pathname==='/auth/v1/user'){
    if(mode==='revoked')return new Response('denied',{status:401});
    return Response.json({id,email_confirmed_at:true,identities:[{provider:'google'}]});
  }
  if(url.pathname==='/rest/v1/calculator_settings'&&url.searchParams.get('user_id')==='eq.'+id&&
      url.searchParams.get('select')==='revision,preferences'){
    if(mode==='redirect')return Response.redirect('https://discard.invalid/');
    if(mode==='revoked')await new Promise(resolve=>setTimeout(resolve,250));
    return Response.json([{revision:id,preferences:{'rc-pal':'gold'}}]);
  }
  return new Response(null,{status:404});
}};
