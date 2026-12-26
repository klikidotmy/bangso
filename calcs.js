// Zaman ikut susunan grid (urutan_grid 1 = posting paling baru). Zaman terakhir ialah zaman "baru",
// jadi bila tugas Isnin mula label zaman baharu (cth. "Jan–Jun 2027"), semua kiraan ikut sendiri.
window.bangsoZaman = (posts) => {
  const z = [];
  [...posts].sort((a, b) => b.urutan_grid - a.urutan_grid).forEach((p) => { if (p.zaman && !z.includes(p.zaman)) z.push(p.zaman); });
  return z;
};
// Kategori utama zaman baru, ikut jumlah views (tertinggi dulu).
window.bangsoKatUtama = (posts, n) => {
  const z = window.bangsoZaman(posts), baru = z[z.length - 1];
  const t = {};
  posts.filter((p) => p.zaman === baru).forEach((p) => { t[p.kategori] = (t[p.kategori] || 0) + +p.views; });
  return Object.keys(t).sort((a, b) => t[b] - t[a]).slice(0, n);
};

dash.calc('ringkas', {
  inputs: ['posts'],
  title: 'Ringkasan posting',
  description: 'Jumlah posting dan views, bahagian 10 posting teratas, dan S70 berbanding kategori lain bagi posting zaman terkini.',
  fn: (posts) => {
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const sum = (a) => a.reduce((t, x) => t + x, 0);
    const r1 = (x) => Math.round(x * 10) / 10;
    const all = posts.map((p) => +p.views);
    const baru = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0]);
    const vb = baru.map((p) => +p.views);
    const s70 = baru.filter((p) => p.kategori === 'S70').map((p) => +p.views);
    const lain = baru.filter((p) => p.kategori !== 'S70').map((p) => +p.views);
    const top10 = [...all].sort((a, b) => b - a).slice(0, 10);
    return [{
      baru_label: bangsoZaman(posts).slice(-1)[0] || '',
      posting: posts.length,
      views: sum(all),
      top10_pct: r1((100 * sum(top10)) / sum(all)),
      baru_posting: baru.length,
      baru_views: sum(vb),
      baru_bawah_1k_pct: r1((100 * vb.filter((v) => v < 1000).length) / vb.length),
      s70_posting: s70.length,
      s70_pct_posting: r1((100 * s70.length) / baru.length),
      s70_pct_views: r1((100 * sum(s70)) / sum(vb)),
      median_s70: median(s70),
      median_lain: median(lain),
    }];
  },
});

dash.calc('zaman_stats', {
  inputs: ['posts'],
  title: 'Statistik setiap zaman',
  description: 'Bilangan posting, jumlah views, median views dan peratus posting bawah 1K, 1K–10K dan 10K ke atas bagi setiap zaman kandungan.',
  fn: (posts) => {
    const order = bangsoZaman(posts);
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const r1 = (x) => Math.round(x * 10) / 10;
    return order.map((zaman) => {
      const v = posts.filter((p) => p.zaman === zaman).map((p) => +p.views);
      const n = v.length || 1;
      return {
        zaman,
        posting: v.length,
        views: v.reduce((t, x) => t + x, 0),
        median: median(v),
        pct_bawah_1k: r1((100 * v.filter((x) => x < 1000).length) / n),
        pct_1k_10k: r1((100 * v.filter((x) => x >= 1000 && x < 10000).length) / n),
        pct_10k: r1((100 * v.filter((x) => x >= 10000).length) / n),
      };
    });
  },
});

