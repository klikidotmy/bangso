#!/usr/bin/env python3
"""Tukar export "Affiliate orders" TikTok Shop (.xlsx) jadi baris untuk tab Sheet order_mingguan dan order_produk.

Guna:
  python3 -I tools/order_affiliate.py affiliate_orders_XXXX.xlsx OUT_DIR [--sedia sedia.json]

Download dari TikTok Shop ikut tarikh order (order created), BULAN PENUH (mula 1 haribulan).
Setiap baris order_mingguan = satu video x satu produk x satu tempoh. Tempoh ialah minggu Isnin–Ahad,
dipotong di hujung bulan supaya jumlah bulanan tepat; `tarikh` ialah hari akhir tempoh.

--sedia: isi tab order_mingguan sekarang (JSON senarai baris dengan header, dari get_values).
Bulan yang ada dalam export baru menggantikan bulan sama dalam data sedia; bulan lain dikekalkan.

Keluaran (JSON, baris 1 ialah header): OUT_DIR/order_mingguan.json, OUT_DIR/order_produk.json.
ID disimpan sebagai teks berawalan "id:" supaya Sheet tak bundarkan nombor 19 digit.
Skrip ni pustaka standard sahaja; fail export tak disimpan dalam repo.
"""
import argparse
import calendar
import collections
import datetime as dt
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
HEAD_MINGGU = ['tarikh', 'video_id', 'product_id', 'order', 'unit', 'gmv_rm', 'komisen_rm', 'menunggu_rm',
               'hilang_rm', 'order_hilang', 'order_shop_ads', 'komisen_shop_ads_rm']
HEAD_PRODUK = ['product_id', 'produk', 'kedai', 'kadar']


def read_xlsx(path):
    z = zipfile.ZipFile(path)
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(NS + 'si'):
            ss.append(''.join(t.text or '' for t in si.iter(NS + 't')))
    sheet = sorted(n for n in z.namelist() if n.startswith('xl/worksheets/sheet'))[0]
    out = []
    for row in ET.fromstring(z.read(sheet)).iter(NS + 'row'):
        r = {}
        for c in row.iter(NS + 'c'):
            ref = re.match(r'[A-Z]+', c.get('r')).group()
            i = 0
            for ch in ref:
                i = i * 26 + ord(ch) - 64
            v, t = c.find(NS + 'v'), c.get('t')
            if t == 'inlineStr':
                val = ''.join(x.text or '' for x in c.iter(NS + 't'))
            elif v is None:
                val = None
            elif t == 's':
                val = ss[int(v.text)]
            else:
                val = v.text
            r[i - 1] = val
        out.append([r.get(i) for i in range(max(r) + 1)] if r else [])
    head = out[0]
    return [dict(zip(head, x + [None] * (len(head) - len(x)))) for x in out[1:] if any(x)]


def f(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return 0.0


def tempoh_akhir(d):
    """Hari akhir tempoh: Ahad minggu tu, atau hujung bulan kalau lebih awal."""
    ahad = d + dt.timedelta(days=6 - d.weekday())
    hujung = d.replace(day=calendar.monthrange(d.year, d.month)[1])
    return min(ahad, hujung)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('xlsx')
    ap.add_argument('out')
    ap.add_argument('--sedia')
    a = ap.parse_args()

    rows = read_xlsx(a.xlsx)
    need = ['Order ID', 'Product ID', 'Content ID', 'Order settlement status', 'Order type', 'GMV', 'Items sold',
            'Total final earned amount', 'Order date']
    miss = [k for k in need if k not in rows[0]]
    if miss:
        sys.exit('Lajur tiada dalam export: ' + ', '.join(miss))

    baca = lambda r: dt.datetime.strptime(r['Order date'], '%d/%m/%Y %H:%M:%S').date()
    # Minggu yang belum habis dilabel tarikh order terakhir dalam export, supaya app tak tunjuk tarikh yang belum sampai.
    akhir = max(map(baca, rows))

    g = collections.OrderedDict()
    prod = {}
    kadar = collections.defaultdict(collections.Counter)
    bulan = set()
    for r in rows:
        d = baca(r)
        bulan.add(d.strftime('%Y-%m'))
        pid = str(r['Product ID'] or '')
        key = (min(tempoh_akhir(d), akhir).isoformat(), str(r['Content ID'] or ''), pid)
        o = g.setdefault(key, {'orders': set(), 'hilang': set(), 'ads': set(), 'unit': 0, 'gmv': 0.0, 'kom': 0.0,
                               'tunggu': 0.0, 'hilang_rm': 0.0, 'kom_ads': 0.0})
        st = r['Order settlement status']
        est = f(r.get('Est. standard commission')) + f(r.get('Est. Shop Ads commission')) + f(r.get('Est. Bonus'))
        final = f(r['Total final earned amount'])
        o['orders'].add(r['Order ID'])
        o['unit'] += int(f(r['Items sold']))
        o['gmv'] += f(r['GMV'])
        if st == 'Settled':
            o['kom'] += final
        elif st == 'Ineligible':
            o['hilang'].add(r['Order ID'])
            o['hilang_rm'] += est
        else:  # Pending, AwaitingPayment
            o['tunggu'] += est
        if r['Order type'] == 'Shop ads order':
            o['ads'].add(r['Order ID'])
            o['kom_ads'] += final if st == 'Settled' else 0
        prod[pid] = (r.get('Product name') or '', r.get('Shop name') or '')
        if r.get('Standard'):
            kadar[pid][r['Standard']] += 1

    r2 = lambda x: round(x, 2)
    baru = [HEAD_MINGGU] + [[t, 'id:' + v if v else '', 'id:' + p, len(o['orders']), o['unit'], r2(o['gmv']), r2(o['kom']),
                             r2(o['tunggu']), r2(o['hilang_rm']), len(o['hilang']), len(o['ads']), r2(o['kom_ads'])]
                            for (t, v, p), o in g.items()]

    rows_out = baru[1:]
    if a.sedia:
        sedia = json.load(open(a.sedia))
        if sedia and sedia[0] != HEAD_MINGGU:
            sys.exit('Header tab sedia tak sama dengan ' + ','.join(HEAD_MINGGU))
        kekal = [x for x in sedia[1:] if x and str(x[0])[:7] not in bulan]
        print(f'Data sedia: {len(sedia) - 1} baris, kekal {len(kekal)} (bulan lain)')
        rows_out = kekal + rows_out
    rows_out.sort(key=lambda x: (str(x[0]), -float(x[6] or 0)))

    produk = [HEAD_PRODUK] + [['id:' + p, n[:120], s, (kadar[p].most_common(1) or [('', 0)])[0][0]] for p, (n, s) in prod.items()]
    json.dump([HEAD_MINGGU] + rows_out, open(a.out + '/order_mingguan.json', 'w'), ensure_ascii=False)
    json.dump(produk, open(a.out + '/order_produk.json', 'w'), ensure_ascii=False)

    tot = lambda i: round(sum(float(x[i] or 0) for x in rows_out), 2)
    print(f'Export: {len(rows)} baris order, bulan {", ".join(sorted(bulan))}')
    print(f'order_mingguan: {len(rows_out)} baris · komisen settle RM{tot(6)} · menunggu RM{tot(7)} · hilang RM{tot(8)}')
    print(f'order_produk: {len(produk) - 1} produk')


if __name__ == '__main__':
    main()
