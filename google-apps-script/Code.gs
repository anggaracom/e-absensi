/** BACKEND ABSENSI GURU AL YUSDAH
 * Langkah: Project Settings > Script Properties > tambah SPREADSHEET_ID. Jalankan setup() sekali, lalu Deploy > Web App
 * (Execute as: Me, Access: Anyone). Akun awal: admin / admin123 (SEGERA GANTI).
 * Bukti absen ke WhatsApp admin: tambah Script Property FONNTE_TOKEN (dari fonnte.com) dan isi nomor di pengaturan > wa_admin. */
const TZ = 'Asia/Jakarta';
const P = PropertiesService.getScriptProperties();
const HEAD = {
  users: ['id','guru_id','username','password_hash','role','status'],
  guru: ['id','nip','nama','jenis_kelamin','alamat','no_hp','email','username','status','tanggal_lahir'],
  absensi: ['id','guru_id','tanggal','jam_masuk','latitude_masuk','longitude_masuk','status_masuk','jam_pulang','latitude_pulang','longitude_pulang','status_absensi','jarak_masuk','jarak_pulang','foto_masuk','foto_pulang'],
  pengaturan: ['id','nama_sekolah','latitude_sekolah','longitude_sekolah','radius_absensi','jam_masuk','jam_pulang','batas_terlambat','wa_admin'],
  jadwal: ['id','guru_id','hari','jam_masuk','jam_pulang'],
  hari_libur: ['id','tanggal','keterangan'],
  izin: ['id','guru_id','tanggal','jenis','keterangan'] // jenis: S (sakit) / I (izin)
};
const ss = () => SpreadsheetApp.openById(P.getProperty('SPREADSHEET_ID'));

function setup() {
  const s = ss();
  for (const n in HEAD) {
    const sh = s.getSheetByName(n) || s.insertSheet(n);
    sh.getRange(1, 1, 1, HEAD[n].length).setValues([HEAD[n]]);
    sh.getRange(2, 1, sh.getMaxRows() - 1, HEAD[n].length).setNumberFormat('@'); // simpan sebagai teks
  }
  if (!P.getProperty('FOLDER_FOTO')) P.setProperty('FOLDER_FOTO', DriveApp.createFolder('Foto Absensi Al Yusdah').getId()); // folder foto di Google Drive Anda
  if (!P.getProperty('SALT')) P.setProperty('SALT', Utilities.getUuid() + Utilities.getUuid());
  if (!rows('users').length) add('users', {id:1, username:'admin', password_hash:hash('admin123'), role:'admin', status:'aktif'});
  if (!rows('pengaturan').length) add('pengaturan', {id:1, nama_sekolah:'Sekolah Al Yusdah', latitude_sekolah:'3.5952', longitude_sekolah:'98.6722', radius_absensi:100, jam_masuk:'07:30', jam_pulang:'14:00', batas_terlambat:15, wa_admin:''});
}

