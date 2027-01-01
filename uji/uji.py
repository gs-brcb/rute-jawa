"""Uji otomatis PWA Rute Trans Jawa dengan GPS tiruan.

Jalankan: python3 uji/uji.py
Tangkapan layar disimpan di folder sementara (dicetak di akhir).
"""
import json,os,subprocess,sys,tempfile,time,urllib.parse
AKAR=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(tempfile.gettempdir(),'uji-rute-jawa');os.makedirs(OUT,exist_ok=True)
from playwright.sync_api import sync_playwright as P
srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',AKAR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8765/'
geo=[[106.9083747,-6.1575485],[107.45,-6.42],[108.16,-6.68],[108.2420788,-6.7131414],[109.4,-6.93],[110.0146189,-6.9578905],[110.5315342,-7.3254368],[110.74,-7.555],[110.44,-7.765],[110.3647568,-7.8013672]]
osrm=json.dumps({'code':'Ok','routes':[{'geometry':{'type':'LineString','coordinates':[[a[0]+(b[0]-a[0])*t/20,a[1]+(b[1]-a[1])*t/20] for a,b in zip(geo,geo[1:]) for t in range(20)]+[geo[-1]]}}]})
news=json.dumps({'items':[{'ruas':'Cipali','a':72,'b':188,'judul':'<b>Uji</b> kecelakaan di KM 120 Tol Cipali','sumber':'Media Uji','waktu':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()-3600)),'url':'https://example.com/a'},{'ruas':'Jakarta–Cikampek','a':0,'b':72,'judul':'Sudah lewat','sumber':'X','waktu':'','url':'javascript:1'}]})
jam=int(time.time())//3600*3600
def cuaca(u):
    n=len(urllib.parse.parse_qs(urllib.parse.urlparse(u).query)['latitude'][0].split(','))
    return json.dumps([{'hourly':{'time':[jam+3600*i for i in range(8)],'temperature_2m':[27+k]*8,'precipitation_probability':[20+20*k]*8,'precipitation':[0,0.3*k,2.5*k,0,0,0,0,0],'weather_code':[3,61,95 if k==3 else 63,3,3,3,3,3]}} for k in range(n)])
