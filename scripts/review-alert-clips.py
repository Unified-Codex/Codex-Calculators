"""Review short mono PCM alert files for Unified Tools. Only public, linked Warframe Wiki clips."""
import urllib.request as http
import time,io,wave,base64
import imageio_ffmpeg,subprocess,hashlib,array,math
paths={"zarium":"/images/ZarimanSealedCacheKeyPickup.ogg?7b50f","cache":"/images/StorageContainerHiddenLoopA.ogg?8bd9f","duviri":"/images/DuviriCollectibleFragmentLoop.ogg?26164","clem":"/images/DGCRescue100Clem_en.ogg?a1282","ordis":"/images/DInbox0460Ordis_en.ogg?b6529","wally":"/images/DOrbiterAfterVeilTemple01430VoidEchoA_en.ogg?380ae","arbiter":"/images/DArbFiveAfter0080Arbiters_en.ogg?46503"}
def samples(path):
    url="https://wiki.warframe.com"+path
    req=http.Request(url,headers={"User-Agent":"UnifiedTools-AlertAssets/1.0 (+https://unified-tools.com/)"})
    with http.urlopen(req,timeout=20) as response: data=response.read(3000000)
    assert data[:4]==b'OggS'
    buf=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-f','ogg','-i','pipe:0','-t','18','-ac','1','-ar','16000','-f','s16le','pipe:1'],input=data)
    return hashlib.sha256(data).hexdigest(),array.array('h',buf)

# Loop excerpts taper at both ends. Voice lines retain the original timing.
limits={'zarium':1.39,'cache':1.72,'duviri':2.2,'clem':.79,'ordis':5.1,'wally':4.04,'arbiter':2.55}
for name,path in paths.items():
    digest,w=samples(path)
    step=1600
    levels=[round(10*math.log10(1+sum(v*v for v in w[i:i+step])/step)-90) for i in range(0,len(w),step)]
    print("SAMPLE",name,len(w)/16000,digest,max(map(abs,w)),levels[:70])
    w=w[:int(16000*limits[name])]
    loop=name in ('cache','duviri')
    rise=1600 if loop else 80
    fall=4800 if loop else 800
    scale=min(26900/max(map(abs,w)), 4200/math.sqrt(sum(v*v for v in w)/len(w)))
    for i in range(len(w)):
        w[i]=round(w[i]*scale*min(1,i/rise,(len(w)-1-i)/fall))
    buf=io.BytesIO()
    with wave.open(buf,'wb') as out:
        out.setparams((1,2,16000,0,'NONE','not compressed'))
        out.writeframes(w.tobytes())
    data=buf.getvalue()
    print("WAVE",name,len(data),hashlib.sha256(data).hexdigest(),max(map(abs,w)))
    encoded=base64.b64encode(data).decode('ascii')
    for i in range(0,len(encoded),2000):
        print("PCM",name,i,encoded[i:i+2000])
    time.sleep(.5)
