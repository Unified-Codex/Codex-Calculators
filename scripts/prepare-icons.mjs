// Rebuild the checked-in WebPs only when source artwork changes.
// From the repository root: npm install --no-save --package-lock=false sharp@0.35.5
// Then run node scripts/prepare-icons.mjs. Regular builds use the committed files.
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const sharp=createRequire(import.meta.url)('sharp');
const path=name=>fileURLToPath(new URL('../'+name,import.meta.url));
const output=path('assets/icons/');
await mkdir(output,{recursive:true});
const webp={lossless:true,effort:6};

// The account and support controls render at 28–44 CSS pixels. Keep the
// original high-resolution install and notification artwork at its own URL.
const badge=sharp(path('icon-192.png')).resize(96,96);
const reduced=await badge.clone().webp(webp).toBuffer();
assert((await badge.raw().toBuffer()).equals(await sharp(reduced).raw().toBuffer()),'Account icon pixels');
await writeFile(path('assets/unified-96.webp'),reduced);

// These masks use only transparency. CSS supplies the theme color.
const size=28*4;
for(const name of ['riven','duplicate','relic','coin','nightwave']){
  const alpha=await sharp(path('assets/source/'+name+'.png')).resize(size,size).extractChannel('alpha').raw().toBuffer();
  const data=await sharp({create:{width:size,height:size,channels:3,background:'#fff'}})
    .joinChannel(alpha,{raw:{width:size,height:size,channels:1}}).webp(webp).toBuffer();
  assert(alpha.equals(await sharp(data).extractChannel('alpha').raw().toBuffer()),name+' mask');
  await writeFile(output+name+'.webp',data);
}

// Steel Essence keeps its full color under the theme tint at both display sizes.
for(const size of [128,224]){
  await sharp(path('assets/source/steel-essence.webp')).resize(size,size).webp(webp)
    .toFile(output+'steel-essence-'+size+'.webp');
}
