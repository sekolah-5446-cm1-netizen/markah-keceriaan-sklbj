// Pengiraan sahaja, tiada paparan. Diuji dalam tests/kira.test.mjs.
(g => {
  // Kriteria rasmi sekolah. Kalau ditukar di sini, tukar juga markah penuh dalam firestore.rules.
  const KRITERIA = {
    bersih: ['Kebersihan', [['Lantai', 4], ['Susunan Perabot', 4], ['Tingkap', 4], ['Penyapu/Bakul Sampah', 4], ['Luar Bilik Darjah', 4]]],
    ceria: ['Keceriaan', [['Jadual/P.Kebakaran', 4], ['Sudut Nilam', 4], ['Sudut Mata Pelajaran', 4], ['Motivasi/Doa', 4], ['Hiasan/Kreativiti', 4]]],
    sahsiah: ['Sahsiah', [['Tutup Suis/Kipas', 5], ['Pergerakan Teratur', 5]]]
  };
  const KUNCI = Object.keys(KRITERIA), ASPEK = Object.fromEntries(KUNCI.map(k => [k, KRITERIA[k][0]]));
  const PENUH = Object.fromEntries(KUNCI.map(k => [k, KRITERIA[k][1].reduce((n, x) => n + x[1], 0)])), BESAR = KUNCI.reduce((n, k) => n + PENUH[k], 0);
  // Rekod yang dinilai ikut kriteria lama tidak ada markah Sahsiah, jadi tidak boleh dibandingkan.
  const sah = r => KUNCI.every(k => Number.isInteger(r[k]) && r.penuh?.[k] > 0);
  const purata = a => a.reduce((x, y) => x + y, 0) / a.length;
  const bulat = n => Math.round((n + 1e-9) * 10) / 10;
  const jumlah = r => KUNCI.reduce((n, k) => n + r[k], 0);
  const penuh = r => KUNCI.reduce((n, k) => n + r.penuh[k], 0);
  const peratus = r => jumlah(r) / penuh(r) * 100;

  // "2P", "2 P" dan "Tahun 2 P" ialah kelas yang sama. Tahun 1-3 Tahap 1, Tahun 4-6 Tahap 2.
  const pecah = k => /^(?:tahun\s*)?([1-6])\s*(\D.*)$/i.exec(k);
  const nama = k => { const m = pecah(k); return m ? `Tahun ${m[1]} ${m[2]}` : k; };
  const tahap = k => { const m = pecah(k); return m ? `Tahap ${m[1] <= 3 ? 1 : 2}` : 'Kelas lain'; };
  const markah = pc => String(+(pc * BESAR / 100).toFixed(2));

  function ringkas(rekod, kelas = []) {
    const ikut = new Map();
    for (const r of rekod) ikut.set(r.kelas, [...(ikut.get(r.kelas) || []), r]);
    const kedudukan = [...ikut].map(([k, rr]) => ({ kelas: k, bil: rr.length, purata: bulat(purata(rr.map(peratus))),
      aspek: Object.fromEntries(KUNCI.map(a => [a, purata(rr.map(r => r[a] / r.penuh[a] * 100))])) }));
    kedudukan.sort((a, b) => b.purata - a.purata || a.kelas.localeCompare(b.kelas, 'ms', { numeric: true }));
    kedudukan.forEach(x => { x.no = 1 + kedudukan.filter(y => y.purata > x.purata).length; });
    const n = kedudukan.length;
    const aspek = n ? KUNCI.map(a => ({ kunci: a, nama: ASPEK[a], peratus: bulat(purata(kedudukan.map(x => x.aspek[a]))) })) : [];
    return { kedudukan, aspek, purata: n ? bulat(purata(kedudukan.map(x => x.purata))) : null,
      lemah: n ? aspek.reduce((a, b) => b.peratus < a.peratus ? b : a) : null,
      tiada: kelas.filter(k => !ikut.has(k)), taksama: new Set(kedudukan.map(x => x.bil)).size > 1 };
  }

  const perTahap = (rekod, kelas = []) => ['Tahap 1', 'Tahap 2', 'Kelas lain'].map(t => ({ tahap: t, ...ringkas(rekod.filter(r => tahap(r.kelas) === t), kelas.filter(k => tahap(k) === t)) })).filter(s => s.kedudukan.length || s.tiada.length);

  // Tarikh sebagai teks YYYY-MM-DD, dikira dalam UTC supaya zon masa peranti tidak mengubah hari.
  const d = s => new Date(s + 'T00:00:00Z'), iso = x => x.toISOString().slice(0, 10);
  const tambah = (s, n) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const isnin = s => tambah(s, -((d(s).getUTCDay() + 6) % 7));
  const papar = s => s.split('-').reverse().join('/');
  function tempoh(jenis, t) {
    if (jenis === 'minggu') { const a = isnin(t); return { dari: a, hingga: tambah(a, 6) }; }
    const [y, m] = t.split('-').map(Number);
    return { dari: iso(new Date(Date.UTC(y, m - 1, 1))), hingga: iso(new Date(Date.UTC(y, m, 0))) };
  }
  // Tempoh sebelum: minggu atau bulan sebelumnya; untuk julat pilihan, bilangan hari yang sama sebelum itu.
  function sebelum(jenis, p) {
    if (jenis !== 'julat') return tempoh(jenis, tambah(p.dari, -1));
    const hari = (d(p.hingga) - d(p.dari)) / 864e5 + 1;
    return { dari: tambah(p.dari, -hari), hingga: tambah(p.dari, -1) };
  }

  function csv(rekod) {
    const sel = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const kepala = ['Tarikh', 'Kelas Terkini', ...KUNCI.map(k => 'Markah ' + ASPEK[k]), 'Markah', 'Peratus Pemantauan', ...KUNCI.map(k => 'Penuh ' + ASPEK[k]), 'Rumusan Pemantauan Kelas', 'Laporan Oleh'];
    return '\ufeff' + [kepala, ...rekod.map(r => [papar(r.tarikh), nama(r.kelas), ...KUNCI.map(k => r[k]), jumlah(r), bulat(peratus(r)).toFixed(1) + '%', ...KUNCI.map(k => r.penuh[k]), r.catatan, r.penilai])]
      .map(b => b.map(sel).join(',')).join('\r\n');
  }

  function whatsapp(rekod, kelas, p) {
    const s = ringkas(rekod, kelas);
    if (!s.kedudukan.length) return '';
    return ['*MARKAH KECERIAAN KELAS*', `${papar(p.dari)} hingga ${papar(p.hingga)}`, '',
      ...perTahap(rekod, kelas).filter(t => t.kedudukan.length).flatMap(t => [`*${t.tahap}*`, ...t.kedudukan.filter(x => x.no <= 3).map(x => `${x.no}. ${nama(x.kelas)} - ${markah(x.purata)}/${BESAR}`), '']),
      `Purata semua kelas: ${markah(s.purata)}/${BESAR}`, `Fokus seterusnya: ${s.lemah.nama}`,
      ...(s.tiada.length ? [`Belum dinilai: ${s.tiada.map(nama).join(', ')}`] : [])].join('\n');
  }

  // Salinan sebelum reset: semua medan dikekalkan, termasuk Disiplin daripada kriteria lama.
  const salinan = rekod => '\ufeff' + [['Tarikh', 'Kelas', 'Kebersihan', 'Keceriaan', 'Sahsiah', 'Disiplin', 'Penuh Kebersihan', 'Penuh Keceriaan', 'Penuh Sahsiah', 'Penuh Disiplin', 'Penilai', 'Catatan'],
    ...rekod.map(r => { const k = ['bersih', 'ceria', 'sahsiah', 'disiplin']; return [r.tarikh, nama(r.kelas), ...k.map(x => r[x]), ...k.map(x => r.penuh?.[x]), r.penilai, r.catatan]; })]
    .map(b => b.map(x => { const t = String(x ?? ''); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" : '') + t.replace(/"/g, '""')}"`; }).join(',')).join('\r\n');
  g.KIRA = { salinan, sah, KRITERIA, ASPEK, KUNCI, PENUH, BESAR, nama, tahap, markah, perTahap, jumlah, penuh, peratus, bulat, ringkas, tambah, isnin, papar, tempoh, sebelum, csv, whatsapp };
})(globalThis);