// ---------- Helper sheet ----------
function rows(n) {
  const sp = ss(), sh = sp.getSheetByName(n), tz = sp.getSpreadsheetTimeZone();
  if (!sh) return []; // sheet baru (mis. izin) belum dibuat: jalankan setup() sekali
  const v = sh.getDataRange().getValues();
  const h = v.shift();
  // Google Sheets kadang mengubah teks '2026-11-28' / '07:30' menjadi tipe Date. Kembalikan ke format teks
  // agar perbandingan tanggal/jam tetap benar (kalau tidak, guru yang sudah absen bisa terbaca "belum absen").
  const norm = (k, x) => {
    if (!(x instanceof Date)) return String(x);
    if (k === 'tanggal') return Utilities.formatDate(x, tz, 'yyyy-MM-dd');
    if (k === 'jam_masuk' || k === 'jam_pulang') return Utilities.formatDate(x, tz, n === 'absensi' ? 'HH:mm:ss' : 'HH:mm');
    return String(x);
  };
  return v.map((r, i) => { const o = {_row: i + 2}; h.forEach((k, j) => o[k] = norm(k, r[j])); return o; }).filter(o => o.id !== '');
}
function add(n, o) {
  if (o.id === undefined) o.id = rows(n).reduce((m, r) => Math.max(m, +r.id), 0) + 1;
  ss().getSheetByName(n).appendRow(HEAD[n].map(h => o[h] === undefined ? '' : o[h]));
  return o;
}
function upd(n, row, o) {
  const sh = ss().getSheetByName(n);
  HEAD[n].forEach((h, j) => { if (o[h] !== undefined) sh.getRange(row, j + 1).setValue(o[h]); });
}
function hash(p) { // SHA-256 + salt rahasia (di Script Properties) + 1000 putaran
  let d = P.getProperty('SALT') + p;
  for (let i = 0; i < 1000; i++) d = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d));
  return d;
}
const fmt = f => Utilities.formatDate(new Date(), TZ, f); // WAKTU SERVER
const mins = t => { const a = t.split(':'); return +a[0] * 60 + +a[1]; };
function dist(a, b, c, d) { // Haversine (meter)
  const R = 6371000, r = x => x * Math.PI / 180, dl = r(c - a), dg = r(d - b);
  const k = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(k));
}
const settings = () => rows('pengaturan')[0];
const HARI = ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
const hariIni = () => HARI[+fmt('u') - 1];
function kirimWA(pesan) { // bukti absen ke WhatsApp admin (via Fonnte); gagal kirim tidak membatalkan absensi
  try {
    const t = P.getProperty('FONNTE_TOKEN'), no = String(settings().wa_admin || '').replace(/\D/g, '');
    if (!t || !no) return false;
    const r = UrlFetchApp.fetch('https://api.fonnte.com/send', {method: 'post', headers: {Authorization: t}, payload: {target: no, message: pesan, countryCode: '62'}, muteHttpExceptions: true});
    return JSON.parse(r.getContentText()).status === true;
  } catch (e) { console.error(e); return false; }
}

// ---------- API ----------
function doGet() { return out({ok: true, data: 'API aktif'}); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  try { return out({ok: true, data: route(JSON.parse(e.postData.contents))}); }
  catch (err) { return out({ok: false, msg: err.message}); }
}

function route(q) {
  if (q.action === 'login') return login(q);
  const raw = CacheService.getScriptCache().get('s_' + q.token);
  if (!q.token || !raw) throw new Error('Sesi berakhir');
  const u = JSON.parse(raw);
  const admin = () => { if (u.role !== 'admin') throw new Error('Akses ditolak'); };
  const guru = () => { if (u.role !== 'guru') throw new Error('Akses ditolak'); };
  switch (q.action) {
    case 'settings': { const s = Object.assign({}, settings()); if (u.role !== 'admin') delete s.wa_admin; return s; }
    case 'checkin': guru(); return absen(u, q, true);
    case 'checkout': guru(); return absen(u, q, false);
    case 'myHistory': guru(); return myHistory(u);
    case 'changePassword': return changePw(u, q);
    case 'dashboard': admin(); return dashboard();
    case 'history': admin(); return history(q);
    case 'listGuru': admin(); return rows('guru');
    case 'saveGuru': admin(); return saveGuru(q.data);
    case 'deleteGuru': admin(); return setGuruStatus(q.id, 'nonaktif');
    case 'listJadwal': admin(); return rows('jadwal');
    case 'saveJadwal': admin(); return saveJadwal(q);
    case 'saveSettings': admin(); return saveSettings(q.data);
    case 'listHoliday': admin(); return rows('hari_libur');
    case 'addHoliday': admin(); return addHoliday(q);
    case 'deleteHoliday': admin(); return delRow('hari_libur', q.id);
    case 'listIzin': admin(); return rows('izin');
    case 'saveIzin': admin(); return saveIzin(q);
    case 'rekapBulan': admin(); return rekapBulan(q);
  }
  throw new Error('Aksi tidak dikenal');
}

function login(q) {
  const c = CacheService.getScriptCache(), key = 'f_' + String(q.username).toLowerCase();
  if (+c.get(key) >= 5) throw new Error('Terlalu banyak percobaan. Coba lagi 10 menit.');
  const u = rows('users').find(r => r.username.toLowerCase() === String(q.username).toLowerCase() && r.status === 'aktif');
  if (!u || u.password_hash !== hash(String(q.password))) {
    c.put(key, String((+c.get(key) || 0) + 1), 600);
    throw new Error('Username atau password salah');
  }
  c.remove(key);
  const token = Utilities.getUuid() + Utilities.getUuid();
  const g = u.guru_id ? rows('guru').find(r => r.id === u.guru_id) : null;
  const sess = {uid: u.id, role: u.role, guru_id: u.guru_id, username: u.username};
  c.put('s_' + token, JSON.stringify(sess), 21600); // 6 jam
  return {token, role: u.role, nama: g ? g.nama : 'Administrator'};
}