dash.calc('kategori_baru', {
  inputs: ['posts'],
  title: 'Kategori, zaman terkini',
  description: 'Bagi posting zaman terkini: bilangan posting, views, median, bahagian posting dan views, dan peratus posting 10K ke atas atau bawah 1K, ikut kategori.',
  fn: (posts) => {
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const r1 = (x) => Math.round(x * 10) / 10;
    const baru = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0]);
    const total = baru.reduce((t, p) => t + +p.views, 0);
    const kats = [...new Set(baru.map((p) => p.kategori))];
    return kats.map((kategori) => {
      const v = baru.filter((p) => p.kategori === kategori).map((p) => +p.views);
      const views = v.reduce((t, x) => t + x, 0);
      return {
        kategori,
        posting: v.length,
        views,
        median: median(v),
        pct_posting: r1((100 * v.length) / baru.length),
        pct_views: r1((100 * views) / total),
        pct_10k: r1((100 * v.filter((x) => x >= 10000).length) / v.length),
        pct_bawah_1k: r1((100 * v.filter((x) => x < 1000).length) / v.length),
      };
    }).sort((a, b) => b.views - a.views);
  },
});

dash.calc('kongsi_kategori', {
  inputs: ['posts'],
  title: 'Bahagian posting dan views ikut kategori, zaman terkini',
  description: 'Lima kategori utama zaman terkini, dengan kategori lain digabung sebagai LAIN-LAIN.',
  fn: (posts) => {
    const utama = bangsoKatUtama(posts, 5);
    const r1 = (x) => Math.round(x * 10) / 10;
    const baru = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0]);
    const total = baru.reduce((t, p) => t + +p.views, 0);
    return utama.concat('LAIN-LAIN').map((kumpulan) => {
      const ps = baru.filter((p) => (kumpulan === 'LAIN-LAIN' ? !utama.includes(p.kategori) : p.kategori === kumpulan));
      const views = ps.reduce((t, p) => t + +p.views, 0);
      return { kumpulan, posting: ps.length, views, pct_posting: r1((100 * ps.length) / baru.length), pct_views: r1((100 * views) / total) };
    });
  },
});

dash.calc('kategori_semua', {
  inputs: ['posts'],
  title: 'Kategori sepanjang masa',
  description: 'Semua posting: bilangan posting, jumlah views, median dan peratus posting 10K ke atas, ikut kategori.',
  fn: (posts) => {
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const r1 = (x) => Math.round(x * 10) / 10;
    const kats = [...new Set(posts.map((p) => p.kategori))];
    return kats.map((kategori) => {
      const v = posts.filter((p) => p.kategori === kategori).map((p) => +p.views);
      return { kategori, posting: v.length, views: v.reduce((t, x) => t + x, 0), median: median(v), pct_10k: r1((100 * v.filter((x) => x >= 10000).length) / v.length) };
    }).sort((a, b) => b.views - a.views);
  },
});

dash.calc('gaya_stats', {
  inputs: ['posts'],
  title: 'Median views ikut gaya dan kategori, zaman terkini',
  description: 'Median views setiap gaya video bagi setiap kategori dan semua kategori, dengan bilangan posting setiap sel.',
  fn: (posts) => {
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const baru = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0] && p.gaya && p.gaya !== 'Lama'); // gaya kosong = belum dilabel
    const kods = [...new Set(baru.map((p) => String(p.gaya).charAt(0)))].sort().reverse();
    const K = [...new Set(baru.map((p) => p.kategori))]; // semua kategori; app pilih 4 utama untuk paparan
    return kods.map((kod) => {
      const ps = baru.filter((p) => p.gaya.charAt(0) === kod);
      const row = { kod, gaya: ps.length ? ps[0].gaya : kod, posting: ps.length, SEMUA: median(ps.map((p) => +p.views)) };
      K.forEach((k) => {
        const v = ps.filter((p) => p.kategori === k).map((p) => +p.views);
        row[k] = median(v);
        row['n_' + k] = v.length;
      });
      return row;
    });
  },
});

dash.calc('taburan', {
  inputs: ['posts'],
  title: 'Taburan views, zaman terkini',
  description: 'Bilangan dan peratus posting zaman terkini dalam setiap julat views.',
  fn: (posts) => {
    const julat = [['Bawah 500', 0, 500], ['500–999', 500, 1000], ['1K–5K', 1000, 5000], ['5K–10K', 5000, 10000], ['10K–50K', 10000, 50000], ['50K–100K', 50000, 100000], ['100K ke atas', 100000, Infinity]];
    const v = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0]).map((p) => +p.views);
    return julat.map(([label, lo, hi]) => {
      const n = v.filter((x) => x >= lo && x < hi).length;
      return { julat: label, posting: n, pct: Math.round((1000 * n) / v.length) / 10 };
    });
  },
});

