import {DurableObject} from 'cloudflare:workers';
import {directory,session} from './identity.mjs';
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
  run(op,body) {
    return this.ctx.blockConcurrencyWhile(()=>session(this.ctx.storage,this.env,op,body));
  }
  names(input) {
    return this.ctx.blockConcurrencyWhile(()=>directory(this.ctx.storage,this.env,input));
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
export default {fetch:handle};
