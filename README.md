# bangso.

PWA affiliate TikTok @bangsoreview. Tiga soalan setiap minggu:

1. **Bulan ni** dapat berapa (komisen; "rewards" TikTok Studio dan komisen TikTok Shop ialah angka yang sama, app guna rewards yang tepat ke sen), berapa video dipost, RM setiap video, dan rekod prestasi akaun setiap bulan.
2. **Buat** apa seterusnya: produk yang jual dengan video masih sikit, video yang patut diulang angle, kategori yang patut dihentikan.
3. **Produk** mana yang betul-betul bayar sepanjang masa.

Apps dibuka terus pada **bulan**: pilih bulan di topbar (tab Ringkasan dan Produk). Bulan dikira dari minggu yang tarikh akhirnya jatuh dalam bulan tu (followers ikut minggu terakhir); chip "Bulan lengkap" keluar bila minggu seterusnya akan jatuh dalam bulan lain. Bulan dibanding ikut purata seminggu supaya bulan berjalan tak nampak jatuh. Data mingguan ada dalam jadual "Minggu dalam bulan ni". Graf bulanan tunjuk 24 bulan terkini; jadual rekod simpan semua.

Tab **Analisis** simpan analisis views, kategori, gaya, penonton dan TikTok Shop untuk strategi bulanan.

Repo ni simpan kod sahaja. Angka disimpan dalam Google Sheet **Bangso TikTok DB**.

## Cara app baca Sheet

1. **API Apps Script bertoken (utama).** `apps-script/Code.gs` dipasang pada Sheet dan dideploy sebagai web app. URL `/exec` dan token disimpan dalam setiap peranti (Settings > Sambungan bertoken, atau link `#setup=URL|TOKEN`). Sheet boleh kekal **Restricted**.
2. **CSV terbuka (sandaran sementara).** Kalau peranti belum ada token, app baca setiap tab melalui endpoint `gviz`. Ini hanya jalan bila Sheet dikongsi "Anyone with the link", dan bermaksud sesiapa yang ada ID Sheet (ada dalam repo public ni) boleh baca semua angka termasuk RM. Tutup perkongsian Sheet sebaik semua peranti guna token, kemudian buang `SHEET` dan `tab()` dari `app.js`.

## Struktur Sheet

Setiap tab jadi satu senarai dalam app. Baris 1 ialah nama lajur.

| Tab | Isi |
|---|---|
| mingguan | Satu baris setiap minggu: views, likes, komen, share, profile views, rewards, followers, GMV, item, impression, klik, komisen, pembeli, **video_dipost** |
| akaun | Angka TikTok Studio untuk 7, 28 dan 365 hari |
| ringkasan | Followers, penonton unik dan baru 28 hari, negara penonton |
| shop | TikTok Shop 7 hari terkini |
| produk, video_gmv | Produk dan video GMV teratas 7 hari |
| trafik, demografi, top_followers | Sumber trafik, jantina dan umur, video yang bawa followers |
| posts | Semua posting di grid profil: tajuk cover, views, kategori, zaman, gaya |
| produk_mingguan | **Tambah, jangan timpa.** Satu baris setiap produk setiap minggu: `minggu_akhir`, `produk`, `gmv_rm`, `unit` |
| video_mingguan | **Tambah, jangan timpa.** Satu baris setiap video GMV setiap minggu: `minggu_akhir`, `video`, `produk`, `gmv_rm`, `views` |
| produk_info | Satu baris setiap produk: `produk` (nama sama macam produk_mingguan), `kategori`, `kata_kunci` (dipisah `\|`, dipadan dengan tajuk cover untuk kira bilangan video) |
| tetapan | `kunci`, `nilai`: `sasaran_video_seminggu` |
| harian | Satu baris sehari dari export TikTok Studio: `tarikh`, `views`, `profile_views`, `likes`, `komen`, `share`, `followers`, `followers_ubah`, `penonton`, `penonton_baru`. Tambah hari baru, jangan ulang tarikh yang dah ada |
| video_teratas | Video teratas sepanjang masa dari export Content: `dikemaskini`, `tajuk`, `link`, `tarikh_post` (dikira dari ID video), `views`, `likes`, `komen`, `share`. Timpa setiap kali export baru |
| aktiviti_followers | Purata followers aktif ikut jam (`jam`, `aktif_purata`, `tempoh`). Timpa |
| followers_profil | `jenis` (jantina / negara), `label`, `pct`, `dikemaskini`. Timpa |
| nota | Kesimpulan dan langkah seterusnya di skrin Ringkasan: `bahagian` (kesimpulan / langkah), `urutan`, `teks`, `tarikh` |