dash.calc('terkini', {
  inputs: ['mingguan'],
  title: 'Minggu terkini',
  description: 'Minggu paling baru dalam sejarah mingguan, dengan perubahan followers berbanding minggu sebelumnya dan tarikh kemas kini.',
  fn: (mingguan) => {
    const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    const tarikh = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return d + ' ' + BULAN[m - 1] + ' ' + y; };
    const num = (v) => (v === null || v === undefined || v === '' ? null : +v);
    const rows = [...mingguan].sort((a, b) => String(a.minggu_akhir).localeCompare(String(b.minggu_akhir)));
    if (!rows.length) return [];
    const r = rows[rows.length - 1], p = rows[rows.length - 2];
    const ada = p && num(r.followers) !== null && num(p.followers) !== null;
    return [{
      ...r,
      dibaca_label: /^\d{4}-\d{2}-\d{2}/.test(String(r.dibaca)) ? tarikh(String(r.dibaca).slice(0, 10)) : '', // baris tanpa tarikh: jangan tunjuk 'undefined'
      minggu_direkod: rows.length,
      followers_ubah: ada ? num(r.followers) - num(p.followers) : null,
      followers_nota: ada ? 'sejak minggu lepas' : 'minggu pertama direkod',
    }];
  },
});

// ---------- affiliate: produk, buat seterusnya ----------
// Padan tajuk posting dengan kata_kunci produk (dipisah "|", tak kira huruf besar).
window.bangsoPadan = (tajuk, kata) => {
  const t = String(tajuk || '').toLowerCase();
  return String(kata || '').toLowerCase().split('|').map((k) => k.trim()).filter(Boolean).some((k) => t.includes(k));
};
// Kadar komisen keseluruhan = jumlah komisen / jumlah GMV (komisen = rewards_rm, sandar komisen_rm) dalam minggu yang ada kedua-dua angka.
window.bangsoKadar = (mingguan) => {
  // Komisen tepat = rewards_rm (TikTok Studio); komisen_rm (TikTok Shop) ialah angka sama yang dibundar.
  const kom = (w) => [w.rewards_rm, w.komisen_rm].find((v) => v !== null && v !== '' && v !== undefined && Number.isFinite(+v));
  const r = mingguan.filter((w) => +w.gmv_rm > 0 && kom(w) !== undefined);
  const g = r.reduce((t, w) => t + +w.gmv_rm, 0), k = r.reduce((t, w) => t + +kom(w), 0);
  return g ? k / g : null;
};

dash.calc('produk_ringkas', {
  inputs: ['produk_mingguan', 'produk_info', 'posts', 'mingguan'],
  title: 'Produk',
  description: 'Setiap produk: GMV dan unit semua minggu direkod, GMV 4 minggu terkini, anggaran komisen (GMV x kadar komisen keseluruhan), bilangan video ikut kata kunci tajuk, dan minggu terakhir ada jualan.',
  fn: (pm, info, posts, mingguan) => window.bangsoProduk(pm, info, posts, mingguan),
});

