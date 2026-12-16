// A loopback-only server. Publish a complete build at a time, never a directory.
import {execFileSync} from 'node:child_process';
import {readFileSync,realpathSync,watch,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname,join,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {targetBytes} from '../hosting/targets.mjs';

const project=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png',
  '.webp':'image/webp','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2'};
const reload=String.raw`
if(window===parent){
  const version=document.currentScript.dataset.build;
  const events=new EventSource('/__dev/events');
  events.onmessage=event=>{
    if(event.data!==version){events.close();location.reload()}
  };
}
`;

function build(root,preview,version){
  const run=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit',windowsHide:true});
  run('scripts/build.mjs');
  if(preview)run('scripts/production.mjs','--preview');
  const dir=realpathSync(preview?join(root,'dist'):root);
  const {assets}=JSON.parse(readFileSync(join(root,'build-assets.json'),'utf8'));
  const files=new Map();
  for(const path of [...assets,'portau-link.html','tools/portau-link.js',...(preview?['sw.js']:[])]){
    if(!/^(?:[\w-]+\/)*[\w-]+\.[\w]+$/.test(path)||!types[extname(path)])throw Error('Unexpected build path '+path);
    const file=realpathSync(join(dir,path));
    if(file!==join(dir,path))throw Error('Linked build path '+path);
    let data=readFileSync(file);
    if(!preview){
      // Use the same isolated service URLs as the hosted test build.
      data=targetBytes('preview',path,data);
      if(path.endsWith('.html'))data=Buffer.from(data.toString()
        .replace('<html','<html data-dev-server')
        .replace('</head>','<script defer data-build="'+version+'" src="/__dev/reload.js"></script></head>'));
    }
    files.set('/'+path,data);
  }
  if(!preview)files.set('/__dev/reload.js',Buffer.from(reload));
  return files;
}

const inputs=['accounts','assets','css','data','hosting','i18n','js','scripts','templates','tools'];
export function isSource(path){
  path=path.split(sep).join('/');
  if(!path.includes('/'))return /^(tools\.json|manifest\.json|version\.js|portau-link\.html|[\w-]+\.png)$/.test(path);
  if(/^(?:js\/registry\.js|css\/bundle\.css|data\/bounty-rewards\.js|(?:js|css|i18n)\/generated-[^/]+)$/.test(path))return false;
  if(/^(scripts|hosting)\//.test(path))return /^(?:scripts\/(?:build|bundles|catalog|locales|shell)\.mjs|scripts\/locale-maps\.js|hosting\/social\.mjs)$/.test(path);
  return inputs.includes(path.split('/')[0])&&!/(^|\/)(?:\.|node_modules\/|dist\/|public\/)/.test(path)&&
    /\.(?:css|html|js|json|mjs|png|svg|wav|webp)$/.test(path);
}

export async function serve({root=project,port,preview=false}={}){
  const clients=new Set(),watchers=[];
  let version=Date.now(),files=build(root,preview,version),timer;
  const server=createServer((req,res)=>{
    const host=req.headers.host;
    const localPort=server.address().port;
    if(host!=='127.0.0.1:'+localPort&&host!=='localhost:'+localPort)return res.writeHead(403).end();
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end();
    const path=req.url.split('?')[0]||'/';
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(!preview&&path==='/__dev/events'&&req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/event-stream'});
      clients.add(res);
      res.on('close',()=>clients.delete(res));
      res.write('data: '+version+'\n\n');
      return;
    }
    const key=path==='/'?'/index.html':path;
    const bytes=files.get(key);
    if(!bytes)return res.writeHead(404).end();
    if(key.startsWith('/assets/icons/')&&key.endsWith('.webp'))res.setHeader('Access-Control-Allow-Origin','*');
    res.writeHead(200,{'Content-Type':types[extname(key)],'Content-Length':bytes.length});
    res.end(req.method==='HEAD'?undefined:bytes);
  });
  function changed(path){
    if(!isSource(path))return;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      try{
        files=build(root,false,version+1);
        version++;
        for(const client of clients)client.write('data: '+version+'\n\n');
        console.log('Rebuilt after '+path);
      }catch{console.error('Build failed. Serving the last good build until the next edit.')}
    },100);
  }
  server.once('close',()=>{clearTimeout(timer);for(const watcher of watchers)watcher.close()});
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port??(preview?4173:8000),'127.0.0.1',resolve);
  });
  if(!preview){
    try{
      for(const dir of ['',...inputs]){
        if(!existsSync(join(root,dir)))continue;
        const watcher=watch(join(root,dir),{recursive:!!dir},(_,name)=>{
          if(name)changed(dir?dir+'/'+name:name);
        });
        watchers.push(watcher);
      }
    }catch(error){server.close();throw error}
  }
  const url='http://127.0.0.1:'+server.address().port+'/';
  function close(){
    for(const client of clients)client.end();
    server.close();
    server.closeAllConnections();
  }
  return {url,close};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {values:{port,preview,help}}=parseArgs({options:{port:{type:'string'},preview:{type:'boolean'},help:{type:'boolean',short:'h'}}});
  if(help)console.log('npm run dev [-- --port 8000]     Build, watch and reload locally\nnpm run preview [-- --port 4173] Build and serve the optimized preview');
  else{
    try{
      if(port!==undefined&&(!/^\d+$/.test(port)||Number(port)>65535))throw Error('Choose a port between 0 and 65535.');
      const {url,close}=await serve({preview,port:port===undefined?undefined:Number(port)});
      console.log((preview?'Optimized preview':'Watching for changes')+' at '+url+'  (Ctrl+C to stop)');
      process.once('SIGINT',close);
      process.once('SIGTERM',close);
    }catch(error){
      console.error(error.code==='EADDRINUSE'?'Port in use. Try --port with another number.':error.message);
      process.exitCode=1;
    }
  }
}
