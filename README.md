# bangso.

PWA prestasi TikTok @bangsoreview: angka mingguan, trend, kandungan, TikTok Shop dan senarai semua posting.

Repo ni simpan kod sahaja. Angka disimpan dalam Google Sheet **Bangso TikTok DB**.

## Cara app baca Sheet

1. **API Apps Script bertoken (utama).** `apps-script/Code.gs` dipasang pada Sheet dan dideploy sebagai web app. URL `/exec` dan token disimpan dalam setiap peranti (Settings > Sambungan bertoken, atau link `#setup=URL|TOKEN`). Sheet boleh kekal **Restricted**.
2. **CSV terbuka (sandaran sementara).** Kalau peranti belum ada token, app baca setiap tab melalui endpoint `gviz`. Ini hanya jalan bila Sheet dikongsi "Anyone with the link", dan bermaksud sesiapa yang ada ID Sheet (ada dalam repo public ni) boleh baca semua angka termasuk RM. Tutup perkongsian Sheet sebaik semua peranti guna token, kemudian buang `SHEET` dan `tab()` dari `app.js`.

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
| nota | Kesimpulan dan langkah seterusnya di skrin Ringkasan: `bahagian` (kesimpulan / langkah), `urutan`, `teks`, `tarikh` |

### Peraturan zaman dan kategori

- `urutan_grid` 1 ialah posting paling baru. Zaman dikira ikut susunan grid, dan **zaman terakhir ialah zaman "baru"** yang dipakai oleh semua kiraan dan tajuk. Untuk mula tempoh baharu (cth. `Jan–Jun 2027`), label posting baru dengan zaman tu; app ikut sendiri.
- Kategori utama (carta bahagian, jadual gaya) ialah 5 atau 4 kategori dengan views tertinggi dalam zaman baru, bukan senarai tetap.

### Teks nota

`teks` boleh guna `**tebal**` dan token yang diganti dengan angka terkini: `{baru}`, `{carian}`, `{ringkas.<lajur>}`, `{ring.<lajur>}` (tab ringkasan), `{kat10.<KATEGORI>}`, `{median.<KATEGORI>}`, `{gaya.<KOD>.<KATEGORI>}`. Token yang tak dikenali jadi `—`. Ayat yang bukan angka (cth. nama video dalam 10 teratas) tak dikemas kini sendiri: kemas kini baris dan `tarikh` bila analisis berubah.

Data dikemas kini setiap Isnin oleh tugas berjadual Claude yang membaca TikTok Studio dan TikTok Shop melalui iPhone Mirroring.

## Fail

- `index.html`, `app.js`: app (tanpa library, carta SVG sendiri)
- `calcs.js`: kiraan dari senarai posting (median, kategori, zaman, gaya, taburan)
- `styles.css`: tema baki. (navy, biru brand, Inter); `bangso.css`: komponen tambahan
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA, boleh dibuka offline dengan data terakhir