window.bangsoProduk = (pm, info, posts, mingguan) => {
  {
    const minggu = [...new Set(pm.map((r) => String(r.minggu_akhir)))].sort();
    const akhir4 = new Set(minggu.slice(-4));
    const kadar = bangsoKadar(mingguan);
    const by = {};
    pm.forEach((r) => {
      const k = r.produk;
      if (!k) return;
      const o = by[k] || (by[k] = { produk: k, gmv: 0, unit: 0, gmv_4m: 0, minggu: new Set(), terakhir: '' });
      o.gmv += +r.gmv_rm || 0;
      o.unit += +r.unit || 0;
      if (akhir4.has(String(r.minggu_akhir))) o.gmv_4m += +r.gmv_rm || 0;
      if (+r.gmv_rm > 0) { o.minggu.add(String(r.minggu_akhir)); if (String(r.minggu_akhir) > o.terakhir) o.terakhir = String(r.minggu_akhir); }
    });
    return Object.values(by).map((o) => {
      const i = info.find((x) => x.produk === o.produk) || {};
      const vids = i.kata_kunci ? posts.filter((p) => bangsoPadan(p.tajuk_cover, i.kata_kunci)) : [];
      return {
        produk: o.produk,
        kategori: i.kategori || '',
        ada_kata_kunci: !!i.kata_kunci,
        gmv: Math.round(o.gmv * 100) / 100,
        unit: o.unit,
        gmv_4m: Math.round(o.gmv_4m * 100) / 100,
        komisen_anggaran: kadar === null ? null : Math.round(o.gmv * kadar),
        video: vids.length,
        views_video: vids.reduce((t, p) => t + +p.views, 0),
        gmv_per_video: vids.length ? Math.round(o.gmv_4m / vids.length) : null,
        minggu_jual: o.minggu.size,
        terakhir: o.terakhir,
        minggu_direkod: minggu.length,
      };
    }).sort((a, b) => b.gmv - a.gmv);
  }
};

