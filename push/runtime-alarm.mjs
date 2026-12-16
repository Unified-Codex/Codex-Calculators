import {DurableObject} from 'cloudflare:workers';
import {Dispatch} from './store.mjs';

const assert=(value,message)=>{if(!value)throw Error(message)};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const realNow=Date.now.bind(Date),target=Date.UTC(2026,11,14,12);
let offset=0;

// Translate only this fixture's clock onto real alarms. Production dispatch,
// SQL, schedule parsing, native fetch and Web Push cryptography run unchanged.
export class RuntimeAlarm extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.storage={sql:ctx.storage.sql,transactionSync:fn=>ctx.storage.transactionSync(fn),
      setAlarm:time=>ctx.storage.setAlarm(realNow()+Math.max(1,time-Date.now())),
      deleteAlarm:()=>ctx.storage.deleteAlarm()};
    this.engine=new Dispatch(this.storage,{});
  }
  clock(time){offset=time-realNow();Date.now=()=>realNow()+offset}
  handle(data){return this.engine.api(data)}
  reopen(){this.engine=new Dispatch(this.storage,{})}
  async alarm(){
    this.engine.put('fixture-alarms',(this.engine.get('fixture-alarms')||0)+1);
    await this.engine.run();
  }
  summary(){return {alarms:this.engine.get('fixture-alarms')||0,
    attempts:this.engine.budget(Date.now()).attempts,times:this.engine.get('times'),
    delivery:JSON.parse(this.engine.one('SELECT event FROM jobs')?.event||'{}').delivery}}
}

export default async function alarmTest(env){
  const report=async()=>(await env.FIXTURE.fetch('https://fixture.internal/report')).json();
  const cases=[];
  try{
    for(const name of ['normal-hour','boundary-first-watch','delayed-first-capture','already-active','fissure-first-watch','bounty-first-watch','honors-reset']){
      const feed=name==='honors-reset'?'teshin':name==='fissure-first-watch'?'fissures':name==='bounty-first-watch'?'world':'arbitrations';
      const scope=feed==='world'?'bounties':feed;
      const activation=feed==='teshin'?Date.UTC(2027,0,4):target;
      const keys=await (await env.FIXTURE.fetch('https://fixture.internal/alarms',{
        method:'POST',body:JSON.stringify({feed})})).json();
      const actor=env.PUSH.getByName(name);
      const start=name==='normal-hour'?target-4500:name==='delayed-first-capture'?target-600000:
        name==='already-active'?target+100:activation-500;
      await actor.clock(start);
      const record={op:'save',endpoint:'https://web.push.apple.com/disposable-runtime-alarm',
        token:'a'.repeat(43),keys,lang:'en',guest:feed!=='teshin',
        ...(name==='normal-hour'?{zone:'America/New_York',quiet:[0,1439]}:{}),
        filters:{[scope]:feed==='teshin'?['umbra']:feed==='fissures'?[{mode:0,node:'Hepit (Void)'}]:feed==='world'?
          [{board:'e',tier:'1',mission:'CaptureBountyCapTwo'}]:['SolNode81']}};
      assert((await actor.handle(record)).ok,'disposable mission enrollment failed');
      try{
        if(name==='normal-hour'){
          await wait(1600);
          const baseline=await report(),state=await actor.summary();
          assert(baseline.feedReads===1&&baseline.pushes===0,'prior-hour baseline must stay silent');
          assert(state.times.arbitrations===target+500,'next hour must be scheduled at its real boundary');
          await actor.reopen();await wait(4200);
        }else{
          if(name==='delayed-first-capture')await actor.clock(target+500);
          await wait(1800);
        }
        const expected=name==='already-active'?0:1,state=await actor.summary(),automatic=await report();
        assert(automatic.pushes===expected,'first-watch delivery regression: '+name);
        assert(automatic.feedReads===(feed==='teshin'?0:1),'only remote mission feeds need a network request');
        assert(state.alarms===(name==='normal-hour'?2:1),'exercise actual Durable Object alarms');
        assert(state.attempts===expected,'no duplicate automatic attempts');
        if(expected){
          assert(state.delivery?.accepted===1&&state.delivery.unconfirmed===0,'one confirmed fixture submission');
          const message=automatic.messages[0];
          const body=feed==='teshin'?message?.body==='Umbra Forma Blueprint · 150 Steel Essence':
            feed==='arbitrations'?message?.body==='Palus · Pluto · Survival':
            message?.body.includes(feed==='fissures'?'Hepit (Void)':'Cetus');
          assert(message?.tool===scope&&message.tag.startsWith('codex-')&&body&&
            message.end===activation+3600000,'decrypt the exact automatic mission, not a test payload');
        }
        const test=await actor.handle({...record,op:'test',scope});
        assert(test.ok,'explicit native test failed');
        const wire=await report();
        assert(wire.pushes===expected+1&&wire.messages.at(-1)?.tag===test.tag,'explicit and automatic sends stay separate');
        assert(wire.verified===wire.pushes&&wire.decrypted===wire.pushes,'verify and decrypt every native request');
        assert(wire.redirectTargets===0&&wire.unknown===0,'no unexpected native destination');
        cases.push({case:name,scope,alarms:state.alarms,automatic:expected,tests:1,decrypted:wire.decrypted});
      }finally{assert((await actor.handle({...record,op:'off'})).ok,'remove the disposable subscription')}
    }
  }finally{Date.now=realNow}
  console.log(JSON.stringify({test:'native mission alarms',fixtureClock:'offset across real alarms',
    externalNetwork:'denied',cases}));
}
