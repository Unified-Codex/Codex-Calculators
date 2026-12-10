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

// These 28px masks use only transparency. CSS supplies the theme color.
const masks={
  riven:'assets/riven.png',
  duplicate:'assets/duplicate.png',
  relic:'tool-relic.png',
  coin:'assets/relic.png',
  nightwave:'tool-nightwave.png'
};
const size=28*4;
for(const [name,file] of Object.entries(masks)){
  const alpha=await sharp(path(file)).resize(size,size).extractChannel('alpha').raw().toBuffer();
  const data=await sharp({create:{width:size,height:size,channels:3,background:'#fff'}})
    .joinChannel(alpha,{raw:{width:size,height:size,channels:1}}).webp(webp).toBuffer();
  assert(alpha.equals(await sharp(data).extractChannel('alpha').raw().toBuffer()),name+' mask');
  await writeFile(output+name+'.webp',data);
}

// Steel Essence keeps its full color under the theme tint at both display sizes.
for(const size of [128,224]){
  await sharp(path('assets/steel-essence.webp')).resize(size,size).webp(webp)
    .toFile(output+'steel-essence-'+size+'.webp');
}