// Gabung minggu ikut bulan (bulan = bulan tarikh akhir minggu). Angka aliran dijumlah, followers ambil minggu terakhir.
const BULAN_PENUH = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
// Bilangan video dipost antara dua tarikh (termasuk), dari tab posting_harian (tarikh, video).
window.bangsoKiraVideo = (posting, mula, hingga) => posting.reduce((t, r) => { const d = String(r.tarikh).slice(0, 10); return d >= mula && d <= hingga ? t + (+r.video || 0) : t; }, 0);
window.bangsoBulan = (weeks, harian = [], posting = []) => {
  // Prestasi akaun (views, likes, komen, share, profile views, followers, penonton) dari data harian TikTok Studio bila ada;
  // komisen, GMV, item dan video dari rekod mingguan.
  // Angka jualan (GMV, item, komisen...) dibahagi ikut hari: minggu = 7 hari berakhir minggu_akhir, dan minggu yang merentas
  // dua bulan diagih ikut bilangan hari dalam setiap bulan (anggaran). video_dipost ikut tarikh posting sebenar (tab posting_harian)
  // bila ada; kalau tiada, jumlah video_dipost mingguan ikut bulan tarikh akhir minggu.
  const WK = ['rewards_rm', 'komisen_rm', 'gmv_rm', 'item', 'impression', 'klik', 'pembeli', 'pendapatan_rm'];
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const AKAUN = ['views', 'likes', 'komen', 'share', 'profile_views'];
  const has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(+v);
  const sum = (rows, f) => { const v = rows.filter((r) => has(r[f])); return v.length ? Math.round(v.reduce((t, r) => t + +r[f], 0) * 100) / 100 : null; };
  const wBy = {}, dBy = {}, pBy = {};
  const postAkhir = posting.reduce((t, r) => (String(r.tarikh).slice(0, 10) > t ? String(r.tarikh).slice(0, 10) : t), '');
  weeks.forEach((w) => {
    const k = String(w.minggu_akhir).slice(0, 7); (wBy[k] = wBy[k] || []).push(w);
    const akhir = new Date(String(w.minggu_akhir).slice(0, 10) + 'T00:00:00');
    // Minggu tanpa angka jualan (cth. baris dari Zernio) tak dikira dalam tempoh jualan, supaya RM / video dan purata tak jatuh.
    if (isNaN(akhir) || !WK.some((f) => has(w[f]))) return;
    const hari = {};
    for (let i = 6; i >= 0; i--) { const d = new Date(akhir); d.setDate(d.getDate() - i); const t = ymd(d), m = t.slice(0, 7); (hari[m] = hari[m] || []).push(t); }
    Object.entries(hari).forEach(([m, ts]) => (pBy[m] = pBy[m] || []).push({ w, f: ts.length / 7, mula: ts[0], hingga: ts[ts.length - 1] }));
  });
  const sumP = (parts, f) => { const v = parts.filter((p) => has(p.w[f])); return v.length ? Math.round(v.reduce((t, p) => t + +p.w[f] * p.f, 0) * 100) / 100 : null; };
  harian.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d.tarikh))).forEach((d) => { const k = String(d.tarikh).slice(0, 7); (dBy[k] = dBy[k] || []).push(d); });
  return [...new Set(Object.keys(wBy).concat(Object.keys(dBy)))].sort().map((k) => {
    const ps = (pBy[k] || []).slice().sort((a, b) => a.mula.localeCompare(b.mula));
    const ws = (wBy[k] || []).sort((a, b) => String(a.minggu_akhir).localeCompare(String(b.minggu_akhir)));
    const ds = (dBy[k] || []).sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
    const [y, mo] = k.split('-').map(Number);
    const hariBulan = new Date(y, mo, 0).getDate();
    const lastW = ws.length ? String(ws[ws.length - 1].minggu_akhir) : '', lastD = ds.length ? String(ds[ds.length - 1].tarikh) : '';
    const o = { bulan: k, minggu_akhir: lastD > lastW ? lastD : lastW, julat: `${BULAN_PENUH[mo - 1]} ${y}`, label: `${BULAN_PENDEK[mo - 1]} ${String(y).slice(2)}`, minggu: ws.length, hari: ds.length, hari_bulan: hariBulan, sumber_akaun: ds.length ? 'harian' : 'mingguan' };
    WK.forEach((f) => { o[f] = sumP(ps, f); });
    o.video_dipost = sum(ws, 'video_dipost');
    o.jualan_mula = ps.length ? ps[0].mula : null;
    o.jualan_hingga = ps.length ? ps[ps.length - 1].hingga : null;
    o.jualan_minggu = ps.reduce((t, p) => t + p.f, 0);
    o.jualan_dibahagi = ps.some((p) => p.f < 1);
    if (ds.length) {
      AKAUN.forEach((f) => { o[f] = sum(ds, f); });
      const lf = ds.filter((d) => has(d.followers));
      o.followers = lf.length ? +lf[lf.length - 1].followers : null;
      o.followers_mula = lf.length ? +lf[0].followers - (has(lf[0].followers_ubah) ? +lf[0].followers_ubah : 0) : null;
      const pv = ds.filter((d) => has(d.penonton));
      o.penonton_sehari = pv.length ? Math.round(pv.reduce((t, d) => t + +d.penonton, 0) / pv.length) : null;
      o.penonton_baru_pct = pv.length ? Math.round((1000 * pv.reduce((t, d) => t + (+d.penonton_baru || 0), 0)) / pv.reduce((t, d) => t + +d.penonton, 0)) / 10 : null;
      o.purata_views = has(o.views) ? Math.round((o.views / ds.length) * 7) : null; // purata seminggu
      o.lengkap = ds[0].tarikh.slice(8) === '01' && Number(lastD.slice(8)) === hariBulan;
    } else {
      AKAUN.forEach((f) => { o[f] = sum(ws, f); });
      const last = ws.filter((w) => has(w.followers)).pop();
      o.followers = last ? +last.followers : null;
      o.purata_views = has(o.views) && ws.length ? Math.round(o.views / ws.length) : null;
      const d = new Date(lastW + 'T00:00:00'); d.setDate(d.getDate() + 7);
      o.lengkap = d.getMonth() + 1 !== mo;
    }
    if (postAkhir) {
      // Video ikut tarikh posting. RM / video = pendapatan dibahagi video yang dipost dalam tempoh jualan yang sama.
      const akhirBulan = `${k}-${String(hariBulan).padStart(2, '0')}`;
      o.video_hingga = postAkhir < akhirBulan ? postAkhir : akhirBulan;
      o.video_dipost = o.video_hingga >= `${k}-01` ? window.bangsoKiraVideo(posting, `${k}-01`, o.video_hingga) : null;
      const vj = o.jualan_mula ? window.bangsoKiraVideo(posting, o.jualan_mula, o.jualan_hingga) : 0;
      o.rm_per_video = vj && has(o.pendapatan_rm) ? Math.round((o.pendapatan_rm / vj) * 100) / 100 : null;
      o.video_lengkap = o.video_hingga === akhirBulan;
    } else {
      const vw = ws.filter((w) => has(w.video_dipost) && +w.video_dipost > 0 && has(w.pendapatan_rm));
      const vids = vw.reduce((t, w) => t + +w.video_dipost, 0);
      o.rm_per_video = vids ? Math.round((vw.reduce((t, w) => t + +w.pendapatan_rm, 0) / vids) * 100) / 100 : null;
      o.video_lengkap = ws.length > 0 && ws.every((w) => has(w.video_dipost));
    }
    o.purata_pendapatan = has(o.pendapatan_rm) && o.jualan_minggu ? Math.round((o.pendapatan_rm / o.jualan_minggu) * 100) / 100 : null;
    return o;
  });
};

