import {hash,identity,validate,deliver,failure} from './webpush.mjs';
import {preferences,poll,describe} from './missions.mjs';
import model from './generated.mjs';

const DAY=86400000, BATCH=12, LIMIT=2500, MAX_EDITS=24000, TEST_LIFE=600000, TEST_EDITS=10;
const sources=['teshin','arbitrations','fissures','oracle','world','field','cetus'];
const fail=(status,code,reason)=>({status,...(code?{code}:{}),...(reason?{reason}:{})});
const limited=(reason,seconds)=>({...fail(429,'limit',reason),retryAfter:Math.min(86400,Math.max(1,Math.ceil(seconds)))});
const json=JSON.stringify;
const text=(value,limit)=>typeof value==='string'&&value.length>0&&value.length<=limit;
// Feed adapters return bounded, currently relevant occurrences. A supplied
// activation is optional; capture time must never be mistaken for activation.
const eventStart=event=>Number.isSafeInteger(event.start)&&event.start>=0&&event.start<event.end?event.start:null;
const capturedAt=event=>Number.isSafeInteger(event.capturedAt)&&event.capturedAt>=0&&event.capturedAt<event.end?event.capturedAt:null;
const validEvent=event=>event&&text(event.id,1024)&&text(event.scope,64)&&
  (event.alias===undefined||text(event.alias,1024))&&
  Number.isSafeInteger(event.end)&&Array.isArray(event.topics)&&event.topics.length>0&&event.topics.length<=2&&
  event.topics.every(topic=>text(topic,2048))&&event.row&&typeof event.row==='object'&&!Array.isArray(event.row);

// One small aggregate per existing job, removed at mission expiry. Only
// categories from failure() can become keys. No per-recipient history.
function totals(cursor){
  return {v:1,...(cursor>0?{partial:true}:{}),matched:0,filtered:0,expired:0,claimed:0,canceled:0,
    attempted:0,accepted:0,retired:0,rejected:0,preparation:0,transport:0,unconfirmed:0,failures:{}};
}
function countOutcome(stats,{status,reason,expired},count=1){
  if(expired){stats.expired+=count;return}
  const detail=failure(status,reason);
  if(!status&&detail.reason!=='ProviderTransport')stats.preparation+=count;
  else{
    stats.attempted+=count;
    if(!status)stats.transport+=count;
    else if(status>=200&&status<300){stats.accepted+=count;return}
    else if(status===404||status===410)stats.retired+=count;
    else stats.rejected+=count;
  }
  const category=detail.reason||detail.code;
  stats.failures[category]=(stats.failures[category]||0)+count;
}