lalin=lambda u:json.dumps({'flowSegmentData':{'frc':'FRC0','currentSpeed':35 if '-6.5' in u else 88,'freeFlowSpeed':90,'confidence':0.9,'roadClosure':False}})
minta=[]
def ext(r):
    u=r.request.url;minta.append(u)
    if 'api.open-meteo.com' in u: r.fulfill(status=200,content_type='application/json',body=cuaca(u),headers={'access-control-allow-origin':'*'})
    elif 'api.tomtom.com' in u: r.fulfill(status=200,content_type='application/json',body=lalin(u),headers={'access-control-allow-origin':'*'})
    elif 'router.project-osrm' in u: r.fulfill(status=200,content_type='application/json',body=osrm,headers={'access-control-allow-origin':'*'})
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
    # kunci landscape dimatikan: tampilan ikut posisi HP, berita pindah ke bawah peta
    h.click('#menu');h.click('label[for=orot]');h.click('#mclose');h.wait_for_timeout(400)
    kotak='(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};return {kelas:document.querySelector("#drive").className,putar:document.querySelector("#drive").style.transform,peta:r(".mp"),pembatas:r("#dv"),berita:r(".nw"),arah:document.querySelector("#dv").getAttribute("aria-orientation")}})()'
    print('N potret ikut HP',h.evaluate(kotak));h.screenshot(path=os.path.join(OUT,'r2.png'))
    h.evaluate('document.fullscreenElement&&document.exitFullscreen()');h.wait_for_timeout(300)
    h.set_viewport_size({'width':800,'height':390});h.wait_for_timeout(400);print('O diputar ke landscape',h.evaluate(kotak));h.screenshot(path=os.path.join(OUT,'r3.png'))
    h.set_viewport_size({'width':390,'height':800});h.wait_for_timeout(300);h.click('#mode');h.wait_for_timeout(300);print('P potret peta penuh',h.evaluate(kotak)['kelas'],h.evaluate(kotak)['peta'])
    # mode pendamping di jendela layar terpisah (setengah layar HP), dengan kunci TomTom tiruan
    c3=b.new_context(viewport={'width':384,'height':400},has_touch=True,geolocation={'latitude':-6.55,'longitude':107.8},permissions=['geolocation'])
    s=c3.new_page();s.on('pageerror',lambda e:print('PAGEERR',e));s.route(lambda u:not u.startswith('http://localhost'),ext);s.goto(U);s.wait_for_timeout(800)
    s.click('#go2');s.wait_for_timeout(2500)
    print('H tanpa kunci',s.evaluate('document.querySelector("#drive").className'),'| lalin tersembunyi',s.is_hidden('#tfs'),'| tomtom dipanggil',sum('tomtom' in u for u in minta))
    s.click('#menu2');s.click('#exit');s.fill('#tt','KunciUjiTomTom1234567890');s.click('#ttf button');print('kunci',s.inner_text('#ttm'))
    s.click('#go2');s.wait_for_timeout(7000)
    print('I',s.inner_text('#sl'),'|',s.inner_text('#sn'),'|',s.inner_text('#sm'))
    print('cuaca',s.inner_text('#wx').replace('\n',' / '),'|',s.inner_text('#wxs'))
    print('lalin',s.inner_text('#tf').replace('\n',' / '),'|',s.inner_text('#tfm'))
    print('berita',s.inner_text('#sb').replace('\n',' / '));print('henti',s.inner_text('#sst').replace('\n',' / '))
    print('muat di layar',s.evaluate('(()=>{const r=e=>document.querySelector(e).getBoundingClientRect();return [r("#drive").height,Math.round(r("#side .bar").bottom),document.querySelector("#drive").style.transform]})()'))
    print('alamat',[u.split('?')[0][-40:]+' '+urllib.parse.unquote(u.split('?')[1])[:70] for u in minta if 'open-meteo' in u or 'osrm' in u][:4],'| tomtom',sum('tomtom' in u for u in minta))
    s.screenshot(path=os.path.join(OUT,'s1.png'))
    s.set_viewport_size({'width':430,'height':384});s.wait_for_timeout(400);s.screenshot(path=os.path.join(OUT,'s2.png'))
    s.set_viewport_size({'width':384,'height':367});s.wait_for_timeout(400);s.screenshot(path=os.path.join(OUT,'s3.png'));print('setengah layar HP, tinggi kartu cuaca+lalin',s.evaluate('[...document.querySelectorAll("#side .wx")].map(e=>Math.round(e.getBoundingClientRect().height))'),'ruang gulir',s.evaluate('document.querySelector(".sc").clientHeight'))
    c3.set_geolocation({'latitude':-6.9578,'longitude':110.0147});s.wait_for_timeout(7000)
    print('J',s.inner_text('#sl'),'|',s.inner_text('#sn'),'|',s.inner_text('#sm'),'| cuaca',s.inner_text('#wx').replace('\n',' / ')[:90],'| berita',s.inner_text('#sb').replace('\n',' / ')[:80])
    c3.set_geolocation({'latitude':-8.65,'longitude':115.2});s.wait_for_timeout(2500);print('K jauh',s.inner_text('#sl'),'|',s.inner_text('#sn'),'|',s.inner_text('#sm'))
    s.click('#smap');s.wait_for_timeout(600);print('L ke peta',s.evaluate('document.querySelector("#drive").className'),s.is_hidden('#side'))
    # mendekati rest area sambil melaju: perhentian berikutnya belum boleh berganti; berganti setelah berhenti di sana
    ra=[108.2420788,-6.7131414];sb=[108.16,-6.68];ttk=lambda f:{'longitude':sb[0]+(ra[0]-sb[0])*f,'latitude':sb[1]+(ra[1]-sb[1])*f}
    for n in range(10): c3.set_geolocation(ttk(0.950+n*0.004));s.wait_for_timeout(1300)  # sekitar 39 m per 1,3 detik, kira-kira 105 km/jam
    s.wait_for_timeout(1500);print('Q melaju 150 m sebelum rest area |',s.inner_text('#dl'),'|',s.inner_text('#dn'),'|',s.inner_text('#dk'))
    for _ in range(3): c3.set_geolocation(ttk(1));s.wait_for_timeout(1300)
    s.wait_for_timeout(1500);print('R berhenti di rest area |',s.inner_text('#dl'),'|',s.inner_text('#dn'),'|',s.inner_text('#dk'))
    # panel berita paling sempit tidak boleh mendorong tombol keluar layar
    g.click('#go');g.wait_for_timeout(800);g.evaluate('document.querySelector("#dv").focus()')
    for _ in range(6): g.keyboard.press('ArrowRight')
    g.wait_for_timeout(300);print('M panel sempit, tinggi',g.evaluate('document.querySelector("#drive").getBoundingClientRect().height'),'dari',360)
finally:
    srv.terminate()
print('Tangkapan layar:',OUT)
