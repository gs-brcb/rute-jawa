'use strict';{
// Kawan Jalan: perencana dan pendamping perjalanan tol di Pulau Jawa.
// ---- yang boleh Anda ubah
const ROUTER='https://router.project-osrm.org/route/v1/driving/';  // penyedia garis rute
const GEOKODE='https://nominatim.openstreetmap.org/';               // pencarian nama tempat
const UBIN='https://tile.openstreetmap.org/{z}/{x}/{y}.png';        // gambar peta pemilih tempat
const CUACA='https://api.open-meteo.com/v1/forecast';               // penyedia prakiraan cuaca
const LALIN='https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json'; // kecepatan lalu lintas (perlu kunci)
const CUACA_KM=[0,25,50,100],LALIN_KM=[5,15,30,60];               // titik di depan yang dicek, dalam km
const BERITA_KM=50;                                               // berita sejauh ini di depan
const GULIR_MS=8000;                                              // jeda gulir otomatis per halaman
const LANJUT_JAM=12;                                              // perjalanan yang tertutup dilanjutkan otomatis selama sekian jam
const KEC_TOL=85,KEC_BIASA=40;                                    // kecepatan rata-rata untuk jadwal, km per jam
const JEDA_KM=170,JEDA_MAKS=210;                                  // istirahat disarankan tiap sekian km, paling jauh sekian km
// Harga Pertamina untuk Pulau Jawa, dicek 1 Januari 2027: [nama, RON atau angka setana, Rp per liter]
const BBM={bensin:[['Pertalite',90,10000],['Pertamax',92,15950],['Pertamax Green 95',95,19150],['Pertamax Turbo',98,19600]],solar:[['Biosolar',48,6800],['Dexlite',51,23700],['Pertamina Dex',53,25200]]};
const HARGA_KWH=2466,LAYANAN_CAS=25000;                           // SPKLU: Rp per kWh, dan biaya layanan cas cepat per sesi
const DICEK='1 Januari 2027';

const $=i=>document.getElementById(i);
const items=[['energi','Isi penuh tangki atau baterai malam sebelumnya'],['etoll','Saldo e-toll cukup'],['ban','Tekanan ban sesuai stiker pintu, termasuk ban cadangan'],['cairan','Oli, coolant, dan air wiper cukup'],['lampu','Lampu, wiper, dan rem normal'],['surat','SIM dan STNK dibawa'],['booster','Booster terpasang di jok belakang, bila kakak ikut'],['rute','Cari rute di aplikasi ini saat masih ada internet supaya tersimpan'],['hp','Dudukan HP dan kabel cas terpasang'],['tidur','Tidur cukup malam sebelumnya']];
const okList=a=>Array.isArray(a)?a.filter(x=>x&&typeof x.judul==='string').slice(0,60).map(x=>({ruas:String(x.ruas||'Rute').slice(0,40),judul:x.judul.slice(0,220),isi:typeof x.isi==='string'?x.isi.slice(0,400):'',sumber:typeof x.sumber==='string'?x.sumber.slice(0,60):'',waktu:typeof x.waktu==='string'?x.waktu:'',url:typeof x.url==='string'&&x.url.startsWith('https://')?x.url:''})):[];
const LS={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}}};
// mobil: profil kendaraan. rc: pilihan rencana (awal, tujuan, perhentian). jalan: waktu layar perjalanan dibuka (0 bila selesai).
const DEF={bar:true,tema:'auto',mobil:null,rc:null,dep:270,jalan:0,auto:true,gulir:true,voice:false,api:'',tt:'',news:null,when:0,last:0,chk:{}};
let PS={pk:0,v:80,on:false},WX=null,TF=null,wxBusy=false,tfBusy=false,wxTry=0,tfTry=0,gps0=0,arrived=0,wxErr='',tfErr='';
let S={...DEF},T=[],D=[],SIM=null,RT=null,PLAN=null,TOL=null,GR=null,KD=null,G=null,gerr='',watch=null,vavg=0,since=0,stillAt=0,talking=false,busy=false,wl=null,lastTick=0,sgHold=0,raSemua=false,sibukRute=false;
const persist=()=>LS.set('rute-jawa',JSON.stringify(S));
const f=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+'.'+String(m%60).padStart(2,'0')};
const dur=m=>[m>=60&&Math.floor(m/60)+' jam',m%60&&m%60+' menit'].filter(Boolean).join(' ')||'0 menit';
const rp=k=>k>=1000?'Rp'+(k/1000).toLocaleString('id-ID',{maximumFractionDigits:2})+' juta':'Rp'+k+' ribu';
const rpx=v=>'Rp'+Math.round(v).toLocaleString('id-ID');
const hm=t=>new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(t).replace(':','.');
const el=(t,x,c)=>{const e=document.createElement(t);e.textContent=x;if(c)e.className=c;return e};
const rad=Math.PI/180,hav=(a,b)=>{const x=(b[1]-a[1])*rad*Math.cos((a[0]+b[0])/2*rad),y=(b[0]-a[0])*rad;return Math.sqrt(x*x+y*y)*6371};
const open=()=>location.hash==='#mengemudi';
const kmTxt=k=>k<1?Math.max(50,Math.round(k*20)*50)+' m':(k<10?k.toFixed(1).replace('.',','):Math.round(k))+' km';
// angka ketikan: "16,5", "16.5", dan "15.950" (ribuan) semuanya diterima
const num=v=>{let x=String(v).trim().replace(/\s|rp/gi,'');if(x.includes(',')||/^\d{1,3}(\.\d{3})+$/.test(x))x=x.replace(/\./g,'').replace(',','.');const n=parseFloat(x);return isFinite(n)?n:NaN};
const okLL=p=>Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==='number'&&isFinite(v));
const kunci=()=>S.rc&&S.rc.a&&S.rc.b?[S.rc.a.ll,S.rc.b.ll].map(p=>p.map(v=>v.toFixed(4)).join()).join(';'):'';
const siap=()=>!!(PLAN&&PLAN.k===kunci()&&S.mobil);
const muat=async n=>{const r=await fetch('data/'+n+'.json');if(!r.ok)throw 0;return r.json()};

// ---- tema
const tema=()=>{const d=document.documentElement;if(S.tema==='auto')delete d.dataset.tema;else d.dataset.tema=S.tema;
document.querySelector('meta[name=theme-color]').content=getComputedStyle(d).getPropertyValue('--g').trim()||'#000';
for(const r of document.querySelectorAll('[name=tema]'))r.checked=r.value===S.tema;$('mtema').textContent='Tema: '+({auto:'otomatis',gelap:'gelap',terang:'terang'})[S.tema]};

// ---- mobil: jangkauan dan pengisian
const ev=M=>M.bb==='listrik';
const penuh=M=>ev(M)?M.kwh*1000/M.whkm:M.tangki*M.kml;                  // km dengan tangki atau baterai penuh
const cadangan=M=>penuh(M)*(ev(M)?.12:.1);                            // sisa yang tidak dipakai dalam hitungan
const cocok=(u,M)=>M.colokan!=='AC Type 2 saja'&&(!u.colokan||!u.colokan.length||u.colokan.includes(M.colokan));
const bisaIsi=(x,M)=>ev(M)?(x.spklu||[]).some(u=>cocok(u,M)):!!x.spbu&&(M.bb!=='solar'||!x.spbu.bbm||!x.spbu.bbm.length||x.spbu.bbm.some(b=>/diesel|dex|solar/i.test(b)));
const pendek=n=>String(n||'').replace(/\s*\((?:barrier|[^)]*(?:Tol|ruas|sambungan|batas|–|,|\/)[^)]*)\)/gi,'').split(' / ')[0].replace(/^Batas ruas .*\((.+)\)$/i,'batas $1').replace(/^Batas ruas /i,'batas ').trim();const ruasPendek=n=>{const a=String(n||'');if(a.length<=34)return a;const b=a.split(' (')[0];return b.length<=34?b:b.slice(0,33)+'…'};
const namaMobil=M=>[M.merek,M.model,M.th].filter(Boolean).join(' ');