dash.calc('video_jual', {
  inputs: ['video_mingguan'],
  title: 'Video yang jual',
  description: 'Setiap video dalam senarai video GMV: jumlah GMV semua minggu, bilangan minggu muncul, views terkini, dan sama ada masih muncul minggu terkini.',
  fn: (vm) => {
    const minggu = [...new Set(vm.map((r) => String(r.minggu_akhir)))].sort();
    const akhir = minggu[minggu.length - 1];
    const by = {};
    vm.forEach((r) => {
      if (!r.video) return;
      const o = by[r.video] || (by[r.video] = { video: r.video, produk: r.produk || '', gmv: 0, minggu: 0, views: null, terkini: false, pertama: String(r.minggu_akhir) });
      o.gmv += +r.gmv_rm || 0;
      o.minggu += 1;
      if (r.views !== null && r.views !== '' && r.views !== undefined) o.views = +r.views;
      if (String(r.minggu_akhir) === akhir) o.terkini = true;
      if (String(r.minggu_akhir) < o.pertama) o.pertama = String(r.minggu_akhir);
      if (r.produk) o.produk = r.produk;
    });
    return Object.values(by).map((o) => ({ ...o, gmv: Math.round(o.gmv * 100) / 100, minggu_direkod: minggu.length })).sort((a, b) => b.gmv - a.gmv);
  },
});

dash.calc('kategori_jualan', {
  inputs: ['posts', 'produk_mingguan', 'produk_info'],
  title: 'Kategori: posting berbanding jualan',
  description: 'Bagi zaman terkini: bilangan posting dan median views setiap kategori, berbanding GMV 4 minggu terkini produk dalam kategori tu (hanya produk yang masuk senarai produk teratas).',
  fn: (posts, pm, info) => {
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
    const z = bangsoZaman(posts), baru = posts.filter((p) => p.zaman === z[z.length - 1]);
    const minggu = [...new Set(pm.map((r) => String(r.minggu_akhir)))].sort();
    const akhir4 = new Set(minggu.slice(-4));
    const katOf = (prod) => (info.find((x) => x.produk === prod) || {}).kategori || '';
    const gmvKat = {};
    pm.filter((r) => akhir4.has(String(r.minggu_akhir))).forEach((r) => { const k = katOf(r.produk); if (k) gmvKat[k] = (gmvKat[k] || 0) + (+r.gmv_rm || 0); });
    return [...new Set(baru.map((p) => p.kategori))].map((kategori) => {
      const v = baru.filter((p) => p.kategori === kategori).map((p) => +p.views);
      const gmv = Math.round(gmvKat[kategori] || 0);
      const med = median(v);
      const status = gmv > 0 ? 'jual' : v.length >= 5 ? (med < 1000 ? 'berhenti' : 'tukar_produk') : 'uji';
      return { kategori, posting: v.length, median: med, gmv_4m: gmv, gmv_per_posting: v.length ? Math.round(gmv / v.length) : 0, status };
    }).sort((a, b) => b.gmv_per_posting - a.gmv_per_posting || b.posting - a.posting);
  },
});

