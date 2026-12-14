// The native workerd fetch path must remain in this test: replacing fetch with
// a JavaScript mock would miss runtime rejection of RequestInit options.
import {deliver,identity,encode} from './webpush.mjs';
import {poll} from './missions.mjs';
import alarmTest from './runtime-alarm.mjs';
export {RuntimeAlarm} from './runtime-alarm.mjs';

const assert=(value,message)=>{if(!value)throw Error(message)};
const control=async(env,mode)=>{
  const response=await env.FIXTURE.fetch('https://fixture.internal/control',{
    method:'POST',body:JSON.stringify({mode})});
  assert(response.ok,'local fixture control failed');
};
const report=async env=>(await env.FIXTURE.fetch('https://fixture.internal/report')).json();

export default {async test(_controller,env){
  await control(env,'direct');
  const key=await identity();
  const peer=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const keys={auth:encode(crypto.getRandomValues(new Uint8Array(16))),
    p256dh:encode(await crypto.subtle.exportKey('raw',peer.publicKey))};
  const message={tag:'codex-runtime-fixture',end:Date.now()+60000,
    title:'Disposable runtime fixture',body:'No public provider receives this test.'};
  for(const endpoint of ['https://web.push.apple.com/disposable-runtime-success',
    'https://fcm.googleapis.com/fcm/send/disposable-runtime-success']){
    const result=await deliver(key,{endpoint,keys},message,{details:true});
    assert(result.status===201,'native encrypted provider request was not accepted');
  }
  for(const status of [301,302,303,307,308]){
    const endpoint='https://web.push.apple.com/disposable-runtime-redirect-'+status;
    const result=await deliver(key,{endpoint,keys},message,{details:true});
    assert(result.status===status&&result.code==='provider'&&!result.reason,
      'redirect must be rejected without trusting its body or following Location');
  }
  const provider=await report(env);
  assert(provider.pushes===7&&provider.verified===7,'native encryption and VAPID were not exercised');
  assert(provider.redirectTargets===0&&provider.unknown===0,'redirect forwarded a request');

  await control(env,'direct');
  const direct=await poll('fissures',Date.now());
  assert(direct.events[0]?.id==='native-runtime-fissure','primary feed was not parsed');
  const primary=await report(env);
  assert(primary.primary===1&&primary.backup===0,'primary feed should use one native request');

  await control(env,'primary-redirect');
  const backup=await poll('fissures',Date.now());
  assert(backup.events[0]?.id==='native-runtime-fissure','fixed fallback feed was not parsed');
  const fallback=await report(env);
  assert(fallback.primary===1&&fallback.backup===1&&fallback.redirectTargets===0&&fallback.unknown===0,
    'redirected feed must use only the fixed fallback');

  await control(env,'all-redirect');
  let rejected=false;
  try{await poll('fissures',Date.now())}catch{rejected=true}
  assert(rejected,'redirected primary and fallback feeds must both be rejected');
  const denied=await report(env);
  assert(denied.primary===1&&denied.backup===1&&denied.redirectTargets===0&&denied.unknown===0,
    'feed redirect must not trigger an additional request');
  console.log(JSON.stringify({test:'native alert transport',acceptedPushRequests:2,
    rejectedPushRedirects:5,successfulFeedCases:2,rejectedFeedCases:1,
    redirectedRequests:0,externalNetwork:'denied'}));
  await alarmTest(env);
}};