// ---- jaringan tol: simpul adalah gerbang dan simpang, sisi adalah ruas di antaranya
const siapGraf=()=>{GR=new Map();const sisi=(a,b,w)=>{GR.get(a).adj.push([b,w]);GR.get(b).adj.push([a,w])};
for(const r of TOL.ruas){r.tk=r.titik.filter(t=>okLL(t.ll));r.tk.forEach((t,i)=>{t.i=i;GR.set(r.id+':'+t.id,{id:r.id+':'+t.id,t,r,adj:[]})});
for(let i=1;i<r.tk.length;i++){const a=r.tk[i-1],b=r.tk[i],d=hav(a.ll,b.ll),k=a.km!=null&&b.km!=null?Math.abs(b.km-a.km):0;sisi(r.id+':'+a.id,r.id+':'+b.id,k>d*.9&&k<d*1.8?k:d*1.12)}}
for(const[a,b]of TOL.sambung||[])if(GR.has(a)&&GR.has(b))sisi(a,b,.3)};
const muatTol=async()=>{if(!TOL){TOL=await muat('tol');siapGraf();$('dataN').textContent='Data tol dan rest area dicek '+(TOL.dicek||DICEK)+'.'}return TOL};
const bobot=(a,b)=>(a.adj.find(x=>x[0]===b.id)||[0,0])[1];
// Jalur tercepat: jalan biasa ke gerbang terdekat, lewat tol, lalu jalan biasa ke tujuan. Dihitung dalam jam.
const jalurTol=(A,B)=>{const gate=[...GR.values()].filter(n=>n.t.jenis==='gerbang');if(!gate.length)return null;
const akses=d=>d*1.3/KEC_BIASA,near=p=>gate.map(n=>[hav(p,n.t.ll),n]).sort((x,y)=>x[0]-y[0]).slice(0,12);
const cost=new Map(near(A).map(([d,n])=>[n.id,akses(d)])),dst=new Map(near(B).map(([d,n])=>[n.id,akses(d)])),prev=new Map(),done=new Set();let best=null,bc=akses(hav(A,B));
for(;;){let u=null,c=Infinity;for(const[id,v]of cost)if(!done.has(id)&&v<c){c=v;u=id}if(u==null||c>=bc)break;done.add(u);
if(dst.has(u)&&prev.has(u)&&c+dst.get(u)<bc){bc=c+dst.get(u);best=u}
for(const[v,w]of GR.get(u).adj){const nc=c+w/KEC_TOL;if(nc<(cost.get(v)??Infinity)){cost.set(v,nc);prev.set(v,u)}}}
if(!best)return null;const path=[];for(let u=best;u;u=prev.get(u))path.unshift(GR.get(u));return path};
const segmen=path=>{const out=[];let i=0;while(i<path.length){let j=i;while(j+1<path.length&&path[j+1].r===path[i].r)j++;
if(j>i){let km=0;for(let k=i;k<j;k++)km+=bobot(path[k],path[k+1]);out.push({r:path[i].r,a:path[i].t,b:path[j].t,dir:Math.sign(path[j].t.i-path[i].t.i),km})}i=j+1}return out};
// Tarif golongan I per ruas: tarif tetap untuk sistem terbuka; untuk sistem tertutup pakai tabel antargerbang bila ada, kalau tidak dihitung sebanding jarak.
const tarifSeg=s=>{const r=s.r;if(r.tarif1==null)return{rp:null};if(r.sistem==='terbuka')return{rp:r.tarif1};
const p=(r.tarif_antar||[]).find(x=>(x[0]===s.a.id&&x[1]===s.b.id)||(x[0]===s.b.id&&x[1]===s.a.id));if(p)return{rp:p[2]};
if(Math.abs(s.b.i-s.a.i)===r.tk.length-1)return{rp:r.tarif1};
let all=0;for(let i=1;i<r.tk.length;i++)all+=bobot(GR.get(r.id+':'+r.tk[i-1].id),GR.get(r.id+':'+r.tk[i].id));
return{rp:Math.max(500,Math.round(r.tarif1*Math.min(1,s.km/(all||r.panjang||s.km))/500)*500),est:true}};
// Rest area di ruas yang dilewati, pada sisi arah perjalanan (A = KM bertambah, B = KM berkurang)
const raDiJalur=segs=>{const out=[];let off=0;for(const s of segs){const sisi=s.dir>0?'A':'B',lo=Math.min(s.a.km,s.b.km),hi=Math.max(s.a.km,s.b.km),tahu=s.a.km!=null&&s.b.km!=null;
for(const x of TOL.restarea||[])if(x.ruas===s.r.id&&okLL(x.ll)&&(x.sisi==='AB'||x.sisi===sisi)&&(!tahu||x.km==null||(x.km>lo-1.5&&x.km<hi+1.5)))out.push({x,pos:tahu&&x.km!=null?off+Math.abs(x.km-s.a.km):null});off+=s.km}
return out};

// ---- garis rute
const setRT=pts=>{const cum=[0];for(let i=1;i<pts.length;i++)cum[i]=cum[i-1]+hav(pts[i-1],pts[i]);RT={pts,cum,total:cum[cum.length-1]}};
const snap=ll=>{const p=RT.pts,c=RT.cum,cl=Math.cos(ll[0]*rad);let best=1e9,bi=0,bt=0;
for(let i=0;i<p.length-1;i++){const ax=(p[i][1]-ll[1])*cl,ay=p[i][0]-ll[0],dx=(p[i+1][1]-p[i][1])*cl,dy=p[i+1][0]-p[i][0],l=dx*dx+dy*dy;let t=l?-(ax*dx+ay*dy)/l:0;t=t<0?0:t>1?1:t;const x=ax+dx*t,y=ay+dy*t,d=x*x+y*y;if(d<best){best=d;bi=i;bt=t}}
return{km:c[bi]+(c[bi+1]-c[bi])*bt,off:Math.sqrt(best)*111.32}};
const at=k=>{const c=RT.cum,p=RT.pts;k=Math.max(0,Math.min(RT.total,k));let lo=0,hi=c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=k)lo=m;else hi=m}const q=c[hi]>c[lo]?(k-c[lo])/(c[hi]-c[lo]):0;return[p[lo][0]+(p[hi][0]-p[lo][0])*q,p[lo][1]+(p[hi][1]-p[lo][1])*q]};
const osrm=async pts=>{const r=await fetch(ROUTER+pts.map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(';')+'?overview=full&geometries=geojson'),j=await r.json();if(j.code!=='Ok'||!j.routes||!j.routes[0])throw 0;
const c=j.routes[0].geometry.coordinates,g=[];let last=null;c.forEach((q,i)=>{const p=[+q[1].toFixed(5),+q[0].toFixed(5)];if(!last||i===c.length-1||hav(last,p)>.02){g.push(p);last=p}});
return{g,legs:(j.routes[0].legs||[]).map(l=>l.distance/1000)}};
const status=m=>{$('rstat').textContent=m||''};
// Menyusun rencana: jalur tol, garis rute sesuai jalan, rest area dan gerbang di sepanjang rute, lalu tarif.
const rencanakan=async()=>{const k=kunci();if(!k||sibukRute)return;sibukRute=true;$('cari').disabled=true;status('Menyiapkan data tol…');
const selesai=m=>{sibukRute=false;$('cari').disabled=false;status(m)};
try{await muatTol()}catch{return selesai('Data tol belum bisa dimuat. Periksa sambungan internet, lalu coba lagi.')}
const A=S.rc.a.ll,B=S.rc.b.ll,path=jalurTol(A,B),segs=path?segmen(path):[],cand=raDiJalur(segs);
// Rest area pada arah yang benar dipakai sebagai titik lewat supaya garis rute tetap di tol.
let via=cand.filter(o=>o.pos!=null).sort((x,y)=>x.pos-y.pos);if(via.length>16)via=via.filter((_,i)=>i%Math.ceil(via.length/16)===0);
let g=null;if(navigator.onLine){status('Mengambil garis rute…');for(let n=0;n<3&&!g;n++){try{const o=await osrm([A,...via.map(v=>v.x.ll),B]);
// titik lewat yang membuat rute memutar jauh (misalnya rest area di sisi seberang) dibuang, lalu dicoba lagi
const buruk=via.filter((v,i)=>i&&o.legs[i]>(v.pos-via[i-1].pos)*1.3+8);if(buruk.length&&n<2)via=via.filter(v=>!buruk.includes(v));else g=o.g}catch{break}}}
const exact=!!g;if(!g)g=[A,...(path||[]).map(n=>n.t.ll),B];if(kunci()!==k)return selesai('');
setRT(g);const lim=exact?.5:12,di=(ll,m)=>{const s=snap(ll);return s.off<m?s.km:null};
const ra=cand.map(o=>({...o.x,at:di(o.x.ll,lim)})).filter(x=>x.at!=null&&x.at>1&&x.at<RT.total-1).sort((x,y)=>x.at-y.at);
let tol=null;if(path){const seg=segs.map(s=>{const t=tarifSeg(s),a0=snap(s.a.ll).km,a1=snap(s.b.ll).km;return{id:s.r.id,n:s.r.n,dari:s.a.n,ke:s.b.n,km:s.km,rp:t.rp,est:!!t.est,sistem:s.r.sistem,a0:Math.min(a0,a1),a1:Math.max(a0,a1)}});
// ruas bertarif tunggal (JORR, dalam kota Jakarta, Semarang ABC): bayar sekali walau melewati beberapa ruasnya
for(const k of TOL.klaster||[])if(k.tunggal){let dlm=false;for(const s of seg){const ada=k.ruas.includes(s.id);if(ada&&dlm&&s.rp!=null){s.rp=0;s.gab=1}dlm=ada}}
const gt=[];for(const s of segs){const lo=Math.min(s.a.i,s.b.i),hi=Math.max(s.a.i,s.b.i);for(const t of s.r.tk.slice(lo,hi+1)){const a=di(t.ll,exact?3:40);if(a!=null&&!gt.some(x=>Math.abs(x.at-a)<.4||(x.n===pendek(t.n)&&Math.abs(x.at-a)<4)))gt.push({n:pendek(t.n),jenis:t.jenis,ruas:ruasPendek(s.r.n),at:a})}}gt.sort((x,y)=>x.at-y.at);
const masuk=path[0].t,keluar=path[path.length-1].t,kn=seg.filter(s=>s.rp!=null);
tol={masuk:{n:pendek(masuk.n),at:snap(masuk.ll).km},keluar:{n:pendek(keluar.n),at:snap(keluar.ll).km},seg,gt,km:segs.reduce((m,s)=>m+s.km,0),rp:kn.length?kn.reduce((m,s)=>m+s.rp,0):null,est:seg.some(s=>s.est),kurang:seg.some(s=>s.rp==null)}}
PLAN={k,exact,km:RT.total,pts:g,ra,tol};if(!LS.set('kj-rencana',JSON.stringify(PLAN)))LS.set('kj-rencana',JSON.stringify({...PLAN,pts:g.filter((_,i)=>i%4===0||i===g.length-1)}));
if(S.rc.sk!==k){S.rc.stops=Object.fromEntries(saran().map(id=>[id,20]));S.rc.sk=k}arrived=0;WX=TF=null;persist();render();
selesai(exact?'':'Garis rute masih perkiraan kasar karena server rute belum terjangkau. Tekan "Cari rute tol" lagi saat ada internet.')};

