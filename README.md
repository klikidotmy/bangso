# bangso.

PWA affiliate TikTok @bangsoreview. Tiga soalan setiap minggu:

1. **Bulan ni** dapat berapa (komisen; "rewards" TikTok Studio dan komisen TikTok Shop ialah angka yang sama, app guna rewards yang tepat ke sen), berapa video dipost, RM setiap video, dan rekod prestasi akaun setiap bulan.
2. **Buat** apa seterusnya: produk yang jual dengan video masih sikit, video yang patut diulang angle, kategori yang patut dihentikan.
3. **Produk** mana yang betul-betul bayar sepanjang masa.

Apps dibuka terus pada **bulan**: pilih bulan di topbar (tab Ringkasan dan Produk). Bulan dikira dari minggu yang tarikh akhirnya jatuh dalam bulan tu (followers ikut minggu terakhir); chip "Bulan lengkap" keluar bila minggu seterusnya akan jatuh dalam bulan lain. Bulan dibanding ikut purata seminggu supaya bulan berjalan tak nampak jatuh. Data mingguan ada dalam jadual "Minggu dalam bulan ni". Graf bulanan tunjuk 24 bulan terkini; jadual rekod simpan semua.

Tab **Analisis** simpan analisis views, kategori, gaya, penonton dan TikTok Shop untuk strategi bulanan.

Repo ni simpan kod sahaja. Angka disimpan dalam Google Sheet **Bangso TikTok DB**.

## Cara app baca Sheet

App baca Sheet melalui **API Apps Script bertoken** sahaja. `apps-script/Code.gs` dipasang pada Sheet (projek Apps Script "bangso. API", akaun bangsoreview) dan dideploy sebagai web app. URL `/exec` dan token disimpan dalam setiap peranti (Settings > Sambungan bertoken, atau link `#setup=URL|TOKEN`), tidak dalam repo. Sheet kekal **Restricted**; akaun bangsoreview ada akses Editor supaya API boleh baca.

Peranti baru: jalankan fungsi `setup` dalam Apps Script untuk lihat token, kemudian tampal dalam Settings. Kalau token bocor, jalankan `rotateToken` dan sambung semula setiap peranti.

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
| posts | Semua posting di grid profil: tajuk cover, views, kategori, zaman, gaya, `tarikh_post` (waktu Malaysia, dari ID video `id >> 32`; kosong jika video tak jumpa di grid) |
| produk_mingguan | **Tambah, jangan timpa.** Satu baris setiap produk setiap minggu: `minggu_akhir`, `produk`, `gmv_rm`, `unit` |
| video_mingguan | **Tambah, jangan timpa.** Satu baris setiap video GMV setiap minggu: `minggu_akhir`, `video`, `produk`, `gmv_rm`, `views` |
| produk_info | Satu baris setiap produk: `produk` (nama sama macam produk_mingguan), `kategori`, `kata_kunci` (dipisah `\|`, dipadan dengan tajuk cover untuk kira bilangan video) |
| tetapan | `kunci`, `nilai`: `sasaran_video_seminggu` |
| harian | Satu baris sehari dari export TikTok Studio: `tarikh`, `views`, `profile_views`, `likes`, `komen`, `share`, `followers`, `followers_ubah`, `penonton`, `penonton_baru`. Tambah hari baru, jangan ulang tarikh yang dah ada |
| video_teratas | Video teratas sepanjang masa dari export Content: `dikemaskini`, `tajuk`, `link`, `tarikh_post` (dikira dari ID video), `views`, `likes`, `komen`, `share`. Timpa setiap kali export baru |
| aktiviti_followers | Purata followers aktif ikut jam (`jam`, `aktif_purata`, `tempoh`). Timpa |
| followers_profil | `jenis` (jantina / negara), `label`, `pct`, `dikemaskini`. Timpa |
| order_mingguan | Dari export **Affiliate orders** TikTok Shop (skrip `tools/order_affiliate.py`). Satu baris setiap video x produk x tempoh: `tarikh` (hari akhir minggu Isnin–Ahad, dipotong di hujung bulan), `video_id`, `product_id` (berawalan `id:`), `order`, `unit`, `gmv_rm`, `komisen_rm` (settle), `menunggu_rm` (anggaran Pending), `hilang_rm` (anggaran batal/refund), `order_hilang`, `order_shop_ads`, `komisen_shop_ads_rm`. Bulan dalam export baru menggantikan bulan sama |
| order_produk | `product_id`, `produk`, `kedai`, `kadar` untuk setiap produk dalam order_mingguan. Tambah produk baru, timpa yang sama |
| posting_harian | `tarikh`, `video` (bilangan posting hari tu, waktu Malaysia). Dikira dari ID video di profil @bangsoreview (`id >> 32` = saat Unix). Video bulanan dan RM / video ikut tab ni bila ada. Timpa tarikh yang sama, tambah tarikh baru |
| sosial | Satu baris setiap platform x tempoh (7, 30, 90 hari): `platform`, `hari`, `post`, `views`, `likes`, `komen`, `share`, `median` (view post biasa), `views_sebelum` dan `post_sebelum` (tempoh sebelumnya, kosong bila tak adil dibanding), `followers`, `followers_ubah`, `followers_sejak`, `mula` (post paling awal direkod), `dikemaskini`. Timpa penuh |
| sosial_minggu | `platform`, `minggu_akhir`, `views`, `post` untuk 8 blok 7 hari terakhir. Timpa penuh |
| sosial_post | Post teratas setiap platform: `platform`, `tarikh`, `views`, `likes`, `komen`, `share`, `tajuk`, `link`, `topik` (kod sama = topik sama yang menang di lebih satu platform). Sentiasa 51 baris termasuk kepala, baris lebih dikosongkan. Timpa penuh |
| nota | Kesimpulan dan langkah seterusnya di skrin Ringkasan: `bahagian` (kesimpulan / langkah), `urutan`, `teks`, `tarikh` |

