// Pages is now a forwarding address. Build from an allowlist, independently of
// the Cloudflare application bundle. Never stage the full app in this folder.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {publicDestination} from './www.mjs';
import {social} from './social.mjs';
import '../js/alert-tools.js';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
const version=read('version.js').match(/CODEX_VERSION\s*=\s*"(\d+\.\d+(?:\.\d+)?)"/)?.[1];
if(!version)throw Error('Invalid release version');

// HTTP and meta refresh redirects can carry #finish and arbitrary credentials
// to the new origin. Rebuild only the public destination from the www filter.
const script=`location.replace((${publicDestination.toString()})(location.href));`.replaceAll('\r\n','\n');
const hash=createHash('sha256').update(script).digest('base64');
const html=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<meta name="riven-version" content="${version}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Unified Tools</title>
${social}
<script>${script}</script>
</head>
<body><a href="https://unified-tools.com/" rel="noreferrer">Open Unified Tools</a></body>
</html>
`;

// Reuse the production validation, translated late alerts and receipt handler
// for devices that still have an old subscription. No second delivery service.
const full=read('sw.js');
const start=full.indexOf('const latePushWords=');
const end=full.indexOf('// Only allow click-through',start);
if(start<0||end<=start||!full.slice(start,end).includes("self.addEventListener('push',"))
  throw Error('Missing push handler in built service worker');
const retirement=[
  `const CACHE_VERSION="v${version}";`,
  'const ALERT_TOOLS='+JSON.stringify(Object.keys(globalThis.codexAlertTools))+';',
  read('hosting/retire-sw.js'),
  full.slice(start,end)
].join('\n');

const out='redirect-dist/';
rmSync(out,{recursive:true,force:true});
for(const dir of ['css','js'])mkdirSync(out+dir,{recursive:true});
for(const file of ['index.html','404.html','account.html','tools.html','move.html','terms.html','privacy.html'])
  writeFileSync(out+file,html);
for(const file of ['version.js','icon-192.png','favicon-32.png','stop-alerts.html','js/legacy-alerts.js','css/legacy-alerts.css'])
  copyFileSync(file,out+file);
writeFileSync(out+'sw.js',retirement);
console.log('Built Pages redirects and legacy alert controls for',version);