// One private, hibernatable object. No login binding, account database or API credentials.
// One cursor per new mission, not a job or delivery ledger per recipient.
export class Dispatch {
  constructor(storage,env,send=deliver,read=poll,render=describe){
    this.storage=storage;this.env=env;this.send=send;this.read=read;this.render=render;
    this.sql=(s,...args)=>[...storage.sql.exec(s,...args)];
    this.one=(...args)=>this.sql(...args)[0];
    this.sql('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    this.sql('CREATE TABLE IF NOT EXISTS devices (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, owner TEXT, sub TEXT, prefs TEXT, expires INTEGER, tested INTEGER DEFAULT 0)');
    this.sql('CREATE INDEX IF NOT EXISTS expiry ON devices(expires)');
    this.sql('CREATE TABLE IF NOT EXISTS watch (topic TEXT, id INTEGER, feed TEXT, armed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(topic,id))');
    // Zero preserves unknown enrollment times for existing subscriptions.
    if(!this.sql('PRAGMA table_info(watch)').some(row=>row.name==='armed'))
      this.sql('ALTER TABLE watch ADD COLUMN armed INTEGER NOT NULL DEFAULT 0');
    this.sql('CREATE INDEX IF NOT EXISTS owners ON watch(id)');
    this.sql('CREATE INDEX IF NOT EXISTS sources ON watch(feed)');
    this.sql('CREATE TABLE IF NOT EXISTS jobs (name TEXT PRIMARY KEY, event TEXT, expires INTEGER, cursor INTEGER, ceiling INTEGER, due INTEGER)');
    this.sql('CREATE INDEX IF NOT EXISTS pending ON jobs(due) WHERE due>0');
    this.sql('CREATE INDEX IF NOT EXISTS stale ON jobs(expires)');
    // Explicit lock-screen tests only: one short-lived job per opted-in device.
    this.sql('CREATE TABLE IF NOT EXISTS test_jobs (id INTEGER PRIMARY KEY, scope TEXT, due INTEGER, expires INTEGER)');
    this.sql('CREATE INDEX IF NOT EXISTS test_due ON test_jobs(due)');
    // One short-lived result per device, available only with its existing secret.
    this.sql('CREATE TABLE IF NOT EXISTS test_results (id INTEGER PRIMARY KEY, scope TEXT, tag TEXT, state TEXT, deadline INTEGER, expires INTEGER, status INTEGER, reason TEXT)');
    this.sql('CREATE INDEX IF NOT EXISTS test_result_expiry ON test_results(expires)');
    this.sql("CREATE INDEX IF NOT EXISTS test_result_pending ON test_results(deadline) WHERE state='queued'");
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
      if(status===0&&result?.expired===true)return {status:0,expired:true};
      if(!Number.isInteger(status)||status<0||status>599)return {status:0,...failure(0,'SenderPrepare')};
      const detail=failure(status,result?.reason);
      return status>=200&&status<300?{status}:{status,...detail,...(!status&&!detail.reason?{reason:'SenderPrepare'}:{})};
    }catch{return {status:0,...failure(0,'SenderPrepare')}}
  }
  budget(now){
    const day=Math.floor(now/DAY),value=this.get('budget');
    return value?.day===day?value:{day,attempts:0,edits:0};
  }
  reserved(now,except=0){
    // An accepted delayed test owns one delivery slot until it is claimed,
    // replaced, cancelled or expired. Reservations also survive midnight.
    return this.one('SELECT count(*) AS n FROM test_jobs AS t JOIN devices AS d ON d.id=t.id WHERE t.expires>? AND d.expires>? AND t.id<>?',now,now,except).n;
  }
  remove(id){
    this.sql('DELETE FROM test_jobs WHERE id=?',id);
    this.sql('DELETE FROM test_results WHERE id=?',id);
    this.sql('DELETE FROM watch WHERE id=?',id);
    this.sql('DELETE FROM devices WHERE id=?',id);
  }
  beginTest(id,scope,tag,deadline,now){
    this.sql('INSERT OR REPLACE INTO test_results VALUES(?,?,?,?,?,?,?,?)',id,scope,tag,'queued',deadline,now+TEST_LIFE,null,null);
  }
  finishTest(id,tag,{status,reason}){
    const state=status>=200&&status<300?'sent':'failed';
    this.sql('UPDATE test_results SET state=?,status=?,reason=? WHERE id=? AND tag=?',
      state,status,failure(status,reason).reason??null,id,tag);
  }
  expireTests(now){
    this.sql("UPDATE test_results SET state='expired',status=NULL,reason=NULL WHERE state='queued' AND deadline<=?",now);
    this.sql('DELETE FROM test_jobs WHERE expires<=?',now);
    this.sql('DELETE FROM test_results WHERE expires<=?',now);
  }
  async schedule(){
    // Keep deduplication and aggregate counts until the mission expires,
    // even when its last watch or device disappears. Both lookups are indexed.
    const now=Date.now(),{device,job}=this.one('SELECT (SELECT expires FROM devices ORDER BY expires LIMIT 1) AS device, (SELECT expires FROM jobs ORDER BY expires LIMIT 1) AS job');
    if(device===null){
      if(job===null)await this.storage.deleteAlarm();
      else await this.storage.setAlarm(Math.max(now+1000,job));
      return;
    }
    let next=Math.min(device,
      this.one('SELECT expires FROM test_results ORDER BY expires LIMIT 1')?.expires??Infinity,
      this.one("SELECT deadline FROM test_results WHERE state='queued' ORDER BY deadline LIMIT 1")?.deadline??Infinity);
    const due=this.get('times')||{};
    const budget=this.budget(now);
    if(this.env.PAUSED==='yes')next=Math.min(next,now+3600000);
    else{
      if(budget.attempts<LIMIT)
        next=Math.min(next,this.one('SELECT due FROM test_jobs WHERE expires>? ORDER BY due LIMIT 1',now)?.due??Infinity);
      if(budget.attempts+this.reserved(now)>=LIMIT)next=Math.min(next,(budget.day+1)*DAY+1000);
      else{
        for(const feed of sources)if(this.one('SELECT 1 FROM watch WHERE feed=? LIMIT 1',feed))
          next=Math.min(next,due[feed]||now);
        next=Math.min(next,this.one('SELECT due FROM jobs WHERE due>0 ORDER BY due LIMIT 1')?.due??Infinity);
      }
    }
    // Reuse a nearby alarm for the sweep instead of waking twice at a
    // rotation boundary. Otherwise schedule cleanup at the first expiry.
    if(job!==null&&next>job+60000)next=job;
    await this.storage.setAlarm(Math.max(now+1000,next));
  }
  async api(data){
    if(this.env.PAUSED==='yes'&&!['off','testStatus'].includes(data.op))return fail(503,'unavailable','ServicePaused');
    if(data.op==='key')return {publicKey:(await this.key()).publicKey};
    if(!/^[\w-]{43}$/.test(data.token)||!['save','off','test','testStatus'].includes(data.op))return fail(400);
    if(data.op==='testStatus'&&(!Object.hasOwn(model.codexAlertTools,data.scope)||
       typeof data.tag!=='string'||!/^push-test-\d{1,16}$/.test(data.tag)))return fail(400);
    const owner=await hash(data.token);
    if(typeof data.endpoint!=='string'||data.endpoint.length>2048)return fail(400);
    const name=await hash(data.endpoint);
    let now=Date.now();
    const find=()=>this.one('SELECT * FROM devices WHERE name=?',name);
    const current=find();
    if(current&&current.owner!==owner)return data.op==='testStatus'?fail(404,'subscription'):fail(403);
    if(data.op==='off'){
      if(current){
        this.storage.transactionSync(()=>this.remove(current.id));
        await this.schedule();
      }
      return {ok:true};
    }
    if(data.op==='test'||data.op==='testStatus'){
      if(!current||current.expires<=now){
        if(current){this.remove(current.id);await this.schedule()}
        return fail(404,'subscription');
      }
      if(data.op==='testStatus'){
        let result=this.one('SELECT * FROM test_results WHERE id=? AND scope=? AND tag=?',current.id,data.scope,data.tag);
        if(result?.expires<=now){
          this.sql('DELETE FROM test_results WHERE id=? AND tag=?',current.id,data.tag);
          result=null;await this.schedule();
        }else if(result?.state==='queued'&&result.deadline<=now){
          this.sql("UPDATE test_results SET state='expired',status=NULL,reason=NULL WHERE id=? AND tag=?",current.id,data.tag);
          this.sql('DELETE FROM test_jobs WHERE id=?',current.id);
          result={...result,state:'expired'};await this.schedule();
        }
        const state=['queued','sent','failed','expired'].includes(result?.state)?result.state:'unknown';
        return {ok:true,tag:data.tag,state,...(state==='failed'?failure(result.status,result.reason):{})};
      }
      const {guest,lang,filters}=JSON.parse(current.prefs),tool=data.scope;
      if(!Object.hasOwn(filters,tool))return fail(400);
      const budget=this.budget(now);
      if(current.tested+30000>now)return limited('cooldown',(current.tested+30000-now)/1000);
      // Replacing this device's queued test reuses its reserved slot.
      if(budget.attempts+this.reserved(now,current.id)>=LIMIT)return limited('delivery',((budget.day+1)*DAY-now)/1000);
      if(data.delay!==undefined&&data.delay!==15)return fail(400);
      if(budget.edits+TEST_EDITS>MAX_EDITS)return limited('edits',((budget.day+1)*DAY-now)/1000);
      const tag='push-test-'+now;
      if(data.delay===15){
        this.storage.transactionSync(()=>{
          budget.edits+=TEST_EDITS;this.put('budget',budget);
          this.sql('UPDATE devices SET tested=? WHERE id=?',now,current.id);
          this.sql('INSERT OR REPLACE INTO test_jobs VALUES(?,?,?,?)',current.id,tool,now+15000,now+75000);
          this.beginTest(current.id,tool,tag,now+75000,now);
        });
        await this.schedule();
        return {ok:true,delayed:true,tag};
      }
      this.storage.transactionSync(()=>{
        budget.attempts++;budget.edits+=TEST_EDITS;this.put('budget',budget);
        this.sql('UPDATE devices SET tested=? WHERE id=?',now,current.id);
        this.sql('DELETE FROM test_jobs WHERE id=?',current.id);
        this.beginTest(current.id,tool,tag,now+30000,now);
      });
      await this.schedule();
      const result=await this.sendMessage(JSON.parse(current.sub),this.testMessage(tool,{guest,lang},now,tag));
      const {status,code,reason}=result;
      if(status===410||status===404){this.remove(current.id);await this.schedule();return fail(410,'subscription',reason)}
      this.finishTest(current.id,tag,result);await this.schedule();
      return status>=200&&status<300?{ok:true,tag}:fail(!status?503:code==='limit'?429:502,code,reason);
    }
    let sub,prefs,topics;
    try{
      ({prefs,topics}=preferences(data));
      sub=await validate({endpoint:data.endpoint,keys:data.keys});
    }catch{return fail(400)}
    if(!Object.keys(prefs.filters).length)return fail(400);
    // Crypto validation can cross midnight while another request updates the
    // new day's counters. Never replace those with a pre-await day snapshot.
    now=Date.now();
    const saved=find();
    if(saved?.owner!==current?.owner||saved?.id!==current?.id)return fail(409);
    const budget=this.budget(now);
    const previous=saved?this.sql('SELECT topic FROM watch WHERE id=?',saved.id):[];
    const old=new Set(previous.map(row=>row.topic));
    const gone=[...old].filter(t=>!topics.has(t)),added=[...topics].filter(([t])=>!old.has(t));
    const starting=[...new Set(added.map(([,feed])=>feed))]
      .filter(feed=>!this.one('SELECT 1 FROM watch WHERE feed=? LIMIT 1',feed));
    const removedScopes=saved?Object.keys(JSON.parse(saved.prefs).filters).filter(scope=>!Object.hasOwn(prefs.filters,scope)):[];
    budget.edits+=6+4*(gone.length+added.length)+2*removedScopes.length;
    if(budget.edits>MAX_EDITS)return limited('edits',((budget.day+1)*DAY-now)/1000);
    if(!saved&&this.one('SELECT count(*) AS n FROM devices').n>=1000)
      return limited('devices',(this.one('SELECT expires FROM devices ORDER BY expires LIMIT 1').expires-now)/1000);
    this.storage.transactionSync(()=>{
      this.put('budget',budget);
      const {id}=this.one('INSERT INTO devices(name,owner,sub,prefs,expires) VALUES(?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET sub=excluded.sub,prefs=excluded.prefs,expires=excluded.expires RETURNING id',
        name,owner,json(sub),json(prefs),now+90*DAY);
      // Switching a tracker off also cancels its delayed test, even when
      // another tracker keeps the same browser subscription active.
      for(const scope of removedScopes){
        this.sql('DELETE FROM test_jobs WHERE id=? AND scope=?',id,scope);
        this.sql('DELETE FROM test_results WHERE id=? AND scope=?',id,scope);
      }
      for(const t of gone)this.sql('DELETE FROM watch WHERE topic=? AND id=?',t,id);
      for(const [t,feed] of added)this.sql('INSERT INTO watch(topic,id,feed,armed) VALUES(?,?,?,?)',t,id,feed,now);
      // A feed that was unwatched needs a new baseline. Retain its queued jobs
      // and source cache; the new watch cannot inherit their captured cutoffs.
      const times=this.get('times')||{};let changed=false;
      for(const feed of starting){
        this.sql('DELETE FROM meta WHERE k=?','recent-'+feed);
        if(Object.hasOwn(times,feed)){delete times[feed];delete times['retry-'+feed];changed=true}
        if(feed==='fissures'){delete times.fissureCheck;delete times.fissureSize}
      }
      if(changed)this.put('times',times);
    });
    await this.schedule();
    return Object.hasOwn(prefs.filters,'teshin')?{ok:true,teshin:true}:{ok:true};
  }
  testMessage(tool,{guest,lang},now,tag='push-test-'+now){
    const words=model.codexAlertWords[lang].split('|');
    return {guest,tool,lang,end:now+60000,title:'Unified Tools · '+words[1],
      body:words[model.codexAlertTools[tool].title],tag};
  }
  async drainTests(now){
    const budget=this.budget(now),limit=Math.max(0,Math.min(BATCH,LIMIT-budget.attempts));
    if(!limit)return;
    const jobs=this.sql('SELECT * FROM test_jobs WHERE due<=? AND expires>? ORDER BY due LIMIT ?',now,now,limit);
    const batch=[];
    this.storage.transactionSync(()=>{
      for(const job of jobs){
        this.sql('DELETE FROM test_jobs WHERE id=?',job.id);
        const row=this.one('SELECT sub,prefs,tested FROM devices WHERE id=? AND expires>?',job.id,now);
        if(!row)continue;
        const prefs=JSON.parse(row.prefs);
        if(!Object.hasOwn(prefs.filters,job.scope))continue;
        const tag='push-test-'+row.tested;
        // A claimed batch has at most three six-second send waves. Persist its
        // deadline so interruption cannot leave the client waiting indefinitely.
        this.sql("UPDATE test_results SET deadline=? WHERE id=? AND tag=? AND state='queued'",now+30000,job.id,tag);
        batch.push({id:job.id,scope:job.scope,sub:JSON.parse(row.sub),message:this.testMessage(job.scope,prefs,now,tag)});
      }
      budget.attempts+=batch.length;
      if(batch.length)this.put('budget',budget);
    });
    if(!batch.length)return;
    let key,preparation;
    try{key=await this.key()}catch{preparation={status:0,...failure(0,'SenderPrepare')}}
    for(let pos=0;pos<batch.length;pos+=4){
      await Promise.all(batch.slice(pos,pos+4).map(async({id,scope,sub,message})=>{
        // An earlier wave can outlive an opt-out and a new enrollment.
        const row=this.one("SELECT d.prefs FROM devices d JOIN test_results t ON d.id=t.id WHERE d.id=? AND d.expires>? AND t.tag=? AND t.state='queued'",id,Date.now(),message.tag);
        if(!row||!Object.hasOwn(JSON.parse(row.prefs).filters,scope))return;
        const result=preparation||await this.sendMessage(sub,message,key);
        if(result.status===404||result.status===410)this.remove(id);
        else this.finishTest(id,message.tag,result);
      }));
    }
  }
  async capture(feed,now,cycle={}){
    const due=this.get('times')||{};
    if(due[feed]>now||!this.one('SELECT 1 FROM watch WHERE feed=? LIMIT 1',feed))return;
    // Probe even a plausible response if the feed stops adding missions,
    // or loses more than half its active entries between successive reads.
    if(feed==='fissures'){
      cycle.fissureCheck=due.fissureCheck;cycle.fissureSize=due.fissureSize;
    }
    let deadline,partial,check,size;
    try{
      const {events,next,schedule,groups,incomplete}=await this.read(feed,now,feed==='arbitrations'?this.get('arb'):null,cycle);
      const saved=this.get('recent-'+feed),first=!Array.isArray(saved);
      // Only a partial initial read needs per-group baseline state. A board
      // absent then cannot inherit proof of an earlier scan from another one.
      const primed=groups&&this.get('primed-'+feed);
      const recent=(first?[]:saved).filter(([,until])=>until>now);
      // Old releases keyed jobs solely by the provider ID. Seed aliases once
      // from still-live jobs without touching their tags or delivery cursors.
      const upgrade=feed==='fissures'&&recent.some(row=>row.length===2);
      if(upgrade){
        const byId=new Map(recent.map(row=>[row[0],row]));
        for(const row of recent)row[2]=null;
        for(const {event} of this.sql('SELECT event FROM jobs WHERE expires>?',now)){
          const e=JSON.parse(event),prior=byId.get(e.id);
          if(e.scope!=='fissures'||!prior||eventStart(e)===null||!e.row?.node)continue;
          prior[2]=model.codexFissureModel.identity({...e.row,isStorm:e.row.path===2,isHard:e.row.path===1,
            activation:new Date(e.start).toISOString(),expiry:new Date(e.end).toISOString()});
        }
      }
      const seen=new Set(recent.map(([id])=>id)),aliases=new Set(recent.map(row=>row[2]).filter(Boolean));
      const fieldSites=feed==='field'?new Map(recent.map(row=>[row[0],row])):null;
      const fresh=[];
      for(const e of events){
        // Future activations stay unseen. A slow fetch can outlive a mission.
        if(!validEvent(e)||e.end<=Math.max(now,Date.now())||Number.isFinite(e.start)&&e.start>now||
          aliases.has(e.alias))continue;
        if(seen.has(e.id)){
          // A partial field response can add locations for the same mission.
          // Keep pre-upgrade records and the initial silent baseline silent.
          const prior=fieldSites?.get(e.id);
          if(!Array.isArray(prior?.[3])||!Array.isArray(e.row?.sites))continue;
          const sites=[...new Set(e.row.sites)].filter(site=>!prior[3].includes(site));
          if(!sites.length)continue;
          fresh.push({...e,priorSites:prior[3],row:{...e.row,sites}});
          prior[3]=[...prior[3],...sites];
          if(fresh.length===128)break;
          continue;
        }
        seen.add(e.id);if(e.alias)aliases.add(e.alias);
        fresh.push(e);
        if(fresh.length===128)break;
      }
      const ceiling=this.one('SELECT max(id) AS id FROM devices').id;
      for(const e of fresh){
        const start=eventStart(e),firstSample=first||!!primed&&!primed.includes(e.group);
        if(!e.priorSites)recent.push(feed==='fissures'?[e.id,e.end,e.alias??null]:
          fieldSites&&!firstSample&&Array.isArray(e.row?.sites)?[e.id,e.end,null,[...new Set(e.row.sites)]]:[e.id,e.end]);
        // An already-active first snapshot stays silent. A delayed first alarm
        // can recover any occurrence with a reliable start after watch arming.
        if(!ceiling||firstSample&&start===null)continue;
        const eligible=e.topics.some(t=>start!==null?
          this.one('SELECT 1 FROM watch WHERE topic=? AND armed<=? AND (?=0 OR armed>0) LIMIT 1',t,start,+firstSample):
          this.one('SELECT 1 FROM watch WHERE topic=? LIMIT 1',t));
        if(!eligible)continue;
        const tag=await hash(e.scope+':'+(e.alias??e.id));
        // A recovered location needs a separate delivery cursor, but shares
        // the original tag so the same mission never stacks notifications.
        const name=e.priorSites?await hash(tag+':'+json(e.priorSites)):tag;
        this.sql('INSERT OR IGNORE INTO jobs VALUES(?,?,?,?,?,?)',name,json({...e,capturedAt:now,firstSample,
          ...(e.priorSites?{deliveryTag:tag}:{})}),e.end,0,ceiling,now);
      }
      // A successful empty snapshot establishes a baseline too. Retry times
      // alone cannot prove that a first feed read ever succeeded.
      if(fresh.length||first||upgrade)this.put('recent-'+feed,recent.slice(-512));
      if(feed==='fissures'){
        size=events.length;
        check=first||fresh.length||cycle.checked||!due.fissureCheck?now+600000:due.fissureCheck;
      }
      if(groups&&(first||primed)){
        if(!incomplete){
          if(primed)this.sql('DELETE FROM meta WHERE k=?','primed-'+feed);
        }else if(first||groups.some(group=>!primed.includes(group))){
          this.put('primed-'+feed,[...new Set([...(first?[]:primed),...groups])]);
        }
      }
      if(schedule&&schedule.next!==this.get('arb')?.next)this.put('arb',schedule);
      deadline=next;partial=incomplete;
    }catch{deadline=now+90000}
    // A save may have re-armed a different feed while this request or an
    // occurrence hash was pending. Never restore its obsolete deadline.
    const times=this.get('times')||{},retry='retry-'+feed;
    if(check){times.fissureCheck=check;times.fissureSize=size}
    // Give a delayed board a quick second look. Prolonged partial outages
    // back off to 15 minutes, never beyond the normal rotation boundary.
    const delay=Math.min(900000,(times[retry]||45000)*2);
    if(partial&&now+delay<deadline){times[retry]=delay;deadline=now+delay}
    else delete times[retry];
    times[feed]=deadline;this.put('times',times);
  }
  async drain(now){
    // The alarm-start sweep can precede several awaited feed requests.
    // An expired occurrence must not consume the last available delivery.
    const job=this.one('SELECT * FROM jobs WHERE due>0 AND due<=? AND expires>? ORDER BY due LIMIT 1',now,now);
    if(!job)return;
    const {delivery=totals(job.cursor),...event}=JSON.parse(job.event),budget=this.budget(now);
    const limit=Math.max(0,Math.min(BATCH,LIMIT-budget.attempts-this.reserved(now)));
    if(!limit)return;
    const start=eventStart(event)??capturedAt(event);
    // Recheck each recipient: another device may join after the hour, or an
    // existing favorite may be removed and re-added before this batch is sent.
    const list=this.sql('SELECT DISTINCT id FROM watch WHERE topic IN (?,?) AND id>? AND id<=? AND (? IS NULL OR (armed<=? AND (?=0 OR armed>0))) ORDER BY id LIMIT ?',
      event.topics[0],event.topics[1]??event.topics[0],job.cursor,job.ceiling,start,start,+(start!==null&&event.firstSample===true),limit);
    const batch=[];
    delivery.matched+=list.length;
    for(const {id} of list){
      const row=this.one('SELECT prefs FROM devices WHERE id=? AND expires>?',id,now);
      if(!row){delivery.expired++;continue}
      const prefs=JSON.parse(row.prefs);
      if(Object.hasOwn(prefs.filters,event.scope)&&this.render(event,prefs))batch.push(id);
      else delivery.filtered++;
    }
    // Claim before sending. A retried alarm must never send an entire batch twice.
    this.storage.transactionSync(()=>{
      budget.attempts+=batch.length;
      if(batch.length)this.put('budget',budget);
      delivery.claimed+=batch.length;delivery.unconfirmed+=batch.length;
      this.sql('UPDATE jobs SET cursor=?,due=?,event=? WHERE name=?',list.at(-1)?.id??job.cursor,
        list.length===limit?now+1000:0,json({...event,delivery}),job.name);
    });
    if(!batch.length)return;
    // Record once per claimed batch. If interrupted, leave its claims
    // unconfirmed without replaying or assuming provider acceptance.
    const finish=()=>{
      delivery.unconfirmed-=batch.length;
      this.sql('UPDATE jobs SET event=? WHERE name=?',json({...event,delivery}),job.name);
    };
    let key;
    try{key=await this.key()}catch{
      countOutcome(delivery,{status:0,reason:'SenderPrepare'},batch.length);
      finish();return;
    }
    for(let pos=0;pos<batch.length;pos+=4){
      await Promise.all(batch.slice(pos,pos+4).map(async id=>{
        // Settings can change while signing is prepared or an earlier wave
        // sends. A removed or newly re-armed favorite cannot inherit this job.
        const row=this.one('SELECT sub,prefs FROM devices WHERE id=? AND expires>? AND EXISTS (SELECT 1 FROM watch WHERE watch.id=devices.id AND topic IN (?,?) AND (? IS NULL OR (armed<=? AND (?=0 OR armed>0))))',
          id,Date.now(),event.topics[0],event.topics[1]??event.topics[0],start,start,+(start!==null&&event.firstSample===true));
        if(!row){delivery.canceled++;return}
        const prefs=JSON.parse(row.prefs);
        const message=Object.hasOwn(prefs.filters,event.scope)&&this.render(event,prefs);
        if(!message){delivery.canceled++;return}
        if(event.end<=Date.now()){delivery.expired++;return}
        const result=await this.sendMessage(JSON.parse(row.sub),{...message,lang:prefs.lang,tag:'codex-'+(event.deliveryTag||job.name)},key);
        countOutcome(delivery,result);
        if(result.status===404||result.status===410)this.remove(id);
      }));
    }
    finish();
  }
  async run(){
    const now=Date.now();
    // A watchdog survives interruption during network requests.
    await this.storage.setAlarm(now+120000);
    try{
      for(const row of this.sql('SELECT id FROM devices WHERE expires<=? LIMIT 16',now))this.remove(row.id);
      this.sql('DELETE FROM jobs WHERE expires<=?',now);
      this.expireTests(now);
      if(this.env.PAUSED==='yes'||this.budget(now).attempts>=LIMIT)return;
      await this.drainTests(Date.now());
      // Share a public fallback request among feeds in this alarm only.
      const cycle={};
      for(const feed of sources){
        await this.capture(feed,Date.now(),cycle);
        // A test may be queued while a feed request is awaiting its response.
        await this.drainTests(Date.now());
      }
      await this.drain(Date.now());
      await this.drainTests(Date.now());
    }finally{await this.schedule()}
  }
}