### Peraturan zaman dan kategori

- `urutan_grid` 1 ialah posting paling baru. Zaman dikira ikut susunan grid, dan **zaman terakhir ialah zaman "baru"** yang dipakai oleh semua kiraan dan tajuk. Untuk mula tempoh baharu (cth. `Jan–Jun 2027`), label posting baru dengan zaman tu; app ikut sendiri.
- Kategori utama (carta bahagian, jadual gaya) ialah 5 atau 4 kategori dengan views tertinggi dalam zaman baru, bukan senarai tetap.

### Teks nota

`teks` boleh guna `**tebal**` dan token yang diganti dengan angka terkini: `{baru}`, `{carian}`, `{ringkas.<lajur>}`, `{ring.<lajur>}` (tab ringkasan), `{kat10.<KATEGORI>}`, `{median.<KATEGORI>}`, `{gaya.<KOD>.<KATEGORI>}`. Token yang tak dikenali jadi `—`. Ayat yang bukan angka (cth. nama video dalam 10 teratas) tak dikemas kini sendiri: kemas kini baris dan `tarikh` bila analisis berubah.

Data dikemas kini setiap Isnin oleh tugas berjadual Claude yang membaca TikTok Studio dan TikTok Shop melalui iPhone Mirroring.

### Import export TikTok Studio

Export Overview, Followers, Viewers dan Content (365 hari) boleh diimport terus ke tab harian, video_teratas, aktiviti_followers dan followers_profil. Nota: tarikh dalam CSV takde tahun (kira dari susunan, mula dari tarikh dalam nama fail Overview), dan **Viewers.csv dilabel sehari lewat** berbanding Overview (lonjakan sentiasa muncul hari berikutnya), jadi anjak tarikh penonton ke belakang sehari. Tarikh post video dikira dari ID video (`id >> 32` = saat Unix).

Bulanan: prestasi akaun (views, likes, komen, share, profile views, followers, penonton) dikira dari tab harian bila ada; komisen, GMV, item dan video dari mingguan.

### Kontrak tugas Isnin

1. `mingguan`: tambah satu baris minggu baru, termasuk `video_dipost` (bilangan posting baru di grid sejak minggu lepas).
2. `akaun`, `ringkasan`, `shop`, `produk`, `video_gmv`, `trafik`, `demografi`, `top_followers`: timpa dengan gambaran terkini.
3. `produk_mingguan` dan `video_mingguan`: **tambah** baris minggu baru (salin dari senarai produk dan video GMV 7 hari). Jangan padam minggu lama.
4. `produk_info`: untuk setiap produk baru dalam produk_mingguan, tambah satu baris dengan kategori dan kata kunci yang padan dengan tajuk cover video produk tu.
5. `posts`: tambah posting baru di atas (urutan_grid 1 = terbaru, anjakkan yang lain), isi `kategori`, `zaman` dan `gaya`.
6. Jangan ubah `nota` atau `tetapan` kecuali diminta.

Komisen ikut produk tak direkod; tab Produk tunjuk anggaran (GMV x kadar komisen keseluruhan). Senarai produk dan video GMV ialah senarai teratas TikTok Shop sahaja, jadi "tiada dalam produk teratas" tak sama dengan jualan sifar.

## Fail

- `index.html`, `app.js`: app (tanpa library, carta SVG sendiri)
- `calcs.js`: kiraan dari senarai posting (median, kategori, zaman, gaya, taburan)
- `styles.css`: tema baki. (navy, biru brand, Inter); `bangso.css`: komponen tambahan
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA, boleh dibuka offline dengan data terakhir
