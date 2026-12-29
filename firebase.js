// Firebase SDK terus dari CDN rasmi Google. Untuk naik taraf, tukar nombor versi di ketiga-tiga baris.
import * as app from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import * as auth from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
import * as firestore from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';
window.FB = { ...app, ...auth, ...firestore };
