"""Inventory publicly linked in-game audio on the official wiki for alert preset review."""
import urllib.request as http
from urllib.parse import urlparse
import re,html,time
def read(page):
    req=http.Request("https://wiki.warframe.com/w/"+page,headers={"User-Agent":"UnifiedTools-AlertAssets/1.0 (+https://unified-tools.com/)"})
    with http.urlopen(req,timeout=15) as r:
        return r.read(4000000).decode("utf8")
for page in ["Zarium_Accolade","Storage_Container","Orbiter/Quotes","The_Man_in_the_Wall/Quotes","Clem/Quotes","Arbitrations/Quotes","Disruption"]:
    try:
        text=read(page)
        players=list(re.finditer(r'<audio\b[\s\S]*?</audio>',text,re.I))
        print("SOURCE",page,len(text),len(players))
        if not players:
            print("Media links",re.findall(r'[^<>" ]+\.(?:ogg|mp3|wav)',text)[:4])
        for match in players[:55]:
            links=re.findall(r'src="([^"]+)"',match[0])
            context=" ".join(html.unescape(re.sub(r'<[^>]*>',"",text[max(match.start()-900,0):match.start()])).split())
            print("Clip",links[:2],context[-105:])
    except Exception as e:
        print("Cannot read",page,str(e)[:160])
    time.sleep(1)