function changePw(u, q) {
  if (String(q.baru || '').length < 8) throw new Error('Password baru minimal 8 karakter');
  const r = rows('users').find(x => x.id === String(u.uid));
  if (r.password_hash !== hash(String(q.lama))) throw new Error('Password lama salah');
  upd('users', r._row, {password_hash: hash(String(q.baru))});
  return 'OK';
}

function simpanFoto(b64, nama, tanggal, jenis) { // simpan selfie ke Google Drive, kembalikan link
  const id = P.getProperty('FOLDER_FOTO'); if (!id) throw new Error('Folder foto belum dibuat, jalankan setup()');
  const bytes = Utilities.base64Decode(b64);
  if (bytes.length < 1000 || bytes[0] !== -1 || bytes[1] !== -40) throw new Error('Foto tidak valid');
  const nm = tanggal + '_' + nama.replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '_') + '_' + jenis + '_' + fmt('HHmmss') + '.jpg';
  return DriveApp.getFolderById(id).createFile(Utilities.newBlob(bytes, 'image/jpeg', nm)).getUrl();
}

function myHistory(u) {
  const hari = hariIni(), semua = rows('jadwal').filter(r => r.guru_id === u.guru_id).sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari));
  return {today: fmt('yyyy-MM-dd'), hari, jadwal: semua.find(r => r.hari === hari) || null, semua,
    rows: rows('absensi').filter(r => r.guru_id === u.guru_id).reverse()};
}

function absen(u, q, masuk) {
  const lat = parseFloat(q.lat), lng = parseFloat(q.lng);
  if (!isFinite(lat) || !isFinite(lng)) throw new Error('Lokasi tidak valid');
  const s = settings(), today = fmt('yyyy-MM-dd'), now = fmt('HH:mm:ss'), hari = hariIni();
  if (rows('hari_libur').some(h => h.tanggal === today)) throw new Error('Hari ini hari libur sekolah');
  const iz = rows('izin').find(x => x.guru_id === u.guru_id && x.tanggal === today);
  if (iz) throw new Error('Hari ini Anda tercatat ' + (iz.jenis === 'S' ? 'Sakit' : 'Izin') + ' oleh admin, absen tidak diperlukan');
  const j = rows('jadwal').find(x => x.guru_id === u.guru_id && x.hari === hari);
  if (!j) throw new Error('Anda tidak ada jadwal hari ini (' + hari + ')');
  const d = dist(lat, lng, +s.latitude_sekolah, +s.longitude_sekolah), jarak = Math.round(d);
  if (d > +s.radius_absensi) throw new Error('Lokasi di luar radius sekolah (' + jarak + ' m)');
  const b64 = String(q.foto || '').replace(/^data:image\/\w+;base64,/, '');
  if (!b64) throw new Error('Foto selfie wajib diambil');
  if (b64.length > 700000) throw new Error('Ukuran foto terlalu besar');
  const g = rows('guru').find(x => x.id === u.guru_id), nama = g ? g.nama : u.username;
  const sudah = rows('absensi').find(x => x.guru_id === u.guru_id && x.tanggal === today); // tolak cepat sebelum proses berat
  if (masuk && sudah) throw new Error('Anda sudah absen masuk hari ini');
  if (!masuk && sudah && sudah.jam_pulang) throw new Error('Anda sudah absen pulang hari ini');
  const lock = LockService.getScriptLock(); lock.waitLock(10000); // cegah absensi ganda
  let res, st = '', foto = '';
  try {
    const r = rows('absensi').find(x => x.guru_id === u.guru_id && x.tanggal === today);
    if (masuk) {
      if (r) throw new Error('Anda sudah absen masuk hari ini');
      if (mins(now) > mins(j.jam_pulang)) throw new Error('Jadwal Anda hari ini sudah selesai (' + j.jam_masuk + '-' + j.jam_pulang + ')');
      st = mins(now) > mins(j.jam_masuk) + +s.batas_terlambat ? 'Terlambat' : 'Hadir';
      foto = simpanFoto(b64, nama, today, 'masuk');
      add('absensi', {foto_masuk: foto, guru_id: u.guru_id, tanggal: today, jam_masuk: now, latitude_masuk: lat, longitude_masuk: lng, status_masuk: st, status_absensi: st, jarak_masuk: jarak});
      res = {status: st, jam: now};
    } else {
      if (!r) throw new Error('Anda belum absen masuk');
      if (r.jam_pulang) throw new Error('Anda sudah absen pulang hari ini');
      foto = simpanFoto(b64, nama, today, 'pulang');
      upd('absensi', r._row, {foto_pulang: foto, jam_pulang: now, latitude_pulang: lat, longitude_pulang: lng, jarak_pulang: jarak});
      res = {jam: now};
    }
  } finally { lock.releaseLock(); }
  res.wa = kirimWA('*' + (masuk ? 'ABSEN MASUK' : 'ABSEN PULANG') + '*\nNama: ' + nama + '\nHari/Tanggal: ' + hari + ', ' + today +
    '\nJam: ' + now + (masuk ? ' (' + st + ')' : '') + '\nJadwal: ' + j.jam_masuk + '-' + j.jam_pulang +
    '\nJarak dari sekolah: ' + jarak + ' m\nLokasi: https://maps.google.com/?q=' + lat + ',' + lng + '\nFoto: ' + foto);
  return res;
}

