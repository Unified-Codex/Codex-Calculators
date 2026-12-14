import handler from './worker.mjs';
export default {async test(){
  const env={TURNSTILE_SECRET:'isolated',DISCORD_WEBHOOK_URL:'https://discord.com/api/webhooks/0/synthetic-only'};
  const run=async(host,payload,status)=>{
    const origin='https://'+host;
    const req=new Request('https://feedback.invalid/',{method:'POST',headers:{Origin:origin,'content-type':'application/json'},body:payload});
    const response=await handler.fetch(req,env);
    if(response.status!==status)throw Error('Expected '+status+' got '+response.status);
    if((await response.json()).success!==(status===200))throw Error('Unexpected receipt');
  };
  const data=host=>JSON.stringify({category:'general',message:'Synthetic runtime fixture',website:'',turnstileToken:host});
  for(const host of ['unified-tools.com','unified-codex.github.io']){
    await run(host,data(host),200);
    await run(host,data('wrong.invalid'),403);
    await run(host,new Uint8Array([255,0,254]),400);
    await run(host,JSON.stringify({website:'fixture'}),200);
  }
  await run('www.unified-tools.com',data('www.unified-tools.com'),403);
  console.log('Both hosts validated in workerd. UTF-8, simulated delivery receipts and origin checks passed without external network access.');
}};
