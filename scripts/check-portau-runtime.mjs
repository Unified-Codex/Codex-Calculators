// Same pinned workerd as the alert transport tests. Run once in the dedicated
// Portau browser job, never in the dependency-free settings/model checks.
import {mkdtempSync,readFileSync,rmSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const source=path=>new URL('../'+path,import.meta.url);
const config=JSON.parse(readFileSync(source('portau-server/wrangler.jsonc'),'utf8'));
const dir=mkdtempSync(join(tmpdir(),'portau-runtime-'));
try{
  const modules=['portau-server/runtime-test.mjs','portau-server/worker.mjs','portau-server/social.mjs',
    'portau-server/share-formats.mjs','portau-server/game.mjs','tools/portau-model.js'].map(path=>{
    const file=path.split('/').pop();
    copyFileSync(source(path),join(dir,file));
    return '(name = "'+path+'", esModule = embed "'+file+'")';
  });
  writeFileSync(join(dir,'test.capnp'),`using Workerd = import "/workerd/workerd.capnp";
    const config :Workerd.Config = (services = [
      (name = "portau", worker = (
        modules = [${modules.join(',')}],
        compatibilityDate = "${config.compatibility_date}",
        globalOutbound = "denied",
        durableObjectNamespaces = [(className = "PortauRoom", uniqueKey = "disposable-portau", enableSql = true)],
        durableObjectStorage = (localDisk = "test-storage"),
        bindings = [(name = "ROOMS", durableObjectNamespace = "PortauRoom")]
      )),
      (name = "denied", network = (allow = [])),
      (name = "test-storage", disk = (writable = true))
    ]);`);
  execFileSync('npx',['--yes','--package=workerd@1.20261210.1','--','workerd','test',
    '--directory-path','test-storage='+dir,'test.capnp'],{stdio:'inherit',cwd:dir,timeout:60000});
}finally{rmSync(dir,{recursive:true,force:true})}
