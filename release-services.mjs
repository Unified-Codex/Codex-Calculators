// Read-only service readiness on the two approved public clients. No identities,
// submissions, rooms, subscriptions, provider redirects, or credentials.
import assert from 'node:assert/strict';
const hosts=['https://unified-tools.com','https://unified-codex.github.io'];
const service=(name,path)=>'https://codex-'+name+'.unified-codex.workers.dev'+path;
for(const Origin of hosts){
  const request=async(name,path,method,status)=>{
    const headers={Origin};
    if(method==='POST')Object.assign(headers,{'X-Codex':'1','Content-Type':'application/json'});
    if(method==='OPTIONS')headers['Access-Control-Request-Method']='POST';
    const response=await fetch(service(name,path),{method,headers,body:method==='POST'?'{}':undefined,redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,status,name+' '+path+' HTTP '+response.status);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),Origin,name+' origin');
    return response;
  };
  const options=await request('accounts','/api/options','OPTIONS',204);
  assert.equal(options.headers.get('access-control-allow-credentials'),'true');
  const providers=await request('accounts','/api/options','POST',200);
  assert.deepEqual((await providers.json()).providers.sort(),['discord','google']);
  await request('accounts','/api/load','POST',401);
  assert.equal((await (await request('alerts','/health','GET',200)).json()).enabled,true);
  await request('alerts','/v1','OPTIONS',204);
  assert.equal((await (await request('portau','/health','GET',200)).json()).service,'portau');
  await request('tools-feedback','/','OPTIONS',204);
  await request('tools-feedback','/','GET',405);
  console.log('PASS',Origin,'two providers, signed-out session, alerts enabled, Portau health, feedback CORS');
}