### Peraturan zaman dan kategori

- `urutan_grid` 1 ialah posting paling baru. Zaman dikira ikut susunan grid, dan **zaman terakhir ialah zaman "baru"** yang dipakai oleh semua kiraan dan tajuk. Untuk mula tempoh baharu (cth. `Jan–Jun 2027`), label posting baru dengan zaman tu; app ikut sendiri.
- Kategori utama (carta bahagian, jadual gaya) ialah 5 atau 4 kategori dengan views tertinggi dalam zaman baru, bukan senarai tetap.

### Teks nota

`teks` boleh guna `**tebal**` dan token yang diganti dengan angka terkini: `{baru}`, `{carian}`, `{ringkas.<lajur>}`, `{ring.<lajur>}` (tab ringkasan), `{kat10.<KATEGORI>}`, `{median.<KATEGORI>}`, `{gaya.<KOD>.<KATEGORI>}`. Token yang tak dikenali jadi `—`. Ayat yang bukan angka (cth. nama video dalam 10 teratas) tak dikemas kini sendiri: kemas kini baris dan `tarikh` bila analisis berubah.

Data akaun dikemas kini setiap Isnin oleh tugas berjadual Claude melalui Zernio (`Tools/tiktok-dashboard/zernio_harian.py` dalam repo kerja-claude, prosedur `KEMASKINI.md`). Views, likes, komen, share, profile views, followers dan bilangan video masuk sendiri, lewat lebih kurang 2 hari. Jualan (rewards, GMV, komisen, produk, order) tiada dalam Zernio: isi dari export atau screenshot TikTok Shop.

### Tab Sosial (setiap malam)

`python3 tools/sosial.py --out tulis.json` baca TikTok dan Threads dari Zernio (baca sahaja) dan sediakan tiga julat. Tulis setiap julat ke Sheet dengan `update_values`, tepat seperti dalam fail. Tugas berjadual `bangso-sosial` buat ni setiap malam. Kalau skrip keluar `BERHENTI`, jangan tulis apa-apa; app tunjuk tarikh data terakhir dan beri amaran selepas 4 hari.

- View dikira ikut **post yang keluar dalam tempoh tu**, bukan view akaun sehari macam tab Ringkasan. Jadi angka dua tab ni memang tak sama.
- Zernio buang rekod video lama bila video baru masuk, walaupun video masih ada di TikTok. Skrip simpan arkib 120 hari di `Tools/tiktok-dashboard/data/sosial_arkib.json` (repo kerja) dan semak halaman awam video yang hilang; hanya yang TikTok kata dipadam (kod 10204) dibuang. Jangan guna oembed untuk semakan ni: ia jawab 200 walaupun untuk ID yang tak wujud.
- Post tanpa teks dan 0 view (repost atau dipadam di Threads) tak dikira.
- "Menang" = 3 kali post biasa atau lebih. Topik sama dipadan ikut perkataan dalam caption, jarak paling jauh 14 hari.
- Platform baru (contoh Facebook) muncul sendiri dalam app bila barisnya ada dalam tiga tab ni dengan `platform` = `facebook`.

### Import export TikTok Studio

