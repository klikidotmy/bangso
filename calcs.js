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
