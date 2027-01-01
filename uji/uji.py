# Uji otomatis Kawan Jalan dengan Playwright.
# Semua layanan luar ditiru (server rute, pencarian tempat, cuaca, lalu lintas, berita), dan data tol serta
# daftar mobil diganti data uji kecil supaya hasilnya tetap. Data asli diperiksa terpisah oleh uji/cek_data.py.
#   pip install playwright && playwright install chromium
#   python uji/uji.py
import json, math, os, subprocess, sys, tempfile, time, urllib.parse
from playwright.sync_api import sync_playwright

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8765
U = f'http://localhost:{PORT}/'
OUT = os.path.join(tempfile.gettempdir(), 'uji-kawan-jalan')
os.makedirs(OUT, exist_ok=True)

LAT = -6.5
def bujur(km): return round(107.0 + km / 110.6, 5)
def titik(i, n, j, km): return {'id': i, 'n': n, 'jenis': j, 'km': km, 'll': [LAT, bujur(km)]}
def ra(i, ruas, km, sisi, tipe, spbu, spklu, cat=''):
    return {'id': i, 'ruas': ruas, 'n': f'KM {km}{sisi} Uji', 'km': km, 'sisi': sisi, 'll': [LAT - (0.0006 if sisi == 'A' else -0.0006), bujur(km)],
            'tipe': tipe, 'spbu': {'merek': 'Pertamina', 'bbm': ['Pertamax', 'Dexlite']} if spbu else None, 'spklu': spklu, 'spbklu': False,
            'fas': ['masjid', 'toilet', 'restoran'], 'catatan': cat, 'cek': '2026-12'}
TOL = {'dicek': '1 Januari 2027', 'ruas': [
    {'id': 'barat', 'n': 'Awal–Simpang (Barat)', 'operator': 'Uji', 'panjang': 200, 'sistem': 'tertutup', 'tarif1': 100000, 'tarif_berlaku': '2026-01', 'rp_km': None,
     'titik': [titik('awal', 'GT Awal', 'gerbang', 0), titik('tengah', 'GT Tengah', 'gerbang', 100), titik('s', 'SS Simpang', 'simpang', 200)], 'tarif_antar': [['awal', 'tengah', 45000]]},
    {'id': 'timur', 'n': 'Simpang–Akhir (Timur)', 'operator': 'Uji', 'panjang': 220, 'sistem': 'terbuka', 'tarif1': 20000, 'tarif_berlaku': '2026-01', 'rp_km': None,
     'titik': [titik('s', 'SS Simpang', 'simpang', 200), titik('akhir', 'GT Akhir', 'gerbang', 420)], 'tarif_antar': []}],
    'sambung': [['barat:s', 'timur:s']],
    'restarea': [ra('r30a', 'barat', 30, 'A', 'B', True, []), ra('r30b', 'barat', 30, 'B', 'B', True, []),
                 ra('r160a', 'barat', 160, 'A', 'A', True, [{'op': 'PLN', 'kw': 200, 'unit': 2, 'colokan': ['CCS2']}], 'Food court besar.'),
                 ra('r250a', 'timur', 250, 'A', 'B', False, [{'op': 'PLN', 'kw': 60, 'unit': 1, 'colokan': ['CHAdeMO']}]),
                 ra('r330a', 'timur', 330, 'A', 'A', True, [{'op': 'PLN', 'kw': 120, 'unit': 2, 'colokan': ['CCS2', 'CHAdeMO']}]), ra('r330b', 'timur', 330, 'B', 'A', True, [])]}
MOBIL = {'dicek': '1 Januari 2027', 'merek': [{'n': 'Uji', 'model': [
    {'n': 'Bensin Kecil', 'kelas': 'MPV', 'varian': [{'n': '1.5 bensin', 'th': [2020, 2026], 'bb': 'bensin', 'ron': 92, 'cc': 1500, 'tangki': 40, 'kml': 15, 'ku': 'tol', 'est': True}]},
    {'n': 'Listrik Kecil', 'kelas': 'hatchback', 'varian': [{'n': '30 kWh', 'th': [2023, 2026], 'bb': 'listrik', 'kwh': 30, 'jarak': 300, 'std': 'NEDC', 'dc': 50, 'ac': 7, 'colokan': 'CCS2', 'whkm': 150, 'est': True}]}]}]}
