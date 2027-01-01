# Memeriksa data/tol.json dan data/kendaraan.json: bentuk data, keutuhan jaringan tol, dan beberapa rute contoh.
# Hitungan jalurnya meniru jalurTol() dan tarifSeg() di app.js, supaya angka di sini sama dengan yang tampil di aplikasi.
#   python uji/cek_data.py
import collections, heapq, json, math, os, sys

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEC_TOL, KEC_BIASA = 85, 40
T = json.load(open(os.path.join(AKAR, 'data', 'tol.json'), encoding='utf-8'))
K = json.load(open(os.path.join(AKAR, 'data', 'kendaraan.json'), encoding='utf-8'))
salah = []

def hav(a, b):
    x = math.radians(b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2)); y = math.radians(b[0] - a[0])
    return math.hypot(x, y) * 6371
def okll(p): return isinstance(p, list) and len(p) == 2 and -9.5 < p[0] < -5 and 104 < p[1] < 116

# ---- bentuk data
ids = collections.Counter(r['id'] for r in T['ruas'])
salah += [f'id ruas ganda: {i}' for i, n in ids.items() if n > 1]
N, adj = {}, collections.defaultdict(list)
for r in T['ruas']:
    if r['sistem'] not in ('terbuka', 'tertutup'): salah.append(f"sistem tidak dikenal: {r['id']}")
    if len(r['titik']) < 2: salah.append(f"ruas kurang dari dua titik: {r['id']}")
    tid = set()
    for i, t in enumerate(r['titik']):
        if t['id'] in tid: salah.append(f"id titik ganda: {r['id']}:{t['id']}")
        tid.add(t['id'])
        if not okll(t['ll']): salah.append(f"koordinat di luar Jawa: {r['id']}:{t['id']}")
        if t['jenis'] not in ('gerbang', 'barrier', 'simpang'): salah.append(f"jenis tidak dikenal: {r['id']}:{t['id']}")
        N[f"{r['id']}:{t['id']}"] = (r, t, i)
    for a, b in zip(r['titik'], r['titik'][1:]):
        d = hav(a['ll'], b['ll']); k = abs(b['km'] - a['km']) if a.get('km') is not None and b.get('km') is not None else 0
        w = k if d * .9 < k < d * 1.8 else d * 1.12
        adj[f"{r['id']}:{a['id']}"].append((f"{r['id']}:{b['id']}", w)); adj[f"{r['id']}:{b['id']}"].append((f"{r['id']}:{a['id']}", w))
        if d > 60: salah.append(f"dua titik berurutan berjarak {d:.0f} km: {r['id']} {a['id']}-{b['id']}")
    for x in r.get('tarif_antar') or []:
        if x[0] not in tid or x[1] not in tid: salah.append(f"tarif antargerbang menunjuk titik yang tidak ada: {r['id']} {x[:2]}")
for a, b in T['sambung']:
    if a not in N or b not in N: salah.append(f'sambung menunjuk titik yang tidak ada: {a} - {b}'); continue
    if hav(N[a][1]['ll'], N[b][1]['ll']) > 6: salah.append(f"sambung berjauhan {hav(N[a][1]['ll'], N[b][1]['ll']):.1f} km: {a} - {b}")
    adj[a].append((b, .3)); adj[b].append((a, .3))
rid = collections.Counter(x['id'] for x in T['restarea'])
salah += [f'id rest area ganda: {i}' for i, n in rid.items() if n > 1]
for x in T['restarea']:
    if x['ruas'] not in ids: salah.append(f"rest area di ruas yang tidak ada: {x['id']}")
    if not okll(x['ll']): salah.append(f"rest area tanpa koordinat: {x['id']}")
