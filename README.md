# bangso.

PWA prestasi TikTok @bangsoreview: angka mingguan, trend, kandungan, TikTok Shop dan senarai semua posting.

Repo ni simpan kod sahaja. Angka disimpan dalam Google Sheet **Bangso TikTok DB** dan app baca setiap tab terus sebagai CSV (endpoint `gviz`), tanpa token atau setup.

## Syarat Sheet

Sheet mesti dikongsi sebagai **Anyone with the link: Viewer** (Share > General access). Sesiapa yang ada link Sheet boleh baca angka. Kalau akses tu ditutup, app tunjuk "Data tak dapat dimuatkan" dan guna data simpanan terakhir.

`apps-script/Code.gs` ialah pilihan lama (API bertoken) dan tak diguna oleh app sekarang.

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
