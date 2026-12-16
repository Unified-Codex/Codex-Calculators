"""Inventory publicly linked in-game audio on the official wiki for alert preset review."""
import urllib.request as http
from urllib.parse import urlparse
import re,html,time
def read(page):
    req=http.Request("https://wiki.warframe.com/w/"+page,headers={"User-Agent":"UnifiedTools-AlertAssets/1.0 (+https://unified-tools.com/)"})
    with http.urlopen(req,timeout=15) as r:
        return r.read(4000000).decode("utf8")
for page in ["Orbiter/Quotes","Fragments/Duviri","H%C3%B6llvania","Void_Fissure/Quotes"]:
    try:
        text=read(page)
        players=list(re.finditer(r'<audio\b[\s\S]*?</audio>',text,re.I))
        print("SOURCE",page,len(text),len(players))
        if not players:
            print("Media links",re.findall(r'[^<>" ]+\.(?:ogg|mp3|wav)',text)[:4])
        for match in (players[55:] if page=="Orbiter/Quotes" else players[:12]):
            links=re.findall(r'src="([^"]+)"',match[0])
            context=" ".join(html.unescape(re.sub(r'<[^>]*>',"",text[max(match.start()-900,0):match.start()])).split())
            print("Clip",links[:2],context[-105:])
    except Exception as e:
        print("Cannot read",page,str(e)[:160])
    time.sleep(1)

import imageio_ffmpeg,subprocess,hashlib,array,math
paths={"zarium":"/images/ZarimanSealedCacheKeyPickup.ogg?7b50f","shimmer":"/images/ZarimanSealedCacheKeyLoop.ogg?7b50f","cache":"/images/StorageContainerHiddenLoopA.ogg?8bd9f","ordis":"/images/DWelcome040Ordis_en.ogg?1aabd","wally":"/images/DOrbiterAfterVeilTemple01430VoidEchoA_en.ogg?380ae","clem":"/images/DGCRescue100Clem_en.ogg?a1282","arbiter":"/images/DArbFiveAfter0080Arbiters_en.ogg?46503"}
def samples(path):
    url="https://wiki.warframe.com"+path
    req=http.Request(url,headers={"User-Agent":"UnifiedTools-AlertAssets/1.0 (+https://unified-tools.com/)"})
    with http.urlopen(req,timeout=20) as response: data=response.read(3000000)
    assert data[:4]==b'OggS'
    buf=subprocess.check_output([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-f','ogg','-i','pipe:0','-t','18','-ac','1','-ar','16000','-f','s16le','pipe:1'],input=data)
    return hashlib.sha256(data).hexdigest(),array.array('h',buf)
for name,path in paths.items():
    try:
        digest,w=samples(path)
        levels=[round(10*math.log10(1+sum(v*v for v in w[i:i+1600])/1600)-90) for i in range(0,len(w),1600)]
        print("SAMPLE",name,len(w)/16000,digest,max(map(abs,w)),levels)
    except Exception as e:
        print("Error",name,str(e)[:180])
    time.sleep(.5)
