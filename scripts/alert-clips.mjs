import assert from 'node:assert/strict';

// Lossless Rice coding for the built-in mono clips only. See decodeClip in
// tools/fissure-audio.js. User uploads never pass through this codec.
export function packClip(wave,id){
  assert(wave.toString('ascii',0,4)==='RIFF'&&wave.toString('ascii',8,16)==='WAVEfmt '&&
    wave.readUInt32LE(16)===16&&wave.readUInt16LE(20)===1&&wave.readUInt16LE(22)===1&&
    wave.readUInt32LE(24)===16000&&wave.readUInt16LE(34)===16&&wave.toString('ascii',36,40)==='data'&&
    wave.readUInt32LE(40)===wave.length-44&&wave.length%2===0&&wave.length>44&&wave.length<=160044,
    'Invalid alert clip '+id);
  const count=(wave.length-44)/2;
  const pcm=new Int16Array(count+2); // two zero samples of predictor history
  for(let i=0;i<count;i++)pcm[i+2]=wave.readInt16LE(44+2*i);

  // With 15 remainder bits every sample fits in 17 bits. Pad the end for
  // the decoder's last 32-bit lookahead, even when only one bit remains.
  const bytes=Buffer.alloc(3+Math.ceil((17*count+6*Math.ceil(count/128))/8)+3);
  bytes.writeUIntBE(count,0,3);
  let pos=24;
  function write(value,width){
    for(let bit=width-1;bit>=0;bit--,pos++)bytes[pos>>>3]|=((value>>>bit)&1)<<(7-(pos&7));
  }
  for(let start=2;start<pcm.length;start+=128){
    const size=Math.min(128,pcm.length-start);
    let best=Infinity,header,values;
    // Predict zero, the last sample, or the last plus half or all its slope.
    for(let mode=0;mode<4;mode++){
      const codes=new Uint16Array(size);
      let max=0;
      for(let i=0;i<size;i++){
        const j=start+i,last=pcm[j-1];
        const prediction=mode?last+(((last-pcm[j-2])*(mode-1))>>1):0;
        const delta=((pcm[j]-prediction)<<16)>>16; // signed 16-bit wrap
        codes[i]=(delta<<1)^(delta>>31);
        max=Math.max(max,codes[i]);
      }
      for(let k=0;k<=15;k++){
        // A 32-bit lookahead always includes at least 25 usable bits.
        if((max>>>k)+1+k>25)continue;
        let cost=size*(1+k);
        for(let i=0;i<size;i++)cost+=codes[i]>>>k;
        if(cost<best){best=cost;header=(mode<<4)|k;values=codes}
      }
    }
    write(header,6);
    const k=header&15,marker=1<<k;
    // Unary quotient (zeros, then one), followed by k remainder bits.
    for(const code of values)write(marker|(code&(marker-1)),(code>>>k)+1+k);
  }
  return bytes.toString('base64',0,Math.ceil(pos/8)+3);
}
