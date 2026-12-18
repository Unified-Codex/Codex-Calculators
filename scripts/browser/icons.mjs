import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const toolIds=Object.keys(JSON.parse(readFileSync(new URL('../../tools.json',import.meta.url),'utf8')));

// CSS can have the correct URL and a valid source image but still paint an
// empty mask in an opaque frame. Check the actual pixels inside each border.
export async function checkToolIcons(page,root=page){
  const cards=root.locator('[data-open-calculator]');
  await cards.first().waitFor();
  assert.deepEqual((await cards.evaluateAll(nodes=>nodes.map(el=>el.dataset.openCalculator))).sort(),[...toolIds].sort());
  const blank=[];
  for(const card of await cards.all()){
    const badge=card.locator('.choice-icon');
    const png=await badge.screenshot({animations:'disabled',scale:'css'});
    const ink=await page.evaluate(async data=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
      const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d');
      ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(6,6,img.width-12,img.height-12).data;
      img.close();
      // Count pixels that contrast with the solid background of the badge.
      // The rounded corners and outline are excluded by the six pixel inset.
      const colors=new Map();
      for(let i=0;i<pixels.length;i+=4){
        const key=(pixels[i]>>3)*1024+(pixels[i+1]>>3)*32+(pixels[i+2]>>3);
        colors.set(key,(colors.get(key)||0)+1);
      }
      return pixels.length/4-Math.max(...colors.values());
    },png.toString('base64'));
    if(ink<45)blank.push(await card.getAttribute('data-open-calculator'));
  }
  assert.deepEqual(blank,[],'Empty tool icons: '+blank.join(', '));
}