function saveJadwal(q) {
  const gid = String(q.guru_id), re = /^\d{2}:\d{2}$/;
  if (!rows('guru').some(g => g.id === gid)) throw new Error('Guru tidak ada');
  const items = (q.items || []).filter(i => HARI.indexOf(i.hari) >= 0);
  items.forEach(i => { if (!re.test(i.jam_masuk) || !re.test(i.jam_pulang) || mins(i.jam_pulang) <= mins(i.jam_masuk)) throw new Error('Jam hari ' + i.hari + ' tidak valid'); });
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = ss().getSheetByName('jadwal');
    rows('jadwal').filter(r => r.guru_id === gid).sort((a, b) => b._row - a._row).forEach(r => sh.deleteRow(r._row));
    items.forEach(i => add('jadwal', {guru_id: gid, hari: i.hari, jam_masuk: i.jam_masuk, jam_pulang: i.jam_pulang}));
  } finally { lock.releaseLock(); }
  return 'OK';
}

function withNama(list) {
  const g = {}; rows('guru').forEach(x => g[x.id] = x.nama);
  return list.map(r => Object.assign({nama: g[r.guru_id] || '-'}, r));
}
function dashboard() {
  const today = fmt('yyyy-MM-dd'), now = mins(fmt('HH:mm')), hari = hariIni(), s = settings(), batas = +s.batas_terlambat || 0;
  const libur = rows('hari_libur').find(h => h.tanggal === today);
  const semuaGuru = rows('guru'), aktif = semuaGuru.filter(g => g.status === 'aktif');
  const jd = rows('jadwal').filter(j => j.hari === hari), t = rows('absensi').filter(r => r.tanggal === today);
  // Satu baris per guru. Sumber kebenaran: ADA TIDAKNYA catatan absen masuk hari ini (jam_masuk terisi).
  const buat = (g, j, a) => {
    const sudahMasuk = !!(a && a.jam_masuk);
    const sm = a ? String(a.status_masuk || a.status_absensi || '') : '';
    const lambat = sudahMasuk && (/terlambat/i.test(sm) || (j && mins(a.jam_masuk) > mins(j.jam_masuk) + batas));
    const menit = lambat && j ? Math.max(0, mins(a.jam_masuk) - mins(j.jam_masuk)) : 0;
    const lewat = !sudahMasuk && !!j && now > mins(j.jam_masuk) + batas; // belum absen & sudah lewat batas
    return {guru_id: g.id, nama: g.nama, jadwal_masuk: j ? j.jam_masuk : '', jadwal_pulang: j ? j.jam_pulang : '',
      status: sudahMasuk ? (lambat ? 'Terlambat' : 'Hadir') : 'Belum Absen', sudah_masuk: sudahMasuk, lewat, menit_terlambat: menit,
      jam_masuk: a ? a.jam_masuk : '', jam_pulang: a ? a.jam_pulang : '', jarak_masuk: a ? a.jarak_masuk : '',
      foto_masuk: a ? a.foto_masuk : '', foto_pulang: a ? a.foto_pulang : '',
      latitude_masuk: a ? a.latitude_masuk : '', longitude_masuk: a ? a.longitude_masuk : ''};
  };
  const daftar = [], dicatat = {};
  aktif.forEach(g => {
    const j = jd.find(x => x.guru_id === g.id), a = t.find(r => r.guru_id === g.id);
    if (!j && !a) return; // tidak terjadwal & tidak absen -> tidak ditampilkan
    dicatat[g.id] = 1; daftar.push(buat(g, j, a));
  });
  // Guru yang sudah absen hari ini tetap tampil sebagai "masuk" walau jadwalnya diubah/dihapus atau akunnya dinonaktifkan
  t.forEach(a => { if (dicatat[a.guru_id]) return; const g = semuaGuru.find(x => x.id === a.guru_id); if (g) {dicatat[g.id] = 1; daftar.push(buat(g, null, a));} });
  const rank = d => d.status === 'Belum Absen' ? (d.lewat ? 0 : 1) : d.status === 'Terlambat' ? 2 : 3;
  daftar.sort((x, y) => rank(x) - rank(y) || mins(x.jadwal_masuk || '23:59') - mins(y.jadwal_masuk || '23:59') || x.nama.localeCompare(y.nama));
  const n = st => daftar.filter(d => d.status === st).length;
  return {tanggal: today, hari, libur: libur ? libur.keterangan || 'Hari libur' : '', total: aktif.length, terjadwal: daftar.length,
    sudahMasuk: n('Hadir') + n('Terlambat'), hadir: n('Hadir'), terlambat: n('Terlambat'), belum: n('Belum Absen'), belumLewat: daftar.filter(d => d.lewat).length,
    daftar, hariIni: withNama(t)};
}
const TGL = /^\d{4}-\d{2}-\d{2}$/;
function delRow(n, id) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { const r = rows(n).find(x => x.id === String(id)); if (!r) throw new Error('Data tidak ada'); ss().getSheetByName(n).deleteRow(r._row); }
  finally { lock.releaseLock(); }
  return 'OK';
}
function addHoliday(q) { // tanggal merah / libur sekolah. Guru tidak bisa absen & tidak dihitung alpha di tanggal ini
  if (!TGL.test(q.tanggal)) throw new Error('Tanggal tidak valid');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ada = rows('hari_libur').find(h => h.tanggal === q.tanggal), ket = String(q.keterangan || '').trim().slice(0, 100);
    if (ada) { upd('hari_libur', ada._row, {keterangan: ket}); return 'OK'; }
    add('hari_libur', {tanggal: q.tanggal, keterangan: ket});
  } finally { lock.releaseLock(); }
  return 'OK';
}
function saveIzin(q) { // tandai guru Sakit (S) / Izin (I) pada tanggal tertentu; jenis kosong = hapus tanda
  const gid = String(q.guru_id), jenis = String(q.jenis || '');
  if (!TGL.test(q.tanggal)) throw new Error('Tanggal tidak valid');
  if (['', 'S', 'I'].indexOf(jenis) < 0) throw new Error('Jenis tidak valid');
  if (!ss().getSheetByName('izin')) throw new Error('Sheet izin belum ada. Jalankan fungsi setup() sekali di Apps Script.');
  if (!rows('guru').some(g => g.id === gid)) throw new Error('Guru tidak ada');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (jenis && rows('absensi').some(a => a.guru_id === gid && a.tanggal === q.tanggal)) throw new Error('Guru sudah absen masuk pada tanggal itu');
    const r = rows('izin').find(x => x.guru_id === gid && x.tanggal === q.tanggal);
    if (!jenis) { if (r) ss().getSheetByName('izin').deleteRow(r._row); }
    else if (r) upd('izin', r._row, {jenis, keterangan: String(q.keterangan || '').slice(0, 100)});
    else add('izin', {guru_id: gid, tanggal: q.tanggal, jenis, keterangan: String(q.keterangan || '').slice(0, 100)});
  } finally { lock.releaseLock(); }
  return 'OK';
}
function rekapBulan(q) { // semua data satu bulan dalam satu panggilan (cepat)
  if (!TGL.test(q.dari) || !TGL.test(q.sampai)) throw new Error('Periode tidak valid');
  const dalam = r => r.tanggal >= q.dari && r.tanggal <= q.sampai;
  return {today: fmt('yyyy-MM-dd'), guru: rows('guru').filter(g => g.status === 'aktif'), jadwal: rows('jadwal'),
    libur: rows('hari_libur').filter(dalam), absensi: rows('absensi').filter(dalam), izin: rows('izin').filter(dalam)};
}
function history(q) {
  let l = rows('absensi');
  if (q.dari) l = l.filter(r => r.tanggal >= q.dari);
  if (q.sampai) l = l.filter(r => r.tanggal <= q.sampai);
  if (q.guru_id) l = l.filter(r => r.guru_id === String(q.guru_id));
  return withNama(l).reverse();
}
// Password guru = tanggal lahir format ddmmyyyy (contoh lahir 5 Mei 1990 -> 05051990)
function pwLahir(t) {
  t = String(t || '').trim(); let m;
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return m[3] + m[2] + m[1]; // dari input type=date
  if ((m = t.match(/^(\d{2})[-\/]?(\d{2})[-\/]?(\d{4})$/))) return m[1] + m[2] + m[3];
  throw new Error('Tanggal lahir tidak valid');
}
function saveGuru(d) {
  const nama = String(d.nama || '').trim().replace(/\s+/g, ' ');
  if (!nama) throw new Error('Nama wajib diisi');
  const username = nama.toLowerCase(); // username = nama guru (tidak peka huruf besar/kecil)
  const f = {nip: String(d.nip || '').trim(), nama, jenis_kelamin: d.jenis_kelamin, alamat: d.alamat, no_hp: d.no_hp, email: d.email, username, tanggal_lahir: String(d.tanggal_lahir || '')};
  if (!d.tanggal_lahir) delete f.tanggal_lahir; // jangan hapus data lama saat edit
  if (d.id) {
    const g = rows('guru').find(r => r.id === String(d.id)); if (!g) throw new Error('Data tidak ada');
    if (rows('users').some(r => r.username === username && r.guru_id !== g.id)) throw new Error('Nama/username sudah dipakai');
    upd('guru', g._row, f);
    const u = rows('users').find(r => r.guru_id === g.id), uf = {username};
    if (d.tanggal_lahir) uf.password_hash = hash(pwLahir(d.tanggal_lahir)); // reset password jika tanggal lahir diisi
    if (u) upd('users', u._row, uf);
    return 'OK';
  }
  const pw = pwLahir(d.tanggal_lahir);
  if (rows('users').some(r => r.username === username)) throw new Error('Nama/username sudah dipakai');
  const g = add('guru', Object.assign(f, {status: 'aktif'}));
  add('users', {guru_id: g.id, username, password_hash: hash(pw), role: 'guru', status: 'aktif'});
  return 'OK';
}
function setGuruStatus(id, st) { // nonaktif (riwayat absensi tetap aman)
  const g = rows('guru').find(r => r.id === String(id)); if (!g) throw new Error('Data tidak ada');
  upd('guru', g._row, {status: st});
  const u = rows('users').find(r => r.guru_id === g.id); if (u) upd('users', u._row, {status: st});
  return 'OK';
}
function saveSettings(d) {
  const lat = +d.latitude_sekolah, lng = +d.longitude_sekolah;
  if (!isFinite(lat) || Math.abs(lat) > 90 || !isFinite(lng) || Math.abs(lng) > 180) throw new Error('Koordinat tidak valid');
  if (!(+d.radius_absensi > 0)) throw new Error('Radius harus lebih dari 0');
  const s = settings(), f = {};
  ['nama_sekolah','latitude_sekolah','longitude_sekolah','radius_absensi','jam_masuk','jam_pulang','batas_terlambat','wa_admin'].forEach(k => { if (d[k] !== undefined) f[k] = String(d[k]).trim(); });
  upd('pengaturan', s._row, f); return 'OK';
}