for m in K['merek']:
    for o in m['model']:
        for v in o['varian']:
            n = f"{m['n']} {o['n']} {v['n']}"
            if v['bb'] not in ('bensin', 'solar', 'hybrid', 'phev', 'listrik'): salah.append(f'bahan bakar tidak dikenal: {n}')
            if v.get('kml') is not None and not 4 <= v['kml'] <= 35: salah.append(f"konsumsi tidak wajar: {n} {v['kml']}")
            if v.get('whkm') is not None and not 80 <= v['whkm'] <= 350: salah.append(f"konsumsi listrik tidak wajar: {n} {v['whkm']}")
            if v.get('tangki') is not None and not 20 <= v['tangki'] <= 140: salah.append(f"tangki tidak wajar: {n} {v['tangki']}")
            if v.get('kwh') is not None and not 1 <= v['kwh'] <= 250: salah.append(f"baterai tidak wajar: {n} {v['kwh']}")
            if not (isinstance(v['th'], list) and len(v['th']) == 2 and 1980 <= v['th'][0] <= v['th'][1] <= 2027): salah.append(f"tahun tidak wajar: {n} {v['th']}")

# ---- keutuhan jaringan
seen, komp = set(), []
for s in N:
    if s in seen: continue
    st, c = [s], set()
    while st:
        u = st.pop()
        if u not in c: c.add(u); st += [v for v, _ in adj[u] if v not in c]
    seen |= c; komp.append(sorted({u.split(':')[0] for u in c}))
komp.sort(key=len, reverse=True)
V = [v for m in K['merek'] for o in m['model'] for v in o['varian']]
print(f"Tol: {len(T['ruas'])} ruas, {len(N)} titik ({sum(t['jenis'] == 'gerbang' for _, t, _ in N.values())} gerbang), {len(T['sambung'])} sambungan, {len(T['restarea'])} rest area "
      f"({sum(bool(x['spbu']) for x in T['restarea'])} ber-SPBU, {sum(bool(x['spklu']) for x in T['restarea'])} ber-SPKLU).")
print(f"Ruas tanpa tarif: {[r['id'] for r in T['ruas'] if r['tarif1'] is None]}")
print(f"Kelompok jaringan: {len(komp)}" + ''.join(f"\n  terpisah: {k}" for k in komp[1:]))
print(f"Mobil: {len(K['merek'])} merek, {sum(len(m['model']) for m in K['merek'])} model, {len(V)} tipe ({sum(v['bb'] == 'listrik' for v in V)} listrik, {sum(v['bb'] == 'phev' for v in V)} PHEV, {sum(v['bb'] == 'hybrid' for v in V)} hybrid).")

# ---- rute contoh
def jalur(A, B):
    gate = [k for k, (_, t, _) in N.items() if t['jenis'] == 'gerbang']
    akses = lambda d: d * 1.3 / KEC_BIASA
    near = lambda p: sorted((hav(p, N[k][1]['ll']), k) for k in gate)[:12]
    cost = {k: akses(d) for d, k in near(A)}; dst = {k: akses(d) for d, k in near(B)}; prev, done = {}, set()
    best, bc = None, akses(hav(A, B)); pq = [(c, k) for k, c in cost.items()]; heapq.heapify(pq)
    while pq:
        c, u = heapq.heappop(pq)
        if u in done or c > cost[u]: continue
        if c >= bc: break
        done.add(u)
        if u in dst and u in prev and c + dst[u] < bc: bc, best = c + dst[u], u
        for v, w in adj[u]:
            if c + w / KEC_TOL < cost.get(v, 1e9): cost[v] = c + w / KEC_TOL; prev[v] = u; heapq.heappush(pq, (cost[v], v))
    if not best: return None, bc
    p = [best]
    while p[0] in prev: p.insert(0, prev[p[0]])
    return p, bc