// ---- jadwal dan saran perhentian
// menit menyetir dari km a ke km b di rute: jalan biasa sebelum gerbang masuk dan sesudah gerbang keluar, tol di antaranya
const menit=(a,b)=>{const m=PLAN.tol?PLAN.tol.masuk.at:1e9,x=PLAN.tol?PLAN.tol.keluar.at:1e9,j=k=>Math.min(k,m)/KEC_BIASA+Math.max(0,Math.min(k,x)-m)/KEC_TOL+Math.max(0,k-x)/KEC_BIASA;return(j(b)-j(a))*60};
// Menjalankan perjalanan di atas kertas: sisa jangkauan saat tiba di tiap perhentian, dan di mana perlu mengisi.
const simulasi=stops=>{const M=S.mobil,P=penuh(M),cad=cadangan(M);let sisa=P,p=0;
const out=stops.map((x,i)=>{sisa-=x.at-p;p=x.at;const tiba=sisa,nx=stops.slice(i+1).find(y=>bisaIsi(y,M)),need=(nx?nx.at:PLAN.km)-p+cad;let isi=false,mn=0;
if(bisaIsi(x,M)&&(sisa<need||sisa<P*(ev(M)?.45:.3))){isi=true;const target=ev(M)?Math.max(.8*P,Math.min(P,need)):P;
if(ev(M)){const kw=Math.min(M.dc||50,Math.max(...x.spklu.filter(u=>cocok(u,M)).map(u=>u.kw||50)));mn=Math.max(10,Math.ceil((target-Math.max(0,sisa))*M.whkm/1000/(kw*.8)*60/5)*5)}else mn=10;sisa=target}
return{x,tiba,isi,mn}});
return{out,akhir:sisa-(PLAN.km-p),P,cad}};
const saran=()=>{const M=S.mobil,P=penuh(M),cad=cadangan(M),R=PLAN.ra,tot=PLAN.km,pick=[];let p=0,sisa=P;
for(let n=0;n<14;n++){const perlu=sisa-cad<tot-p;if(tot-p<=JEDA_MAKS&&!perlu)break;
const jang=sisa-cad,C=R.filter(x=>x.at>p+Math.min(60,jang*.4)&&x.at<tot-(perlu?25:60)&&x.at-p<=jang);if(!C.length)break;
const sasar=Math.min(JEDA_KM,jang*.75,(tot-p)/Math.ceil((tot-p)/JEDA_MAKS)),baik=x=>(x.tipe==='A'?2:x.tipe==='B'?.5:x.tipe==='C'?-4:-.5)+(ev(M)?(bisaIsi(x,M)?2:-1):(x.spbu?3:-2))+((x.fas||[]).length?Math.min(1.5,x.fas.filter(f=>/masjid|musala|toilet|restoran|food/i.test(f)).length*.5):-1);
let best=null,bs=-1e9;for(const x of C){const leg=x.at-p,E=bisaIsi(x,M);let s=-Math.abs(leg-sasar)/10+baik(x)-(leg>JEDA_MAKS?(leg-JEDA_MAKS)/3:0);
if(perlu){if(!E&&!R.some(y=>y.at>x.at&&y.at-p<=jang&&bisaIsi(y,M)))s-=100;if(E&&sisa-leg<P*.5)s+=6}if(s>bs){bs=s;best=x}}
sisa-=best.at-p;p=best.at;if(perlu&&bisaIsi(best,M)&&(sisa<P*.5||!R.some(y=>y.at>p&&y.at-p<=sisa-cad&&bisaIsi(y,M)))){const nx=R.find(y=>y.at>p&&bisaIsi(y,M)),need=(nx?nx.at:tot)-p+cad;sisa=ev(M)?Math.max(sisa,.8*P,Math.min(P,need)):P}pick.push(best.id)}
return pick};
const jadwal=()=>{const M=S.mobil,st=PLAN.ra.filter(x=>S.rc.stops[x.id]!=null);SIM=simulasi(st);let t=0;
T=[{n:S.rc.a.n,at:0,rest:0,ll:S.rc.a.ll,d:'Berangkat dengan '+(ev(M)?'baterai':'tangki')+' penuh'},
...SIM.out.map(o=>({...o.x,stop:1,o,rest:Math.max(S.rc.stops[o.x.id],o.isi?o.mn+(ev(M)?5:0):0),d:o.isi?(ev(M)?'Cas ±'+o.mn+' menit':'Isi '+(M.produk||'BBM'))+' dan istirahat':'Istirahat'})),
{n:S.rc.b.n,at:PLAN.km,rest:0,ll:S.rc.b.ll,d:'Tujuan akhir'}];
T.forEach((s,i)=>{if(i){s.leg=Math.max(5,Math.round(menit(T[i-1].at,s.at)/5)*5);t+=s.leg}s.arr=t;t+=s.rest;s.dep=t;s.q=s.ll.join()});D=T};
const sisaTxt=(km,M)=>ev(M)?'±'+Math.max(0,Math.round(km/penuh(M)*100))+'% baterai':'sisa jangkauan ±'+Math.max(0,Math.round(km/10)*10)+' km';
const tags=(x,M)=>{const t=[];if(x.tipe)t.push(['Tipe '+x.tipe]);if(x.spbu)t.push(['SPBU '+(x.spbu.merek||'')]);
for(const u of x.spklu||[])t.push(['SPKLU'+(u.kw?' '+u.kw+' kW':'')+(u.unit>1?' ×'+u.unit:'')+(M&&ev(M)&&!cocok(u,M)?' (colokan tidak cocok)':''),M&&ev(M)&&!cocok(u,M)?'w':'']);
if(x.spbklu)t.push(['Tukar baterai']);for(const q of x.fas||[])if(/masjid|restoran|food court|penginapan|bengkel/.test(q))t.push([q[0].toUpperCase()+q.slice(1)]);return t};
const tagEl=(x,M)=>{const d=el('div','','tgs');for(const[t,c]of tags(x,M))d.append(el('span',t.trim(),'tg '+(c||'')));return d};

