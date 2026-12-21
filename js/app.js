/* AI Meeting Assistant — frontend statis (gas-pro-api + gas-scale-turbo2): POST text/plain, cache SWR, batch, prefetch. */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG || {}, $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var IC = { layout: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    disc: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2"/>', mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>', spark: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/>',
    gavel: '<path d="m14 13-8.4 8.4M16 16l6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>', check: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', act: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    arc: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>', chart: '<path d="M3 3v18h18M7 16v-5M12 16V7M17 16v-3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', plus: '<path d="M12 5v14M5 12h14"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>' };
  var ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>'; };
  var MENU = [['dashboard', 'Dashboard', 'layout'], ['rapat', 'Manajemen Rapat', 'folder'], ['rekaman', 'Rekaman', 'disc'], ['transkripsi', 'Transkripsi', 'file'], ['analisis', 'Analisis AI', 'spark'], ['notulen', 'Notulen', 'file'], ['keputusan', 'Keputusan Rapat', 'gavel'], ['tindak-lanjut', 'Tindak Lanjut', 'check'], ['kalender', 'Kalender', 'cal'], ['monitoring', 'Monitoring', 'act'], ['arsip', 'Arsip Rapat', 'arc'], ['laporan', 'Laporan', 'chart'], ['pengaturan', 'Pengaturan', 'gear']];
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var tgl = function (s) { var p = String(s || '').split('-'); return p.length < 3 ? '-' : (+p[2]) + ' ' + BLN[p[1] - 1].slice(0, 3) + ' ' + p[0]; };
  var STATUS = ['Draft', 'Terjadwal', 'Berlangsung', 'Selesai', 'Dibatalkan'], JENIS = ['Offline', 'Online', 'Hybrid'];
  var KLAS = { Selesai: 'ok', Draft: 'gr', Dibatalkan: 'dg', Berlangsung: 'wr' };
  var wait = function (ms) { return new Promise(function (o) { setTimeout(o, ms); }); };
  var tt; function toast(m, bad) { var t = $('#toast'); t.textContent = m; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2600); }

  /* ---- Klien API: POST text/plain (tanpa preflight), baca diulang otomatis, tulis tidak pernah diulang ---- */
  function ApiError(c, m, f) { this.code = c; this.message = m; this.fields = f; }
  var BACA = { 'auth.boot': 1, 'dash.data': 1, 'meetings.list': 1, 'opd.list': 1, 'recordings.list': 1, 'transcripts.list': 1, 'analysis.get': 1, 'decisions.list': 1, 'actions.list': 1, 'minutes.get': 1, 'users.list': 1, 'opd.all': 1, 'auth.config': 1 };
  var API = {
    token: localStorage.getItem('amt') || '',
    kirim: async function (req, coba) {
      coba = coba || 0; var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, /^(transcripts\.generate|analysis\.run)$/.test(req.action) ? 330000 : 45000), baca = BACA[req.action] || req.action === 'batch';
      try {
        var r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl.signal });
        var res = JSON.parse(await r.text());
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) { await wait(700 * (coba + 1)); return this.kirim(req, coba + 1); }
        return res;
      } catch (e) {
        if (baca && coba < 2) { await wait(600 * (coba + 1)); return this.kirim(req, coba + 1); }
        throw new ApiError('JARINGAN', 'Tidak dapat terhubung ke server. Periksa URL /exec di js/config.js dan akses "Siapa saja".');
      } finally { clearTimeout(t); }
    },
    panggil: async function (action, payload, o) {
      o = o || {}; var req = { action: action, token: this.token, payload: payload || {} }; if (o.sesudah) req.payload._sesudah = o.sesudah;
      var res = await this.kirim(req);
      if (!res.ok) { var er = res.error || {}; if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.keluar(); throw new ApiError(er.code, er.message, er.fields); }
      if (!BACA[action] && action !== 'batch' && !/^ai\./.test(action)) Data.tulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }
  };

  /* ---- Lapisan data: SWR 30 dtk + dedupe + epoch tulis + penggabung batch + prefetch ---- */
  var Data = {
    c: {}, fly: {}, ep: 0, q: null, SEGAR: 30000,
    k: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.k(a, p), e = this.c[k];
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > this.SEGAR) this.net(a, p, k, true); return Promise.resolve(e.d); }
      return this.net(a, p, k, false);
    },
    net: function (a, p, k, latar) {
      var self = this, ep = this.ep; if (this.fly[k]) return this.fly[k];
      var pr = this.antre(a, p || {}).then(function (d) {
        delete self.fly[k]; if (ep !== self.ep && latar) return d;
        var lama = self.c[k], h = JSON.stringify(d); self.c[k] = { d: d, t: Date.now(), h: h }; self.simpan();
        if (latar && lama && lama.h !== h) Router.segar(); return d;
      }, function (er) { delete self.fly[k]; if (latar) return null; throw er; });
      this.fly[k] = pr; return pr;
    },
    antre: function (a, p) { var self = this; return new Promise(function (ok, no) { if (!self.q) { self.q = []; setTimeout(function () { self.kirim(); }, 0); } self.q.push({ a: a, p: p, ok: ok, no: no }); }); },
    kirim: function () {
      var q = this.q; this.q = null;
      while (q && q.length) {
        var pk = q.splice(0, 10);
        if (pk.length === 1) { API.panggil(pk[0].a, pk[0].p).then(pk[0].ok, pk[0].no); continue; }
        (function (pk) {
          API.panggil('batch', { calls: pk.map(function (j) { return { action: j.a, payload: j.p }; }) }).then(function (h) {
            pk.forEach(function (j, i) { var r = h[i] || {}; if (r.ok) j.ok(r.data); else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.keluar(); j.no(new ApiError((r.error || {}).code, (r.error || {}).message)); } });
          }, function (er) { pk.forEach(function (j) { j.no(er); }); });
        })(pk);
      }
    },
    tulis: function (minta, hasil) {   // setelah tulis: cache lama wajib ambil baru; hasil _sesudah langsung mengisi cache (0 panggilan tambahan)
      var self = this; this.ep++; Object.keys(this.c).forEach(function (k) { self.c[k].basi = self.c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.k(q[0], q[1])] = { d: r.data, t: Date.now(), h: JSON.stringify(r.data) }; }); self.simpan();
    },
    prefetch: function (l) { var self = this; l.forEach(function (x) { var k = self.k(x[0], x[1]); if (!self.c[k] && !self.fly[k]) self.net(x[0], x[1] || {}, k, true); }); },
    reset: function () { this.c = {}; this.fly = {}; this.ep++; try { sessionStorage.removeItem('amc'); } catch (e) { } },
    simpan: function () {   // cache disimpan ke sessionStorage (hilang saat tab ditutup) agar F5 tanpa menunggu
      var self = this; clearTimeout(this._s);
      this._s = setTimeout(function () { try { var o = {}; Object.keys(self.c).forEach(function (k) { var e = self.c[k]; if (!e.tulis) o[k] = { d: e.d, t: e.t, h: e.h }; }); sessionStorage.setItem('amc', JSON.stringify({ u: API.token.slice(-12), c: o })); } catch (e) { } }, 400);
    },
    pulihkan: function () { try { var r = JSON.parse(sessionStorage.getItem('amc') || 'null'); if (r && r.u === API.token.slice(-12)) this.c = r.c; } catch (e) { } }
  };

  /* ---- Sesi ---- */
  var Sesi = { me: null, opd: [], keluar: function () { API.token = ''; localStorage.removeItem('amt'); Data.reset(); this.me = null; tampilLogin(); } };

  /* ---- Komponen ---- */
  var kosong = function (j, t) { return '<div class="card kos">' + ic('folder') + '<h3>' + esc(j) + '</h3><p class="mu">' + esc(t) + '</p></div>'; };
  var galatHtml = function (er) { return '<div class="card"><h3>Gagal memuat data</h3><p class="mu" style="margin-bottom:12px">' + esc(er && er.message) + '</p><button class="btn p" onclick="location.reload()">Muat ulang</button></div>'; };
  var badge = function (s) { return '<span class="bg ' + (KLAS[s] || '') + '">' + esc(s) + '</span>'; };
  var rowRapat = function (r) { return '<a class="rw" href="#/rapat"><div><b>' + esc(r.meeting_title) + '</b><span class="mono mu">' + esc(r.meeting_number) + '</span></div><span class="hd">' + tgl(r.meeting_date) + ' · ' + esc(r.start_time) + ' WIB</span><span class="hd mu">' + esc(r.meeting_type) + '</span>' + badge(r.status) + '</a>'; };
  function kalender(hari, tg) {
    var p = hari.split('-').map(Number), y = p[0], m = p[1], f = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(), st = {}, h = '';
    tg.forEach(function (x) { st[x] = 1; }); for (var i = 0; i < f; i++) h += '<i></i>';
    for (var d = 1; d <= n; d++) { var s = y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); h += '<b class="' + (s === hari ? 'hr ' : '') + (st[s] ? 'mk' : '') + '">' + d + '</b>'; }
    return '<div class="card"><div class="cal-h">' + BLN[m - 1] + ' ' + y + '</div><div class="cal-g"><span>M</span><span>S</span><span>S</span><span>R</span><span>K</span><span>J</span><span>S</span>' + h + '</div></div>';
  }

  /* ---- Halaman ---- */
  var HAL = {};
  HAL.dashboard = {
    muat: function () { return [['dash.data', {}]]; },
    render: async function (c) {
      var d = await Data.ambil('dash.data', {}); if (c.basi()) return null; var s = d.stat, me = Sesi.me;
      var st = [['Total Rapat', s.total], ['Rapat Bulan Ini', s.bulanIni], ['Keputusan', s.keputusan], ['Tindak Lanjut Terbuka', s.terbuka], ['Terlambat', s.terlambat]];
      return '<div class="cols"><div><section class="ban"><h2>Halo, ' + esc(me.nama) + '!</h2><p>Hari ini ada <b>' + d.hariIni + '</b> agenda rapat. Tindak lanjut terlambat: <b>' + s.terlambat + '</b>.</p><a class="btn y" href="#/rapat/baru">' + ic('plus') + ' Buat Rapat</a></section>' +
        '<div class="stats">' + st.map(function (x) { return '<div class="card stat"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>' +
        '<div class="sec"><h3>Rapat Terbaru</h3><a class="btn p" href="#/rapat">Lihat Semua</a></div>' + (d.terbaru.length ? d.terbaru.map(rowRapat).join('') : kosong('Belum ada rapat', 'Buat rapat pertama Anda.')) +
        '</div><aside class="rail">' + kalender(d.hari, d.tanggal) + '<div class="card"><h3>Agenda Terdekat</h3>' + (d.terdekat.length ? d.terdekat.map(function (r) { return '<a class="ag" href="#/rapat"><b>' + esc(r.meeting_title) + '</b><span class="mu">' + tgl(r.meeting_date) + ' · ' + esc(r.start_time) + ' WIB</span></a>'; }).join('') : '<p class="mu">Tidak ada agenda mendatang.</p>') + '</div>' +
        '<div class="card pf"><span class="av">' + esc(me.nama.charAt(0)) + '</span><div><b>' + esc(me.nama) + '</b><br><small>' + esc(me.role.replace('_', ' ')) + '</small></div></div></aside></div>';
    }
  };
  var daftar = function (l, q, s, j) {
    q = q.toLowerCase(); var r = l.filter(function (m) { return (!q || (m.meeting_title + ' ' + m.meeting_number).toLowerCase().indexOf(q) > -1) && (!s || m.status === s) && (!j || m.meeting_type === j); });
    return r.length ? r.map(rowRapat).join('') : kosong('Rapat tidak ditemukan', 'Ubah kata kunci atau filter, atau buat rapat baru.');
  };
  var opsi = function (a, ph) { return '<option value="">' + ph + '</option>' + a.map(function (x) { return '<option>' + x + '</option>'; }).join(''); };
  var fd = function (k, l, i, w) { return '<div class="fd' + (w ? ' w' : '') + '"><label for="f_' + k + '">' + l + '</label>' + i.replace('<', '<').replace(/^(<\w+)/, '$1 id="f_' + k + '" name="' + k + '"') + '<span class="er" data-e="' + k + '"></span></div>'; };
  function formBaru() {
    var o = Sesi.opd.map(function (x) { return '<option value="' + esc(x.opd_id) + '">' + esc(x.opd_name) + '</option>'; }).join('');
    return '<div class="sec"><h3>Buat Rapat Baru</h3><a class="btn" href="#/rapat">Kembali</a></div><form class="card" id="fRapat" novalidate><div class="fm">' +
      fd('meeting_title', 'Judul rapat *', '<input placeholder="mis. Rapat Koordinasi Program">', 1) + fd('meeting_date', 'Tanggal *', '<input type="date">') + fd('meeting_type', 'Jenis rapat *', '<select>' + opsi(JENIS, 'Pilih jenis').replace('<option value="">Pilih jenis</option>', '') + '</select>') +
      fd('start_time', 'Waktu mulai *', '<input type="time">') + fd('end_time', 'Waktu selesai', '<input type="time">') + fd('opd_id', 'OPD *', '<select>' + o + '</select>') + fd('location', 'Lokasi / media', '<input placeholder="Ruang rapat atau tautan">') +
      fd('objective', 'Tujuan rapat', '<textarea rows="3"></textarea>', 1) + '</div><div class="aks"><button type="button" class="btn" data-s="Draft">Simpan Draft</button><button type="button" class="btn p" data-s="Terjadwal">Jadwalkan Rapat</button></div></form>';
  }
  function bindForm() {
    var f = $('#fRapat'); f.addEventListener('submit', function (e) { e.preventDefault(); });
    f.querySelectorAll('[data-s]').forEach(function (b) {
      b.onclick = async function () {
        var d = {}; new FormData(f).forEach(function (v, k) { d[k] = v; }); d.status = b.dataset.s; f.querySelectorAll('.er').forEach(function (x) { x.textContent = ''; }); b.disabled = true;
        try { await API.panggil('meetings.create', d, { sesudah: [['meetings.list', {}], ['dash.data', {}]] }); toast('Rapat tersimpan.'); location.hash = '#/rapat'; }
        catch (er) { var fl = er.fields || {}; Object.keys(fl).forEach(function (k) { var e = $('[data-e="' + k + '"]'); if (e) e.textContent = fl[k]; }); toast(er.message, 1); }
        finally { b.disabled = false; }
      };
    });
  }
  HAL.rapat = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      if (c.sub === 'baru') return formBaru();
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null;
      this.d = l.slice().sort(function (a, b) { return (b.meeting_date + b.start_time) > (a.meeting_date + a.start_time) ? 1 : -1; });
      return '<div class="sec"><h3>Daftar Rapat</h3><a class="btn p" href="#/rapat/baru">' + ic('plus') + ' Buat Rapat</a></div><div class="fb"><input id="q" placeholder="Cari judul atau nomor rapat…" aria-label="Cari rapat"><select id="fs" aria-label="Status">' + opsi(STATUS, 'Semua status') + '</select><select id="fj" aria-label="Jenis">' + opsi(JENIS, 'Semua jenis') + '</select></div><div id="daftar">' + daftar(this.d, '', '', '') + '</div>';
    },
    setelah: function (c) {
      if (c.sub === 'baru') return bindForm(); var self = this;
      var f = function () { $('#daftar').innerHTML = daftar(self.d, $('#q').value, $('#fs').value, $('#fj').value); };
      ['q', 'fs', 'fj'].forEach(function (id) { $('#' + id).addEventListener('input', f); });
    }
  };
  /* ---- Modul Rekaman & Transkripsi ---- */
  var selRapat = function (l, id) { return '<div class="fb"><select id="pr" aria-label="Pilih rapat"><option value="">Pilih rapat…</option>' + l.filter(function (m) { return m.status !== 'Dibatalkan'; }).map(function (m) { return '<option value="' + esc(m.meeting_id) + '"' + (m.meeting_id === id ? ' selected' : '') + '>' + esc(m.meeting_title) + ' — ' + tgl(m.meeting_date) + '</option>'; }).join('') + '</select></div>'; };
  var bindPilih = function (h) { $('#pr').addEventListener('change', function () { location.hash = '#/' + h + (this.value ? '/' + this.value : ''); }); };
  var KS = { Menunggu: 'wr', Selesai: 'ok' };
  function b64(b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = no; r.readAsDataURL(b); }); }
  async function kirimBerkas(id, blob, nama) {
    if (blob.size > 20 * 1024 * 1024) return toast('Ukuran berkas maksimal 20 MB.', 1);
    var st = $('#rst'); if (st) st.textContent = 'Mengunggah…';
    try { await API.panggil('recordings.upload', { meeting_id: id, file_name: nama, mime: (blob.type || 'audio/webm').split(';')[0], data: await b64(blob) }, { sesudah: [['recordings.list', { meeting_id: id }]] }); toast('Rekaman tersimpan.'); Router.segar(); }
    catch (er) { toast(er.message, 1); } finally { st = $('#rst'); if (st) st.textContent = ''; }
  }
  async function buatTranskrip(b, mid) {
    b.disabled = true; b.textContent = 'Memproses… (bisa beberapa menit)';
    try { var r = await API.panggil('transcripts.generate', { recording_id: b.dataset.g }, { sesudah: [['recordings.list', { meeting_id: mid }], ['transcripts.list', { meeting_id: mid }]] }); toast(r.jumlah + ' segmen transkrip dibuat.'); location.hash = '#/transkripsi/' + mid; }
    catch (er) { toast(er.message, 1); b.disabled = false; b.textContent = 'Transkripsikan'; }
  }
  function bindRek(id) {
    var Rk = { mr: null, ch: [], t0: 0, acc: 0, iv: null }, tk = $('#rt');
    var tik = function () { var s = Math.floor(Rk.acc + (Rk.mr && Rk.mr.state === 'recording' ? (Date.now() - Rk.t0) / 1000 : 0)); tk.textContent = ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); };
    $('#rm').onclick = async function () {
      if (Rk.mr) { Rk.mr.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Perangkat ini belum mendukung perekaman. Gunakan unggah berkas.', 1);
      var s; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return toast('Izin mikrofon ditolak.', 1); }
      Rk.ch = []; Rk.acc = 0; Rk.t0 = Date.now(); Rk.mr = new MediaRecorder(s);
      Rk.mr.ondataavailable = function (e) { if (e.data.size) Rk.ch.push(e.data); };
      Rk.mr.onstop = function () { clearInterval(Rk.iv); s.getTracks().forEach(function (t) { t.stop(); }); var b = new Blob(Rk.ch, { type: Rk.mr.mimeType }); Rk.mr = null; $('#rm').textContent = 'Mulai Rekam'; $('#rj').disabled = true; kirimBerkas(id, b, 'rekaman-' + Date.now() + (b.type.indexOf('mp4') > -1 ? '.mp4' : '.webm')); };
      Rk.mr.start(1000); Rk.iv = setInterval(tik, 500); $('#rm').textContent = 'Hentikan & Simpan'; $('#rj').disabled = false;
    };
    $('#rj').onclick = function () { if (!Rk.mr) return; if (Rk.mr.state === 'recording') { Rk.mr.pause(); Rk.acc += (Date.now() - Rk.t0) / 1000; this.textContent = 'Lanjut'; } else { Rk.mr.resume(); Rk.t0 = Date.now(); this.textContent = 'Jeda'; } };
    $('#ru').addEventListener('change', function () { var f = this.files[0]; if (f) kirimBerkas(id, f, f.name); });
    document.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { buatTranskrip(b, id); }; });
  }
  HAL.rekaman = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null; var h = '<div class="sec"><h3>Rekaman Rapat</h3></div>' + selRapat(l, c.sub);
      if (!c.sub) return h + kosong('Pilih rapat', 'Pilih rapat untuk merekam langsung atau mengunggah berkas audio/video.');
      var rs = await Data.ambil('recordings.list', { meeting_id: c.sub }); if (c.basi()) return null;
      return h + '<div class="card" style="margin-bottom:16px"><div class="rc"><span class="tm" id="rt">00:00</span><button class="btn p" id="rm">Mulai Rekam</button><button class="btn" id="rj" disabled>Jeda</button><label class="btn">' + ic('plus') + ' Unggah berkas<input type="file" id="ru" accept="audio/*,video/*" hidden></label></div><p class="mu" style="margin-top:12px">Maksimal 20 MB per berkas (MP3, M4A, WAV, WebM, MP4). <span id="rst"></span></p></div>' +
        (rs.length ? rs.map(function (r) { return '<div class="rw"><div><b>' + esc(r.file_name) + '</b><span class="mono mu">' + Math.round(r.file_size / 1024) + ' KB' + (r.duration ? ' · ' + esc(r.duration) : '') + '</span></div><span class="hd"></span><span class="hd"></span><span>' + (r.processing_status === 'Menunggu' ? '<button class="btn p" data-g="' + esc(r.recording_id) + '">Transkripsikan</button>' : '<span class="bg ' + (KS[r.processing_status] || '') + '">' + esc(r.processing_status) + '</span>') + '</span></div>'; }).join('') : kosong('Belum ada rekaman', 'Rekam langsung atau unggah berkas audio.'));
    },
    setelah: function (c) { bindPilih('rekaman'); if (c.sub) bindRek(c.sub); }
  };
  var seg = function (r) { return '<div class="sg"><span class="mono mu">' + esc(r.start_timestamp) + '</span><textarea rows="2" data-t="' + esc(r.transcript_id) + '" aria-label="Teks transkrip">' + esc(r.transcript_text) + '</textarea><label><input type="checkbox" data-v="' + esc(r.transcript_id) + '"' + (r.is_verified === 'TRUE' ? ' checked' : '') + '> Terverifikasi</label></div>'; };
  HAL.transkripsi = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null; var h = '<div class="sec"><h3>Transkripsi Rapat</h3></div>' + selRapat(l, c.sub);
      if (!c.sub) return h + kosong('Pilih rapat', 'Pilih rapat untuk melihat dan mengoreksi transkrip.');
      var t = await Data.ambil('transcripts.list', { meeting_id: c.sub }); if (c.basi()) return null;
      if (!t.length) return h + kosong('Belum ada transkrip', 'Transkripsikan rekaman di menu Rekaman, atau tempel teks di bawah.') + '<div class="card" style="margin-top:16px"><div class="fd"><label for="ti">Tempel teks transkrip (satu paragraf per baris)</label><textarea id="ti" rows="6"></textarea></div><div class="aks"><button class="btn p" id="tb">Impor sebagai segmen</button></div></div>';
      return h + '<div class="card" style="margin-bottom:16px"><p class="mu">Hasil AI adalah draf. Periksa, koreksi, lalu centang “Terverifikasi”. Perubahan tersimpan otomatis.</p></div>' + t.map(seg).join('');
    },
    setelah: function (c) {
      bindPilih('transkripsi'); if (!c.sub) return;
      var tb = $('#tb'); if (tb) tb.onclick = async function () { tb.disabled = true; try { var r = await API.panggil('transcripts.import', { meeting_id: c.sub, text: $('#ti').value }, { sesudah: [['transcripts.list', { meeting_id: c.sub }]] }); toast(r.jumlah + ' segmen diimpor.'); Router.segar(); } catch (er) { toast(er.message, 1); tb.disabled = false; } };
      document.querySelectorAll('.sg').forEach(function (row) {
        var ta = row.querySelector('textarea'), cb = row.querySelector('input'), id = ta.dataset.t;
        var simpan = async function () { try { await API.panggil('transcripts.update', { transcript_id: id, text: ta.value, is_verified: cb.checked }, { sesudah: [['transcripts.list', { meeting_id: c.sub }]] }); toast('Tersimpan.'); } catch (er) { toast(er.message, 1); } };
        ta.addEventListener('change', simpan); cb.addEventListener('change', simpan);
      });
    }
  };

  /* ---- Modul Analisis AI & Pengaturan (Penyedia AI) ---- */
  var ul = function (a) { return a && a.length ? '<ul>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="mu">Tidak ada.</p>'; };
  var blok = function (j, a) { return '<div class="card"><h3>' + j + '</h3>' + ul(a) + '</div>'; };
  HAL.analisis = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null; var h = '<div class="sec"><h3>Analisis AI</h3></div>' + selRapat(l, c.sub);
      if (!c.sub) return h + kosong('Pilih rapat', 'Pilih rapat yang sudah memiliki transkrip.');
      var a = await Data.ambil('analysis.get', { meeting_id: c.sub }); if (c.basi()) return null;
      if (!a) return h + '<div class="card kos">' + ic('spark') + '<h3>Belum dianalisis</h3><p class="mu" style="margin-bottom:16px">AI membuat ringkasan, topik, keputusan, dan tindak lanjut sebagai DRAF. Isi transkrip dikirim ke penyedia AI yang aktif, jadi jangan dipakai untuk rapat tertutup atau rahasia.</p><button class="btn p" id="ar">Jalankan Analisis AI</button></div>';
      return h + '<div class="card" style="margin-bottom:16px"><span class="bg wr">Draf — wajib diverifikasi manusia</span> <span class="mu">' + esc(a.model) + ' · ' + a.keputusan + ' keputusan dan ' + a.tindak + ' tindak lanjut tercatat sebagai draf</span></div><div class="card" style="margin-bottom:16px"><h3>Ringkasan</h3><p>' + esc(a.ringkasan || '-') + '</p></div><div class="st2">' + blok('Topik Utama', a.topik) + blok('Poin Penting', a.poin) + blok('Masalah', a.masalah) + blok('Usulan', a.usulan) + blok('Kesimpulan', a.kesimpulan) + '</div>';
    },
    setelah: function (c) {
      bindPilih('analisis'); var b = $('#ar'); if (!b) return;
      b.onclick = async function () {
        b.disabled = true; b.textContent = 'Menganalisis… (bisa 1–2 menit)';
        try { await API.panggil('analysis.run', { meeting_id: c.sub }, { sesudah: [['analysis.get', { meeting_id: c.sub }]] }); toast('Analisis selesai.'); Router.segar(); }
        catch (er) { toast(er.message, 1); b.disabled = false; b.textContent = 'Jalankan Analisis AI'; }
      };
    }
  };
  /* ---- Pengaturan (pengguna, OPD, penyedia AI), login Google, menu per peran ---- */
  var ROLES = [['SUPER_ADMIN', 'Super Admin'], ['ADMIN_OPD', 'Admin OPD'], ['PIMPINAN', 'Pimpinan Rapat'], ['NOTULIS', 'Notulis'], ['PESERTA', 'Peserta'], ['AUDITOR', 'Auditor/Monitoring']];
  var MENU_HIDE = { PESERTA: ['rekaman', 'transkripsi', 'analisis', 'pengaturan'], AUDITOR: ['rekaman', 'transkripsi', 'analisis', 'pengaturan'], NOTULIS: ['pengaturan'], PIMPINAN: ['pengaturan'] };
  var peran = function (k) { var r = ROLES.filter(function (x) { return x[0] === k; })[0]; return r ? r[1] : k; };
  var pil = function (n, l, a, cur) { return '<div class="fd"><label>' + l + '</label><select name="' + n + '">' + a.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></div>'; };
  var tabPg = function (sub, sup) { return '<div class="rc" style="margin-bottom:16px">' + [['pengguna', 'Pengguna'], ['opd', 'OPD'], ['ai', 'Penyedia AI']].filter(function (t) { return sup || t[0] === 'pengguna'; }).map(function (t) { return '<a class="btn' + (t[0] === sub ? ' p' : '') + '" href="#/pengaturan/' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>'; };
  var stBg = function (s) { return '<span class="bg ' + (s === 'Nonaktif' ? 'gr' : 'ok') + '">' + esc(s || 'Aktif') + '</span>'; };
  var AKTIF = [['Aktif', 'Aktif'], ['Nonaktif', 'Nonaktif']];
  var formUser = function (r, sup) {
    var o = Sesi.opd.map(function (x) { return [x.opd_id, x.opd_name]; });
    return '<div class="fm">' + fi('full_name', 'Nama lengkap', r.full_name || '') + fi('email', 'Email Google', r.email || '', { t: 'email' }) + pil('role', 'Peran', sup ? ROLES : ROLES.slice(1), r.role || 'NOTULIS') + (sup ? pil('opd_id', 'OPD', o.length ? o : [['', '-']], r.opd_id) : '') + pil('status', 'Status', AKTIF, r.status || 'Aktif') + '</div>';
  };
  HAL.pengaturan = {
    muat: function (c) { var u = c && c.sub; return u === 'ai' ? [] : u === 'opd' ? [['opd.all', {}]] : [['users.list', {}]]; },
    render: async function (c) {
      var rl = Sesi.me.role, sup = rl === 'SUPER_ADMIN'; if (!sup && rl !== 'ADMIN_OPD') return kosong('Akses terbatas', 'Pengaturan hanya untuk Super Admin dan Admin OPD.');
      var sub = sup ? (c.sub || 'pengguna') : 'pengguna', h = '<div class="sec"><h3>Pengaturan</h3></div>' + tabPg(sub, sup);
      if (sub === 'ai') return h + '<div id="panelAi"></div>';
      if (sub === 'opd') {
        var os = await Data.ambil('opd.all', {}); if (c.basi()) return null; Sesi.opd = os.filter(function (x) { return x.status !== 'Nonaktif'; });
        return h + '<div class="card" id="fo" style="margin-bottom:16px"><h3>Tambah OPD</h3><div class="fm">' + fi('opd_code', 'Kode OPD *', '') + fi('opd_name', 'Nama OPD *', '') + fi('head_name', 'Pimpinan', '') + fi('email', 'Email', '') + '</div><div class="aks"><button class="btn p" id="oa">Tambah</button></div></div>' +
          os.map(function (r) { return '<details class="card kr" data-id="' + esc(r.opd_id) + '" style="margin-bottom:8px;padding:14px 16px"><summary class="rw2"><b>' + esc(r.opd_name) + '</b><span class="mono mu hd">' + esc(r.opd_code) + '</span><span class="hd"></span><span class="hd"></span>' + stBg(r.status) + '</summary><div class="fm" style="margin-top:14px">' + fi('opd_code', 'Kode OPD', r.opd_code) + fi('opd_name', 'Nama OPD', r.opd_name) + fi('head_name', 'Pimpinan', r.head_name) + fi('email', 'Email', r.email) + pil('status', 'Status', AKTIF, r.status) + '</div><div class="aks"><button class="btn p" data-so>Simpan</button></div></details>'; }).join('');
      }
      var us = await Data.ambil('users.list', {}); if (c.basi()) return null;
      return h + '<div class="card" id="fu" style="margin-bottom:16px"><h3>Tambah pengguna</h3>' + formUser({}, sup) + '<p class="mu" style="margin-top:8px">Pengguna masuk dengan akun Google yang emailnya terdaftar di sini.</p><div class="aks"><button class="btn p" id="ua">Tambah</button></div></div>' +
        (us.length ? us.map(function (r) { return '<details class="card kr" data-id="' + esc(r.user_id) + '" style="margin-bottom:8px;padding:14px 16px"><summary class="rw2"><b>' + esc(r.full_name) + '</b><span class="mu hd">' + esc(r.email) + '</span><span class="hd">' + esc(peran(r.role)) + '</span><span class="hd"></span>' + stBg(r.status) + '</summary><div style="margin-top:14px">' + formUser(r, sup) + '</div><div class="aks"><button class="btn p" data-su>Simpan</button></div></details>'; }).join('') : kosong('Belum ada pengguna', 'Tambahkan email Google pengguna di atas.'));
    },
    setelah: function (c) {
      var sub = (Sesi.me.role === 'SUPER_ADMIN' && c.sub) || 'pengguna';
      if (sub === 'ai') { var el = $('#panelAi'); if (el && window.AiSetup) window.AiSetup.pasang(el, { api: function (aksi, d) { return API.panggil(aksi, d || {}).catch(function (er) { return { success: false, message: er.message }; }); }, toast: function (m, j) { toast(m, j === 'bad'); } }); return; }
      var tambah = function (id, box, aksi, ps) { var b = $(id); if (b) b.onclick = function () { simpan(this, aksi, kumpul($(box)), null, ps); }; };
      var ubah = function (sel, aksi, key, ps) { document.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { var k = b.closest('.kr'), d = kumpul(k); d[key] = k.dataset.id; simpan(b, aksi, d, null, ps); }; }); };
      tambah('#ua', '#fu', 'users.save', 'Pengguna ditambahkan.'); ubah('[data-su]', 'users.save', 'user_id', 'Pengguna tersimpan.');
      tambah('#oa', '#fo', 'opd.save', 'OPD ditambahkan.'); ubah('[data-so]', 'opd.save', 'opd_id', 'OPD tersimpan.');
    }
  };
  async function selesaiMasuk(res) {
    API.token = res.data.token; localStorage.setItem('amt', API.token);
    var bt = res.sesudah && res.sesudah[0], data = bt && bt.ok ? bt.data : await Data.ambil('auth.boot', {}, { paksa: 1 });
    Sesi.me = data.me; Sesi.opd = data.opd; pasangApp(); Router.tampil();
  }
  async function pasangGoogle() {
    var box = $('#gbtn'); if (!box) return;
    try {
      var c = await API.panggil('auth.config', {}); if (!c || !c.google) return;
      await new Promise(function (ok, no) { if (window.google && window.google.accounts) return ok(); var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      window.google.accounts.id.initialize({ client_id: c.google, callback: async function (r) {
        try { await selesaiMasuk(await API.panggil('auth.google', { credential: r.credential }, { lengkap: true, sesudah: [['auth.boot', {}], ['dash.data', {}]] })); } catch (er) { var e = $('#le'); if (e) e.textContent = er.message; }
      } });
      window.google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', width: 320 });
    } catch (e) { }
  }

  /* ---- Notulen, Keputusan, Tindak Lanjut, Kalender, Monitoring, Arsip, Laporan ---- */
  var ED = ['SUPER_ADMIN', 'ADMIN_OPD', 'PIMPINAN', 'NOTULIS'], SJ = ['SUPER_ADMIN', 'ADMIN_OPD', 'PIMPINAN'], AKSI_ST = ['Draft', 'Belum Mulai', 'Berjalan', 'Selesai', 'Ditunda'], PRIO = ['Tinggi', 'Sedang', 'Rendah'];
  var boleh = function (r) { return r.indexOf(Sesi.me.role) > -1; };
  var KB = { Selesai: 'ok', Terlambat: 'dg', Berjalan: 'wr', Draft: 'gr', Terverifikasi: 'ok', Ditolak: 'dg', Disetujui: 'ok' };
  var bd = function (s) { return '<span class="bg ' + (KB[s] || '') + '">' + esc(s || '-') + '</span>'; };
  var o2 = function (a, cur) { return a.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + x + '</option>'; }).join(''); };
  var selSemua = function (l, id) { return selRapat(l, id).replace('Pilih rapat…', 'Semua rapat'); };
  var kumpul = function (el) { var d = {}; el.querySelectorAll('[name]').forEach(function (i) { d[i.name] = i.value; }); return d; };
  var prog = function (n) { return '<div class="pb"><i style="width:' + (+n || 0) + '%"></i></div>'; };
  var simpan = async function (btn, aksi, d, ulang, pesan) {
    btn.disabled = true;
    try { var u2 = ulang || (HAL[Router.id] && HAL[Router.id].muat ? HAL[Router.id].muat(Router.ctx) : null); await API.panggil(aksi, d, { sesudah: u2 && u2.length ? u2 : undefined }); toast(pesan || 'Tersimpan.'); Router.segar(); }
    catch (er) { toast(er.message, 1); } finally { btn.disabled = false; }
  };
  var fi = function (n, l, v, o) {
    o = o || {}; var ro = o.ro ? ' readonly' : '';
    return '<div class="fd' + (o.w ? ' w' : '') + '"><label>' + l + '</label>' + (o.t === 'ta' ? '<textarea name="' + n + '" rows="' + (o.r || 2) + '"' + ro + '>' + esc(v) + '</textarea>' : o.t === 'sel' ? '<select name="' + n + '"' + (o.ro ? ' disabled' : '') + '>' + o2(o.o, v) + '</select>' : '<input name="' + n + '" type="' + (o.t || 'text') + '" value="' + esc(v) + '"' + ro + '>') + '</div>';
  };
  HAL.notulen = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null; var h = '<div class="sec"><h3>Notulen Rapat</h3></div>' + selRapat(l, c.sub);
      if (!c.sub) return h + kosong('Pilih rapat', 'Pilih rapat untuk menyusun atau meninjau notulen.');
      var m = await Data.ambil('minutes.get', { meeting_id: c.sub }); if (c.basi()) return null;
      var ed = boleh(ED) && m.approval_status !== 'Disetujui', o = { t: 'ta', r: 6, w: 1, ro: !ed };
      return h + '<div class="card" id="fn"><div class="rc" style="margin-bottom:12px"><b class="mono">' + esc(m.minutes_number) + '</b>' + bd(m.approval_status) + '<span class="mu">Versi ' + m.version + (m.saran ? ' · draf awal dari analisis AI, periksa sebelum disimpan' : '') + '</span></div><div class="fm">' +
        fi('opening_summary', 'Pembukaan', m.opening_summary, o) + fi('discussion_summary', 'Pembahasan', m.discussion_summary, o) + fi('conclusions', 'Kesimpulan dan keputusan', m.conclusions, o) +
        '</div><div class="aks"><button class="btn" id="np">Cetak / Simpan PDF</button>' + (ed ? '<button class="btn" id="ns">Simpan</button>' : '') + (boleh(SJ) && m.ada && m.approval_status !== 'Disetujui' ? '<button class="btn p" id="nj">Setujui Notulen</button>' : '') + '</div></div>';
    },
    setelah: function (c) {
      bindPilih('notulen'); if (!c.sub) return; var u = [['minutes.get', { meeting_id: c.sub }]], d = function () { return Object.assign(kumpul($('#fn')), { meeting_id: c.sub }); };
      $('#np').onclick = function () { window.print(); };
      if ($('#ns')) $('#ns').onclick = function () { simpan(this, 'minutes.save', d(), u, 'Notulen tersimpan.'); };
      if ($('#nj')) $('#nj').onclick = function () { if (confirm('Setujui notulen ini? Notulen akan dikunci dan rapat ditandai Selesai.')) simpan(this, 'minutes.approve', { meeting_id: c.sub }, u, 'Notulen disetujui.'); };
    }
  };
  HAL.keputusan = {
    muat: function (c) { return [['meetings.list', {}], ['decisions.list', c && c.sub ? { meeting_id: c.sub } : {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}), d = await Data.ambil('decisions.list', c.sub ? { meeting_id: c.sub } : {}); if (c.basi()) return null; var ed = boleh(ED), nm = {}; l.forEach(function (m) { nm[m.meeting_id] = m.meeting_title; });
      return '<div class="sec"><h3>Keputusan Rapat</h3></div>' + selSemua(l, c.sub) + (d.length ? d.map(function (r) {
        return '<div class="card kr" data-id="' + esc(r.decision_id) + '" style="margin-bottom:12px"><div class="rc"><span class="mu">' + esc(nm[r.meeting_id] || '') + '</span>' + bd(r.verification_status) + '</div><div class="fm" style="margin-top:12px">' +
          fi('decision_text', 'Keputusan', r.decision_text, { w: 1, t: 'ta', ro: !ed }) + fi('decision_category', 'Kategori', r.decision_category, { ro: !ed }) + fi('verification_status', 'Status verifikasi', r.verification_status, { t: 'sel', o: ['Draft', 'Terverifikasi', 'Ditolak'], ro: !ed }) + '</div>' + (ed ? '<div class="aks"><button class="btn p" data-sd>Simpan</button></div>' : '') + '</div>';
      }).join('') : kosong('Belum ada keputusan', 'Jalankan Analisis AI atau tambahkan keputusan secara manual.')) +
        (c.sub && ed ? '<div class="card" id="kb"><h3>Tambah keputusan</h3><div class="fm">' + fi('decision_text', 'Bunyi keputusan *', '', { w: 1, t: 'ta' }) + fi('decision_category', 'Kategori', '') + '</div><div class="aks"><button class="btn p" id="kt">Tambah</button></div></div>' : '');
    },
    setelah: function (c) {
      bindPilih('keputusan');
      document.querySelectorAll('[data-sd]').forEach(function (b) { b.onclick = function () { var k = b.closest('.kr'); simpan(b, 'decisions.save', Object.assign(kumpul(k), { decision_id: k.dataset.id }), null, 'Keputusan tersimpan.'); }; });
      if ($('#kt')) $('#kt').onclick = function () { simpan(this, 'decisions.save', Object.assign(kumpul($('#kb')), { meeting_id: c.sub }), null, 'Keputusan ditambahkan.'); };
    }
  };
  HAL['tindak-lanjut'] = {
    muat: function (c) { return [['meetings.list', {}], ['actions.list', c && c.sub ? { meeting_id: c.sub } : {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}), a = await Data.ambil('actions.list', c.sub ? { meeting_id: c.sub } : {}); if (c.basi()) return null; var ed = boleh(ED);
      return '<div class="sec"><h3>Tindak Lanjut</h3></div>' + selSemua(l, c.sub) + (a.length ? a.map(function (r) {
        var st = r.schedule_status === 'Terlambat' ? 'Terlambat' : r.status, o = { ro: !ed };
        return '<details class="card kr" data-id="' + esc(r.action_id) + '" style="margin-bottom:8px;padding:14px 16px"><summary class="rw2"><b>' + esc(r.action_title) + '</b><span class="mu hd">' + esc(r.responsible_person || '-') + '</span><span class="hd">' + tgl(r.due_date) + '</span>' + prog(r.progress) + bd(st) + '</summary><div class="fm" style="margin-top:14px">' +
          fi('action_title', 'Judul', r.action_title, { w: 1, ro: !ed }) + fi('action_description', 'Uraian', r.action_description, { w: 1, t: 'ta', ro: !ed }) + fi('responsible_person', 'Penanggung jawab', r.responsible_person, o) + fi('due_date', 'Tenggat', r.due_date, { t: 'date', ro: !ed }) +
          fi('priority', 'Prioritas', r.priority, { t: 'sel', o: PRIO, ro: !ed }) + fi('status', 'Status', r.status, { t: 'sel', o: AKSI_ST, ro: !ed }) + fi('progress', 'Progres (%)', r.progress, { t: 'number', ro: !ed }) + fi('evidence_url', 'Tautan bukti (https)', r.evidence_url, o) +
          fi('catatan', 'Catatan kegiatan', '', { w: 1, ro: !ed }) + fi('kendala', 'Kendala', '', { w: 1, ro: !ed }) + '</div>' + (ed ? '<div class="aks"><button class="btn p" data-sa>Simpan</button></div>' : '') + '</details>';
      }).join('') : kosong('Belum ada tindak lanjut', 'Jalankan Analisis AI atau tambahkan tindak lanjut secara manual.')) +
        (c.sub && ed ? '<div class="card" id="tb2" style="margin-top:16px"><h3>Tambah tindak lanjut</h3><div class="fm">' + fi('action_title', 'Judul *', '', { w: 1 }) + fi('responsible_person', 'Penanggung jawab', '') + fi('due_date', 'Tenggat', '', { t: 'date' }) + '</div><div class="aks"><button class="btn p" id="tt">Tambah</button></div></div>' : '');
    },
    setelah: function (c) {
      bindPilih('tindak-lanjut');
      document.querySelectorAll('[data-sa]').forEach(function (b) { b.onclick = function () { var k = b.closest('.kr'); simpan(b, 'actions.save', Object.assign(kumpul(k), { action_id: k.dataset.id }), null, 'Tindak lanjut tersimpan.'); }; });
      if ($('#tt')) $('#tt').onclick = function () { simpan(this, 'actions.save', Object.assign(kumpul($('#tb2')), { meeting_id: c.sub }), null, 'Tindak lanjut ditambahkan.'); };
    }
  };
  HAL.monitoring = {
    muat: function () { return [['actions.list', {}]]; },
    render: async function (c) {
      var a = await Data.ambil('actions.list', {}); if (c.basi()) return null; var n = a.length, per = {}, pj = {}, tl = a.filter(function (x) { return x.schedule_status === 'Terlambat'; }), rt = n ? Math.round(a.reduce(function (s, x) { return s + (+x.progress || 0); }, 0) / n) : 0;
      AKSI_ST.forEach(function (s) { per[s] = 0; });
      a.forEach(function (x) { per[x.status] = (per[x.status] || 0) + 1; var k = x.responsible_person || '(belum ditetapkan)', p = pj[k] = pj[k] || { n: 0, s: 0, t: 0 }; p.n++; if (x.status === 'Selesai') p.s++; if (x.schedule_status === 'Terlambat') p.t++; });
      var st = [['Total', n], ['Selesai', per.Selesai || 0], ['Berjalan', per.Berjalan || 0], ['Terlambat', tl.length], ['Rata-rata progres', rt + '%']];
      return '<div class="sec"><h3>Monitoring Tindak Lanjut</h3></div><div class="stats">' + st.map(function (x) { return '<div class="card stat"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div><div class="st2"><div class="card"><h3>Berdasarkan status</h3>' +
        Object.keys(per).map(function (k) { return '<div class="bar"><span>' + esc(k) + '</span>' + prog(n ? Math.round(per[k] * 100 / n) : 0) + '<b>' + per[k] + '</b></div>'; }).join('') + '</div><div class="card"><h3>Per penanggung jawab</h3>' +
        (Object.keys(pj).map(function (k) { var p = pj[k]; return '<div class="ag"><b>' + esc(k) + '</b><span class="mu">' + p.n + ' tugas · ' + p.s + ' selesai · ' + p.t + ' terlambat</span></div>'; }).join('') || '<p class="mu">Belum ada data.</p>') + '</div><div class="card"><h3>Perlu perhatian (terlambat)</h3>' +
        (tl.slice(0, 10).map(function (x) { return '<a class="ag" href="#/tindak-lanjut/' + esc(x.meeting_id) + '"><b>' + esc(x.action_title) + '</b><span class="mu">' + esc(x.responsible_person || '-') + ' · tenggat ' + tgl(x.due_date) + '</span></a>'; }).join('') || '<p class="mu">Tidak ada yang terlambat.</p>') + '</div></div>';
    }
  };
  var KAL = { y: 0, m: 0, d: '' };
  HAL.kalender = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = await Data.ambil('meetings.list', {}); if (c.basi()) return null; var t = new Date(); if (!KAL.y) { KAL.y = t.getFullYear(); KAL.m = t.getMonth(); }
      var f = new Date(KAL.y, KAL.m, 1).getDay(), n = new Date(KAL.y, KAL.m + 1, 0).getDate(), by = {}, h = '', i, pad = function (x) { return ('0' + x).slice(-2); }, hr = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
      l.forEach(function (m) { (by[m.meeting_date] = by[m.meeting_date] || []).push(m); });
      for (i = 0; i < f; i++) h += '<i></i>';
      for (i = 1; i <= n; i++) { var s = KAL.y + '-' + pad(KAL.m + 1) + '-' + pad(i); h += '<button class="kd' + (s === hr ? ' hr' : '') + (s === KAL.d ? ' pl' : '') + '" data-d="' + s + '">' + i + (by[s] ? '<em>' + by[s].length + '</em>' : '') + '</button>'; }
      var sel = by[KAL.d] || [];
      return '<div class="sec"><h3>Kalender Rapat</h3><div class="rc"><button class="btn" id="kp" aria-label="Bulan sebelumnya">‹</button><b>' + BLN[KAL.m] + ' ' + KAL.y + '</b><button class="btn" id="kn" aria-label="Bulan berikutnya">›</button></div></div><div class="card"><div class="cal-g"><span>M</span><span>S</span><span>S</span><span>R</span><span>K</span><span>J</span><span>S</span>' + h + '</div></div><div style="margin-top:16px">' +
        (KAL.d ? '<h3 style="margin-bottom:8px">' + tgl(KAL.d) + '</h3>' + (sel.length ? sel.map(rowRapat).join('') : '<p class="mu">Tidak ada rapat pada tanggal ini.</p>') : '<p class="mu">Pilih tanggal untuk melihat rapat.</p>') + '</div>';
    },
    setelah: function () {
      var g = function (dm) { KAL.m += dm; if (KAL.m < 0) { KAL.m = 11; KAL.y--; } if (KAL.m > 11) { KAL.m = 0; KAL.y++; } KAL.d = ''; Router.tampil(); };
      $('#kp').onclick = function () { g(-1); }; $('#kn').onclick = function () { g(1); };
      document.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { KAL.d = b.dataset.d; Router.tampil(); }; });
    }
  };
  HAL.arsip = {
    muat: function () { return [['meetings.list', {}]]; },
    render: async function (c) {
      var l = (await Data.ambil('meetings.list', {})).filter(function (m) { return m.status === 'Selesai'; }); if (c.basi()) return null;
      return '<div class="sec"><h3>Arsip Rapat</h3></div><div class="fb"><input id="aq" placeholder="Cari arsip…" aria-label="Cari arsip"></div>' + (l.length ? l.map(function (m) {
        return '<div class="rw ar" data-t="' + esc((m.meeting_title + ' ' + m.meeting_number).toLowerCase()) + '"><div><b>' + esc(m.meeting_title) + '</b><span class="mono mu">' + esc(m.meeting_number) + ' · ' + tgl(m.meeting_date) + '</span></div><a class="hd" href="#/notulen/' + esc(m.meeting_id) + '">Notulen</a><a class="hd" href="#/keputusan/' + esc(m.meeting_id) + '">Keputusan</a><a class="btn" href="#/tindak-lanjut/' + esc(m.meeting_id) + '">Tindak lanjut</a></div>';
      }).join('') : kosong('Arsip kosong', 'Rapat yang notulennya sudah disetujui masuk ke arsip.'));
    },
    setelah: function () { var q = $('#aq'); q.addEventListener('input', function () { var v = q.value.toLowerCase(); document.querySelectorAll('.ar').forEach(function (r) { r.hidden = r.dataset.t.indexOf(v) < 0; }); }); }
  };
  HAL.laporan = {
    muat: function () { return [['meetings.list', {}], ['decisions.list', {}], ['actions.list', {}]]; },
    render: async function (c) {
      var r = await Promise.all(this.muat().map(function (x) { return Data.ambil(x[0], x[1]); })); if (c.basi()) return null; var l = r[0], d = r[1], a = r[2];
      this.b = l.map(function (m) { var aa = a.filter(function (x) { return x.meeting_id === m.meeting_id; }); return [m.meeting_number, m.meeting_title, m.meeting_date, m.status, d.filter(function (x) { return x.meeting_id === m.meeting_id; }).length, aa.length, aa.filter(function (x) { return x.status === 'Selesai'; }).length, aa.filter(function (x) { return x.schedule_status === 'Terlambat'; }).length]; });
      return '<div class="sec"><h3>Laporan Rekap Rapat</h3><div class="rc"><button class="btn" id="lc">Cetak / Simpan PDF</button><button class="btn p" id="lx">Unduh CSV</button></div></div><div class="card" style="overflow-x:auto"><table class="tb"><thead><tr><th>Nomor</th><th>Rapat</th><th>Tanggal</th><th>Status</th><th>Keputusan</th><th>Tindak lanjut</th><th>Selesai</th><th>Terlambat</th></tr></thead><tbody>' +
        this.b.map(function (x) { return '<tr>' + x.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    },
    setelah: function () {
      var self = this; $('#lc').onclick = function () { window.print(); };
      $('#lx').onclick = function () {
        var h = ['Nomor', 'Rapat', 'Tanggal', 'Status', 'Keputusan', 'Tindak lanjut', 'Selesai', 'Terlambat'], q = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
        var csv = '\ufeff' + [h].concat(self.b).map(function (r) { return r.map(q).join(','); }).join('\r\n'), a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'laporan-rapat.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      };
    }
  };

  HAL._segera = { render: function (c) { var m = MENU.filter(function (x) { return x[0] === c.id; })[0]; return kosong((m ? m[1] : 'Modul') + ' sedang disiapkan', 'Modul ini diimplementasikan pada tahap berikutnya sesuai PRD.'); } };

  /* ---- Router: seq penjaga, skeleton hanya bila > 90 ms, segarkan diam ---- */
  var Router = {
    seq: 0,
    tampil: function () {
      var h = (location.hash || '#/dashboard').slice(2).split('/'), id = h[0] || 'dashboard', sub = h[1] || '', d = HAL[id] || HAL._segera, s = ++this.seq, self = this, isi = $('#isi'); this.id = id; this.ctx = { id: id, sub: sub };
      document.querySelectorAll('.nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.m === id); });
      var m = MENU.filter(function (x) { return x[0] === id; })[0]; $('#jd').textContent = m ? m[1] : 'Dashboard';
      var tm = setTimeout(function () { if (s === self.seq) isi.innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'; }, 90);
      Promise.resolve(d.render({ id: id, sub: sub, basi: function () { return s !== self.seq; } })).then(function (html) {
        clearTimeout(tm); if (s !== self.seq || html == null) return;
        isi.innerHTML = html; isi.className = 'isi in'; if (d.setelah) d.setelah({ id: id, sub: sub });
        $('#side').classList.remove('open'); $('#scrim').classList.remove('on');
      }, function (er) { clearTimeout(tm); if (s === self.seq) isi.innerHTML = galatHtml(er); });
    },
    segar: function () { var self = this; clearTimeout(this._t); this._t = setTimeout(function () { var y = window.scrollY; self.tampil(); setTimeout(function () { window.scrollTo(0, y); }, 60); }, 120); }
  };
  window.addEventListener('hashchange', function () { if (Sesi.me) Router.tampil(); });
  var niat = {};   // prefetch saat kursor/jari mendekat ke menu
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
      var id = a.getAttribute('href').slice(2).split('/')[0], d = HAL[id]; if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
      niat[id] = Date.now(); Data.prefetch(d.muat());
    }, { passive: true });
  });

  /* ---- Shell, login, mulai ---- */
  function pasangApp() {
    $('#login').hidden = true; $('#app').hidden = false; var me = Sesi.me;
    $('#side').innerHTML = '<div class="brand"><i>' + ic('mic') + '</i><div><b>AI Meeting</b><small>Pemerintahan / OPD</small></div></div><nav class="nav" aria-label="Navigasi utama">' + MENU.filter(function (m) { return (MENU_HIDE[me.role] || []).indexOf(m[0]) < 0; }).map(function (m) { return '<a href="#/' + m[0] + '" data-m="' + m[0] + '">' + ic(m[2]) + '<span>' + m[1] + '</span></a>'; }).join('') + '</nav>';
    $('#top').innerHTML = '<button class="ib mb" id="mb" aria-label="Menu">' + ic('menu') + '</button><h1 id="jd"></h1><label class="cari sr">' + ic('search') + '<input placeholder="Cari rapat…" aria-label="Cari"></label><button class="ib" id="sg" aria-label="Segarkan data" title="Segarkan data">' + ic('refresh') + '</button><button class="ib" aria-label="Notifikasi">' + ic('bell') + '</button><div class="pf"><span class="av">' + esc(me.nama.charAt(0)) + '</span><div class="sr"><b>' + esc(me.nama) + '</b><br><small>' + esc(me.role.replace('_', ' ')) + '</small></div></div><button class="ib" id="kl" aria-label="Keluar" title="Keluar">' + ic('out') + '</button>';
    $('#mb').onclick = function () { $('#side').classList.add('open'); $('#scrim').classList.add('on'); };
    $('#scrim').onclick = function () { $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); };
    $('#kl').onclick = function () { Sesi.keluar(); };
    $('#sg').onclick = async function () { if (Sesi.me.role === 'SUPER_ADMIN') { try { await API.panggil('cache.bersih', {}); } catch (e) { } } Data.reset(); Router.tampil(); toast('Data disegarkan.'); };
    (window.requestIdleCallback || function (f) { setTimeout(f, 800); })(function () { Data.prefetch([['meetings.list', {}], ['actions.list', {}], ['decisions.list', {}]]); });   // menu berikutnya sudah siap
  }
  function tampilLogin(msg) {
    $('#app').hidden = true; var l = $('#login'); l.hidden = false;
    l.innerHTML = '<form class="card" id="fl"><div class="brand"><i>' + ic('mic') + '</i><div><b>AI Meeting Assistant</b><small class="mu">Pemerintahan / OPD</small></div></div><div class="fd"><label for="lu">Nama pengguna</label><input id="lu" autocomplete="username" required></div><div class="fd"><label for="lp">Kata sandi</label><input id="lp" type="password" autocomplete="current-password" required></div><p class="er" id="le" style="margin-bottom:12px">' + esc(msg || '') + '</p><button class="btn p" style="width:100%" id="lb">Masuk</button><div id="gbtn" style="margin-top:14px;display:grid;justify-items:center"></div></form>'; pasangGoogle();
    $('#fl').onsubmit = async function (e) {
      e.preventDefault(); var b = $('#lb'); b.disabled = true; b.textContent = 'Memeriksa…';
      try {
        var res = await API.panggil('auth.login', { username: $('#lu').value, password: $('#lp').value }, { lengkap: true, sesudah: [['auth.boot', {}], ['dash.data', {}]] });
        API.token = res.data.token; localStorage.setItem('amt', API.token);
        var bt = res.sesudah && res.sesudah[0]; var data = bt && bt.ok ? bt.data : await Data.ambil('auth.boot', {}, { paksa: 1 });
        Sesi.me = data.me; Sesi.opd = data.opd; pasangApp(); Router.tampil();
      } catch (er) { $('#le').textContent = er.message; b.disabled = false; b.textContent = 'Masuk'; }
    };
  }
  async function mulai() {
    if (!API.token) return tampilLogin();
    Data.pulihkan(); var kb = Data.k('auth.boot', {}), lama = Data.c[kb];
    if (lama) {   // F5 dengan sesi aktif: gambar dari cache sesi (0 menunggu), validasi diam-diam
      Sesi.me = lama.d.me; Sesi.opd = lama.d.opd; pasangApp(); Router.tampil();
      Data.net('auth.boot', {}, kb, true).then(function (b) { if (b && JSON.stringify(b) !== JSON.stringify(lama.d)) { Sesi.me = b.me; Sesi.opd = b.opd; pasangApp(); Router.tampil(); } });
      return;
    }
    var d0 = HAL[(location.hash || '#/dashboard').slice(2).split('/')[0] || 'dashboard'];
    if (d0 && d0.muat) Data.prefetch(d0.muat({ sub: location.hash.split('/')[2] || '' }));   // data halaman awal ikut batch yang sama dengan boot
    try { var b = await Data.ambil('auth.boot', {}); Sesi.me = b.me; Sesi.opd = b.opd; pasangApp(); Router.tampil(); }
    catch (er) { if (er.code !== 'AUTH_REQUIRED') tampilLogin(er.message); }
  }
  try { if (/^https:/.test(CFG.GAS_URL || '')) fetch(CFG.GAS_URL + '?w=app', { mode: 'no-cors' }).catch(function () { }); } catch (e) { }   // bangunkan server selagi pengguna mengetik
  if (CFG.GAS_URL && /^https:\/\/script\.google\.com\/macros\/s\//.test(CFG.GAS_URL)) mulai(); else tampilLogin('Konfigurasi belum lengkap: isi GAS_URL di js/config.js.');
})();
