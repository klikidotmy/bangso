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
  const ui = Object.assign({ tab: 'home', sub: {}, hari: 30, bulan: '', produkSemua: false, private: false, period: '7d', q: '', kat: '', zaman: '', sort: 'baru', limit: 60 }, load(LS.ui, {}));
  ui.limit = 60;
  let sync = { state: store ? 'ok' : 'idle', msg: '' };
  let memo = {};
  let charts = [];

  const saveUi = () => save(LS.ui, { tab: ui.tab, private: ui.private, period: ui.period, sort: ui.sort, hari: ui.hari });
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
  const KAT_COLOR = { S70: 'var(--bar)', KERETA: 'var(--neg)', RUMAH: 'var(--good)', GADGET: 'var(--amber)', BOTOL: 'var(--botol)' };
  const katColor = (k) => KAT_COLOR[k] || 'var(--chart-muted)';
  const baruLabel = () => (calc('ringkas')[0] || {}).baru_label || 'zaman terkini';

  // ---------- icons ----------
  const ICON = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    trend: '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    sosial: '<circle cx="6" cy="12" r="2.6"/><circle cx="17.6" cy="5.8" r="2.6"/><circle cx="17.6" cy="18.2" r="2.6"/><path d="M8.3 10.8l7-3.8M8.3 13.2l7 3.8"/>',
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
  let cubaAkhir = 0;
  async function refresh(quiet) {
    if (quiet && sync.state === 'loading') return;
    cubaAkhir = Date.now();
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

  // Nilai ringkas untuk label carta: 806, 4.2K, 53.8K, 1.4M.
  const kecil = (v) => {
    if (!ok(v)) return '—';
    v = num(v);
    const a = Math.abs(v);
    if (a < 1000) return nf.format(Math.round(v));
    const [d, s] = a >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
    const x = v / d;
    return (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1)).replace(/\.0$/, '') + s;
  };
  const rmKecil = (v) => (ok(v) ? 'RM' + kecil(v) : '—');

  // Carta lajur atau garis: satu tanda setiap tempoh, yang terkini biru terang. Setiap tanda ada label nilai
  // (bila ruang sempit, label diselang tapi nilai tertinggi dan terkini sentiasa ditunjuk).
  function weekChart(list, key, fmt, kind) {
    return (W) => {
      const r = list.filter((x) => ok(x[key]));
      if (!r.length) return '<p class="chart-note">Belum ada data.</p>';
      const H = 200, L = 8, R = 8, T = 26, B = H - 24;
      const vals = r.map((x) => num(x[key]));
      let lo = 0, hi = Math.max(...vals) * 1.08 || 1;
      if (kind === 'line') {
        const mn = Math.min(...vals), mx = Math.max(...vals), pad = Math.max((mx - mn) * 0.35, mx * 0.002, 1);
        lo = Math.max(0, mn - pad); hi = mx + pad * 0.6;
      }
      const y = (v) => B - ((v - lo) / (hi - lo || 1)) * (B - T);
      const step = (W - L - R) / r.length;
      const cx = (i) => L + step * (i + 0.5);
      const last = r.length - 1, iMax = vals.indexOf(Math.max(...vals));
      let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(r.map((x) => `${x.julat} ${fmt(x[key])}`).join(', '))}">`;
      s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${B}" y2="${B}"/>`;
      const every = Math.max(1, Math.ceil(40 / step));
      r.forEach((x, i) => { if ((last - i) % every === 0) s += `<text x="${cx(i)}" y="${H - 6}" text-anchor="middle" class="${i === last ? 'cur' : ''}">${esc(x.label || pendek(x.minggu_akhir))}</text>`; });
      if (kind === 'line') {
        if (r.length > 1) s += `<path class="ln" d="${r.map((x, i) => (i ? 'L' : 'M') + cx(i) + ',' + y(num(x[key]))).join('')}"/>`;
        r.forEach((x, i) => { s += `<circle class="pt${i === last ? ' cur' : ''}" cx="${cx(i)}" cy="${y(num(x[key]))}" r="${i === last ? 5 : 3.5}"/>`; });
      } else {
        const bw = Math.min(44, step * 0.66);
        r.forEach((x, i) => {
          const top = y(num(x[key])), h = B - top, rr = Math.min(5, bw / 2, h);
          if (h > 0) s += `<path class="${i === last ? 'b-cur' : 'b'}" d="M${cx(i) - bw / 2},${B}V${top + rr}Q${cx(i) - bw / 2},${top} ${cx(i) - bw / 2 + rr},${top}H${cx(i) + bw / 2 - rr}Q${cx(i) + bw / 2},${top} ${cx(i) + bw / 2},${top + rr}V${B}Z"/>`;
        });
      }
      // Label nilai: lebar label anggaran 5.6px setiap aksara pada 10px.
      const lab = r.map((x) => fmt(x[key]));
      const wMax = Math.max(...lab.map((t) => t.length)) * 5.6 + 4;
      const gap = Math.max(1, Math.ceil(wMax / step));
      r.forEach((x, i) => {
        const jadual = (last - i) % gap === 0;
        if (i === iMax && i !== last && last - i < gap) return; // terlalu dekat dengan label terkini
        if (i !== iMax && (!jadual || (i !== last && Math.abs(i - iMax) < gap && last - iMax >= gap))) return;
        const xx = Math.max(L + wMax / 2, Math.min(cx(i), W - R - wMax / 2));
        s += `<text class="val money${i === last ? ' cur' : ''}" x="${xx}" y="${y(vals[i]) - (kind === 'line' ? 9 : 5)}" text-anchor="middle">${esc(lab[i])}</text>`;
      });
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
  function beza(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5) + 1; }
  const months = () => {
    const ob = {};
    calc('order_bulan').forEach((b) => { ob[b.bulan] = b; });
    // Rekod mingguan yang tak cover sebulan penuh (contoh Nov: cuma 27–30 Nov dari minggu 27 Nov–3 Dis) diganti dengan
    // export order affiliate bila ada: pendapatan = komisen settle, GMV dan item ikut order.
    return bangsoBulan(weeks(), rows('harian'), rows('posting_harian')).map((x) => {
      const o = ob[x.bulan], y = { ...x, komisen_order: o ? o.komisen_rm : null, sumber_jualan: 'mingguan' };
      const liputan = x.jualan_mula ? beza(x.jualan_mula, x.jualan_hingga) : 0;
      const akhirBulan = `${x.bulan}-${String(x.hari_bulan).padStart(2, '0')}`;
      // Export order yang cover sebulan penuh menjadikan jualan bulan tu lengkap walaupun data harian akaun separa.
      if (o && liputan < x.hari_bulan && String(o.akhir).slice(0, 10) === akhirBulan) y.lengkap = true;
      if (o && liputan < x.hari_bulan) Object.assign(y, { pendapatan_rm: o.komisen_rm, gmv_rm: o.gmv_rm, item: o.unit, jualan_mula: x.bulan + '-01', jualan_hingga: x.lengkap ? `${x.bulan}-${String(x.hari_bulan).padStart(2, '0')}` : String(o.akhir).slice(0, 10), jualan_dibahagi: false, sumber_jualan: 'order', rm_per_video: vidOrder(x, o), purata_pendapatan: Math.round((o.komisen_rm / (beza(x.bulan + '-01', String(o.akhir).slice(0, 10)) / 7)) * 100) / 100 });
      return y;
    });
  };
  // RM / video bulan export order: komisen settle dibahagi video yang dipost 1 haribulan hingga tarikh order terakhir.
  function vidOrder(x, o) {
    const post = rows('posting_harian'), akhir = String(o.akhir).slice(0, 10);
    const v = post.length ? bangsoKiraVideo(post, x.bulan + '-01', akhir) : ok(x.video_dipost) ? num(x.video_dipost) : 0;
    return v > 0 ? Math.round((o.komisen_rm / v) * 100) / 100 : null;
  }
  // Julat tarikh dalam satu tab, cth. "4 Dis 2025 – 3 Dis 2026".
  const julatTab = (tab, f) => {
    const d = rows(tab).map((r) => String(r[f]).slice(0, 10)).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
    const t = (iso) => `${pendek(iso)} ${iso.slice(0, 4)}`;
    return d.length ? `${t(d[0])} – ${t(d[d.length - 1])}` : '—';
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
  // Bulan dipilih: ui.bulan ('YYYY-MM'), atau bulan terkini bila kosong / tiada dalam data.
  const bulanDipilih = (ms) => (ms.find((x) => x.bulan === ui.bulan) || ms[ms.length - 1] || null);
  // Tarikh data paling baru dalam Sheet. Tugas mingguan jalan setiap Isnin, jadi lebih 9 hari bermakna ada yang tersangkut.
  const tarikhData = () => [['harian', 'tarikh'], ['order_mingguan', 'tarikh'], ['mingguan', 'minggu_akhir']].reduce((t, [tab, f]) => rows(tab).reduce((x, r) => { const d = String(r[f]).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) && d > x ? d : x; }, t), '');
  const dataLama = () => { const t = tarikhData(); return !!t && Date.now() - new Date(t + 'T00:00:00') > 10 * 864e5; };
  // Anggaran sebulan penuh untuk bulan semasa: rentak sehari setakat ni × bilangan hari dalam bulan.
  // Bulan export order kira sekali komisen yang menunggu settle, sebab order baru memang belum sempat settle.
  function anggaranBulan(x, ob) {
    const kini = new Date(), h = x.jualan_mula ? beza(x.jualan_mula, x.jualan_hingga) : 0, order = x.sumber_jualan === 'order';
    if (x.lengkap || x.bulan !== `${kini.getFullYear()}-${String(kini.getMonth() + 1).padStart(2, '0')}`) return null;
    if (!ok(x.pendapatan_rm) || x.jualan_mula !== x.bulan + '-01' || h < 7 || h >= x.hari_bulan) return null;
    if (!order && Math.round(x.jualan_minggu * 7) !== h) return null; // ada minggu tak direkod di tengah
    const asas = num(x.pendapatan_rm) + (order && ob && ok(ob.menunggu_rm) ? num(ob.menunggu_rm) : 0);
    return { rm: (asas / h) * x.hari_bulan, nota: `${order ? 'settle + menunggu, ' : ''}ikut rentak ${h} hari` };
  }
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
    const vsPrev = (key, hari) => { const d = ubahBulan(cur, prev, key, hari); return ok(d) ? `${pill(d)} vs ${esc(prev.label)}` : ''; };
    const obCur = calc('order_bulan').find((b) => b.bulan === cur.bulan);
    const pakaiOrder = cur.sumber_jualan === 'order';
    const jualNota = cur.jualan_mula ? `jualan ${pendek(cur.jualan_mula)}–${pendek(cur.jualan_hingga)}${pakaiOrder ? ' · export order' : cur.jualan_dibahagi ? ' · anggaran' : ''}` : 'belum ada rekod jualan';
    const netF = ok(cur.followers) && (ok(cur.followers_mula) || (prev && ok(prev.followers))) ? num(cur.followers) - (ok(cur.followers_mula) ? num(cur.followers_mula) : num(prev.followers)) : null;
    const kpi = (label, value, sub = '') => `<div class="kpi"><span class="kpi-label">${esc(label)}</span><span class="kpi-value money">${esc(value)}</span><span class="kpi-sub">${sub}</span></div>`;
    const hero = `<section class="hero">
      <div class="hero-top"><div><h2 class="hero-title">${esc(cur.julat)}</h2><p>${esc(jualNota)}</p></div><span class="live-chip ${lengkap ? '' : 'running'}"><i></i>${lengkap ? 'Lengkap' : 'Berjalan'}</span></div>
      <div class="hero-main"><span class="kpi-label">Komisen${pakaiOrder ? ' settle' : ''}</span><span class="hero-amt money">${esc(rm2(cur.pendapatan_rm))}</span><span class="kpi-sub">${vsPrev('pendapatan_rm', hariJual)}</span></div>
      <div class="kpi-grid">
        ${kpi('GMV', rmKecil(cur.gmv_rm), vsPrev('gmv_rm', hariJual))}
        ${kpi('Item terjual', kecil(cur.item), vsPrev('item', hariJual))}
        ${kpi('Video dipost', kecil(cur.video_dipost), vsPrev('video_dipost', hariVideo))}
        ${kpi('Komisen / video', ok(cur.rm_per_video) ? rm2(cur.rm_per_video) : '—')}
      </div></section>`;
    const agak = anggaranBulan(cur, obCur);
    const petak = (obCur ? `${pakaiOrder ? '' : stat('Komisen settle', rm2(obCur.komisen_rm), 'export order')}${stat('Menunggu settle', rm2(obCur.menunggu_rm))}${stat('Batal / refund', rm2(obCur.hilang_rm), `${esc(pct(obCur.pct_batal))} order`)}` : '') + (agak ? stat('Anggaran sebulan penuh', 'RM' + full(agak.rm), esc(agak.nota)) : '');
    const tiles = petak ? `<div class="stat-grid tiles">${petak}</div>` : '';
    const chip = (l, v, f, extra = '') => (ok(v) ? `<span class="chip"><b class="money">${esc(f(v))}</b>${esc(l)}${extra}</span>` : '');
    const akaun = `<div class="chips">${chip('views', cur.views, kecil, ubahBulan(cur, prev, 'views', hariAkaun) != null ? ' ' + pill(ubahBulan(cur, prev, 'views', hariAkaun)) : '')}${chip('followers', cur.followers, kecil, ok(netF) ? ' ' + pill(netF, signed) : '')}${chip('likes', cur.likes, kecil)}${chip('komen', cur.komen, kecil)}${chip('share', cur.share, kecil)}${chip('profile views', cur.profile_views, kecil)}${chip('penonton/hari', cur.penonton_sehari, kecil)}${chip('jumlah posting', rows('posts').length || null, kecil)}</div>`;
    const dIn = rows('harian').filter((d) => String(d.tarikh).slice(0, 7) === cur.bulan).sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh))).map((d) => ({ ...d, minggu_akhir: d.tarikh, julat: pendek(d.tarikh), label: String(Number(String(d.tarikh).slice(8))) }));
    const akaunSec = section('Akaun', '', akaun + (dIn.length ? `<div style="margin-top:12px">${card('Views sehari', chart(weekChart(dIn, 'views', kecil, 'bar')))}</div>` : ''));
    return hero + tiles + trendParts(ms, cur) + akaunSec;
  }

  // ---------- setiap bulan ----------
  // Jadual semua bulan: nilai + perubahan vs bulan sebelumnya. Bulan separa dibanding ikut purata sehari,
  // supaya bulan yang baru beberapa hari tak nampak jatuh 90%.
  const hariJual = (m) => (m.jualan_mula && m.jualan_hingga ? beza(m.jualan_mula, m.jualan_hingga) : null);
  const hariAkaun = (m) => (m.hari ? m.hari : m.minggu ? m.minggu * 7 : null);
  const hariVideo = (m) => (m.video_hingga ? beza(m.bulan + '-01', m.video_hingga) : hariAkaun(m));
  // Perubahan vs bulan sebelumnya: bulan lengkap ikut jumlah, bulan separa ikut purata sehari (sama dalam hero dan jadual).
  function ubahBulan(m, p, key, hari) {
    if (!p || !ok(m[key]) || !ok(p[key])) return null;
    if (m.lengkap) return ubahPct(m[key], p[key]);
    const h = hari(m), hp = hari(p);
    return h && hp ? ubahPct(num(m[key]) / h, num(p[key]) / hp) : null;
  }
  function trendParts(ms, cur) {
    const cell = (m, key, fmt, hari) => {
      const i = ms.indexOf(m), v = m[key], p = i > 0 ? ms[i - 1] : null;
      const d = ubahBulan(m, p, key, hari);
      const arrow = ok(d) ? `<span class="tr-d ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'}${esc(nf.format(Math.round(Math.abs(d))))}%</span>` : '';
      return `<span class="tr-v">${esc(ok(v) ? fmt(v) : '—')}</span>${arrow}`;
    };
    const jual = ms.filter((m) => ok(m.pendapatan_rm) || ok(m.gmv_rm));
    const cols = [
      { h: 'Bulan', html: (m) => `<span class="tr-v">${esc(m.label)}</span>${m.lengkap ? '' : '<span class="separa">separa</span>'}` },
      { h: 'Komisen', n: 1, html: (m) => cell(m, 'pendapatan_rm', rmKecil, hariJual) },
      { h: 'GMV', n: 1, html: (m) => cell(m, 'gmv_rm', rmKecil, hariJual) },
      { h: 'Item', n: 1, html: (m) => cell(m, 'item', kecil, hariJual) },
      { h: 'Video', n: 1, html: (m) => cell(m, 'video_dipost', kecil, hariVideo) },
      { h: 'RM/video', n: 1, html: (m) => `<span class="tr-v">${esc(ok(m.rm_per_video) ? 'RM' + nf.format(Math.round(num(m.rm_per_video))) : '—')}</span>` },
    ];
    const jadual = jual.length ? section('Jualan setiap bulan', 'Bulan separa dibanding ikut purata sehari.', `<div class="card flush">${table(cols, jual.slice().reverse(), (m) => (m.bulan === cur.bulan ? 'hl' : ''))}</div>`) : '';
    const m13 = ms.slice(-13);
    const c = (title, list, key, fmt, kind) => (list.filter((x) => ok(x[key])).length ? card(title, chart(weekChart(list, key, fmt, kind))) : '');
    const graf = `<section class="section"><div class="grid-2">${c('Komisen', jual, 'pendapatan_rm', rmKecil, 'bar')}${c('GMV', jual, 'gmv_rm', rmKecil, 'bar')}${c('Video dipost', m13, 'video_dipost', kecil, 'bar')}${c('Views', m13, 'views', kecil, 'bar')}${c('Followers', m13, 'followers', kecil, 'line')}</div></section>`;
    return jadual + graf;
  }

  // Satu halaman, beberapa bahagian: suis segmen kecil di atas.
  const SUBS = { jualan: [['produk', 'Produk'], ['video', 'Video']], kandungan: [['analisis', 'Analisis'], ['posting', 'Posting']] };
  const subOf = (t) => { const v = (ui.sub || {})[t]; return SUBS[t].some(([k]) => k === v) ? v : SUBS[t][0][0]; };
  const subBar = (t) => `<div class="seg subnav" role="tablist">${SUBS[t].map(([k, l]) => `<button data-sub="${t}:${k}" class="${subOf(t) === k ? 'on' : ''}" aria-pressed="${subOf(t) === k}">${l}</button>`).join('')}</div>`;
  function jualanView() {
    const s = subOf('jualan');
    return subBar('jualan') + (s === 'video' ? shopSection() + angleSection() + orderAnalisis() : produkView());
  }
  function kandunganView() {
    return subBar('kandungan') + (subOf('kandungan') === 'posting' ? postsView() : analisisView());
  }

  // Waktu followers aktif, profil followers, video teratas (dari export TikTok Studio).
  function audienceSection() {
    const akt = rows('aktiviti_followers').filter((r) => ok(r.jam)).sort((a, b) => num(a.jam) - num(b.jam));
    const prof = rows('followers_profil');
    const vt = rows('video_teratas').slice().sort((a, b) => num(b.views) - num(a.views));
    const jamLabel = (h) => `${h % 12 || 12}${h < 12 ? 'pg' : 'ptg'}`;
    const top3 = akt.slice().sort((a, b) => num(b.aktif_purata) - num(a.aktif_purata)).slice(0, 3).map((r) => jamLabel(num(r.jam))).join(', ');
    const aktChart = akt.length ? card('Bila followers aktif', chart(weekChart(akt.map((r) => ({ ...r, minggu_akhir: '', label: jamLabel(num(r.jam)), julat: `Pukul ${jamLabel(num(r.jam))}` })), 'aktif_purata', full, 'bar')), `Paling ramai: ${esc(top3)}`) : '';
    const jant = prof.filter((r) => r.jenis === 'jantina');
    const neg = prof.filter((r) => r.jenis === 'negara');
    const profCard = neg.length ? card('Negara followers', `${rank(neg.filter((r) => r.label !== 'Lain-lain').slice(0, 5), { label: (r) => r.label, value: (r) => num(r.pct) || 0, text: (r) => pct(r.pct), color: () => 'var(--bar)' })}`) : '';
    const vtList = vt.length ? card('Video teratas sepanjang masa', `<div class="list">${vt.slice(0, 10).map((v, i) => `<a class="row" href="${esc(/^https:\/\/www\.tiktok\.com\//.test(v.link) ? v.link : '#')}" target="_blank" rel="noopener"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(String(v.tajuk).slice(0, 90))}</span><span class="s">${esc(v.tarikh_post ? `${pendek(v.tarikh_post)} ${String(v.tarikh_post).slice(0, 4)}` : '')} · ${esc(compact(v.likes))} likes · ${esc(compact(v.share))} share</span></span><span class="row-amt money">${esc(compact(v.views))}</span></a>`).join('')}</div>`, '') : '';
    if (!aktChart && !profCard && !vtList) return '';
    return section('Penonton dan followers', '', `<div class="grid-2">${aktChart}${profCard}</div>${vtList ? `<div style="margin-top:12px">${vtList}</div>` : ''}`);
  }

  // TikTok Studio 7/28/365 hari (gambaran terkini), dipapar dalam Analisis.
  function studioSection() {
    const akaun = rows('akaun').find((x) => x.id === ui.period) || {};
    const seg = `<div class="seg period" role="group" aria-label="Tempoh">${[['7d', '7 hari'], ['28d', '28 hari'], ['365d', '365 hari']].map(([v, l]) => `<button data-period="${v}" class="${ui.period === v ? 'on' : ''}" aria-pressed="${ui.period === v}">${l}</button>`).join('')}</div>`;
    const delta = (v) => (ok(v) ? pill(v) : '');
    const akaunSec = section('TikTok Studio', esc(akaun.julat || ''), `${seg}<div class="stat-grid">${stat('Views', compact(akaun.views), delta(akaun.views_ubah_pct))}${stat('Likes', compact(akaun.likes))}${stat('Komen', compact(akaun.komen))}${stat('Share', compact(akaun.share))}${stat('Profile views', compact(akaun.profile_views))}</div>`);
    return akaunSec;
  }

  // ---------- buat seterusnya ----------
  const item = (t, sub, amt, cls = '') => `<div class="row ${cls}"><span class="row-main"><span class="t">${esc(t)}</span><span class="s">${sub}</span></span><span class="row-amt money">${esc(amt)}</span></div>`;
  const list = (arr, empty) => (arr.length ? `<div class="list">${arr.join('')}</div>` : `<div class="empty">${esc(empty)}</div>`);
  // Produk paling berbaloi dibuat video lagi (GMV setiap video, 4 minggu terkini).
  function lagiSection() {
    const pr = calc('produk_ringkas');
    const nMinggu = (pr[0] || {}).minggu_direkod || 0;
    const tempoh = nMinggu >= 4 ? '4 minggu terkini' : `${nMinggu || 0} minggu direkod`;

    // Produk yang bilangan videonya diketahui disusun ikut GMV setiap video; yang belum dipadan (tiada kata kunci atau 0 video padan) di bawah, ikut GMV.
    const jual = pr.filter((r) => r.gmv_4m > 0);
    const tahu = jual.filter((r) => r.video > 0).sort((a, b) => b.gmv_per_video - a.gmv_per_video);
    const belum = jual.filter((r) => !(r.video > 0)).sort((a, b) => b.gmv_4m - a.gmv_4m);
    const lagi = tahu.slice(0, 6).concat(belum.slice(0, 3));
    const lagiHtml = list(lagi.map((r) => item(r.produk,
      r.video > 0 ? `${esc(full(r.video))} video · ${esc(full(r.unit))} unit${r.video <= 2 ? ' · <b>video sikit</b>' : ''}` : `${esc(full(r.unit))} unit`,
      r.video > 0 ? `${rmk(r.gmv_per_video)}/video` : rmk(r.gmv_4m))), 'Belum ada produk yang jual dalam rekod.');
    return section('Buat lagi', `${esc(tempoh)} · GMV setiap video`, lagiHtml);
  }

  // Video yang patut diulang angle-nya (komisen 28 hari terakhir export order).
  function angleSection() {
    const vj = calc('video_jual');

    // Ulang angle: guna export order affiliate (komisen sebenar setiap video, 28 hari terakhir) bila ada; kalau tak, senarai video GMV mingguan.
    const om = rows('order_mingguan');
    const akhirOrder = ordAkhir(om);
    const angleOrder = om.length ? bangsoOrderVideo(om.filter((r) => String(r.tarikh).slice(0, 10) > tolakHari(akhirOrder, 28)), rows('order_produk'), rows('video_teratas')).filter((v) => v.komisen_rm > 0).slice(0, 6) : [];
    const angleHtml = angleOrder.length ? `<div class="list">${angleOrder.map(videoRow).join('')}</div>` : list(vj.slice(0, 6).map((v) => item(v.video,
      `${v.produk ? esc(v.produk) + ' · ' : ''}${v.minggu > 1 ? `jual ${esc(full(v.minggu))} minggu` : 'jual minggu ni'}${v.terkini && v.minggu > 1 ? ' · <b>masih jual</b>' : ''}${ok(v.views) ? ` · ${esc(compact(v.views))} views` : ''}`,
      rmk(v.gmv))), 'Belum ada video GMV direkod.');
    return section('Ulang angle', angleOrder.length ? `28 hari hingga ${esc(pendek(akhirOrder))} · guna hook sama untuk produk serupa` : 'Guna hook sama untuk produk serupa', angleHtml);
  }

  // Kategori yang patut dihentikan + jadual semua kategori.
  function kategoriJualSection() {
    const kj = calc('kategori_jualan');

    const label = { berhenti: 'Berhenti', tukar_produk: 'Views ada, tukar produk', uji: 'Masih uji', jual: 'Ada jualan' };
    const stop = kj.filter((r) => r.status === 'berhenti' || r.status === 'tukar_produk');
    const stopHtml = list(stop.map((r) => item(katLabel(r.kategori),
      `${esc(full(r.posting))} posting · median ${esc(full(r.median))}`, label[r.status], r.status === 'berhenti' ? 'stop' : '')), 'Takde kategori yang patut dihentikan buat masa ni.');

    return (stop.length ? section('Berhenti atau tukar', '', stopHtml) : '') +
      section('Semua kategori', '', `<div class="card flush">${table([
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
    const ordSec = !op.length ? (adaOrder() && cur ? '' : '') : section('Ikut order', 'Komisen settle sebenar dari export order', 
      `<div class="card flush">${table([
        { h: 'Produk', html: (r) => `${esc(String(r.produk).slice(0, 70))}<br><span class="sub">${esc(r.kedai)}${r.kadar ? ` · ${esc(r.kadar)}` : ''}</span>` },
        { h: 'Komisen', n: 1, get: (r) => rm2(r.komisen_rm) },
        { h: 'Order', n: 1, get: (r) => full(r.order) },
        { h: 'Video', n: 1, get: (r) => full(r.video) },
        { h: 'RM/video', n: 1, get: (r) => rm2(r.komisen_per_video) },
        { h: 'Batal', n: 1, html: (r) => (r.order >= 10 && r.pct_batal >= 15 ? `<b>${esc(pct(r.pct_batal))}</b>` : esc(pct(r.pct_batal))) },
        { h: 'Terakhir', get: (r) => (r.terakhir ? pendek(r.terakhir) : '—') },
      ], op.slice(0, 30))}</div>`);
    const akhirP = pr.reduce((t, r) => (String(r.terakhir || '') > t ? String(r.terakhir) : t), '');
    const atas = lagiSection();
    const bawah = kategoriJualSection();
    if (ordSec || !pr.length) return atas + `<div class="mode-bar">${sw}</div>` + (ordSec || '<div class="empty">Belum ada data produk untuk bulan ni.</div>') + bawah;
    return atas + `<div class="mode-bar">${sw}</div>` + section('Ikut GMV', `${cur && akhirP ? `minggu hingga ${esc(pendek(akhirP))} · ` : ''}komisen anggaran ${ok(kadar) ? pct(kadar * 100) : '—'}`,
      `<div class="card flush">${table([
        { h: 'Produk', html: (r) => `${esc(r.produk)}${r.kategori ? `<br><span class="sub">${esc(katLabel(r.kategori))}</span>` : ''}` },
        { h: 'GMV', n: 1, get: (r) => rmk(r.gmv) },
        { h: 'Unit', n: 1, get: (r) => full(r.unit) },
        { h: 'Komisen', n: 1, get: (r) => rmk(r.komisen_anggaran) },
        { h: 'Video', n: 1, get: (r) => (r.ada_kata_kunci ? full(r.video) : '—') },
        { h: 'Minggu jual', n: 1, get: (r) => `${r.minggu_jual}/${r.minggu_direkod}` },
        { h: 'Terakhir', get: (r) => (r.terakhir ? pendek(r.terakhir) : '—') },
      ], pr)}</div>`) + bawah;
  }

  function analisisView() {
    const r = calc('ringkas')[0] || {};
    const lead = `<section class="section"><div class="card lead">
      <h2 class="statement">${num(r.s70_pct_views) > num(r.s70_pct_posting) ? `Posting S70 cuma ${m(pct(r.s70_pct_posting))} daripada posting ${esc(baruLabel())}, tapi bawa ${m(pct(r.s70_pct_views))} views.` : `Posting S70 ${m(pct(r.s70_pct_posting))} daripada posting ${esc(baruLabel())}, dan bawa ${m(pct(r.s70_pct_views))} views.`}</h2>
      ${legend([['var(--bar)', 'S70 / Proton'], ['var(--chart-muted)', 'Kategori lain']])}
      ${chart(ledger(rows('posts')), 'ledger')}
      <p class="chart-note">Median S70 ${m(full(r.median_s70))} · lain ${m(full(r.median_lain))}</p>
    </div></section>`;
    const nota = rows('nota');
    const notaList = (bhg) => nota.filter((x) => String(x.bahagian).toLowerCase() === bhg && x.teks).sort((a, b) => num(a.urutan) - num(b.urutan));
    const notaTarikh = nota.map((x) => String(x.tarikh || '')).filter(Boolean).sort().pop();
    const rules = (list) => (list.length ? `<ol class="rules">${list.map((x, i) => `<li><span class="n">${i + 1}</span><span>${fillNota(x.teks)}</span></li>`).join('')}</ol>` : '<p class="muted">Belum ada nota. Tambah baris dalam tab nota Sheet.</p>');
    const kes = card('Kesimpulan', rules(notaList('kesimpulan')));
    const next = card('Langkah seterusnya', rules(notaList('langkah')));
    return studioSection() + lead + `<div class="grid-2"><section class="section">${kes}</section><section class="section">${next}</section></div>` + audienceSection() + contentView();
  }

  function contentView() {
    const ring = rows('ringkasan')[0] || {};
    const demo = rows('demografi');
    const jantina = (k) => segbar(demo.filter((r) => r.dimensi === 'Jantina' && r.kumpulan === k).map((r) => ({ name: r.label, value: num(r.pct), text: pct(r.pct), color: r.label === 'Lelaki' ? 'var(--bar)' : 'var(--neg)' })), 'Jantina ' + k);
    const umur = demo.filter((r) => r.dimensi === 'Umur');
    const ages = [...new Set(umur.map((r) => r.label))];
    const g = (k, a) => num((umur.find((r) => r.kumpulan === k && r.label === a) || {}).pct) || 0;
    const maxAge = Math.max(1, ...umur.map((r) => num(r.pct) || 0));
    const umurHtml = `<div class="pairs">${ages.map((a) => `<div class="pair" ${tipAttr(a, [['Penonton', pct(g('Penonton', a))], ['Followers', pct(g('Followers', a))]])}><span class="pair-l">${esc(a)}</span><span class="pair-b"><i style="width:${(100 * g('Penonton', a)) / maxAge}%;background:var(--bar)"></i><b class="money">${esc(pct(g('Penonton', a)))}</b></span><span class="pair-b"><i style="width:${(100 * g('Followers', a)) / maxAge}%;background:var(--neg)"></i><b class="money">${esc(pct(g('Followers', a)))}</b></span></div>`).join('')}</div>`;
    const penonton = section('Penonton', '', `<div class="stat-grid three">${stat('Penonton unik, 28 hari', compact(ring.penonton_28h), ok(ring.penonton_ubah_pct) ? `${pill(ring.penonton_ubah_pct)} vs sebelum` : '')}${stat('Penonton baru, 28 hari', compact(ring.penonton_baru_28h))}${stat('Dari Malaysia', pct(ring.malaysia_pct))}</div>
      <div class="grid-3">${card('Sumber trafik, 28 hari', rank(rows('trafik'), { label: (r) => r.sumber, value: (r) => num(r.pct) || 0, text: (r) => pct(r.pct), color: () => 'var(--bar)' }))}
      ${card('Jantina', `${legend([['var(--bar)', 'Lelaki'], ['var(--neg)', 'Perempuan']])}<div class="segrows"><div class="segrow"><span>Penonton</span>${jantina('Penonton')}</div><div class="segrow"><span>Followers</span>${jantina('Followers')}</div></div>`)}
      ${card('Umur', legend([['var(--bar)', 'Penonton, 28 hari'], ['var(--neg)', 'Followers']]) + umurHtml)}</div>`);

    const zs = calc('zaman_stats');
    const zaman = section('Zaman kandungan', '', `<div class="grid-2">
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
      ${card('Median views setiap posting', rank(kb.filter((r) => r.posting >= 5).sort((a, b) => b.median - a.median), { label: (r) => katLabel(r.kategori), value: (r) => r.median, text: (r) => full(r.median), color: (r) => (r.kategori === 'S70' ? 'var(--bar)' : 'var(--chart-muted)'), tip: (r) => [['Posting', full(r.posting)], ['Median', full(r.median)], ['10K ke atas', pct(r.pct_10k)], ['Bawah 1K', pct(r.pct_bawah_1k)]] }), '')}
      </div><div class="card flush" style="margin-top:12px">${table([{ h: 'Kategori', html: (r) => catCell(r.kategori) }, { h: 'Posting', n: 1, get: (r) => full(r.posting) }, { h: 'Views', n: 1, get: (r) => compact(r.views) }, { h: '% views', n: 1, get: (r) => pct(r.pct_views) }, { h: 'Median', n: 1, get: (r) => full(r.median) }, { h: '10K+', n: 1, get: (r) => pct(r.pct_10k) }, { h: 'Bawah 1K', n: 1, get: (r) => pct(r.pct_bawah_1k) }], kb, (r) => (r.kategori === 'S70' ? 'hl' : ''))}</div>`);

    const gs = calc('gaya_stats');
    const K = kong.filter((r) => r.kumpulan !== 'LAIN-LAIN').slice(0, 4).map((r) => r.kumpulan);
    const gmax = Math.max(1, ...gs.flatMap((r) => K.map((k) => r[k] || 0)));
    const heat = (k) => (r) => (r[k] == null ? '' : `background:color-mix(in srgb, var(--bar) ${Math.round(6 + 40 * Math.sqrt(r[k] / gmax))}%, transparent)`);
    const gaya = section('Gaya video', 'Median views', `<div class="card flush">${table([{ h: 'Gaya', get: (r) => r.gaya }].concat(K.map((k) => ({ h: katLabel(k), n: 1, style: heat(k), html: (r) => `<span class="${r['n_' + k] < 5 ? 'low' : ''}">${esc(full(r[k]))}</span>` }))).concat([{ h: 'Semua', n: 1, get: (r) => full(r.SEMUA) }, { h: 'Posting', n: 1, get: (r) => full(r.posting) }]), gs)}</div>`);

    const tb = calc('taburan');
    const r0 = calc('ringkas')[0] || {};
    const top = (baru) => rows('posts').filter((p) => !baru || p.zaman === baruLabel()).sort((a, b) => b.views - a.views).slice(0, 10);
    const topList = (list) => `<div class="list">${list.map((p, i) => `<div class="row"><span class="row-ico rank-n">${i + 1}</span><span class="row-main"><span class="t">${esc(p.tajuk_cover)}</span><span class="s">${esc(katLabel(p.kategori))}, ${esc(p.zaman)}</span></span><span class="row-amt money">${esc(compact(p.views))}</span></div>`).join('')}</div>`;
    const lain = `<div class="grid-2">
      ${section('Taburan views', `${esc(baruLabel())} · ${m(pct(r0.baru_bawah_1k_pct))} bawah 1K`, card('Bilangan posting ikut julat views', rank(tb, { label: (r) => r.julat, value: (r) => r.posting, text: (r) => `${r.posting} (${pct(r.pct)})`, color: (r) => (/^(Bawah 500|500–999)$/.test(r.julat) ? 'var(--chart-muted)' : /^(1K–5K|5K–10K)$/.test(r.julat) ? 'var(--bar-soft)' : 'var(--bar)') })))}
      ${section('Paling banyak bawa followers', '365 hari', card('Followers baru setiap video', rank(rows('top_followers'), { label: (r) => r.video, value: (r) => num(r.followers) || 0, text: (r) => full(r.followers), color: () => 'var(--bar)' })))}
      </div>
      ${section(`10 teratas ${esc(baruLabel())}`, '', topList(top(true)))}`;
    return penonton + zaman + kategori + gaya + lain;
  }

  function shopSection() {
    const s = rows('shop')[0] || {};
    const hero = `<section class="hero">
      <div class="hero-top"><div><span class="eyebrow">TikTok Shop · 7 hari</span><h2>${esc(s.julat || '7 hari terkini')}</h2></div></div>
      <div class="kpi-grid">
        <div class="kpi"><span class="kpi-label">GMV</span><span class="kpi-value money">${esc(rmk(s.gmv_rm))}</span><span class="kpi-sub">${pill(s.gmv_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Item terjual</span><span class="kpi-value money">${esc(full(s.item))}</span><span class="kpi-sub">${pill(s.item_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Impression produk</span><span class="kpi-value money">${esc(compact(s.impression))}</span><span class="kpi-sub">${pill(s.impression_ubah_pct)}</span></div>
        <div class="kpi"><span class="kpi-label">Klik produk</span><span class="kpi-value money">${esc(compact(s.klik))}</span><span class="kpi-sub">${pill(s.klik_ubah_pct)}</span></div>
      </div></section>`;
    const buyers = `<section class="section"><div class="card callout"><div class="stat-grid three">${stat('Komisen', rmk(s.komisen_rm))}${stat('Pembeli', full(s.pembeli))}${stat('Bukan follower', full(s.pembeli_bukan_follower), `GMV ${m(rmk(s.gmv_bukan_follower_rm))}`)}</div></div></section>`;
    return hero + buyers;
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
    return section('Video yang jual', `${esc(pendek(tarikh[0]))}–${esc(pendek(tarikh[tarikh.length - 1]))} · ${m(full(ov.length))} video · 10 teratas ${m(pct(tot ? (100 * top10) / tot : null))} komisen`,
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
      ${shown.length ? `<div class="list">${shown.map((p) => `<div class="row ${num(p.views) >= 10000 ? 'hit10k' : ''}"><span class="row-ico rank-n">${esc(p.urutan_grid)}</span><span class="row-main"><span class="t">${esc(p.tajuk_cover)}</span><span class="s"><i class="sw-dot" style="background:${katColor(p.kategori)}"></i>${esc(katLabel(p.kategori))}, ${esc(p.zaman)}${p.gaya ? `, gaya ${esc(p.gaya === 'Lama' ? 'lama' : String(p.gaya).charAt(0))}` : ''}</span></span><span class="row-amt money">${esc(full(p.views))}</span></div>`).join('')}</div>` : '<div class="empty">Tiada posting yang padan.</div>'}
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
      ${card('Sambungan', `<p class="muted">Data dibaca dari Google Sheet <b>Bangso TikTok DB</b>. Claude tambah satu minggu baru dalam Sheet tu setiap Isnin, dan angka tab Sosial setiap malam.</p>
        <div class="kv"><span>Cara baca</span><b>${hasCfg() ? 'Apps Script bertoken' : 'Belum disambung'}</b></div>
        <div class="kv"><span>Sync terakhir</span><b>${esc(store ? masa(store.at) : '—')}</b></div>
        <div class="kv"><span>Data terkini</span><b>${esc(tarikhData() ? pendek(tarikhData()) : '—')}${dataLama() ? ' (lama, semak tugas Isnin)' : ''}</b></div>
        <div class="kv"><span>Minggu direkod</span><b>${esc(full(weeks().length))}</b></div>
        <div class="kv"><span>Data harian akaun</span><b>${esc(julatTab('harian', 'tarikh'))}</b></div>
        <div class="kv"><span>Data Sosial</span><b>${esc(tarikhSosial() ? pendek(tarikhSosial()) : '—')}${sosialLama() ? ' (lama, semak tugas malam)' : ''}</b></div>
        <div class="kv"><span>Export order affiliate</span><b>${esc(julatTab('order_mingguan', 'tarikh'))}</b></div>
        <div class="kv"><span>Tarikh posting</span><b>${esc(rows('posting_harian').length ? `${full(rows('posting_harian').reduce((t, r) => t + (num(r.video) || 0), 0))} video, ${julatTab('posting_harian', 'tarikh')}` : '—')}</b></div>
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

  // ---------- sosial ----------
  // Semua platform dalam satu skrin. Data disediakan oleh tools/sosial.py (tab sosial, sosial_minggu, sosial_post);
  // platform baru muncul sendiri bila barisnya ada dalam Sheet. Logo dari Simple Icons (CC0).
  const PLATFORM = {
    tiktok: ['TikTok', 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z'],
    threads: ['Threads', 'M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z'],
    facebook: ['Facebook', 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z'],
  };
  const platNama = (p) => (PLATFORM[p] || [p])[0];
  const logo = (p) => (PLATFORM[p] ? `<svg class="logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${PLATFORM[p][1]}"/></svg>` : '');
  const HARI = [7, 30, 90];
  const hariSosial = () => (HARI.includes(ui.hari) ? ui.hari : 30);
  const tarikhSosial = () => rows('sosial').reduce((t, r) => { const d = String(r.dikemaskini).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) && d > t ? d : t; }, '');
  const sosialLama = () => { const t = tarikhSosial(); return !!t && Date.now() - new Date(t + 'T00:00:00') > 4 * 864e5; };
  const linkPost = (u) => (/^https:\/\/(www\.)?(tiktok|threads|facebook)\.com\//.test(String(u)) ? String(u) : '');
  const kali = (v, biasa) => (ok(v) && num(biasa) > 0 ? num(v) / num(biasa) : null);
  const kaliTeks = (x) => (x >= 10 ? full(x) : (Math.round(x * 10) / 10).toString()) + 'x';
  const jumlah = (list, k) => list.reduce((t, r) => t + (num(r[k]) || 0), 0);

  function lajurMinggu(p) {
    const w = rows('sosial_minggu').filter((r) => r.platform === p).sort((a, b) => String(a.minggu_akhir).localeCompare(String(b.minggu_akhir)));
    if (!w.some((r) => ok(r.views))) return '';
    const hi = Math.max(1, ...w.map((r) => num(r.views) || 0));
    const julat = (r) => `${pendek(tolakHari(String(r.minggu_akhir).slice(0, 10), 6))} – ${pendek(r.minggu_akhir)}`;
    const label = w.filter((r) => ok(r.views)).map((r) => `${julat(r)}: ${kecil(r.views)}`).join(', ');
    return `<div class="so-graf"><div class="so-bar" role="img" aria-label="${esc(`View ${platNama(p)} setiap minggu. ${label}`)}">${w.map((r, i) => `<span class="${i === w.length - 1 ? 'kini' : ''}" ${tipAttr(julat(r), [['View', ok(r.views) ? full(r.views) : 'tiada rekod'], ['Post', ok(r.post) ? full(r.post) : '—']])}><i style="height:${ok(r.views) ? Math.max(3, Math.round((num(r.views) / hi) * 100)) : 0}%"></i></span>`).join('')}</div><span class="so-kaki">${full(w.length)} minggu</span></div>`;
  }

  function platformCard(r) {
    const d = ubahPct(r.views, r.views_sebelum);
    const awal = tolakHari(String(r.dikemaskini).slice(0, 10), num(r.hari) - 1);
    const ubah = ok(r.followers_ubah) ? `${esc(signed(r.followers_ubah))}${r.followers_sejak && String(r.followers_sejak) > awal ? ` <span class="so-utuh">sejak ${esc(pendek(r.followers_sejak))}</span>` : ''}` : '';
    const petak = (l, v, f = '') => `<div><span class="so-pl">${esc(l)}</span><b class="money">${esc(v)}</b>${f ? `<small class="money">${f}</small>` : ''}</div>`;
    return `<div class="card so-card">
      <div class="so-top"><div><h3>${logo(r.platform)}${esc(platNama(r.platform))}</h3><p class="so-v"><b class="money">${esc(kecil(r.views))}</b> view</p>${ok(d) ? `<p class="so-banding">${pill(d)} <span class="so-utuh">vs ${esc(full(r.hari))} hari sebelum</span></p>` : ''}</div>${lajurMinggu(r.platform)}</div>
      <div class="so-petak">${petak('Post', full(r.post))}${petak('Post biasa', full(r.median), 'view')}${petak('Followers', full(r.followers), ubah)}</div>
    </div>`;
  }

  function sosialView() {
    const h = hariSosial();
    const suis = `<div class="seg subnav" role="group" aria-label="Tempoh">${HARI.map((n) => `<button data-hari="${n}" class="${n === h ? 'on' : ''}" aria-pressed="${n === h}">${n} hari</button>`).join('')}</div>`;
    const ak = rows('sosial').filter((r) => num(r.hari) === h && ok(r.views)).sort((a, b) => num(b.views) - num(a.views));
    if (!ak.length) return suis + '<div class="empty" style="margin-top:14px">Data Sosial belum masuk. Ia diisi setiap malam, cuba muat semula esok.</div>';
    const hingga = tarikhSosial(), awal = tolakHari(hingga, h - 1);
    const views = jumlah(ak, 'views'), reaksi = jumlah(ak, 'likes') + jumlah(ak, 'komen') + jumlah(ak, 'share');
    // Banding jumlah hanya bila setiap platform ada rekod penuh untuk tempoh sebelumnya.
    const d = ak.every((r) => ok(r.views_sebelum)) ? ubahPct(views, jumlah(ak, 'views_sebelum')) : null;
    const sejak = ak.map((r) => String(r.followers_sejak || '')).filter((t) => t > awal).sort().pop();
    const kpi = (l, v, s = '') => `<div class="kpi"><span class="kpi-label">${esc(l)}</span><span class="kpi-value money">${esc(v)}</span><span class="kpi-sub">${s}</span></div>`;
    const hero = `<section class="hero">
      <div class="hero-top"><div><h2 class="hero-title">${esc(`${pendek(awal)} – ${pendek(hingga)}`)}</h2><p>${esc(ak.map((r) => platNama(r.platform)).join(' + '))}</p></div></div>
      <div class="hero-main"><span class="kpi-label">View semua platform</span><span class="hero-amt money">${esc(full(views))}</span>${ok(d) ? `<span class="kpi-sub">${pill(d)} vs ${h} hari sebelum</span>` : ''}</div>
      <div class="kpi-grid">
        ${kpi('Post', full(jumlah(ak, 'post')))}
        ${kpi('Like, komen, share', kecil(reaksi), views ? `<span class="money">${esc(pct((reaksi / views) * 100))}</span> daripada view` : '')}
        ${kpi('Followers', full(jumlah(ak, 'followers')))}
        ${kpi('Followers baru', signed(jumlah(ak, 'followers_ubah')) || '0', sejak ? `sejak ${esc(pendek(sejak))}` : '')}
      </div></section>`;

    const biasa = Object.fromEntries(ak.map((r) => [r.platform, r.median]));
    const post = rows('sosial_post').filter((r) => String(r.tarikh).slice(0, 10) >= awal && biasa[r.platform] !== undefined)
      .map((r) => ({ ...r, kali: kali(r.views, biasa[r.platform]) })).filter((r) => r.kali !== null).sort((a, b) => b.kali - a.kali);
    const baris = (r, tajuk) => {
      const u = linkPost(r.link), isi = `<span class="row-ico so-ico">${logo(r.platform)}</span><span class="row-main"><span class="t">${esc(tajuk || r.tajuk)}</span><span class="s"><span>${tajuk ? '' : `${esc(platNama(r.platform))}, `}${esc(pendek(r.tarikh))}, <span class="money">${esc(kecil(r.views))}</span> view</span></span></span><span class="row-amt"><span class="money">${esc(kaliTeks(r.kali))}</span><small>post biasa</small></span>`;
      return u ? `<a class="row" href="${esc(u)}" target="_blank" rel="noopener">${isi}</a>` : `<div class="row">${isi}</div>`;
    };
    const topik = {};
    post.filter((r) => r.topik && r.kali >= 3).forEach((r) => { (topik[r.topik] = topik[r.topik] || []).push(r); });
    const menang = Object.values(topik).filter((g) => new Set(g.map((r) => r.platform)).size > 1);
    const menangSec = menang.length ? section('Menang lebih satu platform', 'Topik sama yang dapat 3 kali post biasa atau lebih di setiap platform. Calon untuk disambung.', `<div class="grid-2">${menang.map((g) => `<div class="card flush so-topik"><h3>${esc(g[0].tajuk)}</h3>${g.map((r) => baris(r, platNama(r.platform))).join('')}</div>`).join('')}</div>`) : '';
    const atas = post.slice(0, 6);
    const atasSec = atas.length ? section('Post terbaik', 'Dibanding dengan post biasa di platform yang sama, sebab saiz akaun tak sama.', `<div class="list so-atas">${atas.map((r) => baris(r)).join('')}</div>`) : '';
    const separa = ak.filter((r) => String(r.mula) > awal).map((r) => `${platNama(r.platform)} direkod sejak ${pendek(r.mula)}`);
    const nota = `<p class="so-nota">View dikira ikut post yang keluar dalam tempoh ni, jadi post beberapa hari lepas belum habis naik. Post biasa ialah median.${separa.length ? ` ${esc(separa.join(', '))}.` : ''}</p>`;
    const lama = sosialLama() ? `<div class="note-box so-lama">Data berhenti pada ${esc(pendek(hingga))}. Semak tugas malam di Mac mini.</div>` : '';
    return suis + hero + lama + section('Setiap platform', '', `<div class="grid-2">${ak.map(platformCard).join('')}</div>`) + menangSec + atasSec + nota;
  }

  // ---------- render ----------
  const TITLES = { home: 'Ringkasan', jualan: 'Jualan', kandungan: 'Kandungan', sosial: 'Sosial', settings: 'Settings' };
  // Tab lama (sebelum digabung) dipetakan ke tab baru.
  const LAMA = { buat: ['jualan', 'produk'], produk: ['jualan', 'produk'], trend: ['home'], analisis: ['kandungan', 'analisis'], posts: ['kandungan', 'posting'] };
  const VIEWS = { home: homeView, jualan: jualanView, kandungan: kandunganView, sosial: sosialView, settings: settingsView };
  const app = $('#app'), view = $('#view');

  function paintSync() {
    const el = $('#syncState');
    const t = calc('terkini')[0];
    const cls = sync.state === 'error' ? 'error' : sync.state === 'loading' ? 'pending' : '';
    const so = store && ui.tab === 'sosial' ? tarikhSosial() : ''; // tab Sosial ada tarikh datanya sendiri
    const td = so || (store ? tarikhData() : ''), lama = sync.state === 'ok' && (so ? sosialLama() : dataLama());
    // Topbar phone sempit: tunjuk satu perkara sahaja, biasanya tarikh data.
    const ringkas = sync.state === 'loading' ? 'Memuatkan' : sync.state === 'error' ? (navigator.onLine ? 'Gagal muat' : 'Offline') : td ? `Data ${pendek(td)}` : '';
    const txt = sync.state === 'loading' ? 'Memuatkan...' : sync.state === 'error' ? `${sync.msg || 'Gagal muat'}, data ${store ? masa(store.at) : 'tiada'}` : store ? `Dikemas kini ${jam(store.at)}${so ? ` · data ${pendek(so)}` : t && t.dibaca_label ? ` · data ${t.dibaca_label}` : ''}` : '';
    el.className = 'sync-state ' + (lama ? 'pending' : cls);
    el.title = lama ? `Data dalam Sheet berhenti pada ${pendek(td)}. Semak tugas ${so ? 'malam' : 'Isnin'}.` : txt;
    el.innerHTML = txt ? `<i class="dot"></i><span class="penuh">${esc(txt)}</span><span class="pendek">${esc(ringkas)}</span>` : '';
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
      app.classList.remove('on-hero');
      $('#pageTitle').textContent = 'bangso.';
      view.innerHTML = setupView();
      paintSync();
      return;
    }
    app.classList.remove('setup-mode');
    if (LAMA[ui.tab]) { const [t, sb] = LAMA[ui.tab]; ui.tab = t; if (sb) ui.sub = { ...(ui.sub || {}), [t]: sb }; }
    if (!VIEWS[ui.tab]) ui.tab = 'home';
    $$('.tab[data-tab]').forEach((b) => { const on = b.dataset.tab === ui.tab; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('#pageTitle').textContent = TITLES[ui.tab];
    app.classList.toggle('on-hero', ui.tab === 'home'); // Ringkasan bermula dengan header sian
    const sel = $('#topMonth'), ms = months();
    sel.hidden = !(ms.length && (ui.tab === 'home' || (ui.tab === 'jualan' && subOf('jualan') === 'produk' && !ui.produkSemua)));
    if (!sel.hidden) { const cur = bulanDipilih(ms); sel.innerHTML = ms.slice().reverse().map((x) => `<option value="${esc(x.bulan)}" ${x.bulan === cur.bulan ? 'selected' : ''}>${esc(`${BULAN[+x.bulan.slice(5) - 1]} ${x.bulan.slice(0, 4)}`)}</option>`).join(''); }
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
    const sb = e.target.closest('[data-sub]');
    if (sb) { const [t, k] = sb.dataset.sub.split(':'); ui.sub = { ...(ui.sub || {}), [t]: k }; saveUi(); render(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { ui.tab = go.dataset.go; saveUi(); render(); window.scrollTo(0, 0); return; }
    const ps = e.target.closest('[data-produk-semua]');
    if (ps) { ui.produkSemua = ps.dataset.produkSemua === '1'; render(); return; }
    const hr = e.target.closest('[data-hari]');
    if (hr) { ui.hari = Number(hr.dataset.hari); saveUi(); render(); return; }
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
  // Header telus di atas sian; jadi warna penuh sebaik skrin ditatal supaya tajuk tak bertindih dengan angka.
  const pepejal = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 6);
  window.addEventListener('scroll', pepejal, { passive: true });
  pepejal();
  document.addEventListener('visibilitychange', hideTip);
  // App yang dibuka semula dari latar belakang ambil angka baru kalau yang ada dah lebih 30 minit.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && store && hasCfg() && navigator.onLine && ui.tab !== 'settings' && Date.now() - cubaAkhir > 30 * 6e4) refresh(true);
  });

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