// ---------- order affiliate (export "Affiliate orders" TikTok Shop) ----------
// Tab order_mingguan: satu baris setiap video x produk x tempoh (minggu Isnin–Ahad dipotong di hujung bulan).
// komisen_rm = komisen settle (duit sebenar). menunggu_rm = anggaran order Pending. hilang_rm = anggaran order Ineligible (batal/refund).
// ID disimpan dengan awalan "id:" supaya Sheet tak bundarkan nombor 19 digit.
window.bangsoId = (v) => String(v == null ? '' : v).replace(/^id:/, '').trim();
// Tarikh post video dari ID TikTok: id >> 32 = saat Unix.
window.bangsoTarikhVideo = (id) => {
  try { const s = Number(BigInt(id) >> 32n); return s > 1.4e9 && s < 2.2e9 ? new Date(s * 1000).toISOString().slice(0, 10) : ''; } catch (e) { return ''; }
};
const ORD_N = ['order', 'unit', 'gmv_rm', 'komisen_rm', 'menunggu_rm', 'hilang_rm', 'order_hilang', 'order_shop_ads', 'komisen_shop_ads_rm'];
const ordTarikh = (r) => String(r.tarikh || '').slice(0, 10);
const ordSum = (o, r) => { ORD_N.forEach((k) => { o[k] = (o[k] || 0) + (+r[k] || 0); }); return o; };
const ordBundar = (o) => { ['gmv_rm', 'komisen_rm', 'menunggu_rm', 'hilang_rm', 'komisen_shop_ads_rm'].forEach((k) => { o[k] = Math.round((o[k] || 0) * 100) / 100; }); return o; };
// Peratus order batal/refund ikut bilangan order.
const ordBatal = (o) => (o.order ? Math.round((1000 * o.order_hilang) / o.order) / 10 : null);

window.bangsoOrderBulan = (om) => {
  const by = {};
  om.forEach((r) => {
    const t = ordTarikh(r);
    if (!/^\d{4}-\d{2}/.test(t)) return;
    const k = t.slice(0, 7);
    const o = by[k] || (by[k] = { bulan: k, video: new Set(), akhir: '' });
    ordSum(o, r);
    if (bangsoId(r.video_id) && +r.order > 0) o.video.add(bangsoId(r.video_id));
    if (t > o.akhir) o.akhir = t;
  });
  return Object.values(by).sort((a, b) => a.bulan.localeCompare(b.bulan)).map((o) => ordBundar({
    ...o,
    video: o.video.size,
    pct_batal: ordBatal(o),
    pct_shop_ads: o.komisen_rm ? Math.round((1000 * o.komisen_shop_ads_rm) / o.komisen_rm) / 10 : null,
  }));
};

