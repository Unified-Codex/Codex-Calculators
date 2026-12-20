// The network is disabled. Exercise real SQLite vault calls, fetch options,
// cancellation and the auth gate in workerd with disposable session records.
export {AccountVault} from './worker.mjs';
import {digest,random} from './identity.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message)};
export default {async test(_,env){
  for(const location of [undefined,'wnam']){
    const name='session:'+await digest(random());
    const vault=location?env.VAULT.getByName(name,{locationHint:location}):env.VAULT.getByName(name);
    const uid=crypto.randomUUID(),until=Date.now()+3600000;
    const record={uid,until,signedAt:Date.now(),expires:until,client:'root',provider:'google',binding:random()};
    const load=async mode=>{
      await vault.save('session',{...record,token:mode+'-'+uid},until);
      const challenge=crypto.randomUUID();
      const data=await env.VAULT.getByName(name).run('load',{challenge},'root');
      if(mode==='verified'){
        check(data.status===200&&data.binding===record.binding,'verified session');
        check(data.owner===await digest(uid+':'+challenge),'owner proof');
        check(data.prefs['rc-pal']==='gold'&&data.revision===uid,'verified row');
      }else{
        check(data.status===(mode==='revoked'?401:503),'provider failure '+mode);
        check(Object.keys(data).length===1,'private data on failure');
      }
    };
    await load('verified');
    await load('redirect');
    await load('revoked');
    check((await vault.run('load',{},'root')).status===401,'revoked session reused');
  }
}};
