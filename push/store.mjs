import {hash,identity,validate,deliver,failure} from './webpush.mjs';
import {preferences,poll,describe,muted} from './missions.mjs';
import model from './generated.mjs';

const DAY=86400000, BATCH=12, LIMIT=2500, MAX_EDITS=24000;
const sources=['arbitrations','fissures','oracle','world','field','cetus'];
const fail=(status,code,reason)=>({status,...(code?{code}:{}),...(reason?{reason}:{})});
const json=JSON.stringify;

// One private, hibernatable object. No login binding, account database or API credentials.
// One cursor per new mission, not a job or delivery ledger per recipient.
export class Dispatch {
  constructor(storage,env,send=deliver,read=poll){
    this.storage=storage;this.env=env;this.send=send;this.read=read;
    this.sql=(s,...args)=>[...storage.sql.exec(s,...args)];
    this.one=(...args)=>this.sql(...args)[0];
    this.sql('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    this.sql('CREATE TABLE IF NOT EXISTS devices (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, owner TEXT, sub TEXT, prefs TEXT, expires INTEGER, tested INTEGER DEFAULT 0)');
    this.sql('CREATE INDEX IF NOT EXISTS expiry ON devices(expires)');
    this.sql('CREATE TABLE IF NOT EXISTS watch (topic TEXT, id INTEGER, feed TEXT, PRIMARY KEY(topic,id))');
    this.sql('CREATE INDEX IF NOT EXISTS owners ON watch(id)');
    this.sql('CREATE INDEX IF NOT EXISTS sources ON watch(feed)');
    this.sql('CREATE TABLE IF NOT EXISTS jobs (name TEXT PRIMARY KEY, event TEXT, expires INTEGER, cursor INTEGER, ceiling INTEGER, due INTEGER)');
    this.sql('CREATE INDEX IF NOT EXISTS pending ON jobs(due) WHERE due>0');
    this.sql('CREATE INDEX IF NOT EXISTS stale ON jobs(expires)');
    // Explicit lock-screen tests only: one short-lived job per opted-in device.
    this.sql('CREATE TABLE IF NOT EXISTS test_jobs (id INTEGER PRIMARY KEY, scope TEXT, due INTEGER, expires INTEGER)');
    this.sql('CREATE INDEX IF NOT EXISTS test_due ON test_jobs(due)');
    // Reuse signing headers after hibernation. Only fixed provider origins and
    // signed server tokens live here; no device endpoints or settings are copied.
    this.authorizationCache={
      get:aud=>this.get('vapid')?.[aud],
      put:(aud,value)=>{
        const now=Math.floor(Date.now()/1000);
        const saved=Object.fromEntries(Object.entries(this.get('vapid')||{})
          .filter(([,v])=>Number.isSafeInteger(v?.issued)&&now-v.issued<3600));
        // A new origin must wait if all twenty entries are still within their
        // minimum reuse period. Evicting one would allow an early token refresh.
        if(!Object.hasOwn(saved,aud)&&Object.keys(saved).length>=20)throw Error('Authorization cache full');
        saved[aud]=value;
        this.put('vapid',saved);
      }
    };
  }
  get(k){return JSON.parse(this.one('SELECT v FROM meta WHERE k=?',k)?.v??'null')}
  put(k,value){this.sql('INSERT OR REPLACE INTO meta VALUES (?,?)',k,json(value))}
  async key(){
    let key=this.get('signer');
    if(!key){
      const created=await identity();
      key=this.get('signer');
      if(!key)this.put('signer',key=created);
    }
    return key;
  }
  async sendMessage(sub,message,key){
    try{
      const result=await this.send(key||await this.key(),sub,message,{cache:this.authorizationCache,details:true});
      const status=typeof result==='number'?result:result?.status;
      if(!Number.isInteger(status)||status<0||status>599)return {status:0,...failure(0)};
      return status>=200&&status<300?{status}:{status,...failure(status,result?.reason)};
    }catch{return {status:0,...failure(0)}}
  }
  budget(now){
    const day=Math.floor(now/DAY),value=this.get('budget');
    return value?.day===day?value:{day,attempts:0,edits:0};
  }
  remove(id){
    this.sql('DELETE FROM test_jobs WHERE id=?',id);
    this.sql('DELETE FROM watch WHERE id=?',id);
    this.sql('DELETE FROM devices WHERE id=?',id);
  }
  async schedule(){
    const now=Date.now(),expiry=this.one('SELECT expires FROM devices ORDER BY expires LIMIT 1');
    if(!expiry){await this.storage.deleteAlarm();return}
    let next=expiry.expires;
    const due=this.get('times')||{};
    const budget=this.budget(now);
    if(this.env.PAUSED==='yes')next=Math.min(next,now+3600000);
    else if(budget.attempts>=LIMIT)next=Math.min(next,(budget.day+1)*DAY+1000);
    else{
      for(const feed of sources)if(this.one('SELECT 1 FROM watch WHERE feed=? LIMIT 1',feed))
        next=Math.min(next,due[feed]||now);
      next=Math.min(next,this.one('SELECT due FROM jobs WHERE due>0 ORDER BY due LIMIT 1')?.due??Infinity,
        this.one('SELECT due FROM test_jobs ORDER BY due LIMIT 1')?.due??Infinity);
    }
    await this.storage.setAlarm(Math.max(now+1000,next));
  }
  async api(data){
    const now=Date.now();
    if(this.env.PAUSED==='yes'&&data.op!=='off')return fail(503,'unavailable');
    if(data.op==='key')return {publicKey:(await this.key()).publicKey};
    if(!/^[\w-]{43}$/.test(data.token)||!['save','off','test'].includes(data.op))return fail(400);
    const owner=await hash(data.token);
    if(typeof data.endpoint!=='string'||data.endpoint.length>2048)return fail(400);
    const name=await hash(data.endpoint);
    const find=()=>this.one('SELECT * FROM devices WHERE name=?',name);
    const current=find();
    if(current&&current.owner!==owner)return fail(403);
    if(data.op==='off'){
      if(current){
        this.storage.transactionSync(()=>this.remove(current.id));
        await this.schedule();
      }
      return {ok:true};
    }
    if(data.op==='test'){
      if(!current||current.expires<=now){
        if(current){this.remove(current.id);await this.schedule()}
        return fail(404,'subscription');
      }
      const {guest,lang,filters}=JSON.parse(current.prefs),tool=data.scope;
      if(!Object.hasOwn(filters,tool))return fail(400);
      const budget=this.budget(now);
      if(current.tested+30000>now||budget.attempts>=LIMIT)return fail(429);
      if(data.delay!==undefined&&data.delay!==15)return fail(400);
      if(data.delay===15){
        if(budget.edits+4>MAX_EDITS)return fail(429);
        this.storage.transactionSync(()=>{
          budget.edits+=4;this.put('budget',budget);
          this.sql('UPDATE devices SET tested=? WHERE id=?',now,current.id);
          this.sql('INSERT OR REPLACE INTO test_jobs VALUES(?,?,?,?)',current.id,tool,now+15000,now+75000);
        });
        await this.schedule();
        return {ok:true,delayed:true};
      }
      this.storage.transactionSync(()=>{
        budget.attempts++;this.put('budget',budget);
        this.sql('UPDATE devices SET tested=? WHERE id=?',now,current.id);
        this.sql('DELETE FROM test_jobs WHERE id=?',current.id);
      });
      const {status,code,reason}=await this.sendMessage(JSON.parse(current.sub),this.testMessage(tool,{guest,lang},now));
      if(status===410||status===404){this.remove(current.id);await this.schedule();return fail(410,'subscription',reason)}
      return status>=200&&status<300?{ok:true}:fail(!status?503:code==='limit'?429:502,code,reason);
    }
    let sub,prefs,topics;
    try{
      ({prefs,topics}=preferences(data));
      sub=await validate({endpoint:data.endpoint,keys:data.keys});
    }catch{return fail(400)}
    if(!Object.keys(prefs.filters).length)return fail(400);
    const saved=find();
    if(saved?.owner!==current?.owner||saved?.id!==current?.id)return fail(409);
    const budget=this.budget(now);
    const previous=saved?this.sql('SELECT topic FROM watch WHERE id=?',saved.id):[];
    const old=new Set(previous.map(row=>row.topic));
    const gone=[...old].filter(t=>!topics.has(t)),added=[...topics].filter(([t])=>!old.has(t));
    budget.edits+=6+4*(gone.length+added.length);
    if(budget.edits>MAX_EDITS||(!saved&&this.one('SELECT count(*) AS n FROM devices').n>=1000))return fail(429);
    this.storage.transactionSync(()=>{
      this.put('budget',budget);
      const {id}=this.one('INSERT INTO devices(name,owner,sub,prefs,expires) VALUES(?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET sub=excluded.sub,prefs=excluded.prefs,expires=excluded.expires RETURNING id',
        name,owner,json(sub),json(prefs),now+90*DAY);
      for(const t of gone)this.sql('DELETE FROM watch WHERE topic=? AND id=?',t,id);
      for(const [t,feed] of added)this.sql('INSERT INTO watch VALUES(?,?,?)',t,id,feed);
    });
    await this.schedule();
    return {ok:true};
  }
  testMessage(tool,{guest,lang},now){
    const words=model.codexAlertWords[lang].split('|');
    return {guest,tool,lang,end:now+60000,title:'Codex Calcs · '+words[1],
      body:words[4+['fissures','bounties','arbitrations'].indexOf(tool)],tag:'push-test-'+now};
  }
  async drainTests(now){
    const budget=this.budget(now),limit=Math.min(BATCH,LIMIT-budget.attempts);
    if(!limit)return;
    const jobs=this.sql('SELECT * FROM test_jobs WHERE due<=? AND expires>? ORDER BY due LIMIT ?',now,now,limit);
    const batch=[];
    this.storage.transactionSync(()=>{
      for(const job of jobs){
        this.sql('DELETE FROM test_jobs WHERE id=?',job.id);
        const row=this.one('SELECT sub,prefs FROM devices WHERE id=? AND expires>?',job.id,now);
        if(!row)continue;
        const prefs=JSON.parse(row.prefs);
        if(!Object.hasOwn(prefs.filters,job.scope))continue;
        batch.push({id:job.id,scope:job.scope,sub:JSON.parse(row.sub),message:this.testMessage(job.scope,prefs,now)});
      }
      budget.attempts+=batch.length;
      if(batch.length)this.put('budget',budget);
    });
    if(!batch.length)return;
    const key=await this.key();
    for(let pos=0;pos<batch.length;pos+=4){
      await Promise.all(batch.slice(pos,pos+4).map(async({id,scope,sub,message})=>{
        const row=this.one('SELECT prefs FROM devices WHERE id=? AND expires>?',id,Date.now());
        if(!row||!Object.hasOwn(JSON.parse(row.prefs).filters,scope))return;
        const {status}=await this.sendMessage(sub,message,key);
        if(status===404||status===410)this.remove(id);
      }));
    }
  }
  async capture(feed,now){
    const times=this.get('times')||{};
    if(times[feed]>now||!this.one('SELECT 1 FROM watch WHERE feed=? LIMIT 1',feed))return;
    try{
      const {events,next,schedule}=await this.read(feed,now,feed==='arbitrations'?this.get('arb'):null);
      const recent=(this.get('recent-'+feed)||[]).filter(([,until])=>until>now);
      const seen=new Set(recent.map(([id])=>id));
      const fresh=events.filter(e=>e.end>now&&!seen.has(e.id)).slice(0,128);
      const ceiling=this.one('SELECT max(id) AS id FROM devices').id;
      for(const e of fresh){
        recent.push([e.id,e.end]);
        // First sample establishes the baseline. Newly enabled devices get a test, not a flood.
        if(!times[feed]||!ceiling||!e.topics.some(t=>this.one('SELECT 1 FROM watch WHERE topic=? LIMIT 1',t)))continue;
        const tag=await hash(e.scope+':'+e.id);
        this.sql('INSERT OR IGNORE INTO jobs VALUES(?,?,?,?,?,?)',tag,json(e),e.end,0,ceiling,now);
      }
      if(fresh.length)this.put('recent-'+feed,recent.slice(-512));
      if(schedule&&schedule.next!==this.get('arb')?.next)this.put('arb',schedule);
      times[feed]=next;
    }catch{times[feed]=now+90000}
    this.put('times',times);
  }
  async drain(now){
    const job=this.one('SELECT * FROM jobs WHERE due>0 AND due<=? ORDER BY due LIMIT 1',now);
    if(!job)return;
    const event=JSON.parse(job.event),budget=this.budget(now);
    const limit=Math.min(BATCH,LIMIT-budget.attempts);
    if(!limit)return;
    const list=this.sql('SELECT DISTINCT id FROM watch WHERE topic IN (?,?) AND id>? AND id<=? ORDER BY id LIMIT ?',
      event.topics[0],event.topics[1]??event.topics[0],job.cursor,job.ceiling,limit);
    const batch=[];
    for(const {id} of list){
      const row=this.one('SELECT sub,prefs FROM devices WHERE id=? AND expires>?',id,now);
      if(!row)continue;
      const prefs=JSON.parse(row.prefs);
      if(muted(prefs,now))continue;
      const message=describe(event,prefs);
      if(message)batch.push({id,sub:JSON.parse(row.sub),message:{...message,lang:prefs.lang,tag:'codex-'+job.name}});
    }
    // Claim before sending. A retried alarm must never send an entire batch twice.
    this.storage.transactionSync(()=>{
      budget.attempts+=batch.length;
      if(batch.length)this.put('budget',budget);
      this.sql('UPDATE jobs SET cursor=?,due=? WHERE name=?',list.at(-1)?.id??job.cursor,list.length===limit?now+1000:0,job.name);
    });
    if(!batch.length)return;
    const key=await this.key();
    for(let pos=0;pos<batch.length;pos+=4){
      await Promise.all(batch.slice(pos,pos+4).map(async({id,sub,message})=>{
        if(!this.one('SELECT 1 FROM devices WHERE id=?',id))return;
        const {status}=await this.sendMessage(sub,message,key);
        if(status===404||status===410)this.remove(id);
      }));
    }
  }
  async run(){
    const now=Date.now();
    // A watchdog survives interruption during network requests.
    await this.storage.setAlarm(now+120000);
    try{
      for(const row of this.sql('SELECT id FROM devices WHERE expires<=? LIMIT 16',now))this.remove(row.id);
      this.sql('DELETE FROM jobs WHERE expires<=?',now);
      this.sql('DELETE FROM test_jobs WHERE expires<=?',now);
      if(this.env.PAUSED==='yes'||this.budget(now).attempts>=LIMIT)return;
      for(const feed of sources)await this.capture(feed,now);
      await this.drain(Date.now());
      await this.drainTests(Date.now());
    }finally{await this.schedule()}
  }
}