// Setiap video: jumlah order, komisen dan produk dalam tempoh dipilih, dengan tajuk dan views dari video_teratas bila ada.
window.bangsoOrderVideo = (om, op, vt) => {
  const nama = {};
  op.forEach((p) => { nama[bangsoId(p.product_id)] = p.produk; });
  const info = {};
  vt.forEach((v) => { const m = String(v.link || '').match(/\/video\/(\d+)/); if (m) info[m[1]] = v; });
  const akhirData = om.reduce((t, r) => (ordTarikh(r) > t ? ordTarikh(r) : t), '');
  const by = {};
  om.forEach((r) => {
    const id = bangsoId(r.video_id);
    if (!id) return;
    const o = by[id] || (by[id] = { video_id: id, produk: {}, pertama: '', terakhir: '' });
    ordSum(o, r);
    const p = bangsoId(r.product_id);
    o.produk[p] = (o.produk[p] || 0) + (+r.komisen_rm || 0) + (+r.menunggu_rm || 0) + 0.001 * (+r.order || 0);
    const t = ordTarikh(r);
    if (+r.order > 0) {
      if (!o.pertama || t < o.pertama) o.pertama = t;
      if (t > o.terakhir) o.terakhir = t;
    }
  });
  return Object.values(by).map((o) => {
    const ps = Object.keys(o.produk).sort((a, b) => o.produk[b] - o.produk[a]);
    const v = info[o.video_id] || {};
    const views = v.views === null || v.views === undefined || v.views === '' ? null : +v.views;
    const d = new Date(akhirData + 'T00:00:00'); d.setDate(d.getDate() - 13);
    return ordBundar({
      ...o,
      produk: nama[ps[0]] || '',
      produk_lain: ps.length - 1,
      tajuk: v.tajuk || '',
      views,
      tarikh_post: bangsoTarikhVideo(o.video_id),
      link: 'https://www.tiktok.com/@bangsoreview/video/' + o.video_id,
      pct_batal: ordBatal(o),
      masih_jual: !!o.terakhir && o.terakhir >= d.toISOString().slice(0, 10),
      rm_per_1k: views > 0 ? Math.round(((o.komisen_rm + o.menunggu_rm) / views) * 100000) / 100 : null,
    });
  }).sort((a, b) => b.komisen_rm - a.komisen_rm || b.order - a.order);
};

// Setiap produk: komisen sebenar, bilangan video yang betul-betul jual produk tu, dan kadar batal.
window.bangsoOrderProduk = (om, op) => {
  const info = {};
  op.forEach((p) => { info[bangsoId(p.product_id)] = p; });
  const by = {};
  om.forEach((r) => {
    const id = bangsoId(r.product_id);
    if (!id) return;
    const o = by[id] || (by[id] = { product_id: id, video: new Set(), terakhir: '' });
    ordSum(o, r);
    if (bangsoId(r.video_id) && +r.order > 0) o.video.add(bangsoId(r.video_id));
    if (+r.order > 0 && ordTarikh(r) > o.terakhir) o.terakhir = ordTarikh(r);
  });
  return Object.values(by).map((o) => {
    const i = info[o.product_id] || {};
    const k = i.kadar;
    return ordBundar({
      ...o,
      produk: i.produk || o.product_id,
      kedai: i.kedai || '',
      kadar: typeof k === 'number' ? (Math.round(k * 1000) / 10) + '%' : String(k || ''),
      video: o.video.size,
      pct_batal: ordBatal(o),
      komisen_per_video: o.video.size ? Math.round(((o.komisen_rm + o.menunggu_rm) / o.video.size) * 100) / 100 : null,
    });
  }).sort((a, b) => b.komisen_rm - a.komisen_rm || b.order - a.order);
};

dash.calc('order_bulan', {
  inputs: ['order_mingguan'],
  title: 'Order affiliate setiap bulan',
  description: 'Dari export Affiliate orders TikTok Shop: order, GMV, komisen settle, komisen menunggu, komisen hilang (batal/refund), bahagian komisen dari Shop Ads, dan bilangan video yang jual, ikut bulan order.',
  fn: (om) => window.bangsoOrderBulan(om),
});

dash.calc('order_video', {
  inputs: ['order_mingguan', 'order_produk', 'video_teratas'],
  title: 'Video yang jual (order affiliate)',
  description: 'Setiap video yang ada order dalam export: komisen settle dan menunggu, order, produk utama, tarikh post (dari ID video), views dan komisen setiap 1,000 views bila video ada dalam senarai video teratas.',
  fn: (om, op, vt) => window.bangsoOrderVideo(om, op, vt),
});

dash.calc('order_produk_ringkas', {
  inputs: ['order_mingguan', 'order_produk'],
  title: 'Produk ikut order affiliate',
  description: 'Setiap produk dalam export: komisen settle, order, bilangan video yang jual produk tu, komisen setiap video, dan peratus order batal atau refund.',
  fn: (om, op) => window.bangsoOrderProduk(om, op),
});