def bobot(a, b): return next(w for v, w in adj[a] if v == b)
def rinci(p):
    out, i = [], 0
    while i < len(p):
        j = i
        while j + 1 < len(p) and N[p[j + 1]][0] is N[p[i]][0]: j += 1
        if j > i:
            r, a, ia = N[p[i]]; _, b, ib = N[p[j]]; km = sum(bobot(p[k], p[k + 1]) for k in range(i, j)); est = False
            if r['tarif1'] is None: rp = None
            elif r['sistem'] == 'terbuka': rp = r['tarif1']
            else:
                q = next((x for x in r.get('tarif_antar') or [] if {x[0], x[1]} == {a['id'], b['id']}), None)
                if q: rp = q[2]
                elif abs(ib - ia) == len(r['titik']) - 1: rp = r['tarif1']
                else:
                    semua = sum(bobot(f"{r['id']}:{x['id']}", f"{r['id']}:{y['id']}") for x, y in zip(r['titik'], r['titik'][1:]))
                    rp, est = max(500, round(r['tarif1'] * min(1, km / semua) / 500) * 500), True
            sisi = 'A' if ib > ia else 'B'; tahu = a.get('km') is not None and b.get('km') is not None; lo, hi = sorted((a['km'], b['km'])) if tahu else (0, 0)
            ra = [x for x in T['restarea'] if x['ruas'] == r['id'] and x['sisi'] in ('AB', sisi) and (not tahu or x.get('km') is None or lo - 1.5 < x['km'] < hi + 1.5)]
            out.append((r['id'], a['n'], b['n'], km, rp, est, len(ra)))
        i = j + 1
    for k in T.get('klaster') or []:   # tarif tunggal: bayar sekali
        if not k.get('tunggal'): continue
        dlm = False
        for n, x in enumerate(out):
            ada = x[0] in k['ruas']
            if ada and dlm and x[4] is not None: out[n] = x[:4] + (0,) + x[5:]
            dlm = ada
    return out
TEMPAT = {'Jakarta': [-6.1754, 106.8272], 'Merak': [-5.9333, 106.0000], 'Bandung': [-6.9175, 107.6191], 'Sukabumi': [-6.9277, 106.9300], 'Cirebon': [-6.7320, 108.5523], 'Semarang': [-6.9932, 110.4203],
          'Yogyakarta': [-7.7956, 110.3695], 'Solo': [-7.5755, 110.8243], 'Surabaya': [-7.2575, 112.7521], 'Malang': [-7.9666, 112.6326], 'Probolinggo': [-7.7543, 113.2159]}
print('\nRute contoh (jarak tol, perkiraan tarif golongan I, jumlah rest area di sisi yang dilewati):')
for a, b in [('Jakarta', 'Yogyakarta'), ('Yogyakarta', 'Jakarta'), ('Jakarta', 'Surabaya'), ('Jakarta', 'Semarang'), ('Jakarta', 'Bandung'), ('Jakarta', 'Merak'), ('Jakarta', 'Sukabumi'), ('Bandung', 'Cirebon'), ('Surabaya', 'Malang'), ('Jakarta', 'Probolinggo'), ('Solo', 'Surabaya')]:
    p, jam = jalur(TEMPAT[a], TEMPAT[b])
    if not p: print(f'  {a} -> {b}: tidak lewat tol'); salah.append(f'rute contoh tanpa tol: {a} -> {b}'); continue
    s = rinci(p); rp = sum(x[4] or 0 for x in s)
    print(f"  {a} -> {b}: {sum(x[3] for x in s):.0f} km tol, {jam:.1f} jam, Rp{rp:,.0f}".replace(',', '.') + f"{' (sebagian perkiraan)' if any(x[5] for x in s) else ''}{' (ada ruas tanpa tarif)' if any(x[4] is None for x in s) else ''}, {sum(x[6] for x in s)} rest area")
    if '-v' in sys.argv:
        for x in s: print(f"      {x[0]}: {x[1]} - {x[2]}, {x[3]:.0f} km, {'?' if x[4] is None else x[4]}{' ±' if x[5] else ''}, {x[6]} RA")
    print('      ' + ' > '.join(x[0] for x in s))

print(f'\nKesalahan: {len(salah)}'); [print('  -', s) for s in salah]
sys.exit(1 if salah else 0)