Export Overview, Followers, Viewers dan Content (365 hari) boleh diimport terus ke tab harian, video_teratas, aktiviti_followers dan followers_profil. Nota: tarikh dalam CSV takde tahun (kira dari susunan, mula dari tarikh dalam nama fail Overview), dan **Viewers.csv dilabel sehari lewat** berbanding Overview (lonjakan sentiasa muncul hari berikutnya), jadi anjak tarikh penonton ke belakang sehari. Tarikh post video dikira dari ID video (`id >> 32` = saat Unix).

Bulanan: prestasi akaun (views, likes, komen, share, profile views, followers, penonton) dikira dari tab harian bila ada; komisen, GMV dan item dari mingguan (atau export order); video dari posting_harian (sandar pada `video_dipost` mingguan). RM / video = pendapatan dibahagi video yang dipost dalam tempoh jualan yang sama.

### Kontrak tugas Isnin

1. `mingguan`: tambah satu baris minggu baru (Ahad hingga Sabtu) dari Zernio, termasuk `video_dipost`. Lajur jualan kosong sampai ada data TikTok Shop; minggu tanpa jualan tak dikira dalam RM / video.
2. `harian`, `akaun` dan followers dalam `ringkasan`: dari Zernio. `shop`, `produk`, `video_gmv`, `trafik`, `demografi`, `top_followers`: timpa hanya bila ada export atau screenshot baru.
3. `produk_mingguan` dan `video_mingguan`: **tambah** baris minggu baru (salin dari senarai produk dan video GMV 7 hari). Jangan padam minggu lama.
4. `produk_info`: untuk setiap produk baru dalam produk_mingguan, tambah satu baris dengan kategori dan kata kunci yang padan dengan tajuk cover video produk tu.
5. `posts`: tambah posting baru di atas (urutan_grid 1 = terbaru, anjakkan yang lain), isi `kategori`, `zaman`, `gaya` dan `tarikh_post`.
6. `posting_harian`: dari Zernio. Satu baris setiap tarikh, tanpa baris kosong di tengah; app jumlah semua baris, jadi tarikh berulang dikira dua kali.
7. Jangan ubah `nota` atau `tetapan` kecuali diminta.

Komisen ikut produk tak direkod; tab Produk tunjuk anggaran (GMV x kadar komisen keseluruhan). Senarai produk dan video GMV ialah senarai teratas TikTok Shop sahaja, jadi "tiada dalam produk teratas" tak sama dengan jualan sifar.

## Fail

- `index.html`, `app.js`: app (tanpa library, carta SVG sendiri)
- `calcs.js`: kiraan dari senarai posting (median, kategori, zaman, gaya, taburan)
- `styles.css`: tema baki. (navy, biru brand, Inter); `bangso.css`: komponen tambahan
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA, boleh dibuka offline dengan data terakhir

### Import export Affiliate orders (TikTok Shop)

TikTok Shop > Affiliate > Orders > Export. Pilih **tarikh order** (bukan tarikh settle) dan **bulan penuh** (mula 1 haribulan), supaya order batal dan Pending pun masuk dan setiap bulan lengkap. Lepas tu:

1. `python3 -I tools/order_affiliate.py fail.xlsx OUT_DIR --sedia sedia.json` (`sedia.json` = isi tab order_mingguan sekarang dari `get_values`, termasuk header). Bulan yang ada dalam export baru menggantikan bulan sama; bulan lain dikekalkan. Order Pending dalam export lama bertukar jadi settle atau hilang bila bulan tu didownload semula. Export tengah bulan pun boleh: minggu yang belum habis dilabel tarikh order terakhir, dan bulan tu diganti bila export penuh masuk.
2. Tulis `OUT_DIR/order_mingguan.json` ke tab order_mingguan (timpa semua, kosongkan baris lebihan) dan tambah produk baru dari `order_produk.json` ke tab order_produk.

Data ni digabung ikut minggu supaya Sheet kecil (sekitar 180 baris sebulan, bukan satu baris setiap order). Fail export (ada maklumat order) tak disimpan dalam repo.

App guna data ni untuk: komisen settle, menunggu dan hilang setiap bulan (Ringkasan; bulan tanpa rekod mingguan guna komisen settle ni sebagai pendapatan), video paling banyak komisen (Ringkasan dan Buat > Ulang angle, 28 hari terakhir export), produk ikut komisen sebenar dengan bilangan video yang betul-betul jual dan kadar batal (Produk), dan semua video yang jual dengan RM setiap 1,000 views (Analisis; views dari video_teratas).

