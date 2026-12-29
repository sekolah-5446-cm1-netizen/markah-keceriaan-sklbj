(() => {
  const $ = id => document.getElementById(id), D = window.DATA, K = window.KIRA;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const kini = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  const PERANAN = { menunggu: 'Tiada peranan', pentadbir: 'Pentadbir' };
  const HURUF = { bersih: 'A', ceria: 'B', sahsiah: 'C' };
  const ikon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const TROFI = ikon('<path fill="currentColor" d="M6 3h12v2h3v3a4 4 0 0 1-4 4 5 5 0 0 1-4 3v3h3v2H8v-2h3v-3a5 5 0 0 1-4-3 4 4 0 0 1-4-4V5h3zm0 4H5v1a2 2 0 0 0 1 2zm12 0v3a2 2 0 0 0 1-2V7z"/>');
  const PINGAT = ikon('<path fill="currentColor" d="M12 2a7 7 0 0 0-5 12v8l5-2 5 2v-8a7 7 0 0 0-5-12zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/>');
  const PENSEL = ikon('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m4 20 1-5L16 4l4 4L9 19z"/>');
  const INGAT = 'markah-keceriaan-penilai';

  let saya = { id: '', peranan: 'tetamu' }, tet = null, rekod = null, jenis = 'minggu', p = null, henti, hentiIsi, hentiPengguna;
  const pentadbir = () => saya.peranan === 'pentadbir', bolehUbah = () => pentadbir() || saya.peranan === 'pin';

  // ---------- PIN ----------
  let adaPin = false, selepasPin = null;
  function denganPin(f) {
    if (bolehUbah()) return f();
    if (!adaPin) return maklum('PIN belum ditetapkan. Pentadbir perlu menetapkannya di Tetapan.');
    selepasPin = f; $('pin').value = ''; $('pin-kata').textContent = ''; $('d-pin').showModal();
  }

  let jam;
  function maklum(teks, kekal) { $('makluman').textContent = teks; $('makluman').hidden = !teks; clearTimeout(jam); if (teks && !kekal) jam = setTimeout(() => { $('makluman').hidden = true; }, 6000); }
  const ralat = e => { console.error(e); return e?.code === 'permission-denied' ? 'Tidak dibenarkan. Tetapan mungkin baru berubah, atau PIN sudah ditukar.' : e?.code === 'resource-exhausted' ? 'Kuota percuma Firebase untuk hari ini sudah penuh. Cuba lagi esok.' : 'Tidak berjaya. Semak internet dan cuba lagi.'; };

  // ---------- navigasi ----------
  function buka() {
    let v = location.hash.slice(1);
    if (!document.querySelector(`[data-v="${CSS.escape(v)}"]`) || ['tetapan', 'reset'].includes(v) && !pentadbir()) v = 'dashboard';
    document.querySelectorAll('[data-v]').forEach(x => { x.hidden = x.dataset.v !== v; });
    document.querySelectorAll('#menu a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('tempoh').hidden = !['dashboard', 'rekod'].includes(v);
  }
  addEventListener('hashchange', () => { buka(); scrollTo(0, 0); });

  // ---------- tempoh ----------
  function pilih(j, baharu) {
    jenis = j; p = baharu; rekod = null; henti?.();
    document.querySelectorAll('[data-j]').forEach(b => b.setAttribute('aria-pressed', b.dataset.j === j));
    $('langkah').hidden = j === 'julat'; $('t-julat').hidden = j !== 'julat';
    $('t-nama').textContent = j === 'bulan' ? `${BULAN[+p.dari.slice(5, 7) - 1]} ${p.dari.slice(0, 4)}` : `${K.papar(p.dari)} - ${K.papar(p.hingga)}`;
    $('t-dari').value = p.dari; $('t-hingga').value = p.hingga;
    // Baca cukup untuk perbandingan tempoh lepas dan trend 8 minggu sahaja, supaya kuota percuma tidak membazir.
    const a = K.sebelum(j, p).dari, b = K.tambah(K.isnin(p.hingga), -49);
    lukis();
    henti = D.padaMarkah(a < b ? a : b, p.hingga, r => { rekod = r; lukis(); }, e => maklum(ralat(e), true));
  }
  document.querySelectorAll('[data-j]').forEach(b => { b.onclick = () => pilih(b.dataset.j, b.dataset.j === 'julat' ? p : K.tempoh(b.dataset.j, p.hingga > kini() && p.dari <= kini() ? kini() : p.hingga)); });
  $('t-lepas').onclick = () => pilih(jenis, K.tempoh(jenis, K.tambah(p.dari, -1)));
  $('t-depan').onclick = () => pilih(jenis, K.tempoh(jenis, K.tambah(p.hingga, 1)));
  $('t-dari').onchange = $('t-hingga').onchange = () => {
    const dari = $('t-dari').value, hingga = $('t-hingga').value;
    if (!dari || !hingga) return;
    if (dari > hingga) return maklum('Tarikh Dari mesti sebelum tarikh Hingga.');
    pilih('julat', { dari, hingga });
  };

  // ---------- dashboard dan rekod ----------
  const semuaDalam = q => (rekod || []).filter(r => r.tarikh >= q.dari && r.tarikh <= q.hingga), dalam = q => semuaDalam(q).filter(K.sah);
  const beza = n => n === null ? '' : Math.abs(n) < .05 ? '<small>sama</small>' : `<small>${n > 0 ? 'naik' : 'turun'} ${Math.abs(n).toFixed(1)}</small>`;
  function lukis() {
    if (!p || !tet) return;
    if (!rekod) { $('nombor').innerHTML = $('podium').innerHTML = ''; for (const id of ['kedudukan', 'aspek', 'trend', 'catatan', 'jadual']) $(id).innerHTML = '<p>Memuatkan...</p>'; $('b-wa').disabled = $('b-csv').disabled = true; return; }
    const kini_ = dalam(p), s = K.ringkas(kini_, tet.kelas), lama = K.ringkas(dalam(K.sebelum(jenis, p)));
    const dulu = new Map(lama.kedudukan.map(x => [x.kelas, x.purata])), n = s.kedudukan.length;
    const ikutTahap = K.perTahap(kini_, tet.kelas), per = `<small>/${K.BESAR}</small>`;
    $('b-wa').disabled = $('b-csv').disabled = !n;
    $('nombor').innerHTML = [['Purata semua kelas', n ? `${K.markah(s.purata)} / ${K.BESAR}` : '-'], ['Aspek perlu fokus', n ? s.lemah.nama : '-'], ['Kelas dinilai', tet.kelas.length ? `${tet.kelas.length - s.tiada.length} / ${tet.kelas.length}` : n]]
      .map(([a, b]) => `<div class="kad"><span>${a}</span><b>${esc(b)}</b></div>`).join('');
    const kosong = `<div class="kosong">Tiada markah dalam tempoh ini.</div>`;
    const semua = semuaDalam(p), lapuk = semua.length - kini_.length;
    const belum = t => t.tiada.length ? `<p class="nota"><b>Belum dinilai:</b> ${esc(t.tiada.map(K.nama).join(', '))}</p>` : '';
    $('podium').innerHTML = (lapuk ? `<div class="panel"><b>${lapuk} rekod ikut kriteria lama tidak dikira.</b> Pentadbir atau pemegang PIN boleh mengisinya semula di Isi markah, atau memadamnya di Rekod.</div>` : '') + ikutTahap.map(t => `<section class="panel"><h2 class="menang">${TROFI}Senarai Pemenang ${t.tahap}</h2>${t.kedudukan.length ? `<div class="podium">${['Johan', 'Kedua', 'Ketiga'].map((g, i) => {
      const x = t.kedudukan.filter(y => y.no === i + 1);
      return `<div class="t${i + 1}"><em>${g}</em>${[TROFI, PINGAT, ''][i]}${x.length ? `<b>${x.map(y => esc(K.nama(y.kelas))).join('<br>')}</b><strong>${K.markah(x[0].purata)} ${per}</strong>` : `<p>${t.kedudukan.length > i ? 'Seri di tempat sebelumnya' : 'Belum ada'}</p>`}</div>`;
    }).join('')}</div>` : kosong}${belum(t)}</section>`).join('');
    $('kedudukan').innerHTML = (n ? ikutTahap.filter(t => t.kedudukan.length).map(t => `<h3>${t.tahap}</h3>${t.kedudukan.map(x => `<div class="kd"><span class="no${x.no <= 3 ? ' atas' : ''}">${x.no}</span><b>${esc(K.nama(x.kelas))}</b><span class="pc">${K.markah(x.purata)}${per}${beza(dulu.has(x.kelas) ? (x.purata - dulu.get(x.kelas)) * K.BESAR / 100 : null)}</span><div class="bar"><i style="width:${x.purata}%"></i></div></div>`).join('')}`).join('') : kosong)
      + (s.taksama ? '<p class="nota">Bilangan penilaian tidak sama antara kelas, jadi kedudukan mungkin kurang adil.</p>' : '');
    $('aspek').innerHTML = n ? s.aspek.map(a => `<div class="as"><div><span>${a.nama}</span><span>${a.peratus.toFixed(1)}%</span></div><div class="bar"><i style="width:${a.peratus}%"></i></div></div>`).join('') : kosong;
    const akhir = K.isnin(p.hingga), minggu = [...Array(8)].map((_, i) => K.tempoh('minggu', K.tambah(akhir, (i - 7) * 7))).map(q => [q, K.ringkas(dalam({ dari: q.dari, hingga: q.hingga < p.hingga ? q.hingga : p.hingga })).purata]);
    $('trend').innerHTML = minggu.some(x => x[1] !== null) ? `<div class="graf">${minggu.map(([q, v]) => `<div><span>${v === null ? '-' : Math.round(v)}</span><i style="height:${v === null ? 0 : v * 1.15}px"></i><span>${q.dari.slice(8)}/${q.dari.slice(5, 7)}</span></div>`).join('')}</div>` : kosong;
    const cat = kini_.filter(r => r.catatan).sort((a, b) => b.tarikh.localeCompare(a.tarikh));
    $('p-catatan').hidden = !cat.length;
    $('catatan').innerHTML = cat.slice(0, 8).map(r => `<p><b>${esc(K.nama(r.kelas))}</b> <small>${K.papar(r.tarikh)}</small>${esc(r.catatan)}</p>`).join('');
    const susun = [...semua].sort((a, b) => b.tarikh.localeCompare(a.tarikh) || a.kelas.localeCompare(b.kelas, 'ms', { numeric: true }));
    $('jadual').innerHTML = susun.length ? `<div class="gulung"><table><thead><tr><th>Tarikh</th><th>Kelas</th>${K.KUNCI.map(k => `<th class="n">${K.ASPEK[k]}</th>`).join('')}<th class="n">Jumlah</th><th>Penilai</th><th><span hidden>Tindakan</span></th></tr></thead><tbody>${susun.map(r => `<tr><td data-l="Tarikh">${K.papar(r.tarikh)}</td><td data-l="Kelas"><b>${esc(K.nama(r.kelas))}</b></td>${K.KUNCI.map(k => `<td class="n" data-l="${K.ASPEK[k]}">${r.penuh[k] ? `${r[k]}/${r.penuh[k]}` : '-'}</td>`).join('')}<td class="n" data-l="Jumlah">${K.sah(r) ? `<b>${K.jumlah(r)}</b>/${K.penuh(r)}` : 'Kriteria lama'}</td><td data-l="Penilai">${esc(r.penilai)}</td><td><div class="alat"><button type="button" data-ubah="${r.tarikh}">Ubah</button><button type="button" class="bahaya" data-padam="${esc(r.id)}">Padam</button></div></td></tr>`).join('')}</tbody></table></div>` : kosong;
  }
  $('b-wa').onclick = async () => {
    const teks = K.whatsapp(dalam(p), tet.kelas, p);
    try { await navigator.clipboard.writeText(teks); maklum('Teks sudah disalin. Tampal dalam WhatsApp.'); } catch { maklum('Browser tidak membenarkan salinan. Cuba dari Chrome atau Safari.'); }
  };
  $('b-csv').onclick = () => unduh(K.csv(dalam(p).sort((a, b) => a.tarikh.localeCompare(b.tarikh))), `markah-keceriaan-${p.dari}-${p.hingga}.csv`);
  function unduh(teks, nama) {
    const u = URL.createObjectURL(new Blob([teks], { type: 'text/csv' })), a = document.createElement('a');
    a.href = u; a.download = nama; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  }
  let akanPadam;
  $('jadual').onclick = e => {
    const { ubah, padam } = e.target.dataset;
    if (ubah) { if (kotor()) return maklum('Ada markah yang belum disimpan di Isi markah. Simpan atau buang dahulu.'); denganPin(() => { $('i-tarikh').value = ubah; muatIsi(); location.hash = 'isi'; }); }
    if (padam) denganPin(() => { akanPadam = padam; const r = rekod?.find(x => x.id === padam); if (!r) return; $('pd-teks').textContent = `${K.nama(r.kelas)}, ${K.papar(r.tarikh)}. Tindakan ini tidak boleh dikembalikan.`; $('d-padam').showModal(); });
  };
  $('pd-ya').onclick = async () => { $('d-padam').close(); try { await D.padamMarkah(akanPadam); maklum('Rekod sudah dipadam.'); } catch (e) { maklum(ralat(e), true); } };

  // ---------- isi markah ----------
  let asal = new Map(), sediaIsi = false;
  const barisIsi = () => [...document.querySelectorAll('.kls')];
  const nilai = b => ({ m: K.KUNCI.map(k => b.querySelector(`[data-k=${k}]`).value.trim()), c: b.querySelector('[data-c]').value.trim() });
  const lama = kelas => { const r = asal.get(kelas); return r ? { m: K.KUNCI.map(k => K.sah(r) ? String(r[k]) : ''), c: r.catatan } : { m: ['', '', ''], c: '' }; };
  const berubah = b => { const x = nilai(b), y = lama(b.dataset.kelas); return x.c !== y.c || x.m.some((v, i) => v !== y.m[i]) || [...b.querySelectorAll('input')].some(i => i.validity.badInput); };
  const kotor = () => barisIsi().some(berubah);
  const tahun = k => +(/^Tahun (\d)/.exec(K.nama(k))?.[1] || 9); // kelas yang ditambah kemudian duduk bersama tahunnya
  function lukisIsi() {
    if (!tet) return;
    $('i-simpan').hidden = !tet.kelas.length; $('kunci').hidden = bolehUbah() || !asal.size;
    if (!tet.kelas.length) return void ($('borang').innerHTML = '<div class="kosong">Senarai kelas belum diisi. Tekan Tambah kelas di atas.</div>');
    if (!sediaIsi) return void ($('borang').innerHTML = '<p>Memuatkan...</p>');
    const semua = [...tet.kelas, ...[...asal.keys()].filter(k => !tet.kelas.includes(k))].sort((a, b) => tahun(a) - tahun(b));
    const baris = (kelas, i) => {
      const r = asal.get(kelas), ok = r && K.sah(r), had = ok ? r.penuh : K.PENUH, tutup = r && !bolehUbah() ? ' disabled' : '', nm = esc(K.nama(kelas));
      return `<div class="kls" data-kelas="${esc(kelas)}" role="group" aria-label="${nm}"><div><h3>${nm}</h3>${r ? `<small>${ok ? 'Sudah dinilai' : 'Kriteria lama, isi semula'}</small>` : ''}${r?.catatan || tutup ? '' : '<button type="button" data-buka>+ Catatan</button>'}</div>${K.KUNCI.map(k => `<input id="n${i}${k}" class="${k}" data-k="${k}" data-had="${had[k]}" aria-label="${K.ASPEK[k]} ${nm}, maksimum ${had[k]}" type="number" inputmode="numeric" min="0" max="${had[k]}" step="1" value="${ok ? r[k] : ''}"${tutup}>`).join('')}<div class="jum"></div><div class="cat"${r?.catatan ? '' : ' hidden'}><label for="c${i}">Catatan (jangan tulis nama murid)</label><input id="c${i}" data-c maxlength="300" value="${esc(r?.catatan)}"${tutup}></div></div>`;
    };
    $('borang').innerHTML = ['Tahap 1', 'Tahap 2', 'Kelas lain'].map(t => [t, semua.filter(k => K.tahap(k) === t)]).filter(x => x[1].length).map(([t, kk]) => `<section class="panel jad"><h2 class="biru">${PENSEL}Borang Pengisian Markah ${t}</h2><div class="kpl" aria-hidden="true"><span>Nama Kelas</span>${K.KUNCI.map(k => `<span class="${k}"><b>${HURUF[k]}<i>. ${K.ASPEK[k]}</i></b><small>(Max: ${K.PENUH[k]})</small></span>`).join('')}<span>Jumlah</span></div>${kk.map(k => baris(k, semua.indexOf(k))).join('')}</section>`).join('');
    barisIsi().forEach(kiraBaris); kemasKaki();
  }
  function kiraBaris(b) {
    const { m } = nilai(b), had = [...b.querySelectorAll('[data-k]')].reduce((n, i) => n + +i.dataset.had, 0);
    b.querySelector('.jum').innerHTML = m.some(v => v !== '') ? `${m.reduce((a, v) => a + (+v || 0), 0)}<small>/${had}</small>` : '';
  }
  function kemasKaki() { const n = barisIsi().filter(berubah).length; $('i-buang').hidden = !n; $('i-status').textContent = n ? `${n} kelas belum disimpan.` : ''; }
  // Peranan berubah semasa borang separuh diisi: kunci atau buka baris sahaja, isian kekal.
  function kemasKunci() { $('kunci').hidden = bolehUbah() || !asal.size; barisIsi().forEach(b => b.querySelectorAll('input').forEach(i => { i.disabled = asal.has(b.dataset.kelas) && !bolehUbah(); })); }
  // Lukis semula borang tanpa membuang markah yang sedang ditaip.
  function lukisKekal(baharu = asal) {
    const isian = barisIsi().filter(berubah).map(b => [b.dataset.kelas, nilai(b)]), fokus = document.activeElement?.closest('.kls') && [document.activeElement.closest('.kls').dataset.kelas, document.activeElement.dataset.k];
    const terkunci = isian.filter(([k]) => baharu.has(k) && !bolehUbah()).map(([k]) => k), cari = k => barisIsi().find(y => y.dataset.kelas === k);
    asal = baharu; lukisIsi();
    for (const [k, x] of isian) { const b = cari(k); if (!b || terkunci.includes(k)) continue; K.KUNCI.forEach((a, i) => { b.querySelector(`[data-k=${a}]`).value = x.m[i]; }); b.querySelector('[data-c]').value = x.c; if (x.c) bukaCatatan(b); kiraBaris(b); }
    kemasKaki(); if (fokus) cari(fokus[0])?.querySelector(fokus[1] ? `[data-k=${fokus[1]}]` : '[data-c]').focus();
    return terkunci;
  }
  let tarikhIsi;
  function muatIsi() {
    tarikhIsi = $('i-tarikh').value; sediaIsi = false; asal = new Map(); hentiIsi?.(); lukisIsi();
    hentiIsi = D.padaMarkah(tarikhIsi, tarikhIsi, r => {
      const baharu = new Map(r.map(x => [x.kelas, x]));
      if (sediaIsi && kotor()) { // Orang lain menyimpan serentak: kekalkan isian di skrin.
        const terkunci = lukisKekal(baharu);
        if (terkunci.length) maklum(`${terkunci.map(K.nama).join(', ')} baru sahaja dinilai oleh orang lain. Isian anda untuk kelas itu tidak dipakai.`, true);
      } else { asal = baharu; sediaIsi = true; lukisIsi(); }
    }, e => maklum(ralat(e), true));
  }
  $('i-tarikh').onchange = () => {
    const t = $('i-tarikh').value;
    if (!t || t > kini() || kotor()) { $('i-tarikh').value = tarikhIsi; if (t) maklum(t > kini() ? 'Tarikh belum tiba.' : 'Simpan atau buang perubahan dahulu sebelum menukar tarikh.'); return; }
    muatIsi();
  };
  $('borang').oninput = e => { e.target.removeAttribute('aria-invalid'); kiraBaris(e.target.closest('.kls')); kemasKaki(); };
  function bukaCatatan(b) { b.querySelector('.cat').hidden = false; b.querySelector('[data-buka]')?.remove(); }
  $('borang').onclick = e => { if (!('buka' in e.target.dataset)) return; const b = e.target.closest('.kls'); bukaCatatan(b); b.querySelector('[data-c]').focus(); };
  $('kriteria').innerHTML = K.KUNCI.map((k, i) => `<section class="${k}"><h3>${HURUF[k]}. ${K.ASPEK[k]} (${K.PENUH[k]}m)</h3><ul>${K.KRITERIA[k][1].map(([n, m]) => `<li><span>${n}</span><b>${m}</b></li>`).join('')}</ul>${i === K.KUNCI.length - 1 ? `<p><span>Jumlah besar</span><b>${K.BESAR}</b></p>` : ''}</section>`).join('');
  $('b-kriteria').onclick = () => $('d-kriteria').showModal();
  $('b-kelas').onclick = () => { $('tk-kata').textContent = ''; $('tk-nama').value = ''; $('d-kelas').showModal(); };
  $('f-kelas').onsubmit = async e => {
    e.preventDefault(); if (!tet) return;
    const x = $('tk-nama').value.replace(/\s+/g, ' ').trim().toUpperCase(), k = `${$('tk-tahun').value} ${x}`, kata = t => { $('tk-kata').textContent = t; };
    if (!/^[A-Z][A-Z0-9 .-]{0,19}$/.test(x)) return kata('Tulis nama kelas sahaja, bermula dengan huruf. Contoh: K atau BESTARI.');
    if (tet.kelas.some(y => K.nama(y).toUpperCase() === K.nama(k).toUpperCase())) return kata(`${K.nama(k)} sudah ada dalam senarai.`);
    if (tet.kelas.length >= 80) return kata('Senarai sudah penuh (80 kelas).');
    $('tk-ok').disabled = true; kata('Menambah...');
    try { await D.tambahKelas(k); $('d-kelas').close(); maklum(`${K.nama(k)} sudah ditambah dalam borang ${K.tahap(k)}.`); } catch (y) { kata(ralat(y)); }
    $('tk-ok').disabled = false;
  };
  $('i-buang').onclick = lukisIsi;
  $('b-kunci').onclick = () => denganPin(() => {});
  $('i-penilai').oninput = () => $('i-penilai').removeAttribute('aria-invalid');
  $('f-isi').onsubmit = async e => {
    e.preventDefault();
    const ubah = barisIsi().filter(berubah), nama = $('i-penilai').value.trim(), salah = [];
    if (!ubah.length) return maklum('Tiada perubahan untuk disimpan.');
    if (!nama) { $('i-penilai').setAttribute('aria-invalid', true); $('i-penilai').focus(); $('i-status').textContent = 'Isi nama penilai dahulu.'; return; }
    const senarai = ubah.map(b => {
      const l = asal.get(b.dataset.kelas), r = { tarikh: tarikhIsi, kelas: b.dataset.kelas, penuh: l && K.sah(l) ? l.penuh : K.PENUH, penilai: nama, catatan: nilai(b).c };
      b.querySelectorAll('[data-k]').forEach(i => { const v = i.value.trim(), n = Number(v); if (v === '' || !Number.isInteger(n) || n < 0 || n > +i.dataset.had) { salah.push(i); i.setAttribute('aria-invalid', true); } r[i.dataset.k] = n; });
      return r;
    });
    if (salah.length) { salah[0].focus(); $('i-status').textContent = 'Semak ruang bertanda merah. Ketiga-tiga markah perlu diisi, nombor bulat dan tidak melebihi had.'; return; }
    $('i-simpan').disabled = true; $('i-status').textContent = 'Menyimpan...';
    try {
      await D.simpanMarkah(senarai);
      localStorage.setItem(INGAT, nama);
      senarai.forEach(r => asal.set(r.kelas, r)); lukisIsi();
      maklum(`Markah ${senarai.length} kelas sudah disimpan.`);
      if (tarikhIsi < p.dari || tarikhIsi > p.hingga) pilih('minggu', K.tempoh('minggu', tarikhIsi));
    } catch (x) { $('i-status').textContent = ralat(x); }
    $('i-simpan').disabled = false;
  };
  addEventListener('beforeunload', e => { if (kotor()) e.preventDefault(); });

  // ---------- tetapan ----------
  let tetKotor = false, tetAsas = [];
  function isiTetapan() { if (tetKotor) return; tetAsas = tet.kelas; $('s-kelas').value = tet.kelas.map(K.nama).join('\n'); }
  $('s-penuh').onclick = () => { $('s-kelas').value = [1, 2, 3, 4, 5, 6].flatMap(t => ['I', 'K', 'P'].map(x => `Tahun ${t} ${x}`)).join('\n'); tetKotor = true; maklum('Semak senarai ini, kemudian tekan Simpan tetapan.'); };
  $('f-tetapan').oninput = () => { tetKotor = true; };
  $('f-tetapan').onsubmit = async e => {
    e.preventDefault();
    // Kelas yang sudah ada kekal dengan ID lamanya, supaya markah lama tidak terputus walaupun ejaannya dikemaskan.
    const sama = new Map(tet.kelas.map(k => [K.nama(k).toUpperCase(), k])), kelas = [...new Map($('s-kelas').value.split('\n').map(x => K.nama(x.replace(/\s+/g, ' ').trim().toUpperCase())).filter(Boolean).map(x => [x.toUpperCase(), sama.get(x.toUpperCase()) || x.replace(/^Tahun /, '')])).values()];
    // Kelas yang guru tambah semasa pentadbir sedang menyunting tidak boleh hilang.
    kelas.push(...tet.kelas.filter(k => !tetAsas.includes(k) && !kelas.some(x => K.nama(x).toUpperCase() === K.nama(k).toUpperCase())));
    if (kelas.length > 80) return maklum('Had senarai ialah 80 kelas.');
    const pelik = kelas.find(x => x.includes('/') || x.length > 40);
    if (pelik) return maklum(`Nama kelas "${pelik}" tidak boleh ada tanda / dan mesti 40 aksara ke bawah.`);
    const b = $('s-simpan'); b.disabled = true; b.textContent = 'Menyimpan...';
    try { await D.simpanTetapan({ kelas }); tetKotor = false; isiTetapan(); maklum(`Tetapan sudah disimpan: ${kelas.length} kelas.`); b.textContent = 'Sudah disimpan'; } catch (x) { maklum(ralat(x), true); b.textContent = 'Simpan tetapan'; }
    b.disabled = false; setTimeout(() => { b.textContent = 'Simpan tetapan'; }, 3000);
  };
  function lukisPengguna(s) {
    $('pengguna').innerHTML = [...s].sort((a, b) => a.nama.localeCompare(b.nama)).map(u => `<div class="pg"><span><b>${esc(u.nama)}</b><small>${esc(u.emel)}</small></span><select data-id="${esc(u.id)}" aria-label="Peranan ${esc(u.nama)}"${u.id === saya.id ? ' disabled' : ''}>${Object.entries(PERANAN).map(([k, v]) => `<option value="${k}"${k === u.peranan ? ' selected' : ''}>${v}</option>`).join('')}</select></div>`).join('');
  }
  $('pengguna').onchange = async e => { try { await D.tukarPeranan(e.target.dataset.id, e.target.value); maklum('Peranan sudah ditukar.'); } catch (x) { maklum(ralat(x), true); } };

  D.padaPin(ada => { adaPin = ada; $('pin-status').textContent = ada ? 'PIN sudah ditetapkan.' : 'PIN belum ditetapkan, jadi hanya pentadbir boleh mengubah dan memadam.'; });
  $('f-pin').onsubmit = async e => {
    e.preventDefault(); const x = $('s-pin').value.trim();
    if (x.length < 6) return maklum('PIN perlu sekurang-kurangnya 6 aksara.');
    $('s-pin-ok').disabled = true;
    try { await D.tetapkanPin(x); $('s-pin').value = ''; maklum('PIN baharu sudah ditetapkan.'); } catch (y) { maklum(ralat(y), true); }
    $('s-pin-ok').disabled = false;
  };

  // ---------- reset ----------
  let akanReset = [];
  const tutupReset = () => { akanReset = []; $('r-sah').hidden = true; $('r-taip').value = ''; $('r-ya').disabled = true; };
  $('r-dari').value = $('r-hingga').value = kini();
  $('f-reset').onchange = e => {
    if (e.target.id === 'r-taip') return;
    const s = $('r-skop').value; $('r-dari-k').hidden = s === 'semua'; $('r-hingga-k').hidden = s !== 'julat'; $('r-dari-n').textContent = s === 'julat' ? 'Dari' : 'Tarikh';
    tutupReset();
  };
  $('r-taip').oninput = () => { $('r-ya').disabled = !akanReset.length || $('r-taip').value.trim().toUpperCase() !== 'RESET'; };
  $('r-semak').onclick = async () => {
    const s = $('r-skop').value, th = $('r-tahap').value, dari = s === 'semua' ? '0000-00-00' : $('r-dari').value, hingga = s === 'semua' ? '9999-99-99' : s === 'julat' ? $('r-hingga').value : dari;
    tutupReset();
    if (!dari || !hingga) return maklum('Pilih tarikh dahulu.');
    if (dari > hingga) return maklum('Tarikh Dari mesti sebelum tarikh Hingga.');
    $('r-semak').disabled = true;
    try {
      const r = (await D.ambilMarkah(dari, hingga)).filter(x => !th || K.tahap(x.kelas) === th).sort((a, b) => a.tarikh.localeCompare(b.tarikh) || a.kelas.localeCompare(b.kelas, 'ms', { numeric: true }));
      // Pilihan mungkin sudah ditukar semasa menunggu; jangan tawarkan padam untuk pilihan yang lama.
      if (s === $('r-skop').value && th === $('r-tahap').value && (s === 'semua' || dari === $('r-dari').value && (s === 'hari' || hingga === $('r-hingga').value))) {
        akanReset = r; $('r-sah').hidden = false; $('r-akhir').hidden = !r.length; $('r-ya').textContent = `Padam ${r.length} rekod`;
        $('r-kira').textContent = r.length ? `${r.length} rekod akan dipadam, dari ${K.papar(r[0].tarikh)} hingga ${K.papar(r.at(-1).tarikh)}: ${[...new Set(r.map(x => K.nama(x.kelas)))].join(', ')}.` : 'Tiada rekod untuk pilihan ini.';
      }
    } catch (x) { maklum(ralat(x), true); }
    $('r-semak').disabled = false;
  };
  $('f-reset').onsubmit = async e => {
    e.preventDefault(); if ($('r-ya').disabled) return;
    if (kotor()) return maklum('Ada markah yang belum disimpan di Isi markah. Simpan atau buang dahulu.');
    const r = akanReset; $('r-ya').disabled = true;
    unduh(K.salinan(r), `salinan-sebelum-reset-${kini()}.csv`);
    try { await D.padamBanyak(r.map(x => x.id)); tutupReset(); muatIsi(); maklum(`${r.length} rekod sudah dipadam. Salinannya ada dalam folder Downloads.`); } catch (x) { tutupReset(); maklum(`${ralat(x)} Tekan Semak rekod untuk lihat baki.`, true); }
  };

  // ---------- log masuk ----------
  const SALAH = 'Emel atau kata laluan tidak betul. Kalau lupa, tulis emel dan tekan Lupa kata laluan.';
  const PESAN = { 'auth/network-request-failed': 'Tiada sambungan internet. Cuba lagi.', 'auth/user-disabled': 'Akaun ini sudah dinyahaktifkan.', 'auth/email-already-in-use': 'Emel ini sudah berdaftar. Log masuk sahaja.', 'auth/weak-password': 'Guna kata laluan sekurang-kurangnya 8 aksara.', 'auth/invalid-email': 'Alamat emel tidak sah.', 'auth/too-many-requests': 'Terlalu banyak cubaan. Tunggu beberapa minit.', 'auth/operation-not-allowed': 'Login emel belum dihidupkan dalam Firebase.', 'auth/invalid-credential': SALAH, 'auth/wrong-password': SALAH, 'auth/user-not-found': SALAH };
  const kata = t => { $('mk-kata').textContent = t; }, gagal = x => { console.error(x); kata(PESAN[x?.code] || 'Tidak berjaya. Semak internet dan cuba lagi.'); };
  $('f-buka').onsubmit = async e => {
    e.preventDefault(); $('pin-ok').disabled = true; $('pin-kata').textContent = 'Sebentar...';
    try { await D.bukaPin($('pin').value.trim()); } catch (x) { console.error(x); $('pin-kata').textContent = x?.code === 'auth/too-many-requests' ? PESAN[x.code] : x?.code === 'auth/network-request-failed' ? 'Semak internet dan cuba lagi.' : 'PIN tidak betul.'; }
    $('pin-ok').disabled = false;
  };
  $('d-pin').onclose = () => { selepasPin = null; };
  let daftar = false;
  const mod = d => { daftar = d; $('mk-nama-k').hidden = !d; $('mk-lupa').hidden = d; $('mk-tajuk').textContent = d ? 'Daftar akaun' : 'Log masuk pentadbir'; $('mk-hantar').textContent = d ? 'Daftar' : 'Log masuk'; $('mk-tukar').textContent = d ? 'Sudah ada akaun' : 'Daftar akaun'; $('mk-laluan').autocomplete = d ? 'new-password' : 'current-password'; kata(''); };
  let tujuan = ''; // halaman yang dibuka sebaik sahaja login berjaya
  function mintaMasuk(ke) { tujuan = ke; if (D.demo) return D.masukDemo(); mod(false); $('mk-laluan').value = ''; $('mk-tunjuk').checked = false; $('mk-laluan').type = 'password'; $('d-masuk').showModal(); }
  $('b-masuk').onclick = () => mintaMasuk('');
  $('m-reset').onclick = e => {
    if (pentadbir()) return;
    e.preventDefault();
    if (saya.peranan === 'menunggu') return maklum('Akaun anda belum diluluskan oleh pentadbir.');
    mintaMasuk('reset');
  };
  $('mk-tunjuk').onchange = () => { $('mk-laluan').type = $('mk-tunjuk').checked ? 'text' : 'password'; };
  $('f-laluan').onsubmit = async e => {
    e.preventDefault(); const lama = $('kl-lama').value, baru = $('kl-baru').value, tulis = t => { $('kl-kata').textContent = t; };
    if (!lama || !baru) return tulis('Isi kedua-dua ruang dahulu.');
    if (baru.length < 8) return tulis(PESAN['auth/weak-password']);
    $('kl-ok').disabled = true; tulis('Sebentar...');
    try { await D.tukarLaluan(lama, baru); $('f-laluan').reset(); $('kl-pengguna').value = saya.emel; tulis(''); maklum('Kata laluan sudah ditukar.'); } catch (x) { console.error(x); tulis(['auth/invalid-credential', 'auth/wrong-password'].includes(x?.code) ? 'Kata laluan sekarang tidak betul.' : PESAN[x?.code] || 'Tidak berjaya. Semak internet dan cuba lagi.'); }
    $('kl-ok').disabled = false;
  };
  $('mk-tukar').onclick = () => mod(!daftar);
  $('b-keluar').onclick = () => { if (kotor()) return maklum('Simpan atau buang markah yang belum disimpan dahulu.'); D.keluar(); };
  $('mk-lupa').onclick = async () => { const m = $('mk-emel').value.trim(); if (!m) return kata('Tulis emel anda dahulu.'); try { await D.lupa(m); kata('Kalau emel ini berdaftar, pautan menukar kata laluan sudah dihantar. Semak folder Spam juga.'); } catch (x) { gagal(x); } };
  $('f-masuk').onsubmit = async e => {
    e.preventDefault();
    const nama = $('mk-nama').value.trim(), emel = $('mk-emel').value.trim(), laluan = $('mk-laluan').value;
    if (!emel || !laluan || daftar && !nama) return kata('Isi semua ruang dahulu.');
    if (daftar && laluan.length < 8) return kata(PESAN['auth/weak-password']);
    $('mk-hantar').disabled = true; kata('Sebentar...');
    try { await (daftar ? D.daftar(nama, emel, laluan) : D.masuk(emel, laluan)); $('mk-laluan').value = ''; $('d-masuk').close(); } catch (x) { gagal(x); }
    $('mk-hantar').disabled = false;
  };
  document.querySelectorAll('[data-tutup]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

  // ---------- mula ----------
  $('demo').hidden = !D.demo;
  $('i-tarikh').value = $('i-tarikh').max = kini();
  $('i-penilai').value = localStorage.getItem(INGAT) || '';
  buka(); maklum('Memuatkan...', true);
  D.padaSaya(u => {
    saya = u;
    $('b-masuk').hidden = pentadbir() || u.peranan === 'menunggu'; $('b-keluar').hidden = !u.id; $('b-keluar').textContent = u.peranan === 'pin' ? 'Kunci semula' : 'Log keluar';
    $('akaun-nama').textContent = u.id ? `${u.nama}${u.peranan === 'menunggu' ? ' (menunggu kelulusan)' : ''}` : '';
    $('m-tetapan').hidden = !pentadbir(); $('kl-emel').textContent = $('kl-pengguna').value = pentadbir() ? u.emel : '';
    if (u.id && !D.demo && !$('i-penilai').value) $('i-penilai').value = u.nama;
    hentiPengguna?.(); hentiPengguna = null;
    if (pentadbir()) hentiPengguna = D.padaPengguna(lukisPengguna, console.error);
    if (pentadbir() && tujuan) { location.hash = tujuan; tujuan = ''; }
    buka(); if (!kotor()) lukisIsi(); else kemasKunci(); lukis();
    if (bolehUbah() && $('d-pin').open) { const f = selepasPin; $('d-pin').close(); f?.(); }
  });
  let dahulu;
  D.padaTetapan(async t => {
    tet = t; isiTetapan();
    if (!dahulu) {
      dahulu = true; maklum('');
      muatIsi();
      const akhir = await D.tarikhTerkini(kini()).catch(e => { maklum(ralat(e), true); return ''; });
      pilih('minggu', K.tempoh('minggu', akhir || kini()));
    } else { lukisKekal(); lukis(); }
  }, e => maklum(ralat(e), true));
})();
