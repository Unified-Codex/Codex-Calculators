import {DurableObject} from 'cloudflare:workers';
import {session,cleanPortau} from './identity.mjs';
import {handle} from './routes.mjs';

// RPC methods are available only on the Worker's private binding.
export class AccountVault extends DurableObject {
  save(key,value,expires) {
    return this.ctx.blockConcurrencyWhile(async()=>{
      await this.ctx.storage.setAlarm(expires);
      await this.ctx.storage.put(key,value);
    });
  }
  consume() {
    return this.ctx.blockConcurrencyWhile(async()=>{
      const flow=await this.ctx.storage.get('flow');
      await this.ctx.storage.deleteAll();
      return flow && flow.until>Date.now()?flow:null;
    });
  }
  run(op,body,fromPages) {
    return this.ctx.blockConcurrencyWhile(()=>session(this.ctx.storage,this.env,op,body,fromPages));
  }
  alarm() {
    return this.ctx.blockConcurrencyWhile(async()=>{
      // An alarm queued before a successful renewal may still be delivered.
      const store=this.ctx.storage;
      const record=await store.get('session')||await store.get('flow');
      if(record?.portauCleanup)return cleanPortau(store,this.env,record.portauCleanup,record.attempt);
      if(record?.until>Date.now())await store.setAlarm(record.until);
      else await store.deleteAll();
    });
  }
}
export default {fetch:handle};