// ---- layar rencana
const render=()=>{const M=S.mobil,rc=S.rc||{},ok=siap(),show=(id,v)=>{$(id).hidden=!v};
if(S.rc&&!S.rc.stops)S.rc.stops={};$('plan').hidden=!M;show('pProfil',!M||$('pProfil').dataset.edit==='1');for(const i of['pRute','pRA','pJadwal','pBiaya','berita','pCek','pFx'])show(i,ok);$('col').classList.toggle('dua',ok);
if(!M){$('h1').textContent='Kenalkan mobil Anda dulu';$('sum').textContent='Kawan Jalan memakai data mobil untuk menghitung jangkauan, biaya, dan rest area yang cocok.';return}
$('mobilN').textContent=namaMobil(M);$('aN').textContent=rc.a?rc.a.n:'Belum dipilih';$('bN').textContent=rc.b?rc.b.n:'Belum dipilih';$('dep').value=S.dep;
show('go',ok);show('route',ok);show('cari',!ok);$('cari').disabled=!kunci()||sibukRute;
if(!ok){$('h1').textContent='Rencanakan perjalanan';$('sum').textContent=kunci()?'Tekan "Cari rute tol" untuk menyusun rute, tarif, dan pilihan rest area.':'Pilih tempat berangkat dan tujuan. Rute akan disusun lewat jalan tol.';return}
if(!RT||RT.pts!==PLAN.pts)setRT(PLAN.pts);jadwal();const L=T.length-1,tl=PLAN.tol,enc=encodeURIComponent,st=T.slice(1,L);
$('h1').innerHTML='';$('h1').append('Tiba di '+(rc.b.s||rc.b.n)+' sekitar ',el('span',f(S.dep+T[L].arr),'num'));
$('sum').textContent=`${rc.a.n} ke ${rc.b.n}, ±${Math.round(PLAN.km)} km${tl?' ('+Math.round(tl.km)+' km lewat tol)':', tanpa jalan tol'}, ${st.length?st.length+' kali singgah':'tanpa singgah'}. Total sekitar ${dur(T[L].arr)}.`;
$('route').href=`https://www.google.com/maps/dir/?api=1&origin=${enc(rc.a.ll.join())}&destination=${enc(rc.b.ll.join())}${st.length?'&waypoints='+st.slice(0,9).map(s=>s.ll.join()).join('%7C'):''}&travelmode=driving`;
// rute dan tarif
if(tl){$('rtH').textContent='Rute dan tarif tol';$('rs').replaceChildren(...tl.seg.map(s=>{const li=el('li','');const d=el('div','');d.append(el('div',s.n),el('span',`${pendek(s.dari)} ke ${pendek(s.ke)} • ${kmTxt(s.km)}`));li.append(d,el('b',s.rp==null?'belum terdata':s.gab?'sudah termasuk':(s.est?'±':'')+rpx(s.rp)));return li}),
(()=>{const li=el('li','','tot');li.append(el('div','Perkiraan tarif tol golongan I'),el('b',tl.rp==null?'belum terdata':(tl.est||tl.kurang?'±':'')+rpx(tl.rp)));return li})());
$('rsN').textContent=`Masuk di ${tl.masuk.n}, keluar di ${tl.keluar.n}. `+(tl.kurang?'Sebagian ruas belum punya data tarif, jadi jumlahnya kurang dari yang sebenarnya. ':'')+(tl.est?'Angka bertanda ± dihitung sebanding jarak dari tarif penuh ruas itu. ':'')+'Tarif sebenarnya dihitung per kelompok gerbang dan bisa berbeda; cek saldo sebelum berangkat.'}
else{$('rtH').textContent='Rute tanpa jalan tol';$('rs').replaceChildren();$('rsN').textContent='Untuk jarak ini jalan biasa lebih cepat daripada memutar lewat tol, jadi tidak ada tarif tol dan tidak ada rest area tol di rute.'}
// pilihan rest area
const P=penuh(M),pilih=new Set(st.map(s=>s.id)),saranId=new Set(saran()),daftar=PLAN.ra.filter(x=>raSemua||pilih.has(x.id)||saranId.has(x.id));
$('raP').textContent=PLAN.ra.length?`${namaMobil(M)}: jangkauan penuh sekitar ${Math.round(P/10)*10} km. Saran di bawah menjaga jarak singgah sekitar dua jam menyetir dan memastikan ${ev(M)?'baterai bisa dicas di SPKLU yang cocok':'BBM bisa diisi'} sebelum habis.`:'Tidak ada rest area terdata di rute ini.';
$('ra').replaceChildren(...daftar.map(x=>{const li=el('li',''),lb=el('label',''),cb=el('input','');cb.type='checkbox';cb.checked=pilih.has(x.id);cb.dataset.id=x.id;lb.htmlFor=cb.id='ra-'+x.id;
const o=SIM.out.find(q=>q.x.id===x.id);lb.append(cb,el('h3',x.n),el('p',`${kmTxt(x.at)} dari awal • tiba ±${f(S.dep+(o?T.find(s=>s.id===x.id).arr:menit(0,x.at)))}`),tagEl(x,M));
if(o)lb.append(el('p',(o.isi?(ev(M)?`Cas ±${o.mn} menit`:'Isi '+(M.produk||'BBM')):'Istirahat')+': tiba dengan '+sisaTxt(o.tiba,M),o.tiba<SIM.cad?'why bad':'why'));else if(saranId.has(x.id))lb.append(el('p','Disarankan','why'));
if(x.catatan)lb.append(el('p',x.catatan));li.append(lb);
if(o){const mn=el('div','','mn'),se=document.createElement('select');se.dataset.id=x.id;se.setAttribute('aria-label','Lama singgah di '+x.n);for(const m of[10,15,20,30,45,60,90])se.add(new Option(m+' menit',m));se.value=S.rc.stops[x.id];mn.append('Singgah',se);li.append(mn)}return li}));
$('raA').textContent=raSemua?'Tampilkan pilihan saja':`Tampilkan semua rest area (${PLAN.ra.length})`;$('raA').hidden=PLAN.ra.length===daftar.length&&!raSemua;
const habis=SIM.out.find(o=>o.tiba<0)||(SIM.akhir<0?{x:{n:'tujuan'}}:null);$('raN').textContent=habis?`Dengan pilihan ini ${ev(M)?'baterai':'BBM'} tidak cukup sampai ${habis.x.n}. Tambahkan rest area yang punya ${ev(M)?'SPKLU yang cocok':'SPBU'} sebelum itu, atau isi di luar tol.`:'';$('raN').className='ms'+(habis?' bad':'');
// jadwal
$('tl').replaceChildren(...T.map((s,i)=>{const li=el('li',''),b=el('div','','b');li.append(el('div',f(S.dep+s.arr),'h num'),b);b.append(el('h3',s.n),el('p',i===L?'Tiba':s.d+(s.rest?`, ${s.rest} menit. Jalan lagi ${f(S.dep+s.dep)}`:''),'do'));
if(s.stop){b.append(tagEl(s,M),el('p','Tiba dengan '+sisaTxt(s.o.tiba,M),s.o.tiba<SIM.cad?'bad':''));const a=el('a','Lihat di Google Maps');a.href='https://www.google.com/maps/search/?api=1&query='+s.ll.join();a.rel='noopener';b.append(a)}
if(i===L)b.append(el('p','Tiba dengan '+sisaTxt(SIM.akhir,M),SIM.akhir<SIM.cad?'bad':''));if(i<L)b.append(el('div','Menyetir ±'+dur(T[i+1].leg),'leg'));return li}));
// biaya
const listrik=ev(M),energi=listrik?PLAN.km*M.whkm/1000*(M.hargaL||HARGA_KWH)+SIM.out.filter(o=>o.isi).length*LAYANAN_CAS:PLAN.km/M.kml*M.harga,e=Math.round(energi/10000)*10,t=tl&&tl.rp!=null?tl.rp:0;
$('c1l').textContent=listrik?'Listrik':'Bahan bakar';$('c1').textContent='±'+rp(e);
$('c1d').textContent=listrik?`${Math.round(PLAN.km*M.whkm/1000)} kWh, ${rpx(M.hargaL||HARGA_KWH)} per kWh${SIM.out.some(o=>o.isi)?', ditambah biaya layanan cas cepat '+rpx(LAYANAN_CAS)+' per sesi':''}`:`${M.produk||'BBM'} ${rpx(M.harga)} per liter, konsumsi ${String(M.kml).replace('.',',')} km per liter`;
$('c2').textContent=!tl?'Rp0':tl.rp==null?'Belum terdata':(tl.est||tl.kurang?'±':'')+rpx(tl.rp);$('c2d').textContent=!tl?'Rute ini tidak lewat tol':'Golongan I, perkiraan per ruas';
$('c3').textContent=t?rp(Math.ceil(t*1.2/50000)*50):'–';$('ch').textContent=`Siapkan ±${rp(Math.round(e+t/1000))} sekali jalan`;
$('cekN').textContent=`Tarif tol, harga BBM dan listrik, serta info rest area dicek ${DICEK}. Cek ulang sebelum berangkat.`;
for(const u of $('strip').querySelectorAll('u'))u.remove();for(const s of st){const u=document.createElement('u');u.style.left=s.at/PLAN.km*100+'%';$('strip').append(u)}
showNews();tick(true)};

