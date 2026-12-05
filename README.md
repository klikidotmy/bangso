# bangso.

PWA prestasi TikTok @bangsoreview: angka mingguan, trend, kandungan, TikTok Shop dan senarai semua posting.

Repo ni simpan kod sahaja. Angka disimpan dalam Google Sheet **Bangso TikTok DB** dan dibaca melalui Apps Script. URL Apps Script dan token disimpan dalam pelayar telefon, bukan dalam repo.

## Setup backend (sekali sahaja)

1. Buka Google Sheet **Bangso TikTok DB**, pergi ke Extensions > Apps Script.
2. Padam kod contoh, tampal isi `apps-script/Code.gs`, simpan.
3. Pilih fungsi `setup` dan tekan Run. Luluskan kebenaran. Salin token dari Execution log.
4. Deploy > New deployment > Web app. Execute as: **Me**. Who has access: **Anyone**. Deploy dan salin URL yang berakhir dengan `/exec`.
5. Buka app, tampal URL dan token, tekan Sambung. Dalam Settings, tekan "Copy link setup" untuk sambung peranti lain dengan satu link.

Kemas kini kod Apps Script nanti: Deploy > Manage deployments > edit > Version: New version. Jangan buat New deployment, sebab URL akan bertukar.

Kalau token bocor, jalankan `rotateToken()` dan masukkan token baru dalam app.

## Struktur Sheet

Setiap tab jadi satu senarai dalam app. Baris 1 ialah nama lajur.

| Tab | Isi |
|---|---|
| mingguan | Satu baris setiap minggu: views, likes, komen, share, profile views, rewards, followers, GMV, item, impression, klik, komisen, pembeli |
| akaun | Angka TikTok Studio untuk 7, 28 dan 365 hari |
| ringkasan | Followers, penonton unik dan baru 28 hari, negara penonton |
| shop | TikTok Shop 7 hari terkini |
| produk, video_gmv | Produk dan video GMV teratas 7 hari |
| trafik, demografi, top_followers | Sumber trafik, jantina dan umur, video yang bawa followers |
| posts | Semua posting di grid profil: tajuk cover, views, kategori, zaman, gaya |

Data dikemas kini setiap Isnin oleh tugas berjadual Claude yang membaca TikTok Studio dan TikTok Shop melalui iPhone Mirroring.

## Fail

- `index.html`, `app.js`: app (tanpa library, carta SVG sendiri)
- `calcs.js`: kiraan dari senarai posting (median, kategori, zaman, gaya, taburan)
- `styles.css`: tema baki. (navy, biru brand, Inter); `bangso.css`: komponen tambahan
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA, boleh dibuka offline dengan data terakhir
