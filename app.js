(() => {
  'use strict';

  // ---------- state ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LS = { cfg: 'bangso.cfg', data: 'bangso.data', ui: 'bangso.ui' };
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };

  // Data dibaca dari Sheet "Bangso TikTok DB" (Restricted) melalui API Apps Script bertoken.
  // URL /exec dan token disimpan dalam setiap peranti, tidak dalam repo.
  let cfg = load(LS.cfg, null); // { url, token }
  const hasCfg = () => !!(cfg && cfg.url && cfg.token);
  const validUrl = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
  let store = load(LS.data, null); // { data: {tab: rows}, at: ISO }
  const ui = Object.assign({ tab: 'home', bulan: '', produkSemua: false, private: false, period: '7d', q: '', kat: '', zaman: '', sort: 'baru', limit: 60 }, load(LS.ui, {}));
  ui.limit = 60;
  let sync = { state: store ? 'ok' : 'idle', msg: '' };
  let memo = {};
  let charts = [];

  const saveUi = () => save(LS.ui, { tab: ui.tab, private: ui.private, period: ui.period, sort: ui.sort });
  const rows = (id) => {
    if (window.CALCS[id]) return calc(id);
    const d = store && store.data && store.data[id];
    return Array.isArray(d) ? d : [];
  };
  function calc(id) {
    if (id in memo) return memo[id];
    const c = window.CALCS[id];
    let out = [];
    try { out = c.fn(...c.inputs.map((i) => rows(i).slice())) || []; } catch (e) { console.error('calc', id, e); }
    return (memo[id] = out);
  }

  // ---------- format ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (v === null || v === undefined || v === '' ? NaN : +v);
  const ok = (v) => Number.isFinite(num(v));
  const nf = new Intl.NumberFormat('en-US');
  const full = (v) => (ok(v) ? nf.format(Math.round(num(v))) : '—');
  const compact = (v) => {
    if (!ok(v)) return '—';
    v = num(v);
    const a = Math.abs(v);
    if (a < 10000) return nf.format(Math.round(v));
    const [d, s] = a >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
    const x = v / d;
    return (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1)).replace(/\.0$/, '') + s;
  };
  const pct = (v) => (ok(v) ? (Math.round(num(v) * 10) / 10).toString() + '%' : '—');
  const signedPct = (v) => (ok(v) ? (num(v) > 0 ? '+' : '') + pct(v) : '');
  const signed = (v) => (ok(v) ? (num(v) > 0 ? '+' : '') + full(v) : '');
  const rm2 = (v) => (ok(v) ? 'RM' + num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—');
  const rmk = (v) => (ok(v) ? 'RM' + compact(v) : '—');
  const m = (s) => `<span class="money">${esc(s)}</span>`;
  const pill = (v, fmt = signedPct) => (ok(v) ? `<span class="pill ${num(v) > 0 ? 'good' : num(v) < 0 ? 'bad' : ''}">${esc(fmt(v))}</span>` : '');
  const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const pendek = (iso) => { const [, mo, d] = String(iso).split('-').map(Number); return d + ' ' + BULAN[mo - 1]; };
  const masa = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getDate()} ${BULAN[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

  const KAT = { S70: 'S70 / Proton', KERETA: 'Kereta umum', RUMAH: 'Rumah', GADGET: 'Gadget', BOTOL: 'Botol / tumbler', ALAT: 'Alat & perkakas', DIRI: 'Diri (fesyen, grooming)', BABY: 'Baby', TELEFON: 'Telefon', LAIN: 'Lain-lain', 'LAIN-LAIN': 'Lain-lain' };
  const katLabel = (k) => KAT[k] || k;
  const KAT_COLOR = { S70: 'var(--bar)', KERETA: 'var(--neg)', RUMAH: 'var(--good)', GADGET: 'var(--amber)', BOTOL: 'var(--violet)' };
  const katColor = (k) => KAT_COLOR[k] || 'var(--chart-muted)';
  const baruLabel = () => (calc('ringkas')[0] || {}).baru_label || 'zaman terkini';

  // ---------- icons ----------
  const ICON = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    trend: '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.4-1"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
  };
  const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;
  $$('[data-icon]').forEach((s) => { s.outerHTML = icon(s.dataset.icon); });

  // ---------- api ----------
  async function viaToken() {
    const res = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'bootstrap', token: cfg.token }), cache: 'no-store', redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Jawapan Apps Script bukan JSON, semak URL /exec'); }
    if (!j.ok) throw new Error(j.error === 'Unauthorized' ? 'Token salah' : j.error || 'Apps Script gagal');
    return { data: j.data || {}, serverTime: j.serverTime };
  }
  async function api() {
    if (!hasCfg()) throw new Error('Peranti ni belum disambung');
    return viaToken();
  }
  async function refresh(quiet) {
    sync = { state: 'loading', msg: '' };
    paintSync();
    try {
      const j = await api();
      store = { data: j.data, at: j.serverTime || new Date().toISOString() };
      save(LS.data, store);
      memo = {};
      sync = { state: 'ok', msg: '' };
      render();
      if (!quiet) toast('Data terkini dah dimuatkan');
    } catch (e) {
      sync = { state: 'error', msg: navigator.onLine ? e.message : 'Offline' };
      if (store) paintSync(); else render();
      if (!quiet) toast(navigator.onLine ? `Gagal muat: ${e.message}` : 'Offline, guna data simpanan');
    }
  }

  // ---------- chart helpers ----------
  const chart = (draw, cls = '') => { const id = 'c' + charts.length; charts.push({ id, draw }); return `<div class="chart ${cls}" id="${id}"></div>`; };
  const tipAttr = (title, pairs) => `data-tip-t="${esc(title)}" data-tip-v="${esc(pairs.map(([k, v]) => k + '\u0001' + v).join('\u0002'))}"`;
  function drawCharts() {
    charts.forEach((c) => {
      const el = document.getElementById(c.id);
      if (el) el.innerHTML = c.draw(Math.max(260, el.clientWidth));
    });
  }
  const niceMax = (v) => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };

  // Weekly column or line chart: one mark per week, the latest in brand blue.
  function weekChart(list, key, fmt, kind) {
    return (W) => {
      const r = list.filter((x) => ok(x[key]));
      if (!r.length) return '<p class="chart-note">Belum ada data.</p>';
      const H = 190, L = 44, R = 10, T = 18, B = H - 24;
      const vals = r.map((x) => num(x[key]));
      let lo = 0, hi = niceMax(Math.max(...vals));
      if (kind === 'line') {
        const mn = Math.min(...vals), mx = Math.max(...vals), pad = Math.max((mx - mn) * 0.25, mx * 0.01, 1);
        lo = Math.max(0, mn - pad); hi = mx + pad;
      }
      const y = (v) => B - ((v - lo) / (hi - lo || 1)) * (B - T);
      const step = (W - L - R) / r.length;
      const cx = (i) => L + step * (i + 0.5);
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(r.map((x) => `${x.julat} ${fmt(x[key])}`).join(', '))}">`;
      for (let k = 0; k <= 4; k++) {
        const v = lo + ((hi - lo) * k) / 4, yy = y(v);
        s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text x="${L - 6}" y="${yy}" dy="0.35em" text-anchor="end">${esc(compact(v))}</text>`;
      }
      const every = Math.max(1, Math.ceil(46 / step));
      r.forEach((x, i) => { if ((r.length - 1 - i) % every === 0) s += `<text x="${cx(i)}" y="${H - 6}" text-anchor="middle" class="${i === r.length - 1 ? 'cur' : ''}">${esc(x.label || pendek(x.minggu_akhir))}</text>`; });
      const last = r.length - 1;
      if (kind === 'line') {
        if (r.length > 1) s += `<path class="ln" d="${r.map((x, i) => (i ? 'L' : 'M') + cx(i) + ',' + y(num(x[key]))).join('')}"/>`;
        r.forEach((x, i) => { s += `<circle class="pt" cx="${cx(i)}" cy="${y(num(x[key]))}" r="4.5"/>`; });
      } else {
        const bw = Math.min(44, step * 0.62);
        r.forEach((x, i) => {
          const top = y(num(x[key])), h = B - top, rr = Math.min(6, bw / 2, h);
          if (h > 0) s += `<path class="${i === last ? 'b-cur' : 'b'}" d="M${cx(i) - bw / 2},${B}V${top + rr}Q${cx(i) - bw / 2},${top} ${cx(i) - bw / 2 + rr},${top}H${cx(i) + bw / 2 - rr}Q${cx(i) + bw / 2},${top} ${cx(i) + bw / 2},${top + rr}V${B}Z"/>`;
        });
      }
      s += `<text class="val money" x="${Math.min(cx(last), W - R - 4)}" y="${y(vals[last]) - 9}" text-anchor="${cx(last) > W - 50 ? 'end' : 'middle'}">${esc(fmt(vals[last]))}</text>`;
      r.forEach((x, i) => { s += `<rect class="hit" x="${L + step * i}" y="0" width="${step}" height="${H}" ${tipAttr(x.julat, [['Nilai', fmt(x[key])]])}/>`; });
      return s + '</svg>';
    };
  }

  function spark(list, key) {
    const r = list.filter((x) => ok(x[key]));
    if (!r.length) return '';
    const W = 200, H = 46, v = r.map((x) => num(x[key])), mn = Math.min(...v), mx = Math.max(...v);
    const y = (n) => (mx === mn ? H / 2 : H - 6 - ((n - mn) / (mx - mn)) * (H - 12));
    const x = (i) => (r.length === 1 ? W / 2 : (i / (r.length - 1)) * W);
    const line = v.map((n, i) => (i ? 'L' : 'M') + x(i) + ',' + y(n)).join('');
    const area = r.length > 1 ? `<path class="sp-a" d="${line}L${W},${H}L0,${H}Z"/>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${area}<path class="sp-l" d="${line}" vector-effect="non-scaling-stroke"/>${r.length === 1 ? `<circle class="sp-p" cx="${x(0)}" cy="${y(v[0])}" r="3"/>` : ''}</svg>`;
  }

  // The ledger: every post as one bar in grid order, oldest on the left, S70 in brand blue.
  function ledger(posts) {
    return (W) => {
      const r = posts.slice().sort((a, b) => b.urutan_grid - a.urutan_grid);
      const n = r.length;
      if (!n) return '<p class="chart-note">Senarai posting kosong.</p>';
      const H = 210, L = 36, T = 24, B = H - 4;
      const vmax = Math.max(100, ...r.map((p) => num(p.views) || 0));
      const ly = (v) => B - ((Math.log10(Math.max(50, v)) - Math.log10(50)) / (Math.log10(vmax) - Math.log10(50))) * (B - T);
      const step = (W - L) / n, bw = Math.max(1, step > 3 ? step - 1 : step);
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Views setiap posting, ${n} posting ikut susunan grid, paling lama di kiri">`;
      [100, 1000, 10000, 100000, 1000000].filter((t) => t <= vmax).forEach((t) => {
        s += `<line class="grid" x1="${L}" x2="${W}" y1="${ly(t)}" y2="${ly(t)}"/><text x="${L - 5}" y="${ly(t)}" dy="0.35em" text-anchor="end">${t >= 1e6 ? t / 1e6 + 'M' : t >= 1e3 ? t / 1e3 + 'K' : t}</text>`;
      });
      let bars = '';
      const eras = [];
      r.forEach((p, i) => {
        if (!eras.length || eras[eras.length - 1].z !== p.zaman) eras.push({ z: p.zaman, i });
        const top = ly(num(p.views) || 50);
        bars += `<rect x="${(L + i * step).toFixed(2)}" y="${top.toFixed(1)}" width="${bw.toFixed(2)}" height="${(B - top).toFixed(1)}" class="${p.kategori === 'S70' ? 'lg-s70' : 'lg-o'}"/>`;
      });
      s += bars;
      eras.forEach((e, k) => {
        const x = L + e.i * step, end = k + 1 < eras.length ? L + eras[k + 1].i * step : W;
        if (k) s += `<line class="era" x1="${x}" x2="${x}" y1="4" y2="${B}"/>`;
        if (end - x > String(e.z).length * 6.4 + 14) s += `<text class="era-lab" x="${x + 6}" y="14">${esc(e.z)}</text>`;
      });
      s += `<line class="grid" x1="${L}" x2="${W}" y1="${B}" y2="${B}"/>`;
      const seg = Math.max(1, Math.ceil(4 / step));
      for (let i = 0; i < n; i += seg) {
        const p = r[i];
        s += `<rect class="hit" x="${L + i * step}" y="0" width="${step * seg}" height="${H}" ${tipAttr(p.tajuk_cover, [['Views', full(p.views)], ['Kategori', katLabel(p.kategori)], ['Zaman', p.zaman]])}/>`;
      }
      return s + '</svg>';
    };
  }

  const segbar = (parts, label) => `<div class="segbar" role="img" aria-label="${esc(label + ': ' + parts.map((p) => p.name + ' ' + p.text).join(', '))}">${parts.filter((p) => p.value > 0).map((p) => `<i style="flex:${p.value} 1 0;background:${p.color}" ${tipAttr(p.name, [['Bahagian', p.text]].concat(p.extra || []))}><span>${esc(p.text)}</span></i>`).join('')}</div>`;
  const rank = (list, o) => {
    const max = Math.max(...list.map(o.value), 1);
    return `<div class="rank">${list.map((r) => `<div class="rank-row" ${tipAttr(o.label(r), o.tip ? o.tip(r) : [['Nilai', o.text(r)]])}><span class="nm">${o.dot ? `<i class="sw-dot" style="background:${o.color(r)}"></i>` : ''}<span>${esc(o.label(r))}</span></span><span class="am money">${esc(o.text(r))}</span><span class="track"><i style="width:${(100 * o.value(r)) / max}%;background:${o.color(r)}"></i></span></div>`).join('')}</div>`;
  };
  const table = (cols, list, rowCls) => `<div class="tbl-wrap"><table class="tbl"><thead><tr>${cols.map((c) => `<th class="${c.n ? 'n' : ''}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${list.map((r, i) => `<tr class="${rowCls ? rowCls(r) : ''}">${cols.map((c) => `<td class="${c.n ? 'n money' : ''}" ${c.style ? `style="${c.style(r)}"` : ''}>${c.html ? c.html(r, i) : esc(c.get(r, i))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const catCell = (k) => `<span class="cat"><i class="sw-dot" style="background:${katColor(k)}"></i>${esc(katLabel(k))}</span>`;
  const legend = (items) => `<div class="legend">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`;
  const section = (title, sub, body, aside = '') => `<section class="section"><div class="section-head"><div><h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${aside}</div>${body}</section>`;
  const card = (title, body, sub = '') => `<div class="card"><div class="card-head"><div><h3>${esc(title)}</h3>${sub ? `<p class="card-sub">${sub}</p>` : ''}</div></div>${body}</div>`;
  const stat = (label, value, foot = '') => `<div class="stat"><span class="stat-l">${esc(label)}</span><span class="stat-v money">${esc(value)}</span>${foot ? `<span class="stat-f">${foot}</span>` : ''}</div>`;
  // Pendapatan affiliate seminggu = komisen. TikTok Studio ("rewards", tepat ke sen) dan TikTok Shop ("komisen", dibundar)
  // tunjuk angka yang SAMA, jadi jangan dicampur: guna rewards_rm, sandar pada komisen_rm bila rewards kosong.
  const income = (w) => (ok(w.rewards_rm) ? num(w.rewards_rm) : ok(w.komisen_rm) ? num(w.komisen_rm) : null);
  const weeks = () => rows('mingguan').slice().sort((a, b) => String(a.minggu_akhir).localeCompare(String(b.minggu_akhir))).map((w) => ({ ...w, pendapatan_rm: income(w) }));
  const tetapan = (k) => (rows('tetapan').find((x) => x.kunci === k) || {}).nilai;
  // Komisen settle dari export order affiliate disertakan dalam setiap bulan (komisen_order) bila ada.
  const months = () => {
    const ob = {};
    calc('order_bulan').forEach((b) => { ob[b.bulan] = b; });
    return bangsoBulan(weeks(), rows('harian')).map((x) => ({ ...x, komisen_order: ob[x.bulan] ? ob[x.bulan].komisen_rm : null }));
  };
  const adaOrder = () => rows('order_mingguan').length > 0;
  const ordAkhir = (om) => om.reduce((t, r) => (String(r.tarikh).slice(0, 10) > t ? String(r.tarikh).slice(0, 10) : t), '');
  const tolakHari = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const postLabel = (iso) => (iso ? `post ${pendek(iso)} ${String(iso).slice(0, 4)}` : '');
  // Satu video yang jual (order affiliate) sebagai baris senarai, dengan link ke TikTok.
  const videoRow = (v, i) => `<a class="row" href="${esc(v.link)}" target="_blank" rel="noopener"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(String(v.tajuk || v.produk || v.video_id).slice(0, 90))}</span><span class="s">${[v.tajuk ? esc(String(v.produk).slice(0, 48)) : '', `${esc(full(v.order))} order`, esc(postLabel(v.tarikh_post)), ok(v.views) ? `${esc(compact(v.views))} views` : '', v.masih_jual ? '<b>masih jual</b>' : ''].filter(Boolean).join(' · ')}</span></span><span class="row-amt money">${esc(rm2(v.komisen_rm))}</span></a>`;
  function orderSection(bulan, julat) {
    const ob = calc('order_bulan').find((b) => b.bulan === bulan);
    if (!ob) return adaOrder() ? section(`Order affiliate, ${julat}`, 'Bulan ni belum ada dalam export order affiliate. Download export baru dari TikTok Shop (ikut tarikh order, bulan penuh).', '') : '';
    const om = rows('order_mingguan').filter((r) => String(r.tarikh).slice(0, 7) === bulan);
    const vids = bangsoOrderVideo(om, rows('order_produk'), rows('video_teratas')).filter((v) => v.komisen_rm > 0).slice(0, 5);
    const stats = `<div class="stat-grid">${stat('Komisen settle', rm2(ob.komisen_rm), ok(ob.pct_shop_ads) ? `${esc(pct(ob.pct_shop_ads))} dari Shop Ads` : '')}${stat('Menunggu settle', rm2(ob.menunggu_rm), 'anggaran, order belum settle')}${stat('Hilang (batal/refund)', rm2(ob.hilang_rm), `${esc(full(ob.order_hilang))} order, ${esc(pct(ob.pct_batal))}`)}${stat('Order', full(ob.order), `${esc(full(ob.unit))} unit`)}${stat('GMV', rmk(ob.gmv_rm))}${stat('Video yang jual', full(ob.video))}</div>`;
    const list = vids.length ? `<div style="margin-top:12px">${card('Video paling banyak komisen bulan ni', `<div class="list">${vids.map(videoRow).join('')}</div>`)}</div>` : '';
    return section(`Order affiliate, ${julat}`, `Dari export Affiliate orders TikTok Shop, ikut tarikh order hingga ${esc(pendek(ob.akhir))}. Komisen settle ialah duit yang betul-betul masuk.`, stats + list);
  }
  // Bulan lengkap bila minggu seterusnya selepas minggu terakhir direkod akan jatuh dalam bulan lain.
  const bulanLengkap = (mo) => !!mo.lengkap;
  const jam = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const h = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0'); return `${h % 12 || 12}:${mm} ${h < 12 ? 'PG' : 'PTG'}`; };
  const MONTH_TABS = ['home', 'produk'];
  // Bulan dipilih: ui.bulan ('YYYY-MM'), atau bulan terkini bila kosong / tiada dalam data.
  const bulanDipilih = (ms) => (ms.find((x) => x.bulan === ui.bulan) || ms[ms.length - 1] || null);
  const ubahPct = (a, b) => (ok(a) && ok(b) && num(b) !== 0 ? ((num(a) - num(b)) / Math.abs(num(b))) * 100 : null);

  // ---------- nota ----------
  // Teks dalam tab nota boleh guna **tebal** dan token {nama}; token diganti dengan angka terkini:
  // {baru}, {carian}, {ringkas.<lajur>}, {ring.<lajur>}, {kat10.<KATEGORI>}, {median.<KATEGORI>}, {gaya.<KOD>.<KATEGORI>}
  function notaValue(k) {
    const [a, b, c] = k.split('.');
    const fmt = (name, v) => (/pct/.test(name) ? pct(v) : full(v));
    const kat = (x) => calc('kategori_baru').find((r) => r.kategori === x) || {};
    if (a === 'baru') return baruLabel();
    if (a === 'carian') return pct((rows('trafik').find((x) => x.sumber === 'Search') || {}).pct);
    if (a === 'ringkas' && b) return fmt(b, (calc('ringkas')[0] || {})[b]);
    if (a === 'ring' && b) return fmt(b, (rows('ringkasan')[0] || {})[b]);
    if (a === 'kat10' && b) return pct(kat(b).pct_10k);
    if (a === 'median' && b) return full(kat(b).median);
    if (a === 'gaya' && b && c) return full((calc('gaya_stats').find((x) => x.kod === b) || {})[c]);
    return '—';
  }
  const fillNota = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\{([\w.-]+)\}/g, (_, k) => (k === 'baru' ? esc(notaValue(k)) : m(notaValue(k))));

  // ---------- views ----------
  function homeView() {
    const ms = months();
    if (!ms.length) return '<div class="empty">Belum ada minggu direkod.</div>';
    const cur = bulanDipilih(ms);
    const i = ms.indexOf(cur), prev = ms[i - 1] || null;
    const lengkap = bulanLengkap(cur);
    const sasaran = num(tetapan('sasaran_video_seminggu'));
    const vsPrev = (a, b, unit = 'purata seminggu') => (prev && ok(ubahPct(a, b)) ? `${pill(ubahPct(a, b))} ${unit} vs ${esc(prev.julat)}` : (prev ? '' : 'bulan pertama direkod'));
    const wIn = weeks().filter((w) => String(w.minggu_akhir).slice(0, 7) === cur.bulan);
    // Bulan tanpa rekod mingguan guna komisen settle dari export order affiliate.
    const obCur = calc('order_bulan').find((b) => b.bulan === cur.bulan);
    const pakaiOrder = !ok(cur.pendapatan_rm) && !!obCur;
    const heroSub = cur.minggu ? `komisen dari TikTok Studio · ${esc(full(cur.minggu))} minggu direkod · ${vsPrev(cur.purata_pendapatan, prev && prev.purata_pendapatan)}` : pakaiOrder ? `komisen settle dari export order affiliate${obCur.menunggu_rm > 0 ? ` · ${esc(rm2(obCur.menunggu_rm))} lagi menunggu` : ''}` : 'belum ada rekod komisen untuk bulan ni';
    const hero = `<section class="hero">
      <div class="hero-top"><div><h2 class="hero-title">Prestasi ${esc(cur.julat)}</h2><p>@bangsoreview · ${cur.hari ? `data harian ${esc(full(cur.hari))}/${esc(full(cur.hari_bulan))} hari` : `${esc(full(cur.minggu))} minggu direkod`}, hingga ${esc(pendek(cur.minggu_akhir))}${cur.minggu || pakaiOrder ? '' : ' · komisen belum direkod'}</p></div><span class="live-chip ${lengkap ? '' : 'running'}"><i></i>${lengkap ? 'Bulan lengkap' : i === ms.length - 1 ? 'Bulan berjalan' : 'Data separa'}</span></div>
      <div class="hero-main"><span class="kpi-label">Pendapatan (komisen)</span><span class="hero-amt money">${esc(rm2(pakaiOrder ? obCur.komisen_rm : cur.pendapatan_rm))}</span><span class="kpi-sub">${heroSub}</span></div>
      <div class="kpi-grid">
        <div class="kpi"><span class="kpi-label">Video dipost</span><span class="kpi-value money">${esc(ok(cur.video_dipost) ? full(cur.video_dipost) : '—')}${ok(sasaran) && cur.minggu ? `<small> / ${esc(full(sasaran * cur.minggu))}</small>` : ''}</span><span class="kpi-sub">${ok(cur.video_dipost) ? (cur.video_lengkap ? `purata ${full(cur.video_dipost / cur.minggu)} seminggu` : 'ada minggu belum direkod') : 'Belum direkod'}</span></div>
        <div class="kpi"><span class="kpi-label">RM setiap video</span><span class="kpi-value money">${esc(ok(cur.rm_per_video) ? rm2(cur.rm_per_video) : '—')}</span><span class="kpi-sub">${ok(cur.rm_per_video) ? (prev && ok(prev.rm_per_video) ? `${pill(ubahPct(cur.rm_per_video, prev.rm_per_video))} vs ${esc(prev.julat)}` : '') : 'Perlu bilangan video'}</span></div>
        <div class="kpi"><span class="kpi-label">Views</span><span class="kpi-value money">${esc(compact(cur.views))}</span><span class="kpi-sub">${vsPrev(cur.purata_views, prev && prev.purata_views)}</span></div>
        <div class="kpi"><span class="kpi-label">Followers</span><span class="kpi-value money">${esc(full(cur.followers))}</span><span class="kpi-sub">${ok(cur.followers) && (ok(cur.followers_mula) || (prev && ok(prev.followers))) ? `${pill(num(cur.followers) - (ok(cur.followers_mula) ? num(cur.followers_mula) : num(prev.followers)), signed)} sepanjang bulan` : 'akhir bulan'}</span></div>
      </div></section>`;
    // Angka jualan dari rekod mingguan, dibahagi ikut hari; tunjuk tarikh yang diliputi supaya tak disangka angka sebulan penuh.
    const jualNota = cur.jualan_mula ? `${cur.jualan_dibahagi ? 'anggaran, ' : ''}${pendek(cur.jualan_mula)}–${pendek(cur.jualan_hingga)}` : '';
    const akaun = section(`Prestasi akaun, ${cur.julat}`, cur.hari ? `Dari data harian TikTok Studio, ${full(cur.hari)} hari.` : 'Jumlah semua minggu dalam bulan ni.', `<div class="stat-grid">${stat('Views', compact(cur.views))}${stat('Likes', compact(cur.likes))}${stat('Komen', full(cur.komen))}${stat('Share', full(cur.share))}${stat('Profile views', full(cur.profile_views))}${stat('Followers akhir bulan', full(cur.followers))}${ok(cur.penonton_sehari) ? stat('Penonton sehari (purata)', compact(cur.penonton_sehari), `${pct(cur.penonton_baru_pct)} penonton baru`) : ''}${stat('GMV', rmk(cur.gmv_rm), jualNota)}${stat('Item terjual', full(cur.item), jualNota)}${stat('Komisen', rm2(cur.pendapatan_rm), jualNota)}</div>`);
    const dIn = rows('harian').filter((d) => String(d.tarikh).slice(0, 7) === cur.bulan).sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh))).map((d) => ({ ...d, minggu_akhir: d.tarikh, julat: pendek(d.tarikh), label: String(Number(String(d.tarikh).slice(8))) }));
    const harianSec = dIn.length ? section('Setiap hari', `${cur.julat}, dari TikTok Studio.`, `<div class="grid-2">${card('Views sehari', chart(weekChart(dIn, 'views', compact, 'bar')))}${card('Followers', chart(weekChart(dIn, 'followers', full, 'line')))}</div>`) : '';
    const minggu = !wIn.length ? '' : section('Minggu dalam bulan ni', 'Tarikh ialah hari akhir minggu.', `<div class="card flush">${table([
      { h: 'Minggu', get: (r) => pendek(r.minggu_akhir) },
      { h: 'Views', n: 1, get: (r) => compact(r.views) },
      { h: 'Followers', n: 1, get: (r) => full(r.followers) },
      { h: 'Video', n: 1, get: (r) => full(r.video_dipost) },
      { h: 'GMV', n: 1, get: (r) => rmk(r.gmv_rm) },
      { h: 'Komisen', n: 1, get: (r) => rm2(r.pendapatan_rm) },
    ], wIn.slice().reverse())}</div>`);
    const m24 = ms.slice(-24);
    const c = (title, key, fmt, kind) => card(title, chart(weekChart(m24, key, fmt, kind)));
    const trend = section('Trend setiap bulan', ms.length < 2 ? 'Baru satu bulan direkod. Trend mula nampak bulan depan.' : `${ms.length} bulan direkod${ms.length > 24 ? ', graf tunjuk 24 bulan terkini' : ''}. Bulan berjalan belum lengkap.`,
      `<div class="grid-2">${c('Pendapatan', 'pendapatan_rm', rmk, 'bar')}${adaOrder() ? c('Komisen settle (order affiliate)', 'komisen_order', rmk, 'bar') : ''}${c('Purata pendapatan seminggu', 'purata_pendapatan', rmk, 'bar')}${c('Video dipost', 'video_dipost', full, 'bar')}${c('Views', 'views', compact, 'bar')}${c('Followers akhir bulan', 'followers', full, 'line')}${c('Penonton sehari (purata)', 'penonton_sehari', compact, 'bar')}</div>`);
    const rekod = section('Rekod setiap bulan', 'Terbaru di atas. Prestasi akaun dari data harian TikTok Studio; komisen, GMV dan video dari rekod mingguan (minggu yang merentas dua bulan dibahagi ikut hari).', `<div class="card flush">${table([
      { h: 'Bulan', get: (r) => r.julat },
      { h: 'Views', n: 1, get: (r) => compact(r.views) },
      { h: 'Followers', n: 1, get: (r) => full(r.followers) },
      { h: 'Likes', n: 1, get: (r) => compact(r.likes) },
      { h: 'Komen', n: 1, get: (r) => full(r.komen) },
      { h: 'Share', n: 1, get: (r) => full(r.share) },
      { h: 'Profile', n: 1, get: (r) => full(r.profile_views) },
      { h: 'Penonton/hari', n: 1, get: (r) => compact(r.penonton_sehari) },
      { h: 'Video', n: 1, get: (r) => full(r.video_dipost) },
      { h: 'GMV', n: 1, get: (r) => rmk(r.gmv_rm) },
      { h: 'Komisen', n: 1, get: (r) => rm2(r.pendapatan_rm) },
    ].concat(adaOrder() ? [{ h: 'Komisen (order)', n: 1, get: (r) => rm2(r.komisen_order) }] : []), ms.slice().reverse(), (r) => (r.bulan === cur.bulan ? 'hl' : ''))}</div>`);
    return hero + orderSection(cur.bulan, cur.julat) + akaun + harianSec + minggu + trend + rekod;
  }

  // ---------- trend ----------
  // Semua bulan dalam satu jadual: nilai + perubahan vs bulan sebelumnya. Bulan separa dibanding ikut purata sehari,
  // supaya bulan yang baru beberapa hari tak nampak jatuh 90%.
  const beza = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5) + 1;
  const hariJual = (m) => (m.jualan_mula && m.jualan_hingga ? beza(m.jualan_mula, m.jualan_hingga) : null);
  const hariAkaun = (m) => (m.hari ? m.hari : m.minggu ? m.minggu * 7 : null);
  function trendView() {
    const ms = months();
    if (!ms.length) return section('Trend', 'Belum ada data bulanan.', '');
    const netF = (m, i) => (ok(m.followers) ? (ok(m.followers_mula) ? num(m.followers) - num(m.followers_mula) : i > 0 && ok(ms[i - 1].followers) ? num(m.followers) - num(ms[i - 1].followers) : null) : null);
    const cell = (m, i, key, fmt, hari) => {
      const v = m[key], p = i > 0 ? ms[i - 1] : null;
      let d = null;
      if (p && ok(v) && ok(p[key])) {
        if (m.lengkap) d = ubahPct(v, p[key]);
        else { const h = hari(m), hp = hari(p); if (h && hp) d = ubahPct(num(v) / h, num(p[key]) / hp); }
      }
      const arrow = ok(d) ? `<span class="tr-d ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'}${esc(nf.format(Math.round(Math.abs(d))))}%</span>` : '';
      return `<span class="tr-v">${esc(ok(v) ? fmt(v) : '—')}</span>${arrow}`;
    };
    const cols = [
      { h: 'Bulan', html: (m) => `<span class="tr-v">${esc(m.julat)}</span>${m.lengkap ? '' : '<span class="separa">separa</span>'}` },
      { h: 'GMV', n: 1, html: (m) => cell(m, ms.indexOf(m), 'gmv_rm', rmk, hariJual) },
      { h: 'Komisen', n: 1, html: (m) => cell(m, ms.indexOf(m), 'pendapatan_rm', rmk, hariJual) },
      { h: 'Item', n: 1, html: (m) => cell(m, ms.indexOf(m), 'item', full, hariJual) },
    ].concat(adaOrder() ? [{ h: 'Komisen settle', n: 1, html: (m) => cell(m, ms.indexOf(m), 'komisen_order', rmk, hariJual) }] : [], [
      { h: 'Views', n: 1, html: (m) => cell(m, ms.indexOf(m), 'views', compact, hariAkaun) },
      { h: 'Video', n: 1, html: (m) => cell(m, ms.indexOf(m), 'video_dipost', full, hariAkaun) },
      { h: 'Net fol.', n: 1, html: (m) => { const f = netF(m, ms.indexOf(m)); return `<span class="tr-v ${ok(f) ? (f >= 0 ? 'pos' : 'neg') : ''}">${ok(f) ? (f > 0 ? '+' : '') + full(f) : '—'}</span>`; } },
    ]);
    const m24 = ms.slice(-24);
    const c = (title, key, fmt, kind) => card(title, chart(weekChart(m24, key, fmt, kind)));
    const graf = section('Graf setiap bulan', `${ms.length} bulan direkod${ms.length > 24 ? ', graf tunjuk 24 bulan terkini' : ''}. Bulan separa belum lengkap.`,
      `<div class="grid-2">${c('GMV', 'gmv_rm', rmk, 'bar')}${c('Komisen', 'pendapatan_rm', rmk, 'bar')}${c('Item terjual', 'item', full, 'bar')}${c('Views', 'views', compact, 'bar')}</div>`);
    const jadual = section('Jadual bulanan', 'Terbaru di atas. Anak panah = perubahan vs bulan sebelumnya; bulan separa dibanding ikut purata sehari. Jualan dari rekod mingguan (minggu merentas bulan dibahagi ikut hari), views dari TikTok Studio.',
      `<div class="card flush">${table(cols, ms.slice().reverse(), (m) => (m.lengkap ? '' : 'hl'))}</div>`);
    return jadual + graf;
  }

  // Waktu followers aktif, profil followers, video teratas (dari export TikTok Studio).
  function audienceSection() {
    const akt = rows('aktiviti_followers').filter((r) => ok(r.jam)).sort((a, b) => num(a.jam) - num(b.jam));
    const prof = rows('followers_profil');
    const vt = rows('video_teratas').slice().sort((a, b) => num(b.views) - num(a.views));
    const jamLabel = (h) => `${h % 12 || 12}${h < 12 ? 'pg' : 'ptg'}`;
    const top3 = akt.slice().sort((a, b) => num(b.aktif_purata) - num(a.aktif_purata)).slice(0, 3).map((r) => jamLabel(num(r.jam))).join(', ');
    const aktChart = akt.length ? card('Bila followers aktif', chart(weekChart(akt.map((r) => ({ ...r, minggu_akhir: '', label: jamLabel(num(r.jam)), julat: `Pukul ${jamLabel(num(r.jam))}` })), 'aktif_purata', full, 'bar')), `Purata followers aktif setiap jam, ${esc(String((akt[0] || {}).tempoh || ''))}. Paling ramai: ${esc(top3)}.`) : '';
    const jant = prof.filter((r) => r.jenis === 'jantina');
    const neg = prof.filter((r) => r.jenis === 'negara');
    const profCard = prof.length ? card('Profil followers', `${jant.length ? `<div class="segrows"><div class="segrow"><span>Jantina</span>${segbar(jant.map((r) => ({ name: r.label, value: num(r.pct), text: pct(r.pct), color: r.label === 'Lelaki' ? 'var(--bar)' : 'var(--neg)' })), 'Jantina followers')}</div></div>` : ''}${rank(neg.filter((r) => r.label !== 'Lain-lain').slice(0, 5), { label: (r) => r.label, value: (r) => num(r.pct) || 0, text: (r) => pct(r.pct), color: () => 'var(--bar)' })}`) : '';
    const vtList = vt.length ? card('Video teratas sepanjang masa', `<div class="list">${vt.slice(0, 10).map((v, i) => `<a class="row" href="${esc(/^https:\/\/www\.tiktok\.com\//.test(v.link) ? v.link : '#')}" target="_blank" rel="noopener"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(String(v.tajuk).slice(0, 90))}</span><span class="s">${esc(v.tarikh_post ? `${pendek(v.tarikh_post)} ${String(v.tarikh_post).slice(0, 4)}` : '')} · ${esc(compact(v.likes))} likes · ${esc(compact(v.share))} share</span></span><span class="row-amt money">${esc(compact(v.views))}</span></a>`).join('')}</div>`, `Dari TikTok Studio, dikemas kini ${esc(vt[0].dikemaskini ? pendek(vt[0].dikemaskini) : '')}.`) : '';
    if (!aktChart && !profCard && !vtList) return '';
    return section('Penonton dan followers', '', `<div class="grid-2">${aktChart}${profCard}</div>${vtList ? `<div style="margin-top:12px">${vtList}</div>` : ''}`);
  }

  // TikTok Studio 7/28/365 hari (gambaran terkini), dipapar dalam Analisis.
  function studioSection() {
    const akaun = rows('akaun').find((x) => x.id === ui.period) || {};
    const seg = `<div class="seg period" role="group" aria-label="Tempoh">${[['7d', '7 hari'], ['28d', '28 hari'], ['365d', '365 hari']].map(([v, l]) => `<button data-period="${v}" class="${ui.period === v ? 'on' : ''}" aria-pressed="${ui.period === v}">${l}</button>`).join('')}</div>`;
    const delta = (v) => (ok(v) ? `${pill(v)} vs tempoh sebelum` : '');
    const akaunSec = section('TikTok Studio, angka terkini', `${esc(akaun.julat || '')}. Gambaran terkini dari TikTok Studio, bukan ikut bulan dipilih.`, `${seg}<div class="stat-grid">${stat('Views', compact(akaun.views), delta(akaun.views_ubah_pct))}${stat('Likes', compact(akaun.likes))}${stat('Komen', compact(akaun.komen))}${stat('Share', compact(akaun.share))}${stat('Profile views', compact(akaun.profile_views))}${stat('Komisen (anggaran)', rm2(akaun.rewards_rm), delta(akaun.rewards_ubah_pct))}</div>`);
    return akaunSec;
  }

  // ---------- buat seterusnya ----------
  function buatView() {
    const pr = calc('produk_ringkas');
    const vj = calc('video_jual');
    const kj = calc('kategori_jualan');
    const nMinggu = (pr[0] || vj[0] || {}).minggu_direkod || 0;
    const tempoh = nMinggu >= 4 ? '4 minggu terkini' : `${nMinggu || 0} minggu direkod`;
    const item = (t, sub, amt, cls = '') => `<div class="row ${cls}"><span class="row-main"><span class="t">${esc(t)}</span><span class="s">${sub}</span></span><span class="row-amt money">${esc(amt)}</span></div>`;
    const list = (arr, empty) => (arr.length ? `<div class="list">${arr.join('')}</div>` : `<div class="empty">${esc(empty)}</div>`);

    // Produk yang bilangan videonya diketahui disusun ikut GMV setiap video; yang belum dipadan (tiada kata kunci atau 0 video padan) di bawah, ikut GMV.
    const jual = pr.filter((r) => r.gmv_4m > 0);
    const tahu = jual.filter((r) => r.video > 0).sort((a, b) => b.gmv_per_video - a.gmv_per_video);
    const belum = jual.filter((r) => !(r.video > 0)).sort((a, b) => b.gmv_4m - a.gmv_4m);
    const lagi = tahu.slice(0, 6).concat(belum.slice(0, 3));
    const lagiHtml = list(lagi.map((r) => item(r.produk,
      r.video > 0 ? `${esc(full(r.video))} video · ${esc(full(r.unit))} unit${r.video <= 2 ? ' · <b>video masih sikit</b>' : ''}` : `${r.ada_kata_kunci ? '0 video padan, semak kata kunci' : 'kata kunci belum diset'} dalam tab produk_info · ${esc(full(r.unit))} unit`,
      r.video > 0 ? `${rmk(r.gmv_per_video)}/video` : rmk(r.gmv_4m))), 'Belum ada produk yang jual dalam rekod.');

    // Ulang angle: guna export order affiliate (komisen sebenar setiap video, 28 hari terakhir) bila ada; kalau tak, senarai video GMV mingguan.
    const om = rows('order_mingguan');
    const akhirOrder = ordAkhir(om);
    const angleOrder = om.length ? bangsoOrderVideo(om.filter((r) => String(r.tarikh).slice(0, 10) > tolakHari(akhirOrder, 28)), rows('order_produk'), rows('video_teratas')).filter((v) => v.komisen_rm > 0).slice(0, 6) : [];
    const angleHtml = angleOrder.length ? `<div class="list">${angleOrder.map(videoRow).join('')}</div>` : list(vj.slice(0, 6).map((v) => item(v.video,
      `${v.produk ? esc(v.produk) + ' · ' : ''}${v.minggu > 1 ? `jual ${esc(full(v.minggu))} minggu` : 'jual minggu ni'}${v.terkini && v.minggu > 1 ? ' · <b>masih jual</b>' : ''}${ok(v.views) ? ` · ${esc(compact(v.views))} views` : ''}`,
      rmk(v.gmv))), 'Belum ada video GMV direkod.');
    const angleSub = angleOrder.length ? `Video paling banyak komisen dalam 28 hari terakhir export order (hingga ${esc(pendek(akhirOrder))}). Guna hook dan angle sama untuk produk serupa.` : 'Video paling banyak jual. Guna hook dan angle sama untuk produk serupa.';

    const label = { berhenti: 'Berhenti', tukar_produk: 'Views ada, tukar produk', uji: 'Masih uji', jual: 'Ada jualan' };
    const stop = kj.filter((r) => r.status === 'berhenti' || r.status === 'tukar_produk');
    const stopHtml = list(stop.map((r) => item(katLabel(r.kategori),
      `${esc(full(r.posting))} posting · median ${esc(full(r.median))} views · tiada dalam produk teratas`, label[r.status], r.status === 'berhenti' ? 'stop' : '')), 'Takde kategori yang patut dihentikan buat masa ni.');

    return section('Buat lagi', `Produk yang jual dalam ${esc(tempoh)}, disusun ikut GMV setiap video. Produk yang baru ada 1 hingga 2 video ditanda: buat VO baru dari footage sedia ada.`, card('Senarai kerja', lagiHtml)) +
      section('Ulang angle', angleSub, card('Video pemenang', angleHtml)) +
      section('Berhenti atau tukar', `Kategori zaman ${esc(baruLabel())} yang dah 5 posting ke atas tapi tiada produk dalam senarai produk teratas TikTok Shop.`, card('Semak semula', stopHtml)) +
      section('Semua kategori', `GMV ${esc(tempoh)} berbanding posting zaman ${esc(baruLabel())}.`, `<div class="card flush">${table([
        { h: 'Kategori', html: (r) => catCell(r.kategori) },
        { h: 'Posting', n: 1, get: (r) => full(r.posting) },
        { h: 'Median views', n: 1, get: (r) => full(r.median) },
        { h: 'GMV', n: 1, get: (r) => rmk(r.gmv_4m) },
        { h: 'GMV/posting', n: 1, get: (r) => rmk(r.gmv_per_posting) },
        { h: 'Status', get: (r) => label[r.status] },
      ], kj)}</div>`);
  }

  // ---------- produk ----------
  function produkView() {
    const ms = months();
    const cur = ui.produkSemua ? null : bulanDipilih(ms);
    const inMonth = (r) => cur && String(r.minggu_akhir).slice(0, 7) === cur.bulan;
    const pr = cur ? bangsoProduk(rows('produk_mingguan').filter(inMonth), rows('produk_info'), rows('posts'), rows('mingguan').filter(inMonth)) : calc('produk_ringkas');
    const kadar = bangsoKadar(cur ? rows('mingguan').filter(inMonth) : rows('mingguan'));
    const tiada = pr.filter((r) => !r.ada_kata_kunci).length;
    const sw = `<div class="seg mode" role="group" aria-label="Tempoh produk">${[[0, ms.length ? bulanDipilih(ms).julat : 'Bulan'], [1, 'Sepanjang masa']].map(([v, l]) => `<button data-produk-semua="${v}" class="${!!ui.produkSemua === !!v ? 'on' : ''}" aria-pressed="${!!ui.produkSemua === !!v}">${esc(l)}</button>`).join('')}</div>`;
    // Produk ikut export order affiliate: komisen sebenar, video yang betul-betul jual, kadar batal.
    const omP = rows('order_mingguan').filter((r) => !cur || String(r.tarikh).slice(0, 7) === cur.bulan);
    const op = omP.length ? bangsoOrderProduk(omP, rows('order_produk')) : [];
    const ordSec = !op.length ? (adaOrder() && cur ? section(`Produk ikut order, ${cur.julat}`, 'Bulan ni belum ada dalam export order affiliate.', '') : '') : section(cur ? `Produk ikut order, ${cur.julat}` : 'Produk ikut order, semua export', `Dari export Affiliate orders TikTok Shop. Komisen ialah komisen settle; video ialah bilangan video yang ada order produk tu. Batal ialah peratus order yang batal atau refund. ${op.length > 30 ? `30 teratas daripada ${op.length} produk.` : ''}`,
      `<div class="card flush">${table([
        { h: 'Produk', html: (r) => `${esc(String(r.produk).slice(0, 70))}<br><span class="sub">${esc(r.kedai)}${r.kadar ? ` · ${esc(r.kadar)}` : ''}</span>` },
        { h: 'Komisen', n: 1, get: (r) => rm2(r.komisen_rm) },
        { h: 'Order', n: 1, get: (r) => full(r.order) },
        { h: 'Video', n: 1, get: (r) => full(r.video) },
        { h: 'RM/video', n: 1, get: (r) => rm2(r.komisen_per_video) },
        { h: 'Batal', n: 1, html: (r) => (r.order >= 10 && r.pct_batal >= 15 ? `<b>${esc(pct(r.pct_batal))}</b>` : esc(pct(r.pct_batal))) },
        { h: 'Terakhir', get: (r) => (r.terakhir ? pendek(r.terakhir) : '—') },
      ], op.slice(0, 30))}</div>`);
    return `<div class="mode-bar">${sw}</div>` + ordSec + section(cur ? `Produk ${cur.julat}` : 'Semua produk, sepanjang masa', `Komisen ialah anggaran: GMV x kadar komisen keseluruhan (${ok(kadar) ? pct(kadar * 100) : '—'}). Bilangan video dikira ikut kata kunci dalam tab produk_info${tiada ? `, ${tiada} produk belum ada kata kunci` : ''}.`,
      `<div class="card flush">${table([
        { h: 'Produk', html: (r) => `${esc(r.produk)}${r.kategori ? `<br><span class="sub">${esc(katLabel(r.kategori))}</span>` : ''}` },
        { h: 'GMV', n: 1, get: (r) => rmk(r.gmv) },
        { h: 'Unit', n: 1, get: (r) => full(r.unit) },
        { h: 'Komisen (anggaran)', n: 1, get: (r) => rmk(r.komisen_anggaran) },
        { h: 'Video', n: 1, get: (r) => (r.ada_kata_kunci ? full(r.video) : '—') },
        { h: 'Minggu jual', n: 1, get: (r) => `${r.minggu_jual}/${r.minggu_direkod}` },
        { h: 'Terakhir', get: (r) => (r.terakhir ? pendek(r.terakhir) : '—') },
      ], pr)}</div>`);
  }

  function analisisView() {
    const r = calc('ringkas')[0] || {};
    const lead = `<section class="section"><div class="card lead">
      <h2 class="statement">${num(r.s70_pct_views) > num(r.s70_pct_posting) ? `Posting S70 cuma ${m(pct(r.s70_pct_posting))} daripada posting ${esc(baruLabel())}, tapi bawa ${m(pct(r.s70_pct_views))} views.` : `Posting S70 ${m(pct(r.s70_pct_posting))} daripada posting ${esc(baruLabel())}, dan bawa ${m(pct(r.s70_pct_views))} views.`}</h2>
      ${legend([['var(--bar)', 'S70 / Proton'], ['var(--chart-muted)', 'Kategori lain']])}
      ${chart(ledger(rows('posts')), 'ledger')}
      <p class="chart-note">Setiap bar ialah satu posting ikut susunan grid profil, paling lama di kiri. Tinggi bar ikut views (skala log). Median S70 ${m(full(r.median_s70))} views, kategori lain ${m(full(r.median_lain))}.</p>
    </div></section>`;
    const nota = rows('nota');
    const notaList = (bhg) => nota.filter((x) => String(x.bahagian).toLowerCase() === bhg && x.teks).sort((a, b) => num(a.urutan) - num(b.urutan));
    const notaTarikh = nota.map((x) => String(x.tarikh || '')).filter(Boolean).sort().pop();
    const rules = (list) => (list.length ? `<ol class="rules">${list.map((x, i) => `<li><span class="n">${i + 1}</span><span>${fillNota(x.teks)}</span></li>`).join('')}</ol>` : '<p class="muted">Belum ada nota. Tambah baris dalam tab nota Sheet.</p>');
    const kes = card('Kesimpulan', rules(notaList('kesimpulan')), notaTarikh ? `Analisis ${pendek(notaTarikh)} ${notaTarikh.slice(0, 4)}, angka ikut data terkini` : '');
    const next = card('Langkah seterusnya', rules(notaList('langkah')));
    return studioSection() + audienceSection() + lead + `<div class="grid-2"><section class="section">${kes}</section><section class="section">${next}</section></div>` + contentView() + shopSection() + orderAnalisis() +
      `<section class="section"><button class="btn ghost more" data-go="posts">Lihat semua posting</button></section>`;
  }

  function contentView() {
    const ring = rows('ringkasan')[0] || {};
    const demo = rows('demografi');
    const jantina = (k) => segbar(demo.filter((r) => r.dimensi === 'Jantina' && r.kumpulan === k).map((r) => ({ name: r.label, value: num(r.pct), text: pct(r.pct), color: r.label === 'Lelaki' ? 'var(--bar)' : 'var(--neg)' })), 'Jantina ' + k);
    const lelaki = (k) => (demo.find((r) => r.dimensi === 'Jantina' && r.kumpulan === k && r.label === 'Lelaki') || {}).pct;
    const jantinaNota = ok(lelaki('Penonton')) ? `Lelaki: ${pct(lelaki('Penonton'))} penonton, ${pct(lelaki('Followers'))} followers.` : '';
    const umur = demo.filter((r) => r.dimensi === 'Umur');
    const ages = [...new Set(umur.map((r) => r.label))];
    const g = (k, a) => num((umur.find((r) => r.kumpulan === k && r.label === a) || {}).pct) || 0;
    const maxAge = Math.max(1, ...umur.map((r) => num(r.pct) || 0));
    const umurHtml = `<div class="pairs">${ages.map((a) => `<div class="pair" ${tipAttr(a, [['Penonton', pct(g('Penonton', a))], ['Followers', pct(g('Followers', a))]])}><span class="pair-l">${esc(a)}</span><span class="pair-b"><i style="width:${(100 * g('Penonton', a)) / maxAge}%;background:var(--bar)"></i><b class="money">${esc(pct(g('Penonton', a)))}</b></span><span class="pair-b"><i style="width:${(100 * g('Followers', a)) / maxAge}%;background:var(--neg)"></i><b class="money">${esc(pct(g('Followers', a)))}</b></span></div>`).join('')}</div>`;
    const penonton = section('Penonton', '', `<div class="stat-grid four">${stat('Followers', full(ring.followers), ok(ring.followers_bersih_28h) ? `${pill(ring.followers_bersih_28h, signed)} bersih 28 hari` : '')}${stat('Penonton unik, 28 hari', compact(ring.penonton_28h), ok(ring.penonton_ubah_pct) ? `${pill(ring.penonton_ubah_pct)} vs sebelum` : '')}${stat('Penonton baru, 28 hari', compact(ring.penonton_baru_28h))}${stat('Dari Malaysia', pct(ring.malaysia_pct))}</div>
      <div class="grid-3">${card('Sumber trafik, 28 hari', rank(rows('trafik'), { label: (r) => r.sumber, value: (r) => num(r.pct) || 0, text: (r) => pct(r.pct), color: () => 'var(--bar)' }))}
      ${card('Jantina', `${legend([['var(--bar)', 'Lelaki'], ['var(--neg)', 'Perempuan']])}<div class="segrows"><div class="segrow"><span>Penonton</span>${jantina('Penonton')}</div><div class="segrow"><span>Followers</span>${jantina('Followers')}</div></div>`, jantinaNota)}
      ${card('Umur', legend([['var(--bar)', 'Penonton, 28 hari'], ['var(--neg)', 'Followers']]) + umurHtml)}</div>`);

    const zs = calc('zaman_stats');
    const zaman = section('Zaman kandungan', 'Diagak daripada susunan grid profil. Views ialah jumlah sepanjang hayat setiap posting.', `<div class="grid-2">
      ${card('Berapa ramai posting yang menjadi', legend([['var(--chart-muted)', 'Bawah 1K'], ['var(--bar-soft)', '1K hingga 10K'], ['var(--bar)', '10K ke atas']]) + `<div class="segrows">${zs.map((r) => `<div class="segrow"><span>${esc(r.zaman)}</span>${segbar([
        { name: 'Bawah 1K views', value: r.pct_bawah_1k, text: pct(r.pct_bawah_1k), color: 'var(--chart-muted)', extra: [['Posting', full(r.posting)]] },
        { name: '1K hingga 10K views', value: r.pct_1k_10k, text: pct(r.pct_1k_10k), color: 'var(--bar-soft)', extra: [['Posting', full(r.posting)]] },
        { name: '10K views ke atas', value: r.pct_10k, text: pct(r.pct_10k), color: 'var(--bar)', extra: [['Posting', full(r.posting)]] },
      ], r.zaman)}</div>`).join('')}</div>`)}
      <div class="card flush">${table([{ h: 'Zaman', get: (r) => r.zaman }, { h: 'Posting', n: 1, get: (r) => full(r.posting) }, { h: 'Views', n: 1, get: (r) => compact(r.views) }, { h: 'Median', n: 1, get: (r) => full(r.median) }, { h: '10K+', n: 1, get: (r) => pct(r.pct_10k) }, { h: 'Bawah 1K', n: 1, get: (r) => pct(r.pct_bawah_1k) }], zs)}</div></div>`);

    const kb = calc('kategori_baru');
    const kong = calc('kongsi_kategori');
    const kongBar = (col) => segbar(kong.map((r) => ({ name: katLabel(r.kumpulan), value: num(r[col]), text: pct(r[col]), color: r.kumpulan === 'LAIN-LAIN' ? 'var(--chart-muted)' : katColor(r.kumpulan), extra: [['Posting', full(r.posting)], ['Views', compact(r.views)]] })), col === 'pct_posting' ? 'Bahagian posting' : 'Bahagian views');
    const kategori = section('Prestasi ikut kategori', `Posting ${esc(baruLabel())}.`, `<div class="grid-2">
      ${card('Bahagian posting berbanding views', legend(kong.filter((r) => r.kumpulan !== 'LAIN-LAIN').map((r) => [katColor(r.kumpulan), katLabel(r.kumpulan)]).concat([['var(--chart-muted)', 'Lain-lain']])) + `<div class="segrows"><div class="segrow"><span>Posting</span>${kongBar('pct_posting')}</div><div class="segrow"><span>Views</span>${kongBar('pct_views')}</div></div>`)}
      ${card('Median views setiap posting', rank(kb.filter((r) => r.posting >= 5).sort((a, b) => b.median - a.median), { label: (r) => katLabel(r.kategori), value: (r) => r.median, text: (r) => full(r.median), color: (r) => (r.kategori === 'S70' ? 'var(--bar)' : 'var(--chart-muted)'), tip: (r) => [['Posting', full(r.posting)], ['Median', full(r.median)], ['10K ke atas', pct(r.pct_10k)], ['Bawah 1K', pct(r.pct_bawah_1k)]] }), 'Kategori kurang 5 posting tak ditunjuk.')}
      </div><div class="card flush" style="margin-top:12px">${table([{ h: 'Kategori', html: (r) => catCell(r.kategori) }, { h: 'Posting', n: 1, get: (r) => full(r.posting) }, { h: 'Views', n: 1, get: (r) => compact(r.views) }, { h: '% views', n: 1, get: (r) => pct(r.pct_views) }, { h: 'Median', n: 1, get: (r) => full(r.median) }, { h: '10K+', n: 1, get: (r) => pct(r.pct_10k) }, { h: 'Bawah 1K', n: 1, get: (r) => pct(r.pct_bawah_1k) }], kb, (r) => (r.kategori === 'S70' ? 'hl' : ''))}</div>`);

    const gs = calc('gaya_stats');
    const K = kong.filter((r) => r.kumpulan !== 'LAIN-LAIN').slice(0, 4).map((r) => r.kumpulan);
    const gmax = Math.max(1, ...gs.flatMap((r) => K.map((k) => r[k] || 0)));
    const heat = (k) => (r) => (r[k] == null ? '' : `background:color-mix(in srgb, var(--bar) ${Math.round(6 + 40 * Math.sqrt(r[k] / gmax))}%, transparent)`);
    const gaya = section('Gaya video', 'Median views ikut gaya dan kategori. Sel italik ada kurang 5 posting.', `<div class="card flush">${table([{ h: 'Gaya', get: (r) => r.gaya }].concat(K.map((k) => ({ h: katLabel(k), n: 1, style: heat(k), html: (r) => `<span class="${r['n_' + k] < 5 ? 'low' : ''}">${esc(full(r[k]))}</span>` }))).concat([{ h: 'Semua', n: 1, get: (r) => full(r.SEMUA) }, { h: 'Posting', n: 1, get: (r) => full(r.posting) }]), gs)}</div>`);

    const tb = calc('taburan');
    const r0 = calc('ringkas')[0] || {};
    const top = (baru) => rows('posts').filter((p) => !baru || p.zaman === baruLabel()).sort((a, b) => b.views - a.views).slice(0, 10);
    const topList = (list) => `<div class="list">${list.map((p, i) => `<div class="row"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(p.tajuk_cover)}</span><span class="s">${esc(katLabel(p.kategori))}, ${esc(p.zaman)}</span></span><span class="row-amt money">${esc(compact(p.views))}</span></div>`).join('')}</div>`;
    const lain = `<div class="grid-2">
      ${section('Taburan views', `${m(pct(r0.baru_bawah_1k_pct))} daripada ${m(full(r0.baru_posting))} posting ${esc(baruLabel())} dapat bawah 1K.`, card('Bilangan posting ikut julat views', rank(tb, { label: (r) => r.julat, value: (r) => r.posting, text: (r) => `${r.posting} (${pct(r.pct)})`, color: (r) => (/^(Bawah 500|500–999)$/.test(r.julat) ? 'var(--chart-muted)' : /^(1K–5K|5K–10K)$/.test(r.julat) ? 'var(--bar-soft)' : 'var(--bar)') })))}
      ${section('Paling banyak bawa followers', 'Dalam 365 hari.', card('Followers baru setiap video', rank(rows('top_followers'), { label: (r) => r.video, value: (r) => num(r.followers) || 0, text: (r) => full(r.followers), color: () => 'var(--bar)' })))}
      </div>
      <div class="grid-2">${section('10 teratas sepanjang masa', `Bawa ${m(pct(r0.top10_pct))} daripada semua views.`, topList(top(false)))}${section(`10 teratas ${esc(baruLabel())}`, '', topList(top(true)))}</div>`;
    return penonton + zaman + kategori + gaya + lain;
  }

  function shopSection() {
    const s = rows('shop')[0] || {};
    const hero = `<section class="hero">
      <div class="hero-top"><div><span class="eyebrow">TikTok Shop</span><h2>${esc(s.julat || '7 hari terkini')}</h2><p>Berbanding 7 hari sebelumnya</p></div></div>
      <div class="kpi-grid">
        <div class="kpi"><span class="kpi-label">GMV</span><span class="kpi-value money">${esc(rmk(s.gmv_rm))}</span><span class="kpi-sub">${pill(s.gmv_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Item terjual</span><span class="kpi-value money">${esc(full(s.item))}</span><span class="kpi-sub">${pill(s.item_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Impression produk</span><span class="kpi-value money">${esc(compact(s.impression))}</span><span class="kpi-sub">${pill(s.impression_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Klik produk</span><span class="kpi-value money">${esc(compact(s.klik))}</span><span class="kpi-sub">${pill(s.klik_ubah_pct)}</span></div>
      </div></section>`;
    const buyers = `<section class="section"><div class="card callout"><div class="stat-grid three">${stat('Komisen', rmk(s.komisen_rm))}${stat('Pembeli', full(s.pembeli))}${stat('Bukan follower', full(s.pembeli_bukan_follower), `GMV ${m(rmk(s.gmv_bukan_follower_rm))}`)}</div><p class="callout-t">${m(full(s.pembeli_bukan_follower))} daripada ${m(full(s.pembeli))} pembeli bukan follower.${num(s.pembeli) > 0 && num(s.pembeli_bukan_follower) / num(s.pembeli) >= 0.9 ? ' Hampir semua pembeli belum follow akaun ni.' : ''}</p></div></section>`;
    const prod = rows('produk');
    const vids = rows('video_gmv');
    return section('TikTok Shop', esc(s.julat || '7 hari terkini'), '') + hero + buyers + `<div class="grid-2">${section('GMV ikut produk', '7 hari', card('Produk', rank(prod, { label: (r) => r.produk, value: (r) => num(r.gmv_rm) || 0, text: (r) => `${rmk(r.gmv_rm)}, ${r.unit} unit`, color: () => 'var(--bar)', tip: (r) => [['GMV', rmk(r.gmv_rm)], ['Unit', full(r.unit)]] })))}
      ${section('Video paling banyak jual', '7 hari.', `<div class="list">${vids.map((v, i) => `<div class="row"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(v.video)}</span><span class="s">${ok(v.views) ? `${esc(compact(v.views))} views` : 'Views tak direkod'}</span></span><span class="row-amt money">${esc(rmk(v.gmv_rm))}</span></div>`).join('')}</div>`)}</div>`;
  }

  // Semua video yang jual dalam export order affiliate, dengan komisen setiap 1,000 views.
  function orderAnalisis() {
    const om = rows('order_mingguan');
    if (!om.length) return '';
    const ov = calc('order_video');
    const tarikh = om.map((r) => String(r.tarikh).slice(0, 10)).sort();
    tarikh[0] = tarikh[0].slice(0, 8) + '01'; // tempoh pertama bermula 1 haribulan (export ikut bulan penuh)
    const tot = ov.reduce((t, v) => t + v.komisen_rm, 0);
    const top10 = ov.slice(0, 10).reduce((t, v) => t + v.komisen_rm, 0);
    const vids = table([
      { h: 'Video', html: (r) => `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(String(r.tajuk || r.produk).slice(0, 70))}</a><br><span class="sub">${esc(r.tajuk ? String(r.produk).slice(0, 50) : '')}${r.produk_lain ? ` +${r.produk_lain} produk` : ''}${r.tarikh_post ? ` · ${esc(postLabel(r.tarikh_post))}` : ''}</span>` },
      { h: 'Komisen', n: 1, get: (r) => rm2(r.komisen_rm) },
      { h: 'Order', n: 1, get: (r) => full(r.order) },
      { h: 'Batal', n: 1, get: (r) => pct(r.pct_batal) },
      { h: 'Views', n: 1, get: (r) => compact(r.views) },
      { h: 'RM/1K views', n: 1, get: (r) => rm2(r.rm_per_1k) },
      { h: 'Terakhir jual', get: (r) => (r.terakhir ? pendek(r.terakhir) : '—') },
    ], ov.slice(0, 25), (r) => (r.masih_jual ? 'hl' : ''));
    return section('Video yang jual, order affiliate', `Export ${esc(pendek(tarikh[0]))} ${esc(tarikh[0].slice(0, 4))} hingga ${esc(pendek(tarikh[tarikh.length - 1]))}: ${m(full(ov.length))} video ada jualan, 10 teratas bawa ${m(pct(tot ? (100 * top10) / tot : null))} komisen. Baris berwarna masih jual dalam 14 hari terakhir. Views dan RM/1K views hanya untuk video dalam senarai video teratas; views sepanjang hayat, komisen dalam tempoh export sahaja.`,
      `<div class="card flush">${vids}</div>`);
  }

  function filteredPosts() {
    const q = ui.q.trim().toLowerCase();
    const out = rows('posts').filter((p) => (!ui.kat || p.kategori === ui.kat) && (!ui.zaman || p.zaman === ui.zaman) && (!q || String(p.tajuk_cover).toLowerCase().includes(q)));
    const by = { baru: (a, b) => a.urutan_grid - b.urutan_grid, lama: (a, b) => b.urutan_grid - a.urutan_grid, tinggi: (a, b) => b.views - a.views, rendah: (a, b) => a.views - b.views }[ui.sort] || ((a, b) => a.urutan_grid - b.urutan_grid);
    return out.sort(by);
  }
  function postsList() {
    const all = filteredPosts();
    const shown = all.slice(0, ui.limit);
    return `<p class="count">Menunjukkan ${full(shown.length)} daripada ${full(all.length)} posting</p>
      ${shown.length ? `<div class="list">${shown.map((p) => `<div class="row ${num(p.views) >= 10000 ? 'hit10k' : ''}"><span class="row-ico rank-n">${esc(p.urutan_grid)}</span><span class="row-main"><span class="t">${esc(p.tajuk_cover)}</span><span class="s"><i class="sw-dot" style="background:${katColor(p.kategori)}"></i>${esc(katLabel(p.kategori))}, ${esc(p.zaman)}, gaya ${esc(p.gaya === 'Lama' ? 'lama' : String(p.gaya).charAt(0))}</span></span><span class="row-amt money">${esc(full(p.views))}</span></div>`).join('')}</div>` : '<div class="empty">Tiada posting yang padan.</div>'}
      ${all.length > ui.limit ? '<button class="btn ghost more" data-more>Tunjuk 100 lagi</button>' : ''}`;
  }
  function postsView() {
    const ps = rows('posts');
    const kats = [...new Set(ps.map((p) => p.kategori))].sort((a, b) => katLabel(a).localeCompare(katLabel(b)));
    const zs = [...new Set(ps.map((p) => p.zaman))];
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
    return `<section class="section first"><div class="filters">
      <label class="search">${icon('search')}<input class="input" id="q" type="search" placeholder="Cari tajuk cover" value="${esc(ui.q)}" autocomplete="off" aria-label="Cari tajuk cover"></label>
      <div class="filter-row">
        <select class="input" id="fKat" aria-label="Kategori">${opt('', 'Semua kategori', ui.kat)}${kats.map((k) => opt(k, katLabel(k), ui.kat)).join('')}</select>
        <select class="input" id="fZaman" aria-label="Zaman">${opt('', 'Semua zaman', ui.zaman)}${zs.map((z) => opt(z, z, ui.zaman)).join('')}</select>
        <select class="input" id="fSort" aria-label="Susun">${[['baru', 'Terbaru dulu'], ['lama', 'Terlama dulu'], ['tinggi', 'Views tertinggi'], ['rendah', 'Views terendah']].map(([v, l]) => opt(v, l, ui.sort)).join('')}</select>
      </div></div><div id="postsList">${postsList()}</div></section>`;
  }

  function settingsView() {
    return `<section class="section first settings">
      <button class="link-btn back" data-go="home">${icon('back')}Kembali</button>
      ${card('Sambungan', `<p class="muted">Data dibaca dari Google Sheet <b>Bangso TikTok DB</b>. Claude tambah satu minggu baru dalam Sheet tu setiap Isnin.</p>
        <div class="kv"><span>Cara baca</span><b>${hasCfg() ? 'Apps Script bertoken' : 'Belum disambung'}</b></div>
        <div class="kv"><span>Sync terakhir</span><b>${esc(store ? masa(store.at) : '—')}</b></div>
        <div class="kv"><span>Minggu direkod</span><b>${esc(full(weeks().length))}</b></div>
        <div class="kv"><span>Posting dalam senarai</span><b>${esc(full(rows('posts').length))}</b></div>
        <div class="kv"><span>Sasaran video seminggu</span><b>${esc(ok(tetapan('sasaran_video_seminggu')) ? full(tetapan('sasaran_video_seminggu')) : 'Belum diset (tab tetapan)')}</b></div>
        <div class="btn-col"><button class="btn" data-act="refresh">Muat semula data</button></div>`)}
      ${card('Sambungan bertoken', tokenForm())}
    </section>`;
  }

  function tokenForm() {
    return `<p class="muted">${hasCfg() ? 'Peranti ni dah guna token. Sheet boleh kekal private.' : 'Tampal URL web app Apps Script (berakhir dengan /exec) dan token dari Execution log (Apps Script, jalankan fungsi setup).'}</p>
      <form class="token-form" data-form="token">
        <label class="fld"><span>URL web app</span><input class="input" name="url" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(hasCfg() ? cfg.url : '')}"></label>
        <label class="fld"><span>Token</span><input class="input" name="token" type="password" autocomplete="off" placeholder="${hasCfg() ? 'Disimpan. Isi untuk tukar.' : 'Token 24 aksara'}"></label>
        <p class="form-err" hidden></p>
        <div class="btn-col"><button class="btn" type="submit">Simpan dan sambung</button>${hasCfg() ? '<button class="btn ghost" type="button" data-act="forget">Buang token dari peranti ni</button>' : ''}</div>
      </form>`;
  }

  function setupView() {
    const err = sync.state === 'error';
    return `<section class="setup">
      <h1>${err ? 'Data tak dapat dimuatkan' : 'Memuatkan data...'}</h1>
      <p>${err ? esc(sync.msg) + (hasCfg() ? '. Cuba lagi sekejap lagi.' : '. Sambung dengan URL dan token di bawah.') : 'Membaca angka terkini dari Google Sheet.'}</p>
      ${err ? '<button class="btn" data-act="refresh">Cuba lagi</button>' : ''}
      ${err ? `<div class="card setup-card">${tokenForm()}</div>` : ''}
    </section>`;
  }

  // ---------- render ----------
  const TITLES = { home: 'Ringkasan', buat: 'Buat seterusnya', produk: 'Produk', analisis: 'Analisis', posts: 'Semua posting', trend: 'Trend', settings: 'Settings' };
  const VIEWS = { home: homeView, buat: buatView, produk: produkView, analisis: analisisView, posts: postsView, trend: trendView, settings: settingsView };
  const app = $('#app'), view = $('#view');

  function paintSync() {
    const el = $('#syncState');
    const t = calc('terkini')[0];
    const cls = sync.state === 'error' ? 'error' : sync.state === 'loading' ? 'pending' : '';
    const txt = sync.state === 'loading' ? 'Memuatkan...' : sync.state === 'error' ? `${sync.msg || 'Gagal muat'}, data ${store ? masa(store.at) : 'tiada'}` : store ? `Dikemas kini ${jam(store.at)}${t && t.dibaca_label ? ` · data ${t.dibaca_label}` : ''}` : '';
    el.className = 'sync-state ' + cls;
    el.innerHTML = txt ? `<i class="dot"></i>${esc(txt)}` : '';
    $('#sideFoot').textContent = store ? `Sync ${masa(store.at)}` : '';
  }

  function render() {
    hideTip();
    document.body.classList.toggle('private', !!ui.private);
    $('#privacyBtn').innerHTML = icon(ui.private ? 'eyeOff' : 'eye');
    $('#settingsBtn').innerHTML = icon('gear');
    $('#refreshBtn').innerHTML = icon('refresh');
    if (!store) {
      app.classList.add('setup-mode');
      $('#pageTitle').textContent = 'bangso.';
      view.innerHTML = setupView();
      paintSync();
      return;
    }
    app.classList.remove('setup-mode');
    if (!VIEWS[ui.tab]) ui.tab = 'home';
    $$('.tab[data-tab]').forEach((b) => { const on = b.dataset.tab === ui.tab; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('#pageTitle').textContent = TITLES[ui.tab];
    const sel = $('#topMonth'), ms = months();
    sel.hidden = !(MONTH_TABS.includes(ui.tab) && ms.length && !(ui.tab === 'produk' && ui.produkSemua));
    if (!sel.hidden) { const cur = bulanDipilih(ms); sel.innerHTML = ms.slice().reverse().map((x) => `<option value="${esc(x.bulan)}" ${x.bulan === cur.bulan ? 'selected' : ''}>${esc(x.julat)}</option>`).join(''); }
    charts = [];
    view.innerHTML = VIEWS[ui.tab]();
    drawCharts();
    fitSegs();
    paintSync();
  }
  // A label that does not fit its segment is hidden; the tooltip still carries it.
  function fitSegs() { $$('.segbar i span').forEach((s) => { s.hidden = false; if (s.scrollWidth > s.parentElement.clientWidth - 6) s.hidden = true; }); }

  let toastT = 0;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }

  // ---------- events ----------
  document.addEventListener('click', async (e) => {
    const tab = e.target.closest('.tab[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; saveUi(); render(); window.scrollTo(0, 0); return; }
    const go = e.target.closest('[data-go]');
    if (go) { ui.tab = go.dataset.go; saveUi(); render(); window.scrollTo(0, 0); return; }
    const ps = e.target.closest('[data-produk-semua]');
    if (ps) { ui.produkSemua = ps.dataset.produkSemua === '1'; render(); return; }
    const per = e.target.closest('[data-period]');
    if (per) { ui.period = per.dataset.period; saveUi(); render(); return; }
    if (e.target.closest('[data-more]')) { ui.limit += 100; $('#postsList').innerHTML = postsList(); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'refresh') refresh(false);
    if (act.dataset.act === 'forget') { cfg = null; localStorage.removeItem(LS.cfg); toast('Token dibuang dari peranti ni'); refresh(false); render(); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form="token"]');
    if (!f) return;
    e.preventDefault();
    const url = f.url.value.trim(), token = f.token.value.trim() || (hasCfg() ? cfg.token : '');
    const err = f.querySelector('.form-err');
    const bad = !validUrl(url) ? 'URL mesti dalam bentuk https://script.google.com/macros/s/.../exec' : !/^[A-Za-z0-9]{12,64}$/.test(token) ? 'Token tak sah' : '';
    if (bad) { err.textContent = bad; err.hidden = false; return; }
    cfg = { url, token };
    save(LS.cfg, cfg);
    refresh(false);
  });
  $('#privacyBtn').onclick = () => { ui.private = !ui.private; saveUi(); render(); };
  $('#settingsBtn').onclick = () => { if (store) { ui.tab = 'settings'; render(); window.scrollTo(0, 0); } };
  $('#refreshBtn').onclick = () => refresh(false);
  $('#topMonth').onchange = (e) => { ui.bulan = e.target.value; render(); };
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { ui.q = e.target.value; ui.limit = 60; $('#postsList').innerHTML = postsList(); } });
  document.addEventListener('change', (e) => {
    const id = e.target.id;
    if (id === 'fKat') ui.kat = e.target.value;
    else if (id === 'fZaman') ui.zaman = e.target.value;
    else if (id === 'fSort') { ui.sort = e.target.value; saveUi(); }
    else return;
    ui.limit = 60;
    $('#postsList').innerHTML = postsList();
  });

  // Tooltips: one floating box for every mark that carries data-tip-t.
  // Di phone (sentuh) tooltip muncul bila ketik, hilang sendiri selepas 2.5 saat, bila ketik tempat lain, scroll atau tukar skrin.
  const tip = $('#tip');
  let tipT = 0;
  const hideTip = () => { clearTimeout(tipT); tip.hidden = true; };
  function showTip(e) {
    const t = e.target.closest && e.target.closest('[data-tip-t]');
    if (!t || ui.private) { hideTip(); return; }
    tip.replaceChildren();
    const h = document.createElement('b'); h.textContent = t.dataset.tipT; tip.appendChild(h);
    (t.dataset.tipV || '').split('\u0002').filter(Boolean).forEach((p) => {
      const [k, v] = p.split('\u0001');
      const r = document.createElement('span'); r.className = 'tip-r';
      const a = document.createElement('span'); a.textContent = k;
      const b = document.createElement('b'); b.textContent = v;
      r.append(a, b); tip.appendChild(r);
    });
    tip.hidden = false;
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY - hh - 12;
    if (x + w > window.innerWidth - 8) x = Math.max(8, e.clientX - w - 14);
    if (y < 8) y = e.clientY + 18;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    clearTimeout(tipT);
    if (e.pointerType !== 'mouse') tipT = setTimeout(hideTip, 2500);
  }
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') showTip(e); });
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; showTip(e); });
  document.addEventListener('pointerleave', hideTip);
  document.addEventListener('scroll', hideTip, { passive: true, capture: true });
  document.addEventListener('visibilitychange', hideTip);

  let lastW = window.innerWidth, rt = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rt); rt = setTimeout(() => { drawCharts(); fitSegs(); }, 120);
  });

  // ---------- boot ----------
  // Link setup: .../bangso/#setup=URL_EXEC|TOKEN. Token disimpan dalam peranti, hash terus dibuang dari bar alamat.
  function setupFromHash() {
    const h = location.hash.match(/^#setup=(.+)$/);
    if (!h) return false;
    const [url, token] = decodeURIComponent(h[1]).split('|');
    const good = validUrl(url) && /^[A-Za-z0-9]{12,64}$/.test(token || '');
    if (good) { cfg = { url, token }; save(LS.cfg, cfg); }
    history.replaceState(null, '', location.pathname);
    toast(good ? 'Token disimpan dalam peranti ni' : 'Link setup tak sah');
    return good;
  }
  window.addEventListener('hashchange', () => { if (setupFromHash()) refresh(false); });
  function boot() {
    setupFromHash();
    render();
    refresh(true).then(() => { if (!store) render(); });
  }
  window.addEventListener('online', () => refresh(true));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  boot();
})();
