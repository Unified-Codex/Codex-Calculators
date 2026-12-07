function xmlSafe(v){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&apos;')}
// The exported card reads the same live CSS palette as the current theme.
// Keep SVG self-contained so image copying also works in the offline PWA.
function getRivenCardPalette(){
  const styles=getComputedStyle(document.documentElement);
  const read=(key,fallback)=>{
    const value=styles.getPropertyValue(key).trim();
    // Allow standard CSS color values, not injected SVG or markup.
    return /^(?:#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/i.test(value)?value:fallback;
  };
  return {
    bg:read('--bg','#12111c'),panel:read('--panel','#1b1a29'),panel2:read('--panel2','#242238'),
    line:read('--line','#34314d'),text:read('--text','#ece9f7'),mute:read('--mute','#9a96b8'),
    accent:read('--acc','#b39cff'),positive:read('--pos','#5fe0c0'),
    negative:read('--neg','#ff7a8a'),gold:read('--gold','#f2c75c')
  };
}
function buildRivenCardSvg(weapon,layout,entries){
  const width=900,top=176,bottom=118;
  const p=getRivenCardPalette();
  // Doubled-value rows are taller so the special range and explanation remain legible.
  let rowOffset=0;
  const rows=entries.length?entries.map(it=>{
    const special=!!it.doubleRange, y=top+rowOffset, rowHeight=special?110:76;
    rowOffset+=rowHeight+16;
    const accent=it.neg?p.negative:p.positive,label=rivenUi(it.neg?'NEGATIVE':'POSITIVE');
    const doubled=special?`<text x="60" y="${y+88}" text-anchor="start" font-size="18" font-weight="700"><tspan fill="${p.negative}">${xmlSafe(it.doubleRange)}</tspan><tspan fill="${p.negative}" font-size="14" font-weight="500"> (${xmlSafe(rivenLabel(it.doubledLabel))})</tspan></text>`:'';
    return `<g><rect x="34" y="${y}" width="832" height="${rowHeight}" rx="13" fill="${p.panel2}" stroke="${accent}" stroke-opacity=".8" stroke-width="2"/><rect x="34" y="${y}" width="6" height="${rowHeight}" rx="3" fill="${accent}"/><text x="60" y="${y+27}" fill="${accent}" font-size="15" font-weight="700" letter-spacing="2">${label}</text><text x="60" y="${y+55}" fill="${p.text}" font-size="23" font-weight="600">${xmlSafe(it.name)}</text><text x="838" y="${y+47}" fill="${accent}" font-size="21" font-weight="700" text-anchor="end">${xmlSafe(it.range)}</text>${doubled}</g>`;
  }).join(''):(rowOffset=92,`<text x="450" y="${top+38}" text-anchor="middle" fill="${p.mute}" font-size="22">${xmlSafe(rivenUi('Select stats to populate this Riven card'))}</text>`);
  const height=top+rowOffset+bottom;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.bg}"/><stop offset="1" stop-color="${p.panel}"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.gold}"/><stop offset=".5" stop-color="${p.accent}"/><stop offset="1" stop-color="${p.gold}"/></linearGradient></defs><rect width="900" height="${height}" rx="25" fill="url(#bg)"/><rect x="10" y="10" width="880" height="${height-20}" rx="19" fill="none" stroke="url(#edge)" stroke-width="3"/><path d="M35 42 L52 25 L69 42 L52 59 Z" fill="${p.accent}"/><path d="M52 32 L62 42 L52 52 L42 42 Z" fill="${p.bg}"/><text x="88" y="45" fill="${p.accent}" font-size="16" font-weight="700" letter-spacing="4">${xmlSafe(rivenUi('RIVEN MOD'))}</text><text x="38" y="103" fill="${p.text}" font-size="34" font-weight="700">${xmlSafe(weapon)}</text><text x="40" y="137" fill="${p.mute}" font-size="17">${xmlSafe(layout)} · ${xmlSafe(rivenUi('ROLL RANGE'))}</text><line x1="35" y1="153" x2="865" y2="153" stroke="${p.line}" stroke-width="2"/>${rows}<text x="38" y="${height-52}" fill="${p.mute}" font-size="12.5" letter-spacing=".8">${xmlSafe(rivenUi('RIVEN STAT RANGE CALCULATOR - BROUGHT TO YOU BY'))} <tspan fill="${p.gold}">UNIFIED_CODEX</tspan></text><text x="38" y="${height-28}" fill="${p.mute}" font-size="11.5">${xmlSafe(rivenUi('Try it yourself at'))} ${xmlSafe(CALCULATOR_SITE_URL)}</text><text x="862" y="${height-52}" fill="${p.mute}" font-size="14" text-anchor="end">v.${xmlSafe(document.querySelector('meta[name="riven-version"]')?.content||'5.0')}</text></svg>`;
}
function svgToPngBlob(svg){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'})),img=new Image();img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');ctx.fillStyle='#171326';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);canvas.toBlob(blob=>{URL.revokeObjectURL(url);blob?resolve(blob):reject(new Error('PNG conversion failed'))},'image/png')}catch(e){URL.revokeObjectURL(url);reject(e)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('SVG rendering failed'))};img.src=url})}
$('copyStatsBtn').addEventListener('click',async()=>{
  fix();const cfg=C[st.c],weapon=$('wn').value.trim()||rivenLabel(W[st.w]),layout=`${cfg.p} ${rivenLabel('Positive')}, ${cfg.n} ${rivenLabel('Negative')} · R${st.rank}`,lines=[rivenUi('Riven Stat Range Calculator'),weapon+' — '+rivenLabel(W[st.w]),`${rivenUi('Layout:')} ${layout}`],entries=[];
  st.sel.forEach((v,k)=>{const entry=buildResultEntry(v,k,cfg);if(!entry)return;lines.push(`${rivenLabel(entry.neg?'Negative':'Positive')}: ${rivenLabel(entry.name)} — ${entry.copyRangeText}`);entries.push({neg:entry.neg,name:rivenLabel(entry.name),range:entry.rangeText,doubleRange:entry.doubleRange,doubledLabel:entry.doubledLabel})});
  lines.push(`${rivenUi('Try the calculator yourself here:')} ${CALCULATOR_SITE_URL}`);
  try{if(navigator.clipboard&&window.isSecureContext&&window.ClipboardItem){const svg=buildRivenCardSvg(weapon,layout,entries),blob=await svgToPngBlob(svg);await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);setStatus(rivenUi('Riven-style stat card copied as an image.'))}else{await copyText(lines.join('\n'));setStatus(rivenUi('Image copying is not supported here; readable stat text copied instead.'))}}catch(e){try{await copyText(lines.join('\n'));setStatus(rivenUi('Could not copy the card image here; readable stat text copied instead.'))}catch(err){setStatus(rivenUi('Could not access the clipboard. You can select and copy the results manually.'))}}
});