// ---- profil mobil
const isiPilih=(s,arr,v)=>{s.replaceChildren(...arr.map(a=>Array.isArray(a)?new Option(a[0],a[1]):new Option(a,a)));if(v!=null&&[...s.options].some(o=>o.value===String(v)))s.value=v};
const LAIN='__lain';
const pfVar=()=>{const m=KD&&KD.merek.find(x=>x.n===$('fM').value),o=m&&m.model.find(x=>x.n===$('fO').value);return o&&o.varian[+$('fV').value]};
const pfTampil=()=>{const bb=$('fB').value,li=bb==='listrik',ph=bb==='phev',tam=(i,v,wajib)=>{$(i+'l').hidden=!v;if($(i).tagName==='INPUT')$(i).required=!!(v&&wajib)};
tam('fP',!li);tam('fH',!li,1);tam('fK',!li,1);tam('fG',!li,1);tam('fW',li||ph,li);tam('fA',li||ph,li);tam('fC',li);tam('fD',li);tam('fL',li);
const l=BBM[bb==='solar'?'solar':'bensin'],was=$('fP').value;isiPilih($('fP'),l.map(x=>x[0]),l.some(x=>x[0]===was)?was:null)};
const pfHarga=()=>{const l=BBM[$('fB').value==='solar'?'solar':'bensin'],x=l.find(q=>q[0]===$('fP').value);if(x)$('fH').value=x[2]};
const pfIsi=v=>{if(!v)return;const set=(i,x)=>{$(i).value=x==null?'':String(x).replace('.',',')};$('fB').value=v.bb;pfTampil();
isiPilih($('fT'),Array.from({length:v.th[1]-v.th[0]+1},(_,i)=>v.th[1]-i));
const l=BBM[v.bb==='solar'?'solar':'bensin'],min=v.bb==='solar'?v.cn||48:v.ron||90,pr=l.find(x=>x[1]>=min)||l[l.length-1];$('fP').value=v.bb==='solar'&&min<=48?'Dexlite':pr[0];pfHarga();
set('fK',v.kml);set('fG',v.tangki);set('fW',v.whkm);set('fA',v.kwh);set('fD',v.dc);$('fL').value=HARGA_KWH;if(v.colokan)$('fC').value=v.colokan;
$('pfS').textContent=(v.est?'Angka konsumsi untuk tipe ini adalah perkiraan. ':'')+(v.kml==null&&v.bb!=='listrik'||v.whkm==null&&v.bb==='listrik'?'Konsumsi belum terdata; isi sendiri. ':'')};
const pfModel=()=>{const m=KD&&KD.merek.find(x=>x.n===$('fM').value);isiPilih($('fO'),m?m.model.map(x=>x.n):[['Isi sendiri',LAIN]]);pfVarian()};
const pfVarian=()=>{const m=KD&&KD.merek.find(x=>x.n===$('fM').value),o=m&&m.model.find(x=>x.n===$('fO').value);
if(o){isiPilih($('fV'),o.varian.map((v,i)=>[`${v.n} (${v.th[0]}–${v.th[1]})`,i]));pfIsi(o.varian[0])}else{isiPilih($('fV'),[['Isi sendiri',LAIN]]);isiPilih($('fT'),Array.from({length:23},(_,i)=>2027-i));$('pfS').textContent='Isi angka mobil Anda sendiri.';pfTampil();pfHarga()}};
const bukaProfil=async()=>{const M=S.mobil;$('pProfil').dataset.edit=M?'1':'';$('pfX').hidden=!M;$('pfH').textContent=M?'Ubah profil mobil':'Mobil Anda';render();
if(!KD)try{$('pfS').textContent='Memuat daftar mobil…';KD=await muat('kendaraan');KD.merek.sort((a,b)=>a.n.localeCompare(b.n))}catch{KD=null}
isiPilih($('fM'),[...(KD?KD.merek.map(m=>m.n):[]),['Lainnya (isi sendiri)',LAIN]],M?M.merek:null);$('pfS').textContent=KD?'':'Daftar mobil belum bisa dimuat. Isi angka mobil Anda sendiri.';pfModel();
if(M){if([...$('fO').options].some(o=>o.value===M.model)){$('fO').value=M.model;pfVarian();if(M.vi!=null&&$('fV').options[M.vi]){$('fV').value=M.vi;pfIsi(pfVar())}}
$('fB').value=M.bb;pfTampil();if(M.th)$('fT').value=M.th;if(M.produk)$('fP').value=M.produk;const set=(i,x)=>{if(x!=null)$(i).value=String(x).replace('.',',')};set('fH',M.harga);set('fK',M.kml);set('fG',M.tangki);set('fW',M.whkm);set('fA',M.kwh);set('fD',M.dc);set('fL',M.hargaL);if(M.colokan)$('fC').value=M.colokan}
if(M)$('pProfil').scrollIntoView({block:'start'})};
const simpanProfil=e=>{e.preventDefault();const bb=$('fB').value,li=bb==='listrik',v=pfVar(),lain=$('fM').value===LAIN,g=i=>num($(i).value),salah=m=>{$('pfS').textContent=m};
const M={merek:lain?'Mobil':$('fM').value,model:lain||$('fO').value===LAIN?'saya':$('fO').value,vi:v?+$('fV').value:null,varian:v?v.n:'',th:+$('fT').value||null,bb,est:!!(v&&v.est)};
if(li){M.whkm=g('fW');M.kwh=g('fA');M.colokan=$('fC').value;M.dc=g('fD')||null;M.hargaL=g('fL')||HARGA_KWH;if(!(M.whkm>=60&&M.whkm<=500))return salah('Konsumsi listrik harus antara 60 dan 500 Wh per km.');if(!(M.kwh>=5&&M.kwh<=250))return salah('Kapasitas baterai harus antara 5 dan 250 kWh.')}
else{M.kml=g('fK');M.tangki=g('fG');M.produk=$('fP').value;M.harga=g('fH');if(bb==='phev'){M.whkm=g('fW')||null;M.kwh=g('fA')||null}
if(!(M.kml>=3&&M.kml<=60))return salah('Konsumsi harus antara 3 dan 60 km per liter.');if(!(M.tangki>=10&&M.tangki<=200))return salah('Isi tangki harus antara 10 dan 200 liter.');if(!(M.harga>=1000&&M.harga<=100000))return salah('Harga per liter tidak masuk akal. Periksa lagi.')}
S.mobil=M;if(S.rc)S.rc.sk='';$('pProfil').dataset.edit='';persist();if(PLAN&&PLAN.k===kunci()){S.rc.stops=Object.fromEntries(saran().map(id=>[id,20]));S.rc.sk=PLAN.k;persist()}render();scrollTo(0,0)};

// ---- pemilih tempat di peta
let MAP=null,ptCb=null;
const leaflet=()=>new Promise((ok,no)=>{if(window.L)return ok();const c=document.createElement('link');c.rel='stylesheet';c.href='leaflet/leaflet.css';document.head.append(c);const s=document.createElement('script');s.src='leaflet/leaflet.js';s.onload=ok;s.onerror=no;document.head.append(s)});
const namaTempat=async ll=>{const kos={n:'Titik '+ll.map(v=>v.toFixed(3).replace('.',',')).join(' ; '),s:'tujuan'};if(!navigator.onLine)return kos;
try{const c=new AbortController(),tm=setTimeout(()=>c.abort(),5000),r=await fetch(`${GEOKODE}reverse?format=jsonv2&zoom=16&accept-language=id&lat=${ll[0].toFixed(5)}&lon=${ll[1].toFixed(5)}`,{signal:c.signal});clearTimeout(tm);
const a=(await r.json()).address||{},kota=a.city||a.town||a.municipality||a.county||a.regency||a.state||'',dekat=a.village||a.suburb||a.neighbourhood||a.city_district||a.road||'';
const n=[dekat,kota].filter(Boolean).filter((x,i,l)=>l.indexOf(x)===i).join(', ');return n?{n,s:(kota||dekat).replace(/^(Kota|Kabupaten) /,'')}:kos}catch{return kos}};
const bukaPeta=async(awal,cb)=>{ptCb=cb;$('peta').hidden=false;document.querySelector('.wrap').inert=true;$('ptS').textContent='Geser peta sampai bulatan berada di tempat yang dituju.';
try{await leaflet()}catch{$('ptS').textContent='Peta belum bisa dimuat. Periksa sambungan internet.';return}
if(!MAP){MAP=L.map('map',{zoomControl:true}).setView(awal||[-7.1,110.1],awal?13:7);L.tileLayer(UBIN,{maxZoom:18,attribution:'© kontributor OpenStreetMap'}).addTo(MAP)}else if(awal)MAP.setView(awal,13);
setTimeout(()=>MAP.invalidateSize(),60)};
const tutupPeta=()=>{$('peta').hidden=true;document.querySelector('.wrap').inert=false;ptCb=null};
const setTempat=(w,o)=>{S.rc={...(S.rc||{}),[w]:o};persist();render()};

// ---- posisi
const startGPS=()=>{if(!navigator.geolocation){gerr='Browser ini tidak menyediakan GPS.';return}if(watch!=null)return;let prev=null,ref=null;gps0=Date.now();
watch=navigator.geolocation.watchPosition(p=>{const c=p.coords,t=p.timestamp||Date.now(),ll=[c.latitude,c.longitude];let v=c.speed,vk=true; // vk: kecepatan benar-benar terukur
// bila posisi tidak membawa kecepatan, hitung dari titik acuan yang berjarak lebih dari 0,5 detik; di antaranya pakai nilai terakhir
if(v==null||isNaN(v)){if(ref&&t-ref.t>500){v=hav(ref.ll,ll)*1e6/(t-ref.t);ref={ll,t}}else{vk=!!prev&&prev.vk;v=prev?prev.v:0;if(!ref)ref={ll,t}}}// lompatan posisi (misalnya setelah aplikasi sempat tertutup) bukan kecepatan sungguhan
if(v>55){v=prev?prev.v:0;vk=false}
G={ll,v,vk,acc:c.accuracy,t};prev=G;gerr='';const kmh=v*3.6;if(kmh>30)vavg=vavg?vavg*.98+kmh*.02:kmh;
if(kmh>7){if(!since)since=t;stillAt=0}else{if(!stillAt)stillAt=t;if(t-stillAt>48e4)since=0}tick()},
e=>{gerr=e.code===1?'Izin lokasi ditolak. Izinkan lokasi untuk aplikasi ini di pengaturan browser.':'Sinyal GPS belum didapat.';tick(true)},{enableHighAccuracy:true,maximumAge:2000,timeout:20000})};
const stopGPS=()=>{if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null}};
const tick=now=>{if(!open()||!siap()||!RT||D.length<2)return;const t=Date.now();if(!now&&t-lastTick<900)return;lastTick=t;
const L=D.length-1,tuj=S.rc.b.s||S.rc.b.n,clk=hm(t)+' WIB',sn=G&&snap(G.ll),far=sn&&sn.off>30,kmh=G?Math.round(G.v*3.6):0;let tgt=D[1],note='',off=false;
if(!G||far){$('sl').textContent=(far?'Posisi Anda sekitar '+kmTxt(sn.off)+' dari rute':gerr||'Mencari sinyal GPS…')+' • '+clk;$('sn').textContent=tgt.n;$('sk').textContent='±'+kmTxt(tgt.at);$('se').textContent='dari titik awal';note=tgt.d;PS={pk:0,v:80,on:false,i:1}}
// perhentian berikutnya baru berganti setelah mobil berhenti di perhentian itu (arrived) atau sudah lewat 250 m
else{const pk=sn.km,v=vavg?Math.min(95,Math.max(40,vavg*.95)):80;if(arrived&&(!D[arrived]||pk<D[arrived].at-1))arrived=0;if(kmh<8&&G.vk)D.forEach((s,j)=>{if(j>arrived&&j<L&&Math.abs(s.at-pk)<=.5&&hav(G.ll,s.ll)<.35)arrived=j});let i=1;while(i<L&&(i<=arrived||D[i].at-pk<-.25))i++;tgt=D[i];PS={pk,v,on:true,i};
const rem=Math.max(0,tgt.at-pk),near=D.find((s,j)=>j&&hav(G.ll,s.ll)<(j===L?.6:.35)),rests=D.slice(i,L).reduce((m,s)=>m+s.rest,0),end=t+((RT.total-pk)/v*60+rests)*6e4;
if(near===D[L]){$('sl').textContent='Perjalanan selesai • '+clk;$('sn').textContent='Sudah di '+tuj;$('sk').textContent='';$('se').textContent='Selamat beristirahat.'}
else{$('sl').textContent=(near&&kmh<8?'Istirahat. Berikutnya':'Menuju')+' • '+clk+' • '+kmh+' km/j';$('sn').textContent=tgt.n;$('sk').textContent=kmTxt(rem);
$('se').textContent='tiba '+hm(t+rem/v*36e5)+(i<L?' • '+tuj+' '+hm(end):'');
off=PLAN.exact&&sn.off>1.5;note=off?'Di luar garis rute, sekitar '+kmTxt(sn.off):tgt.d}}
$('sd').textContent=note;$('sd').classList.toggle('w',off);
const fr=PS.on?Math.min(1,PS.pk/RT.total)*100:0;$('sf').style.width=fr+'%';$('sp').hidden=!PS.on;$('sp').style.left=fr+'%';
$('strip').setAttribute('aria-label',PS.on?`Sudah ${Math.round(PS.pk)} dari ${Math.round(RT.total)} km`:'Posisi di rute belum diketahui');
$('nav').href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(tgt.q)+'&travelmode=driving&dir_action=navigate';
const h=since?(t-since)/6e4:0;$('rest').hidden=h<150;if(h>=150)$('rest').textContent='Sudah menyetir lebih dari 2,5 jam. Masuk rest area terdekat.';
if(S.auto&&S.api&&!busy&&navigator.onLine&&t-S.last>6e5)loadNews();paint()};

