// Pengiraan sahaja, tiada paparan. Diuji dalam tests/kira.test.mjs.
(g => {
  const ASPEK = { bersih: 'Kebersihan', disiplin: 'Disiplin', ceria: 'Keceriaan' }, KUNCI = Object.keys(ASPEK);
  const purata = a => a.reduce((x, y) => x + y, 0) / a.length;
  const bulat = n => Math.round((n + 1e-9) * 10) / 10;
  const jumlah = r => KUNCI.reduce((n, k) => n + r[k], 0);
  const penuh = r => KUNCI.reduce((n, k) => n + r.penuh[k], 0);
  const peratus = r => jumlah(r) / penuh(r) * 100;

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
    const kepala = ['Tarikh', 'Kelas Terkini', 'Markah Kebersihan', 'Markah Disiplin', 'Markah Keceriaan', 'Markah', 'Peratus Pemantauan', 'Penuh Kebersihan', 'Penuh Disiplin', 'Penuh Keceriaan', 'Rumusan Pemantauan Kelas', 'Laporan Oleh'];
    return '\ufeff' + [kepala, ...rekod.map(r => [papar(r.tarikh), r.kelas, r.bersih, r.disiplin, r.ceria, jumlah(r), bulat(peratus(r)).toFixed(1) + '%', r.penuh.bersih, r.penuh.disiplin, r.penuh.ceria, r.catatan, r.penilai])]
      .map(b => b.map(sel).join(',')).join('\r\n');
  }

  function whatsapp(s, p) {
    if (!s.kedudukan.length) return '';
    return ['*MARKAH KECERIAAN KELAS*', `${papar(p.dari)} hingga ${papar(p.hingga)}`, '',
      ...s.kedudukan.filter(x => x.no <= 3).map(x => `${x.no}. ${x.kelas} - ${x.purata.toFixed(1)}%`), '',
      `Purata semua kelas: ${s.purata.toFixed(1)}%`, `Fokus seterusnya: ${s.lemah.nama}`,
      ...(s.tiada.length ? [`Belum dinilai: ${s.tiada.join(', ')}`] : [])].join('\n');
  }

  g.KIRA = { ASPEK, KUNCI, jumlah, penuh, peratus, bulat, ringkas, tambah, isnin, papar, tempoh, sebelum, csv, whatsapp };
})(globalThis);