AWAL, TUJUAN = [-6.52, 106.95], [-6.48, bujur(420) + 0.05]
minta, keadaan = [], {'osrm': True}

def hav(a, b):
    x = math.radians(b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2)); y = math.radians(b[0] - a[0])
    return math.hypot(x, y) * 6371

def layani(route):
    u = route.request.url; h = urllib.parse.urlparse(u); q = urllib.parse.parse_qs(h.query)
    js = lambda o: route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(o))
    if h.hostname == 'localhost':
        if h.path.endswith('data/tol.json'): return js(TOL)
        if h.path.endswith('data/kendaraan.json'): return js(MOBIL)
        return route.continue_()
    minta.append(h.hostname)
    if 'osrm' in h.hostname:
        if not keadaan['osrm']: return route.abort()
        w = [[float(y), float(x)] for x, y in (p.split(',') for p in u.split('/driving/')[1].split('?')[0].split(';'))]
        g, legs = [], []
        for a, b in zip(w, w[1:]):
            d = hav(a, b); n = max(1, int(d)); legs.append({'distance': d * 1000})
            g += [[a[1] + (b[1] - a[1]) * i / n, a[0] + (b[0] - a[0]) * i / n] for i in range(n)]
        g.append([w[-1][1], w[-1][0]])
        return js({'code': 'Ok', 'routes': [{'distance': sum(l['distance'] for l in legs), 'legs': legs, 'geometry': {'coordinates': g}}]})
    if 'nominatim' in h.hostname:
        if '/reverse' in h.path:
            timur = float(q['lon'][0]) > 108
            return js({'address': {'village': 'Desa Timur' if timur else 'Desa Barat', 'city': 'Kota Timur' if timur else 'Kota Barat'}})
        return js([{'lat': str(TUJUAN[0]), 'lon': str(TUJUAN[1]), 'display_name': 'Kota Timur, Jawa Uji, Indonesia'}])
    if 'open-meteo' in h.hostname:
        n = len(q['latitude'][0].split(',')); t0 = int(time.time()) // 3600 * 3600
        return js([{'hourly': {'time': [t0 + 3600 * i for i in range(8)], 'temperature_2m': [27 + k] * 8, 'precipitation_probability': [20 * (k + 1)] * 8,
                               'precipitation': [0.9 if k == 3 else 0] * 8, 'weather_code': [61 if k == 3 else 3] * 8}} for k in range(n)])
    if 'tomtom' in h.hostname:
        lon = float(q['point'][0].split(',')[1])
        return js({'flowSegmentData': {'currentSpeed': 35 if lon < 108.1 else 88, 'freeFlowSpeed': 90, 'roadClosure': False}})
    if h.hostname == 'berita.uji':
        return js({'items': [{'ruas': 'Barat', 'judul': '<b>Uji</b> kecelakaan di ruas Barat', 'isi': 'Isi berita.', 'sumber': 'Media Uji', 'waktu': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() - 3600)), 'url': 'javascript:alert(1)'},
                             {'ruas': 'Timur', 'judul': 'Perbaikan jalan di ruas Timur', 'isi': '', 'sumber': 'Media Uji', 'waktu': '', 'url': 'https://contoh.uji/b'},
                             {'ruas': 'Trans Jawa', 'judul': 'Arus lalu lintas ramai lancar', 'isi': '', 'sumber': 'Media Uji', 'waktu': '', 'url': 'https://contoh.uji/c'}]})
    return route.abort()

def teks(g, i): return ' / '.join(g.locator(i).inner_text().split('\n'))
def bebas(g):
    # tanda Menu di kartu perhentian tidak boleh menimpa nama perhentian, jarak, atau baris di bawahnya
    return g.evaluate('''() => { const m = document.getElementById('menu2').getBoundingClientRect();
        return ['sn', 'sk', 'se', 'sr1'].every(i => { const r = document.getElementById(i).getBoundingClientRect();
            return !r.width || !r.height || r.top >= m.bottom - .5 || r.bottom <= m.top || r.left >= m.right || r.right <= m.left }) }''')
