// The release builder always starts with the same versioned app and public allowlist.
// Alter hostname-dependent bytes BEFORE pinning scripts and generating the service worker.
export const preview='https://unified-tools-check.unified-codex.workers.dev';
export const site='https://unified-tools.com';
export function targetBytes(target,name,bytes){
  if(target==='pages'||!/\.(html|js|css|json)$/.test(name))return bytes;
  if(!['root','preview'].includes(target))throw Error('Unknown site target');
  const host=target==='root'?site:preview;
  let text=bytes.toString();
  // Set the tab before first paint. The hub and guest transfer scripts
  // respect this marker on the new host, including in the installed app.
  if(target==='root'&&name.endsWith('.html')){
    if(!/<title>[^<]*<\/title>/.test(text))throw Error('Missing page title: '+name);
    text=text.replace(/<title>[^<]*<\/title>/,'<title data-fixed>Unified Tools</title>');
  }
  if(name==='index.html'){
    text=text.replace('rel="canonical" href="./"','rel="canonical" href="'+host+'/"')
      .replace('https://unified-codex.github.io/Codex-Calculators/icon-512.png',host+'/icon-512.png');
  }
  if(target==='preview'){
    // No production origin is trusted for the hosted, disposable preview.
    // Local tests exercise both live service implementations with fixture identities.
    text=text.replaceAll('https://unified-codex.github.io/Codex-Calculators/','https://old.invalid/Codex-Calculators/')
      .replaceAll(site+'/',preview+'/')
      .replaceAll(/(https|wss):\/\/(codex-[a-z-]+)\.unified-codex\.workers\.dev/g,'$1://$2.invalid')
      .replaceAll('https://challenges.cloudflare.com','https://verification.invalid')
      .replaceAll('https://unified-codex.goatcounter.com','https://counter.invalid')
      .replaceAll('https://gc.zgo.at','https://audit.invalid');
    if(name==='index.html'){
      text=text.replace(/<script data-goatcounter=[^>]+><\/script>/,'')
        .replace(/href="https:\/\/fonts\.googleapis\.com[^"]+"/,'href="data:text/css,"')
        .replace('<head>','<head><meta name="robots" content="noindex,nofollow,noarchive">')
        .replace('<title>','<title>Private preview · ');
    }
  }
  return Buffer.from(text);
}