// ---- cuaca, lalu lintas, rest area, gerbang, dan berita di depan
// jam tiba di titik d km di depan, termasuk singgah terjadwal di perhentian sebelum titik itu
const eta=(d,t)=>t+(d/PS.v*60+D.slice(1,-1).reduce((m,s)=>m+(s.at>PS.pk+.25&&s.at<PS.pk+d-.05?s.rest:0),0))*6e4;
const box=(cls,a,b,c)=>{const e=el('div','',cls);e.append(el('small',a),el('b',b),el('span',c));return e};
const WMO=c=>c===0?'Cerah':c<=2?'Cerah berawan':c===3?'Berawan':c<=48?'Berkabut':c<=57?'Gerimis':c<=61?'Hujan ringan':c===63?'Hujan sedang':c<=67?'Hujan lebat':c<=77?'Salju':c===80?'Hujan ringan':c===81?'Hujan sedang':c===82?'Hujan lebat':c<=86?'Salju':'Hujan petir';
const rk=()=>PLAN.k+PLAN.exact;
const stale=(o,ms,km)=>!o||o.k!==rk()||Date.now()-o.t>ms||Math.abs(PS.pk-o.pk)>km;
const loadWx=async force=>{const t=Date.now();if(wxBusy||!RT||!navigator.onLine||t-wxTry<(force?5e3:wxErr?12e4:0)||(!force&&!stale(WX,18e5,10)))return;
const pk=PS.pk,ds=CUACA_KM.filter((d,i)=>!i||pk+d<=RT.total),pts=ds.map(d=>at(pk+d));wxBusy=true;wxTry=t;paintWx();
// posisi dibulatkan ke ±1 km: cukup untuk cuaca, dan posisi persis tidak perlu dikirim
try{const r=await fetch(`${CUACA}?latitude=${pts.map(p=>p[0].toFixed(2))}&longitude=${pts.map(p=>p[1].toFixed(2))}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&forecast_hours=8&timeformat=unixtime&timezone=Asia%2FJakarta`);if(!r.ok)throw 0;
let j=await r.json();if(!Array.isArray(j))j=[j];const h=j.map(x=>x.hourly);if(h.length!==ds.length||h.some(x=>!x||!Array.isArray(x.time)||!x.time.length))throw 0;WX={t,pk,k:rk(),ds,h};wxErr=''}catch{wxErr='Cuaca belum bisa dimuat.'}wxBusy=false;paintWx()};
// kartu biasa berhuruf warna teks; kuning untuk yang perlu diwaspadai, merah untuk yang berat
const paintWx=()=>{const t=Date.now();$('wxs').textContent=wxBusy?'Memuat cuaca…':[WX?'Diperbarui '+hm(WX.t)+' WIB.':'',wxErr,navigator.onLine?'':'Sedang offline.'].filter(Boolean).join(' ');
$('wx').replaceChildren(...(WX&&WX.k===rk()?WX.ds:[]).map((d,i)=>{const h=WX.h[i],left=WX.pk+d-PS.pk;if(left<-3)return null;const e=eta(Math.max(0,left),t);let j=0;while(j<h.time.length-1&&h.time[j+1]*1e3<=e)j++;
const c=h.weather_code?.[j],mm=h.precipitation?.[j]??0,pr=h.precipitation_probability?.[j],tp=h.temperature_2m?.[j];
return box(c>=95||c===65||c===82||mm>=5?'w2':c>=51||mm>=.5?'w1':'w0',left<3?'Di posisi sekarang':kmTxt(left)+' lagi • '+hm(e),(tp!=null?Math.round(tp)+'° ':'')+(c!=null?WMO(c):''),pr!=null?'Hujan '+pr+'%'+(mm>=.1?' • '+mm.toFixed(1).replace('.',',')+' mm':''):'')}).filter(Boolean))};
const loadTf=async force=>{const t=Date.now();if(tfBusy||!S.tt||!RT||!PLAN.exact||!navigator.onLine||t-tfTry<(force?5e3:tfErr?12e4:0)||(!force&&!stale(TF,3e5,5)))return;
const pk=PS.pk,ds=LALIN_KM.filter(d=>pk+d<=RT.total);tfBusy=true;tfTry=t;paintTf();
const r=await Promise.all(ds.map(async d=>{const p=at(pk+d);try{const x=await fetch(`${LALIN}?point=${p[0].toFixed(5)},${p[1].toFixed(5)}&unit=kmph&key=${encodeURIComponent(S.tt)}`);if(x.status===403)return{bad:1};if(!x.ok)return null;
const q=(await x.json()).flowSegmentData;return q&&typeof q.currentSpeed==='number'?{c:q.currentSpeed,f:+q.freeFlowSpeed||0,x:q.roadClosure===true}:null}catch{return null}}));
tfErr=r.some(x=>x&&x.bad)?'Kunci TomTom ditolak. Periksa di Pengaturan.':ds.length&&r.every(x=>!x)?'Lalu lintas belum bisa dimuat.':'';if(!tfErr)TF={t,pk,k:rk(),ds,r};tfBusy=false;paintTf()};
const paintTf=()=>{$('tfs').hidden=!S.tt;if(!S.tt)return;$('tfm').textContent=tfBusy?'Memuat lalu lintas…':[!PLAN.exact?'Menunggu garis rute sesuai jalan.':TF?'Diperbarui '+hm(TF.t)+' WIB.':'',tfErr,navigator.onLine?'':'Sedang offline.'].filter(Boolean).join(' ');
$('tf').replaceChildren(...(TF&&TF.k===rk()?TF.ds:[]).map((d,i)=>{const x=TF.r[i],left=TF.pk+d-PS.pk;if(!x||x.bad||left<0)return null;const q=x.f?x.c/x.f:1;
return box(x.x||q<.5?'w2':q<.8?'w1':'w0',kmTxt(left)+' lagi',x.x?'Ditutup':x.c+' km/j',x.x?'Jalan ditutup di titik ini':(q<.5?'Macet':q<.8?'Padat':'Lancar')+(x.f?', biasanya '+x.f+' km/j':''))}).filter(Boolean))};
// berita dicocokkan lewat nama ruas: yang umum ("Trans Jawa") selalu ikut, yang khusus hanya bila ruasnya ada di depan
const umum=n=>/trans jawa|seluruh|rute/i.test(n.ruas);
const cocokRuas=(n,s)=>{const w=String(n.ruas).toLowerCase().split(/[^a-z]+/).filter(x=>x.length>3),t=s.n.toLowerCase();return w.length>0&&w.every(x=>t.includes(x))};
const beritaDi=(lo,hi)=>{const src=S.news||[],segs=PLAN&&PLAN.tol?PLAN.tol.seg.filter(s=>s.a1>=lo&&s.a0<=hi):[];return[...src.filter(n=>!umum(n)&&segs.some(s=>cocokRuas(n,s))),...src.filter(umum)]};
const ahead=()=>beritaDi(PS.pk,PS.pk+BERITA_KM).slice(0,5);
const baris=(a,b,c)=>{const li=el('li','');li.append(el('b',a),el('span',b));if(c)li.append(el('small',c));return li};
const paint=()=>{const t=Date.now(),M=S.mobil,pk=PS.pk;$('sbh').textContent='Berita '+BERITA_KM+' km ke depan';paintWx();paintTf();
const ra=PLAN.ra.filter(x=>x.at>pk+.2).slice(0,3);
{const tid=D[PS.i||1]&&D[PS.i||1].id,x=PLAN.ra.find(y=>y.at>pk+.2&&y.id!==tid),dulu=x&&tid&&PLAN.ra.some(y=>y.id===tid&&y.at<x.at);$('sr1').textContent=x?(dulu?'Rest area sesudahnya ':'Rest area terdekat ')+kmTxt(x.at-pk)+': '+x.n.replace(/ \(.*\)$/,'')+tags(x,M).filter(q=>/^SP[BK]/.test(q[0])).map(q=>' • '+q[0].trim().replace(/ \(.*\)$/,'')).join(''):''}$('sra').replaceChildren(...(ra.length?ra.map(x=>baris(x.n+(S.rc.stops[x.id]!=null?' (pilihan Anda)':''),kmTxt(x.at-pk)+' • tiba '+hm(eta(x.at-pk,t)),tags(x,M).map(q=>q[0].trim()).join(' • '))):[el('li','Tidak ada rest area lagi di rute ini.')]));
const gt=PLAN.tol?PLAN.tol.gt.filter(x=>x.at>pk+.2).slice(0,3):[];$('sgt').replaceChildren(...(gt.length?gt.map(x=>baris(x.n,kmTxt(x.at-pk),(Math.abs(x.at-PLAN.tol.keluar.at)<.5?'Gerbang keluar Anda • ':x.jenis==='simpang'?'Simpang susun • ':x.jenis==='barrier'?'Gerbang utama, tidak ada jalan keluar • ':'')+x.ruas)):[el('li',PLAN.tol?'Tidak ada gerbang tol lagi di depan.':'Rute ini tidak lewat tol.')]));
const l=ahead();$('sb').replaceChildren(...(l.length?l.map(n=>{const li=el('li','');li.append(el('small',meta(n)),el('b',n.judul));return li}):[el('li',S.api?'Tidak ada berita untuk '+BERITA_KM+' km ke depan.':'Berita langsung belum diatur di Pengaturan.')]));
const st=D.slice(PS.i||1).filter(s=>s!==D[D.length-1]||s.at>pk+.25);$('sst').replaceChildren(...(st.length?st.map(s=>baris(s.n,kmTxt(Math.max(0,s.at-pk))+' • tiba '+hm(eta(Math.max(0,s.at-pk),t)),s.stop?s.d+', '+s.rest+' menit':'')):[el('li','Sudah di tujuan.')]));
if(G||gerr||Date.now()-gps0>12e3){loadWx();loadTf()}};

