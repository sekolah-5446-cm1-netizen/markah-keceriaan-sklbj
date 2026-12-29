# Sistem Markah Keceriaan Kelas, SK LB Johnson

Halaman web statik (GitHub Pages) dengan Firebase untuk data. Tiada Apps Script, tiada build step.

- **Guru** buka link dan terus isi markah. Tiada login.
- **Mengubah dan memadam** markah perlukan PIN.
- **Pentadbir** log masuk untuk menetapkan senarai kelas dan PIN sahaja.

Selagi `konfig.js` kosong, sistem berjalan dalam **mod demo** dengan data contoh (PIN demo `123456`).

## Pasang

1. [Firebase](https://console.firebase.google.com): cipta project baharu, plan Spark (percuma). Jangan guna project laporan guru bertugas, sebab rules kedua-dua sistem berlainan.
2. Authentication > Sign-in method > hidupkan **Email/Password**.
3. Firestore Database > Create database (production mode). Tab **Rules**: tampal isi `firestore.rules`, kemudian **Publish**.
4. Project settings > Your apps > Web. Salin nilai `firebaseConfig` ke dalam `konfig.js`.
5. GitHub: repository ini perlu **public** untuk Pages percuma. Settings > Pages > Deploy from a branch > `main` / `(root)`.
6. Buka link, tekan **Pentadbir** > **Daftar akaun** dan daftar segera. **Akaun pertama menjadi pentadbir.**
7. Di **Tetapan**: isi senarai kelas dan tetapkan PIN.
8. Google Site: buang embed Apps Script lama di halaman Dashboard Keceriaan, dan embed link GitHub Pages.

## Yang perlu tahu

- Kriteria: Kebersihan 20, Keceriaan 20, Sahsiah 10. Kalau berubah, tukar `KRITERIA` dalam `kira.js` dan markah penuh dalam `firestore.rules`.
- Tahun 1 hingga 3 ialah Tahap 1, Tahun 4 hingga 6 ialah Tahap 2.
- Semua markah, catatan dan nama penilai boleh dibaca oleh sesiapa yang ada link. Jangan tulis nama murid dalam catatan.
- Sesiapa yang ada link juga boleh mengisi markah bagi kelas yang belum dinilai pada sesuatu tarikh.
- PIN dikuatkuasakan oleh Firebase, bukan oleh halaman. Kalau PIN bocor, tetapkan PIN baharu; PIN lama terus terbatal.
- Repository ini menyimpan kod sahaja. Jangan muat naik markah atau PIN ke sini.

## Fail

| Fail | Kegunaan |
|---|---|
| `index.html`, `gaya.css`, `app.js` | Paparan dan borang |
| `kira.js` | Pengiraan ranking, purata, CSV dan teks WhatsApp |
| `data.js` | Sambungan Firebase, dan data contoh mod demo |
| `konfig.js` | Tetapan project Firebase |
| `firestore.rules` | Kawalan akses data |
| `firebase.js` | Memuatkan Firebase JS SDK 12.19.0 dari CDN Google |
| `docs/` | PRD, TRD, AFD, DBD, BSD dan IPD |
| `tests/` | Ujian pengiraan, rules dan aliran penuh |

## Ujian

`docs/` dan `tests/` ada dalam zip projek dan belum dimuat naik ke repository ini. Perlu Node 22, Java 21 dan Chrome: `cd tests && npm install && npm test`
