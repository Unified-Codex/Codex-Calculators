// Run locally with one or more checkout paths. SQLite, feeds and sends stay in memory.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createECDH,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
const start=Date.UTC(2026,11,14,12),hour=3600000;
const peer=createECDH('prime256v1');
const input={op:'save',endpoint:'https://fcm.googleapis.com/fcm/send/disposable-worker-audit',token:randomBytes(32).toString('base64url'),
  keys:{auth:randomBytes(16).toString('base64url'),p256dh:peer.generateKeys().toString('base64url')},
  zone:'America/New_York',lang:'en',guest:true,quiet:[0,0],filters:{arbitrations:['SolNode81'],fissures:[{mode:0,node:'Hepit (Void)'}],bounties:[{board:'e',tier:'1',mission:'CaptureBountyCapTwo'}]}};
for(const scenario of ['healthy','delayed','damaged']){
  for(const path of (process.argv.length>2?process.argv.slice(2):['.'])){
    const {Dispatch}=await import(pathToFileURL(resolve(path,'push/store.mjs')));
    let clock=start-1000;
    const original=Date.now,originalFetch=globalThis.fetch;
    Date.now=()=>clock;
    const db=new DatabaseSync(':memory:');
    const counts={alarms:0,feeds:{arbitrations:0,fissures:0,world:0},requests:{arbitrations:0,fissures:0,bounties:0},reads:0,writes:0};
    const s={sql:{exec:(q,...args)=>{if(q.startsWith('SELECT'))counts.reads++;else if(!q.startsWith('CREATE')&&!q.startsWith('PRAGMA'))counts.writes++;return db.prepare(q).all(...args)}},
      setAlarm(t){this.next=t},deleteAlarm(){this.next=null},transactionSync(fn){db.exec('begin');try{fn();db.exec('commit')}catch(e){db.exec('rollback');throw e}}};
    const tags=new Set();
    const d=new Dispatch(s,{},async(k,sub,msg)=>{
      assert(!tags.has(msg.tag));tags.add(msg.tag);
      assert(msg.end>clock);counts.requests[msg.tool]++;
      return 201;
    });
    const iso=ms=>new Date(ms).toISOString();
    globalThis.fetch=async url=>{
      if(url==='https://browse.wf/arbys.txt'){
        counts.feeds.arbitrations++;
        return new Response(Array.from({length:72},(_,i)=>((start+i*hour)/1000)+',SolNode81').join('\n'));
      }
      if(url==='https://api.warframestat.us/pc/fissures'){
        counts.feeds.fissures++;
        const t=start+Math.floor((clock-start)/(hour/2))*(hour/2);
        return Response.json([{id:'fixture'+t,node:'Hepit (Void)',tier:'Lith',missionType:'Capture',isHard:false,isStorm:false,activation:iso(t),expiry:iso(t+hour/2)}]);
      }
      if(url==='https://api.warframestat.us/pc/syndicateMissions'){
        counts.feeds.world++;
        const t=start+Math.floor((clock-start)/(1.5*hour))*(1.5*hour),end=t+1.5*hour;
        const rows=[{id:'TauFornaxSyndicate',expiry:iso(end)}];
        if(scenario==='healthy'||scenario==='delayed'&&clock>=start+60000){
          for(const name of ['Cetus','Solaris','Entrati'])rows.push({id:name+'Syndicate',activation:iso(t),expiry:iso(end),jobs:[{id:'CaptureBountyCapTwo'+end,type:'Capture',enemyLevels:[5,15]}]});
        }
        return Response.json(rows);
      }
      throw Error('Unknown fixture');
    };
    assert.equal((await d.api(input)).ok,true);
    while(s.next&&s.next<start+6*hour){
      counts.alarms++;
      assert(s.next>clock);clock=s.next;
      await d.run();
    }
    console.log(JSON.stringify({scenario,path,...counts}));
    db.close();Date.now=original;globalThis.fetch=originalFetch;
  }
}