// ---- gulir otomatis: pindah per halaman supaya semua info terbaca tanpa menyentuh HP
const gulir=()=>{const c=$('sc');if(!open()||!S.gulir||document.hidden||!$('sheet').hidden||Date.now()<sgHold)return;
const max=c.scrollHeight-c.clientHeight,top=c.scrollTop,view=c.clientHeight;if(max<8)return;let y=0;
if(top<max-4){const o=c.getBoundingClientRect().top-top,ys=[...c.querySelectorAll('section:not([hidden]),li,.src')].map(e=>e.getBoundingClientRect().top-o).filter(v=>v>top+8&&v<=top+view-24);
y=Math.min(max,ys.length?Math.max(...ys):top+view-24)}
c.scrollTo({top:y,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};

// ---- berita
const ago=w=>{const t=Date.parse(w);if(!t)return'';const m=Math.max(0,Math.round((Date.now()-t)/6e4));return m<60?m+' menit lalu':m<1440?Math.round(m/60)+' jam lalu':Math.round(m/1440)+' hari lalu'};
const list=()=>{const r=PLAN?beritaDi(0,PLAN.km):[];return r.length?r:S.news||[]};
const meta=n=>[n.ruas,n.sumber,ago(n.waktu)].filter(Boolean).join(' • ');
const nstat=m=>{$('nstat').textContent=S.api?m||(S.news&&S.when?'Diperbarui '+hm(S.when)+' WIB':'Berita belum dimuat'):'Berita langsung belum diatur; lihat Pengaturan di bawah, atau buka Google News.'};
const showNews=m=>{nstat(m);$('news').replaceChildren(...list().slice(0,12).map(n=>{const li=el('li','');li.append(el('small',meta(n)),el('h3',n.judul));if(n.isi)li.append(el('p',n.isi));if(n.url){const a=el('a','Buka berita');a.href=n.url;a.rel='noopener';li.append(a)}return li}));$('fresh').hidden=!S.api;$('read').hidden=!window.speechSynthesis||!list().length};
const setBusy=b=>{busy=b;$('fresh').disabled=b;$('fresh').textContent=b?'Memuat…':'Perbarui berita'};
const loadNews=async()=>{if(!S.api||busy)return;setBusy(true);S.last=Date.now();nstat('Memuat berita…');
try{const r=await fetch(S.api,{cache:'no-store'}),j=await r.json(),l=okList(j.items),old=new Set((S.news||[]).map(n=>n.url)),fresh=l.filter(n=>!old.has(n.url));
if(l.length){const first=!S.news;S.news=l;S.when=Date.now();showNews();tick(true);if(S.voice&&open()&&!first&&fresh.length&&!talking)say('Berita baru. '+fresh.slice(0,3).map(n=>n.ruas+'. '+n.judul).join('. '))}else showNews('Layanan tidak mengembalikan berita')}
catch{showNews('Gagal memuat berita. Periksa sinyal atau alamat layanan')}setBusy(false);persist()};
const label=()=>{$('read').textContent=talking?'Hentikan suara':'Bacakan';$('bsay').textContent=$('msay').textContent=talking?'Hentikan':'Bacakan'};
const hush=()=>{if(talking){window.speechSynthesis?.cancel();talking=false;label()}};
const say=x=>{const sp=window.speechSynthesis;if(!sp)return;if(talking)return hush();const u=new SpeechSynthesisUtterance(x);u.lang='id-ID';u.onend=u.onerror=()=>{talking=false;label()};talking=true;label();sp.speak(u)};
const spoken=n=>n.ruas+'. '+n.judul+'.';
// ringkasan untuk dibacakan: perhentian berikutnya, dua kartu cuaca pertama, rest area terdekat, lalu berita di depan
const brief=()=>[$('sl').textContent.split(' • ')[0],$('sn').textContent+',',$('sk').textContent+',',$('se').textContent+'.','Cuaca.',...[...$('wx').children].slice(0,2).map(e=>[...e.children].map(c=>c.textContent).filter(Boolean).join(', ')+'.'),
...[...$('sra').children].slice(0,1).map(e=>'Rest area terdekat, '+[...e.children].map(c=>c.textContent).join(', ')+'.'),'Berita di depan.',...ahead().slice(0,3).map(spoken)].join(' ').replace(/ • /g,', ');

// ---- layar perjalanan
const wake=()=>{const no=()=>{$('wk').textContent='Layar tidak bisa dijaga tetap menyala dari aplikasi ini. Atur waktu mati layar di HP.'};try{const p=navigator.wakeLock?.request('screen');if(!p)return no();p.then(w=>{wl=w;$('wk').textContent='Layar dijaga tetap menyala.'},no)}catch{no()}};
const route=()=>{if(open()&&!siap()){history.replaceState(null,'','#rencana')}const o=open();$('drive').hidden=!o;document.querySelector('.wrap').inert=o;document.body.style.overflow=o?'hidden':'';
if(o){S.jalan=Date.now();persist();$('ogulir').checked=S.gulir;$('otombol').checked=S.bar!==false;$('drive').classList.toggle('tb',S.bar===false);$('oauto').checked=S.auto;$('ovoice').checked=S.voice;startGPS();if(!wl||wl.released)wake()}
else{if(S.jalan){S.jalan=0;persist()}stopGPS();hush();try{wl?.release()}catch{}wl=null;$('sheet').hidden=true}tick(true)};

// ---- mulai
let o=null;try{o=JSON.parse(LS.get('rute-jawa'))}catch{}
if(o&&typeof o==='object')for(const k in DEF)if(o[k]!=null&&(typeof o[k]===typeof DEF[k]||(DEF[k]===null&&typeof o[k]==='object')))S[k]=o[k];
S.dep=Math.min(1410,Math.max(0,Math.round(S.dep/30)*30))||0;if(!/^[\w-]{16,80}$/.test(S.tt))S.tt='';S.news=okList(S.news);if(!S.news.length)S.news=null;if(typeof S.chk!=='object')S.chk={};if(!/^https:\/\//.test(S.api))S.api='';if(!['auto','gelap','terang'].includes(S.tema))S.tema='auto';
{const M=S.mobil;if(!M||typeof M.bb!=='string'||!(penuh(M)>20))S.mobil=null;const r=S.rc;if(r){for(const w of['a','b'])if(r[w]&&(!okLL(r[w].ll)||typeof r[w].n!=='string'))delete r[w];if(typeof r.stops!=='object'||!r.stops)r.stops={}}}
try{const p=JSON.parse(LS.get('kj-rencana'));if(p&&p.k&&Array.isArray(p.pts)&&p.pts.length>1&&Array.isArray(p.ra))PLAN=p}catch{}
for(let m=0;m<1440;m+=30)$('dep').add(new Option(f(m),m));
$('list').innerHTML=items.map(([i,t])=>`<label class="k" for="c-${i}"><input type="checkbox" id="c-${i}"><span>${t}</span></label>`).join('');
for(const[i]of items){const e=$('c-'+i);e.checked=!!S.chk[i];e.addEventListener('change',()=>{S.chk[i]=e.checked;persist()})}
tema();for(const r of document.querySelectorAll('[name=tema]'))r.addEventListener('change',()=>{S.tema=r.value;persist();tema()});
$('mtema').addEventListener('click',()=>{S.tema=({auto:'gelap',gelap:'terang',terang:'auto'})[S.tema];persist();tema()});
matchMedia('(prefers-color-scheme:light)').addEventListener('change',tema);
// profil
$('mobilB').addEventListener('click',bukaProfil);$('pf').addEventListener('submit',simpanProfil);$('pfX').addEventListener('click',()=>{$('pProfil').dataset.edit='';render()});
$('fM').addEventListener('change',pfModel);$('fO').addEventListener('change',pfVarian);$('fV').addEventListener('change',()=>pfIsi(pfVar()));$('fB').addEventListener('change',()=>{pfTampil();pfHarga()});$('fP').addEventListener('change',pfHarga);
// tempat
$('aGps').addEventListener('click',()=>{if(!navigator.geolocation)return status('Browser ini tidak menyediakan GPS. Pilih lewat peta.');status('Mencari posisi Anda…');
navigator.geolocation.getCurrentPosition(async p=>{const ll=[+p.coords.latitude.toFixed(5),+p.coords.longitude.toFixed(5)];setTempat('a',{n:'Lokasi saat ini',s:'lokasi awal',ll});status('');const t=await namaTempat(ll);if(S.rc.a&&S.rc.a.ll===ll)setTempat('a',{...t,n:t.n.startsWith('Titik')?'Lokasi saat ini':t.n+' (lokasi saat ini)',ll})},
e=>status(e.code===1?'Izin lokasi ditolak. Izinkan lokasi untuk aplikasi ini, atau pilih lewat peta.':'Posisi belum didapat. Coba lagi, atau pilih lewat peta.'),{enableHighAccuracy:true,timeout:15000,maximumAge:60000})});
$('aPeta').addEventListener('click',()=>bukaPeta(S.rc&&S.rc.a&&S.rc.a.ll,o=>setTempat('a',o)));$('bPeta').addEventListener('click',()=>bukaPeta(S.rc&&S.rc.b&&S.rc.b.ll,o=>setTempat('b',o)));
$('ptX').addEventListener('click',tutupPeta);
$('ptOk').addEventListener('click',async()=>{if(!MAP)return;const c=MAP.getCenter(),ll=[+c.lat.toFixed(5),+c.lng.toFixed(5)],cb=ptCb;$('ptOk').disabled=true;$('ptS').textContent='Mencari nama tempat…';const t=await namaTempat(ll);$('ptOk').disabled=false;tutupPeta();if(cb)cb({...t,ll})});
$('ptF').addEventListener('submit',async e=>{e.preventDefault();const q=$('ptQ').value.trim();if(!q||!MAP)return;$('ptS').textContent='Mencari…';
try{const r=await fetch(`${GEOKODE}search?format=jsonv2&limit=1&countrycodes=id&accept-language=id&q=${encodeURIComponent(q)}`),j=await r.json();if(!j.length){$('ptS').textContent='Tempat tidak ditemukan. Coba nama lain, atau geser peta.';return}
MAP.setView([+j[0].lat,+j[0].lon],14);$('ptS').textContent=j[0].display_name.split(',').slice(0,3).join(',')+'. Geser peta kalau perlu, lalu tekan "Pakai titik ini".'}catch{$('ptS').textContent='Pencarian belum bisa dipakai. Geser peta ke tempat tujuan.'}});
$('swap').addEventListener('click',()=>{if(!S.rc)return;[S.rc.a,S.rc.b]=[S.rc.b,S.rc.a];persist();render()});
$('dep').addEventListener('change',()=>{S.dep=+$('dep').value;persist();render()});
$('cari').addEventListener('click',rencanakan);$('go').addEventListener('click',()=>{location.hash='mengemudi'});
// rest area
$('ra').addEventListener('change',e=>{const id=e.target.dataset.id;if(!id)return;if(e.target.type==='checkbox'){if(e.target.checked)S.rc.stops[id]=20;else delete S.rc.stops[id]}else S.rc.stops[id]=+e.target.value;persist();render()});
$('raS').addEventListener('click',()=>{S.rc.stops=Object.fromEntries(saran().map(id=>[id,20]));persist();render()});$('raA').addEventListener('click',()=>{raSemua=!raSemua;render()});
// pengaturan
$('tt').value=S.tt;$('ttf').addEventListener('submit',e=>{e.preventDefault();const v=$('tt').value.trim();if(v&&!/^[\w-]{16,80}$/.test(v)){$('ttm').textContent='Kunci tidak dikenali. Salin ulang dari halaman TomTom, tanpa spasi.';return}S.tt=v;TF=null;tfErr='';tfTry=0;persist();$('ttm').textContent=v?'Tersimpan di perangkat ini. Lalu lintas tampil saat perjalanan.':'Dihapus. Bagian lalu lintas disembunyikan.'});
$('api').value=S.api;$('apif').addEventListener('submit',e=>{e.preventDefault();const v=$('api').value.trim();if(v&&!/^https:\/\/\S+$/.test(v)){$('apim').textContent='Alamat harus diawali https://';return}S.api=v;S.news=v?S.news:null;persist();$('apim').textContent=v?'Tersimpan. Memuat berita…':'Dihapus.';showNews();if(v)loadNews().then(()=>{$('apim').textContent=S.news?'Tersimpan dan berita berhasil dimuat.':'Tersimpan, tetapi berita belum bisa dimuat.'})});
$('fresh').addEventListener('click',loadNews);
if(window.speechSynthesis){$('bsay').hidden=$('msay').hidden=false;label()}
$('read').addEventListener('click',()=>say('Berita rute. '+list().slice(0,4).map(n=>spoken(n)+' '+n.isi).join(' ')));
$('bsay').addEventListener('click',()=>say(brief()));
const barSembunyi=()=>getComputedStyle($('menu').parentElement).display==='none',bukaMenu=()=>{$('mnav').href=$('nav').href;$('fm').textContent=[G?'Akurasi GPS sekitar '+Math.round(G.acc)+' m.':gerr||'Menunggu sinyal GPS.',PLAN&&PLAN.exact?'Garis rute sesuai jalan.':'Garis rute masih perkiraan.',navigator.onLine?'':'Sedang offline.'].filter(Boolean).join(' ');$('sheet').hidden=false;$('mclose').focus()};
$('menu').addEventListener('click',bukaMenu);$('sh').addEventListener('click',()=>{if(barSembunyi())bukaMenu()});
$('msay').addEventListener('click',()=>{$('sheet').hidden=true;say(brief())});$('mnav').addEventListener('click',()=>{$('sheet').hidden=true});
$('otombol').addEventListener('change',e=>{S.bar=e.target.checked;persist();$('drive').classList.toggle('tb',!S.bar)});
$('mclose').addEventListener('click',()=>{$('sheet').hidden=true;(barSembunyi()?$('menu2'):$('menu')).focus()});
$('exit').addEventListener('click',()=>{S.jalan=0;persist();location.hash='rencana'});
$('mfresh').addEventListener('click',()=>{loadWx(true);loadTf(true);if(S.api)loadNews();$('fm').textContent='Memperbarui cuaca'+(S.tt?', lalu lintas':'')+(S.api?', dan berita':'')+'…'});
for(const[i,k]of[['oauto','auto'],['ogulir','gulir'],['ovoice','voice']])$(i).addEventListener('change',()=>{S[k]=$(i).checked;persist()});
for(const e of['pointerdown','wheel','keydown'])$('sc').addEventListener(e,()=>{sgHold=Date.now()+3e4},{passive:true});
addEventListener('hashchange',route);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&open()){tick(true);if(!wl||wl.released)wake()}});
setInterval(()=>tick(true),10000);setInterval(gulir,GULIR_MS);
// simpanan garis rute versi lama tidak dipakai lagi
try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(/^rute2?-[a-z]{3}-[a-z]{3}$/.test(k))localStorage.removeItem(k)}}catch{}
// aplikasi tertutup saat perjalanan berlangsung: langsung lanjutkan
if(!open()&&siap()&&S.jalan&&Date.now()-S.jalan<LANJUT_JAM*36e5)history.replaceState(null,'','#mengemudi');
if(!S.mobil)bukaProfil();else render();route();
if(siap())muatTol().catch(()=>{});
if(S.api&&navigator.onLine&&Date.now()-S.last>6e5)loadNews();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
