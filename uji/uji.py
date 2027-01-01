"""Uji otomatis PWA Rute Trans Jawa dengan GPS tiruan.

Jalankan: python3 uji/uji.py
Tangkapan layar disimpan di folder sementara (dicetak di akhir).
"""
import json,os,subprocess,tempfile,time
AKAR=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(tempfile.gettempdir(),'uji-rute-jawa');os.makedirs(OUT,exist_ok=True)
from playwright.sync_api import sync_playwright as P
srv=subprocess.Popen(['python3','-m','http.server','8765','--bind','127.0.0.1','--directory',AKAR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8765/'
geo=[[106.9083747,-6.1575485],[107.45,-6.42],[108.16,-6.68],[108.2420788,-6.7131414],[109.4,-6.93],[110.0146189,-6.9578905],[110.5315342,-7.3254368],[110.74,-7.555],[110.44,-7.765],[110.3647568,-7.8013672]]
osrm=json.dumps({'code':'Ok','routes':[{'geometry':{'type':'LineString','coordinates':[[a[0]+(b[0]-a[0])*t/20,a[1]+(b[1]-a[1])*t/20] for a,b in zip(geo,geo[1:]) for t in range(20)]+[geo[-1]]}}]})
news=json.dumps({'items':[{'ruas':'Cipali','a':72,'b':188,'judul':'<b>Uji</b> kecelakaan di KM 120 Tol Cipali','sumber':'Media Uji','waktu':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()-3600)),'url':'https://example.com/a'},{'ruas':'Jakarta–Cikampek','a':0,'b':72,'judul':'Sudah lewat','sumber':'X','waktu':'','url':'javascript:1'}]})
def ext(r):
    u=r.request.url
    if 'router.project-osrm' in u: r.fulfill(status=200,content_type='application/json',body=osrm,headers={'access-control-allow-origin':'*'})
    elif 'script.google.com' in u: r.fulfill(status=200,content_type='application/json',body=news,headers={'access-control-allow-origin':'*'})
    else: r.abort()
try:
  with P() as p:
    b=p.chromium.launch()
    c=b.new_context(viewport={'width':780,'height':360},geolocation={'latitude':-6.55,'longitude':107.8},permissions=['geolocation'])
    g=c.new_page();g.on('pageerror',lambda e:print('PAGEERR',e))
    g.route(lambda u:not u.startswith('http://localhost'),ext);g.goto(U);g.wait_for_timeout(800)
    print('A',g.inner_text('h1'),'|',g.inner_text('#rstat'))
    print('sw',g.evaluate('navigator.serviceWorker.ready.then(r=>!!r.active)'))
    g.fill('#api','https://script.google.com/macros/s/x/exec');g.click('#apif button');g.wait_for_timeout(500);print('api',g.inner_text('#apim'),'|',g.inner_text('#news')[:120].replace('\n',' / '))
    g.click('#go');g.wait_for_timeout(1500)
    print('B',g.inner_text('#dl'),'|',g.inner_text('#dn'),'|',g.inner_text('#dm'),'|',g.inner_text('#dd'))
    g.screenshot(path=os.path.join(OUT,'f1.png'))
    g.click('#mode');g.wait_for_timeout(600);g.screenshot(path=os.path.join(OUT,'f2.png'));print('card',g.inner_text('#ncard').replace('\n',' / '))
    c.set_geolocation({'latitude':-6.9578,'longitude':110.0147});g.wait_for_timeout(2500)
    print('C',g.inner_text('#dl'),'|',g.inner_text('#dn'),'|',g.inner_text('#dm'))
    c.set_geolocation({'latitude':-7.45,'longitude':110.6});g.wait_for_timeout(2500)
    print('D',g.inner_text('#dl'),'|',g.inner_text('#dn'),'|',g.inner_text('#dm'),'|',g.inner_text('#ncard').replace('\n',' / '))
    c.set_geolocation({'latitude':-7.8014,'longitude':110.3648});g.wait_for_timeout(2500)
    print('E',g.inner_text('#dl'),'|',g.inner_text('#dn'))
    g.click('#menu');print('menu',g.inner_text('#fm'));g.click('#exit');g.wait_for_timeout(200);print('closed',g.is_hidden('#drive'))
    # offline reload via service worker
    c.set_offline(True);g.reload();g.wait_for_timeout(800);print('offline',g.inner_text('h1'),'|',g.inner_text('#rstat'));c.set_offline(False)
    # potret: diputar, arah pulang
    c2=b.new_context(viewport={'width':390,'height':800},has_touch=True,geolocation={'latitude':-7.3266,'longitude':110.5311},permissions=['geolocation'])
    h=c2.new_page();h.on('pageerror',lambda e:print('PAGEERR',e));h.route(lambda u:not u.startswith('http://localhost'),lambda r:r.abort());h.goto(U);h.wait_for_timeout(500)
    h.click('#swap');print('F',h.inner_text('#sum'),'|',h.inner_text('#rstat'));h.screenshot(path=os.path.join(OUT,'p1.png'))
    h.click('#go');h.wait_for_timeout(1500);h.click('#mode');h.wait_for_timeout(500)
    print('G',h.evaluate('document.querySelector("#drive").className'),'|',h.inner_text('#dl'),'|',h.inner_text('#dn'),'|',h.inner_text('#dm'))
    h.screenshot(path=os.path.join(OUT,'r1.png'))
finally:
    srv.terminate()
print('Tangkapan layar:',OUT)
