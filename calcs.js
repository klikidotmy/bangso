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
    const baru = posts.filter((p) => p.zaman === bangsoZaman(posts).slice(-1)[0] && p.gaya !== 'Lama');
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
      dibaca_label: tarikh(r.dibaca),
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
window.bangsoBulan = (weeks, harian = []) => {
  // Prestasi akaun (views, likes, komen, share, profile views, followers, penonton) dari data harian TikTok Studio bila ada;
  // komisen, GMV, item dan video dari rekod mingguan.
  const WK = ['rewards_rm', 'komisen_rm', 'gmv_rm', 'item', 'impression', 'klik', 'pembeli', 'video_dipost', 'pendapatan_rm'];
  const AKAUN = ['views', 'likes', 'komen', 'share', 'profile_views'];
  const has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(+v);
  const sum = (rows, f) => { const v = rows.filter((r) => has(r[f])); return v.length ? Math.round(v.reduce((t, r) => t + +r[f], 0) * 100) / 100 : null; };
  const wBy = {}, dBy = {};
  weeks.forEach((w) => { const k = String(w.minggu_akhir).slice(0, 7); (wBy[k] = wBy[k] || []).push(w); });
  harian.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d.tarikh))).forEach((d) => { const k = String(d.tarikh).slice(0, 7); (dBy[k] = dBy[k] || []).push(d); });
  return [...new Set(Object.keys(wBy).concat(Object.keys(dBy)))].sort().map((k) => {
    const ws = (wBy[k] || []).sort((a, b) => String(a.minggu_akhir).localeCompare(String(b.minggu_akhir)));
    const ds = (dBy[k] || []).sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
    const [y, mo] = k.split('-').map(Number);
    const hariBulan = new Date(y, mo, 0).getDate();
    const lastW = ws.length ? String(ws[ws.length - 1].minggu_akhir) : '', lastD = ds.length ? String(ds[ds.length - 1].tarikh) : '';
    const o = { bulan: k, minggu_akhir: lastD > lastW ? lastD : lastW, julat: `${BULAN_PENUH[mo - 1]} ${y}`, label: `${BULAN_PENDEK[mo - 1]} ${String(y).slice(2)}`, minggu: ws.length, hari: ds.length, hari_bulan: hariBulan, sumber_akaun: ds.length ? 'harian' : 'mingguan' };
    WK.forEach((f) => { o[f] = sum(ws, f); });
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
    const vw = ws.filter((w) => has(w.video_dipost) && +w.video_dipost > 0 && has(w.pendapatan_rm));
    const vids = vw.reduce((t, w) => t + +w.video_dipost, 0);
    o.rm_per_video = vids ? Math.round((vw.reduce((t, w) => t + +w.pendapatan_rm, 0) / vids) * 100) / 100 : null;
    o.video_lengkap = ws.length > 0 && ws.every((w) => has(w.video_dipost));
    o.purata_pendapatan = has(o.pendapatan_rm) && ws.length ? Math.round((o.pendapatan_rm / ws.length) * 100) / 100 : null;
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
