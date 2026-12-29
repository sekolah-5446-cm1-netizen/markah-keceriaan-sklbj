// Lapisan data: Firebase kalau konfig.js sudah diisi, data contoh dalam memori kalau belum.
(() => {
  const K = window.KONFIG || {};
  const demo = !K.firebase?.projectId;
  const TETAPAN_ASAL = { kelas: [] };
  const TETAMU = { id: '', nama: '', peranan: 'tetamu' };

  if (demo) {
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let tetapan = { ...TETAPAN_ASAL, kelas: [1, 2, 3, 4, 5, 6].flatMap(t => ['I', 'K', 'P'].map(x => `${t} ${x}`)) };
    const markah = new Map();
    const isnin = new Date(); isnin.setHours(0, 0, 0, 0); isnin.setDate(isnin.getDate() - (isnin.getDay() + 6) % 7);
    for (let m = 7; m >= 0; m--) tetapan.kelas.forEach((kelas, i) => {
      if (m === 0 && i === 17) return;
      const t = new Date(isnin); t.setDate(t.getDate() - m * 7);
      const g = (a, b) => (i * a + m * b + i * m) % 7;
      const r = { tarikh: iso(t), kelas, bersih: 20 - g(3, 2), ceria: 20 - g(2, 5), sahsiah: 10 - g(4, 3) % 4, penuh: { ...KIRA.PENUH }, penilai: 'Guru Contoh', catatan: i === 3 && m === 0 ? 'Sudut bacaan belum disusun.' : '' };
      markah.set(`${r.tarikh}_${kelas}`, r);
    });
    const dengar = new Set(), siar = () => dengar.forEach(f => f());
    const langgan = f => { dengar.add(f); queueMicrotask(f); return () => dengar.delete(f); };
    let pengguna = [{ id: 'saya', nama: 'Pentadbir Demo', emel: 'demo@contoh.my', peranan: 'pentadbir' }, { id: 'b', nama: 'Guru Contoh', emel: 'guru@contoh.my', peranan: 'menunggu' }];
    let pin = '123456', lapor;
    window.DATA = {
      demo,
      padaSaya: f => { lapor = f; f(TETAMU); },
      padaPin: f => f(true),
      bukaPin: async x => { if (x !== pin) throw { code: 'auth/invalid-credential' }; lapor({ id: 'pin', nama: '', peranan: 'pin' }); },
      tetapkanPin: async x => { pin = x; },
      tukarLaluan: async () => {},
      masukDemo: () => lapor(pengguna[0]),
      keluar: async () => lapor(TETAMU),
      padaTetapan: f => langgan(() => f(tetapan)),
      padaMarkah: (dari, hingga, f) => langgan(() => f([...markah].filter(([, r]) => r.tarikh >= dari && r.tarikh <= hingga).map(([id, r]) => ({ id, ...r })))),
      tarikhTerkini: async () => [...markah.values()].map(r => r.tarikh).sort().at(-1) || '',
      simpanMarkah: async senarai => { senarai.forEach(r => markah.set(`${r.tarikh}_${r.kelas}`, r)); siar(); },
      padamMarkah: async id => { markah.delete(id); siar(); },
      ambilMarkah: async (dari, hingga) => [...markah].filter(([, r]) => r.tarikh >= dari && r.tarikh <= hingga).map(([id, r]) => ({ id, ...r })),
      padamBanyak: async ids => { ids.forEach(id => markah.delete(id)); siar(); },
      simpanTetapan: async t => { tetapan = t; siar(); },
      tambahKelas: async k => { tetapan = { ...tetapan, kelas: [...tetapan.kelas, k] }; siar(); },
      padaPengguna: f => langgan(() => f(pengguna)),
      tukarPeranan: async (id, peranan) => { pengguna = pengguna.map(p => p.id === id ? { ...p, peranan } : p); siar(); }
    };
    return;
  }

  const app = FB.initializeApp(K.firebase), auth = FB.getAuth(app);
  auth.languageCode = 'ms';
  const fs = FB.initializeFirestore(app, { localCache: FB.memoryLocalCache() });
  if (K.emulator) { FB.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); FB.connectFirestoreEmulator(fs, '127.0.0.1', 8085); }
  const cap = d => ({ ...d, _oleh: auth.currentUser?.uid || 'tetamu', _masa: FB.serverTimestamp() });
  const bersih = ({ _oleh, _masa, ...r }) => r;
  let mendaftar = false, ikutSaya = () => {}, akaunPin = null;
  const akaunJenisPin = u => /^pin-[a-z0-9]+@/.test(u.email || '');

  // Akaun pertama menjadi pentadbir; akaun lain menunggu kelulusan.
  const ciptaPengguna = (user, nama) => FB.runTransaction(fs, async tx => {
    const mula = FB.doc(fs, 'sistem', 'mula'), saya = FB.doc(fs, 'pengguna', user.uid);
    const [m, s] = [await tx.get(mula), await tx.get(saya)];
    if (s.exists()) return;
    tx.set(saya, { nama, emel: user.email, peranan: m.exists() ? 'menunggu' : 'pentadbir', didaftar: FB.serverTimestamp() });
    if (!m.exists()) tx.set(mula, { uid: user.uid });
  });

  window.DATA = {
    demo,
    padaSaya(f) {
      let henti;
      ikutSaya = u => {
        henti?.(); henti = null;
        if (!u) return f(TETAMU);
        // PIN yang sudah ditukar oleh pentadbir terus terbatal di sini dan dalam rules.
        if (akaunJenisPin(u)) {
          henti = FB.onSnapshot(FB.doc(fs, 'tetapan', 'pin'), s => { if (s.data()?.uid === u.uid) f({ id: u.uid, nama: '', peranan: 'pin' }); else if (!s.metadata.fromCache) FB.signOut(auth); }, e => { console.error(e); f(TETAMU); });
          return;
        }
        henti = FB.onSnapshot(FB.doc(fs, 'pengguna', u.uid), s => {
          if (s.exists()) f({ id: u.uid, ...s.data() });
          // Pendaftaran terputus separuh jalan: cipta rekodnya sekarang.
          else if (!s.metadata.fromCache) ciptaPengguna(u, u.displayName || u.email).catch(console.error);
        }, e => { console.error(e); f(TETAMU); });
      };
      FB.onAuthStateChanged(auth, u => { if (!mendaftar) ikutSaya(u); });
    },
    padaTetapan: (f, g) => FB.onSnapshot(FB.doc(fs, 'tetapan', 'umum'), s => f(s.exists() ? bersih(s.data()) : TETAPAN_ASAL), g),
    padaMarkah: (dari, hingga, f, g) => FB.onSnapshot(
      FB.query(FB.collection(fs, 'markah'), FB.where('tarikh', '>=', dari), FB.where('tarikh', '<=', hingga)),
      q => f(q.docs.map(d => ({ id: d.id, ...bersih(d.data()) }))), g),
    async tarikhTerkini(kini) {
      const q = await FB.getDocs(FB.query(FB.collection(fs, 'markah'), FB.where('tarikh', '<=', kini), FB.orderBy('tarikh', 'desc'), FB.limit(1)));
      return q.docs[0]?.data().tarikh || '';
    },
    simpanMarkah(senarai) {
      const b = FB.writeBatch(fs);
      senarai.forEach(r => b.set(FB.doc(fs, 'markah', `${r.tarikh}_${r.kelas}`), cap(r)));
      return b.commit();
    },
    padamMarkah: id => FB.deleteDoc(FB.doc(fs, 'markah', id)),
    ambilMarkah: async (dari, hingga) => (await FB.getDocs(FB.query(FB.collection(fs, 'markah'), FB.where('tarikh', '>=', dari), FB.where('tarikh', '<=', hingga)))).docs.map(d => ({ id: d.id, ...bersih(d.data()) })),
    async padamBanyak(ids) {
      for (let i = 0; i < ids.length; i += 100) { const b = FB.writeBatch(fs); ids.slice(i, i + 100).forEach(id => b.delete(FB.doc(fs, 'markah', id))); await b.commit(); }
    },
    // Transaksi, supaya dua guru yang menambah serentak tidak memadam kelas satu sama lain.
    tambahKelas: k => FB.runTransaction(fs, async tx => {
      const u = FB.doc(fs, 'tetapan', 'umum'), l = (await tx.get(u)).data()?.kelas || [];
      if (!l.some(x => KIRA.nama(x).toUpperCase() === KIRA.nama(k).toUpperCase())) tx.set(u, cap({ kelas: [...l, k] }));
    }),
    simpanTetapan: t => FB.setDoc(FB.doc(fs, 'tetapan', 'umum'), cap(t)),
    padaPengguna: (f, g) => FB.onSnapshot(FB.collection(fs, 'pengguna'), q => f(q.docs.map(d => ({ id: d.id, ...d.data() }))), g),
    tukarPeranan: (id, peranan) => FB.updateDoc(FB.doc(fs, 'pengguna', id), { peranan }),
    padaPin: f => FB.onSnapshot(FB.doc(fs, 'tetapan', 'pin'), s => { akaunPin = s.data()?.emel || null; f(!!akaunPin); }, console.error),
    async bukaPin(pin) {
      await FB.setPersistence(auth, FB.browserSessionPersistence); // terkunci semula apabila tab ditutup
      await FB.signInWithEmailAndPassword(auth, akaunPin, pin);
    },
    // Setiap PIN baharu ialah akaun baharu, jadi PIN lama terbatal serta-merta dan tidak perlu diingat untuk menukarnya.
    async tetapkanPin(pin) {
      const lain = FB.initializeApp(K.firebase, 'pin-' + Date.now()), a = FB.initializeAuth(lain, { persistence: FB.inMemoryPersistence });
      if (K.emulator) FB.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
      const rawak = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(36)).join('');
      const { user } = await FB.createUserWithEmailAndPassword(a, `pin-${rawak}@${K.firebase.projectId}.firebaseapp.com`, pin);
      await FB.setDoc(FB.doc(fs, 'tetapan', 'pin'), cap({ uid: user.uid, emel: user.email }));
      await FB.signOut(a);
    },
    async masuk(emel, laluan) { await FB.setPersistence(auth, FB.browserLocalPersistence); await FB.signInWithEmailAndPassword(auth, emel, laluan); },
    async daftar(nama, emel, laluan) {
      mendaftar = true;
      try {
        await FB.setPersistence(auth, FB.browserLocalPersistence);
        const { user } = await FB.createUserWithEmailAndPassword(auth, emel, laluan);
        await FB.updateProfile(user, { displayName: nama });
        await ciptaPengguna(user, nama);
      } finally { mendaftar = false; if (auth.currentUser) ikutSaya(auth.currentUser); }
    },
    async tukarLaluan(lama, baharu) {
      const u = auth.currentUser;
      await FB.reauthenticateWithCredential(u, FB.EmailAuthProvider.credential(u.email, lama));
      await FB.updatePassword(u, baharu);
    },
    lupa: emel => FB.sendPasswordResetEmail(auth, emel),
    keluar: () => FB.signOut(auth)
  };
})();