def kotak(g, i):
    b = g.locator(i).bounding_box(); return [round(b[k]) for k in ('x', 'y', 'width', 'height')]
def tunggu(g, js, ms=20000):
    try: g.wait_for_function(js, timeout=ms)
    except Exception:
        print('  TIDAK TERCAPAI:', js[:80], '| layar:', [g.locator(i).inner_text() for i in ('#sl', '#sn', '#sk', '#rstat')]); raise
def posisi(c, km, lat=LAT): c.set_geolocation({'latitude': lat, 'longitude': bujur(km), 'accuracy': 5})
def terpilih(g): return g.eval_on_selector_all('#ra input:checked', 'e=>e.map(x=>x.dataset.id)')

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', AKAR], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
galat = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        c = b.new_context(viewport={'width': 384, 'height': 798}, geolocation={'latitude': AWAL[0], 'longitude': AWAL[1], 'accuracy': 5}, permissions=['geolocation'], locale='id-ID', timezone_id='Asia/Jakarta', color_scheme='dark')
        c.route('**/*', layani)
        g = c.new_page(); g.on('pageerror', lambda e: galat.append(str(e))); g.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and galat.append(m.text))

        # A. pertama dibuka: wajib mengisi profil mobil
        g.goto(U); tunggu(g, "document.querySelector('#fM').options.length>1")
        print('A pertama dibuka |', g.title(), '|', teks(g, '#h1'), '| formulir profil tampil', g.is_visible('#pProfil'), '| perencana tersembunyi', not g.is_visible('#plan'), '| panel lain tersembunyi', not g.is_visible('#pRute'))
        g.select_option('#fM', 'Uji'); g.select_option('#fO', 'Bensin Kecil')
        print('  isian dari daftar | bahan bakar', g.input_value('#fP'), g.input_value('#fH'), '| konsumsi', g.input_value('#fK'), '| tangki', g.input_value('#fG'), '| kolom listrik tersembunyi', not g.is_visible('#fW'), '|', teks(g, '#pfS'))
        g.fill('#fK', 'abc'); g.click('#pf .btn.p'); print('  isian salah ditolak |', teks(g, '#pfS'))
        g.fill('#fK', '15,5'); g.click('#pf .btn.p'); tunggu(g, "!document.querySelector('#plan').hidden")
        print('  tersimpan |', teks(g, '#mobilN'), '|', teks(g, '#h1'), '| tombol cari mati sebelum tempat dipilih', g.is_disabled('#cari'))
        g.screenshot(path=os.path.join(OUT, 'a1-rencana-kosong.png'))

        # B. memilih tempat, mencari rute tol
        g.click('#aGps'); tunggu(g, "document.querySelector('#aN').textContent.includes('Kota Barat')"); print('B awal |', teks(g, '#aN'))
        g.click('#bPeta'); tunggu(g, "!!window.L&&!!document.querySelector('#map .leaflet-pane')")
        g.fill('#ptQ', 'Kota Timur'); g.click('#ptF .btn'); tunggu(g, "document.querySelector('#ptS').textContent.includes('Kota Timur')")
        g.screenshot(path=os.path.join(OUT, 'b1-peta.png')); g.click('#ptOk'); tunggu(g, "document.querySelector('#peta').hidden")
        print('  tujuan |', teks(g, '#bN'), '|', teks(g, '#sum'))
        g.click('#cari'); tunggu(g, "!document.querySelector('#go').hidden")
        print('  rencana |', teks(g, '#h1'), '|', teks(g, '#sum'))
        print('  ruas |', teks(g, '#rs'), '|', teks(g, '#rsN')[:70])
        print('  rest area pilihan |', terpilih(g), '| tampil', g.locator('#ra li').count(), '|', teks(g, '#raP')[:60])
        print('  jadwal |', g.eval_on_selector_all('#tl>li', "e=>e.map(x=>x.querySelector('.h').textContent+' '+x.querySelector('h3').textContent+' ('+x.querySelector('.do').textContent+')')"))
        print('  biaya |', teks(g, '#ch'), '|', teks(g, '#c1'), teks(g, '#c1d'), '|', teks(g, '#c2'), '|', teks(g, '#c3'))
        print('  lebar halaman', g.evaluate('document.documentElement.scrollWidth'), 'dari 384 | permintaan ke server rute', minta.count('router.project-osrm.org'))
        g.screenshot(path=os.path.join(OUT, 'b2-rencana.png'), full_page=True)

        # C. mengubah pilihan rest area
        g.click('#raA'); print('C semua rest area |', g.locator('#ra li').count(), '|', g.eval_on_selector_all('#ra h3', 'e=>e.map(x=>x.textContent)'))
        g.uncheck('#ra-r330a'); tunggu(g, "document.querySelectorAll('#tl>li').length===3"); print('  satu dibuang | jadwal', g.locator('#tl>li').count(), 'baris |', teks(g, '#sum')[-60:])
        g.check('#ra-r330a'); g.select_option('select[data-id=r330a]', '45'); tunggu(g, "document.querySelector('#tl').textContent.includes('45 menit')"); print('  lama singgah 45 menit masuk jadwal', True)
        g.reload(); tunggu(g, "!document.querySelector('#go').hidden"); print('  setelah dimuat ulang | rencana tetap ada', terpilih(g), '| permintaan ke server rute', minta.count('router.project-osrm.org'))

        # D. berita dan kunci lalu lintas
        g.fill('#api', 'https://berita.uji/exec'); g.click('#apif .btn'); tunggu(g, "document.querySelector('#apim').textContent.includes('berhasil')")
        print('D berita |', g.eval_on_selector_all('#news h3', 'e=>e.map(x=>x.textContent)'), '| tautan berbahaya dibuang', g.locator('#news li').first.locator('a').count() == 0)
        g.fill('#tt', 'kunci-uji-1234567890abcdef'); g.click('#ttf .btn'); print('  kunci |', teks(g, '#ttm'))

        # E. layar perjalanan
        posisi(c, 100); g.click('#go'); tunggu(g, "document.querySelector('#sl').textContent.startsWith('Menuju')&&document.querySelectorAll('#wx>div').length>0&&document.querySelectorAll('#tf>div').length>0")
        print('E', teks(g, '#sl'), '|', teks(g, '#sn'), '|', teks(g, '#sk'), '|', teks(g, '#se'), '|', teks(g, '#sd'), '| garis hijau', g.eval_on_selector('#sf', 'e=>e.style.width'), '| tanda perhentian', g.locator('#strip u').count())
        print('  cuaca', teks(g, '#wx')[:110], '|', g.eval_on_selector_all('#wx>div', 'e=>e.map(x=>x.className)'))
        print('  lalu lintas', teks(g, '#tf')[:90], '|', g.eval_on_selector_all('#tf>div', 'e=>e.map(x=>x.className)'))
        print('  rest area terdekat |', teks(g, '#sra'))
        print('  gerbang terdekat |', teks(g, '#sgt'))
        print('  berita |', teks(g, '#sbh'), ':', teks(g, '#sb'))
        print('  perhentian |', teks(g, '#sst'), '| tujuan navigasi', urllib.parse.parse_qs(urllib.parse.urlparse(g.get_attribute('#nav', 'href')).query)['destination'][0])
        print('  muat di layar: lebar', g.evaluate('document.documentElement.scrollWidth'), '| tombol bawah', kotak(g, '.bar'))
        g.screenshot(path=os.path.join(OUT, 'e1-jalan-tegak.png'))
        g.click('#menu'); print('  menu |', teks(g, '#fm'), '|', teks(g, '#mtema')); g.click('#mtema'); g.click('#mtema')
        print('  tema terang | dasar', g.evaluate("getComputedStyle(document.body).backgroundColor"), '|', teks(g, '#mtema')); g.click('#mclose'); g.screenshot(path=os.path.join(OUT, 'e2-jalan-terang.png'))
        g.click('#menu'); g.click('#mtema'); g.click('#mtema'); print('  tema gelap lagi | dasar', g.evaluate("getComputedStyle(document.body).backgroundColor")); g.click('#mclose')

        # F. layar terpisah dan HP miring, gulir otomatis
        g.set_viewport_size({'width': 384, 'height': 367}); g.wait_for_timeout(300)
        print('F layar terpisah 384x367 | perhentian', kotak(g, '.sh'), '| daftar', kotak(g, '#sc'), '| tombol', kotak(g, '.bar'), '| kartu cuaca sebaris', len(set(g.eval_on_selector_all('#wx>div', 'e=>e.map(x=>Math.round(x.getBoundingClientRect().top))'))) == 1)
        g.screenshot(path=os.path.join(OUT, 'f1-layar-terpisah.png'))
        gul = []
        for _ in range(5): g.wait_for_timeout(8300); gul.append(round(g.eval_on_selector('#sc', 'e=>e.scrollTop')))
        print('  gulir otomatis, posisi gulir berturut-turut', gul)
        for t in (250, 220):
            g.set_viewport_size({'width': 384, 'height': t}); g.wait_for_timeout(300)
            print(f'  sepertiga layar 384x{t} | perhentian', kotak(g, '.sh'), '| daftar', kotak(g, '#sc'), '| tombol bawah tersembunyi', not g.is_visible('.bar'), '| garis perjalanan tersembunyi', not g.is_visible('#strip'), '| tanda Menu tidak menimpa jarak', bebas(g), '|', teks(g, '#sr1'))
            g.screenshot(path=os.path.join(OUT, f'f3-sepertiga-{t}.png'))
        print('  bagian pertama daftar |', g.locator('#sc h3').first.inner_text())
        g.click('#sn'); print('  ketuk kartu perhentian membuka menu', g.is_visible('#sheet'), '| navigasi di menu', 'destination=' in (g.get_attribute('#mnav', 'href') or '')); g.click('#mclose')
        g.set_viewport_size({'width': 384, 'height': 798}); g.click('#menu'); g.uncheck('#otombol'); g.click('#mclose'); g.wait_for_timeout(200)
        print('  tombol bawah dimatikan di layar tinggi | tersembunyi', not g.is_visible('.bar'), '| tombol Menu kecil tampil', g.is_visible('#menu2'), '| tidak menimpa jarak', bebas(g))
        g.set_viewport_size({'width': 384, 'height': 367}); g.wait_for_timeout(300); print('  tombol bawah dimatikan di 384x367 | tanda Menu tidak menimpa jarak', bebas(g)); g.set_viewport_size({'width': 384, 'height': 798}); g.wait_for_timeout(200); g.screenshot(path=os.path.join(OUT, 'f4-tanpa-tombol.png'))
        g.click('#menu2'); g.check('#otombol'); g.click('#mclose'); print('  dinyalakan lagi | tampil', g.is_visible('.bar'))
        g.set_viewport_size({'width': 853, 'height': 384}); g.wait_for_timeout(300)
        print('  miring 853x384 | perhentian', kotak(g, '.sh'), '| daftar', kotak(g, '#sc'), '| tombol', kotak(g, '.bar')); g.screenshot(path=os.path.join(OUT, 'f2-miring.png'))
        g.set_viewport_size({'width': 384, 'height': 798})

        # G. mendekati dan berhenti di rest area pilihan, lalu tujuan dan posisi jauh
        for k in (159.74, 159.77, 159.80): posisi(c, k); g.wait_for_timeout(1100)
        tunggu(g, "/ m$/.test(document.querySelector('#sk').textContent)"); print('G melaju menjelang rest area |', teks(g, '#sl'), '|', teks(g, '#sn'), '|', teks(g, '#sk'))
        for _ in range(3): posisi(c, 160, LAT - 0.0006); g.wait_for_timeout(1100)
        tunggu(g, "document.querySelector('#sl').textContent.startsWith('Istirahat')"); print('  berhenti di rest area |', teks(g, '#sl'), '|', teks(g, '#sn'), '|', teks(g, '#sk'), '|', teks(g, '#se'))
        c.set_geolocation({'latitude': TUJUAN[0], 'longitude': TUJUAN[1], 'accuracy': 5}); tunggu(g, "document.querySelector('#sl').textContent.startsWith('Perjalanan selesai')"); print('  di tujuan |', teks(g, '#sl'), '|', teks(g, '#sn'), '|', teks(g, '#sst'))
        c.set_geolocation({'latitude': -2.0, 'longitude': 107.5, 'accuracy': 5}); tunggu(g, "document.querySelector('#sl').textContent.startsWith('Posisi Anda')"); print('  jauh |', teks(g, '#sl'), '|', teks(g, '#sk'), '| bulatan posisi tampil', g.is_visible('#sp'))

        # H. aplikasi ditutup saat perjalanan lalu dibuka lagi; tombol Selesai
        g.goto('about:blank'); g.goto(U); g.wait_for_timeout(500); print('H dibuka lagi saat perjalanan: langsung ke layar perjalanan', g.is_visible('#drive'), g.evaluate('location.hash'))
        g.click('#menu'); g.click('#exit'); g.wait_for_timeout(300); g.goto('about:blank'); g.goto(U); g.wait_for_timeout(500); print('  dibuka lagi setelah Selesai: layar perjalanan', g.is_visible('#drive'))

        # I. ganti ke mobil listrik: saran berubah dan ada peringatan
        g.click('#mobilB'); tunggu(g, "document.querySelector('#fM').options.length>1"); g.select_option('#fO', 'Listrik Kecil')
        print('I profil listrik | kolom', {k: g.input_value('#' + k) for k in ('fW', 'fA', 'fD', 'fL')}, g.input_value('#fC'), '| kolom BBM tersembunyi', not g.is_visible('#fK'))
        g.click('#pf .btn.p'); tunggu(g, "document.querySelector('#mobilN').textContent.includes('Listrik')")
        print('  saran |', terpilih(g), '|', g.eval_on_selector_all('#ra .why', 'e=>e.map(x=>x.textContent)'))
        print('  peringatan |', teks(g, '#raN'), '|', g.eval_on_selector_all('#ra .tg.w', 'e=>e.map(x=>x.textContent)'))
        print('  biaya |', teks(g, '#c1l'), teks(g, '#c1'), '|', teks(g, '#c1d'))
        g.click('#raA'); g.uncheck('#ra-r330a'); g.check('#ra-r250a'); tunggu(g, "document.querySelector('#raN').textContent.length>5")
        print('  pilihan yang tidak cukup |', teks(g, '#raN'), '|', g.eval_on_selector_all('#ra .tg.w', 'e=>e.map(x=>x.textContent)')); g.click('#raS')
        g.screenshot(path=os.path.join(OUT, 'i1-listrik.png'), full_page=True)

        # J. tukar arah tanpa server rute: garis kasar, sisi B
        keadaan['osrm'] = False; g.click('#swap'); print('J tukar arah |', teks(g, '#aN'), '→', teks(g, '#bN'), '| tombol cari kembali', g.is_visible('#cari'))
        g.click('#cari'); tunggu(g, "!document.querySelector('#go').hidden")
        print('  ', teks(g, '#rstat'), '| rest area', g.eval_on_selector_all('#ra h3', 'e=>e.map(x=>x.textContent)'), '| tarif', teks(g, '#c2'))
        keadaan['osrm'] = True

        # K. layar lebar dan tema terang
        g.set_viewport_size({'width': 1440, 'height': 900}); g.check('input[name=tema][value=terang]', force=True); g.wait_for_timeout(300)
        print('K layar lebar | kartu perjalanan', kotak(g, '.trip'), '| kolom', [kotak(g, f'.kk >> nth={i}') for i in (0, 1)], '| lebar halaman', g.evaluate('document.documentElement.scrollWidth'), '| dasar', g.evaluate("getComputedStyle(document.body).backgroundColor"))
        g.evaluate('scrollTo(0,0)'); g.screenshot(path=os.path.join(OUT, 'k1-lebar-terang.png')); g.reload(); g.wait_for_timeout(400); print('  tema tersimpan setelah dimuat ulang', g.evaluate("document.documentElement.dataset.tema"))
        b.close()
finally:
    srv.terminate()
print('Galat halaman:', len(galat), galat[:5])
print('Tangkapan layar:', OUT)
