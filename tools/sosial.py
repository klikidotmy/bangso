#!/usr/bin/env python3
"""Sediakan data tab Sosial (TikTok + Threads) untuk Sheet "Bangso TikTok DB".

  python3 tools/sosial.py --out tulis.json                 ambil dari Zernio, sediakan tiga julat
  python3 tools/sosial.py --semak tulis.json --baca b.json bandingkan apa yang dibaca semula dari Sheet

Zernio dibaca sahaja. Kunci API diambil oleh Tools/threads-zernio/post_threads.py dalam repo kerja, tidak pernah dipapar.
Setiap julat bersaiz tetap dan ditimpa penuh setiap kali, jadi tiada baris lama yang tertinggal.

Arkib: Zernio buang rekod video lama bila video baru masuk, walaupun video tu masih ada di TikTok. Semua post yang pernah
dilihat disimpan dalam Tools/tiktok-dashboard/data/sosial_arkib.json (repo kerja, private) supaya sejarah tak susut.
Post yang hilang dari Zernio disemak di halaman awamnya dan dibuang hanya bila TikTok kata ia dipadam.
"""
import argparse
import json
import math
import os
import re
import statistics
import sys
import time
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

TZ = timezone(timedelta(hours=8))
PLATFORM = ("tiktok", "threads")
TEMPOH = (7, 30, 90)
MINGGU = 8          # graf 8 minggu
ATAS = 6            # post teratas setiap platform, setiap tempoh
BARIS_POST = 50     # saiz tetap tab sosial_post
MENANG = 3          # "menang" = sekurang-kurangnya 3 kali post biasa
SAMA = 0.25         # had persamaan teks untuk topik yang sama (pasangan betul 0.30+, salah 0.19 ke bawah)
SIMPAN = 120        # hari post disimpan dalam arkib
SEMAK_MAKS = 30     # halaman TikTok dibaca setiap larian, satu-satu
KEPALA = {
    "sosial": ["platform", "hari", "post", "views", "likes", "komen", "share", "median", "views_sebelum", "post_sebelum",
               "followers", "followers_ubah", "followers_sejak", "mula", "dikemaskini"],
    "sosial_minggu": ["platform", "minggu_akhir", "views", "post"],
    "sosial_post": ["platform", "tarikh", "views", "likes", "komen", "share", "tajuk", "link", "topik"],
}


def berhenti(mesej):
    sys.exit("BERHENTI: " + mesej)


def cari_zernio():
    calon = [os.environ.get("KERJA_REPO", ""), str(Path(__file__).resolve().parents[3]), str(Path.home() / "Desktop/Claude")]
    for c in calon:
        d = Path(c) / "Tools" / "threads-zernio"
        if c and (d / "post_threads.py").is_file() and (d / ".env").is_file():
            sys.path.insert(0, str(d))
            import post_threads
            return post_threads, Path(c) / "Tools" / "tiktok-dashboard" / "data" / "sosial_arkib.json"
    berhenti("Tools/threads-zernio tak dijumpai")


def ambil():
    pt, _ = cari_zernio()
    cfg = pt.load_env()
    get = lambda u: pt.call(cfg, "GET", u)
    pos = {}
    for p in PLATFORM:
        satu = get(f"/analytics?platform={p}&limit=100&page=1")
        muka = int((satu.get("pagination") or {}).get("pages") or 1)
        with ThreadPoolExecutor(4) as ex:
            lain = list(ex.map(lambda i: get(f"/analytics?platform={p}&limit=100&page={i}"), range(2, muka + 1)))
        pos[p] = {x["_id"]: x for r in [satu, *lain] for x in r.get("posts", [])}
        jumlah = int((satu.get("pagination") or {}).get("total") or 0)
        if len(pos[p]) < jumlah:
            berhenti(f"{p}: dapat {len(pos[p])} post daripada {jumlah}")
    return pos, get("/accounts/follower-stats")


def halaman(link):
    """Halaman awam satu video TikTok: ("ada", views) | ("padam", None) | (None, None) bila tak dapat dibaca."""
    vid = re.search(r"/video/(\d+)", link or "")
    if not vid:
        return None, None
    try:
        r = urllib.request.Request(link.split("?")[0], headers={"User-Agent": "bangso-app/1.0"})
        teks = urllib.request.urlopen(r, timeout=20).read().decode("utf-8", "replace")
        j = re.search(r'__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>', teks, re.S)
        v = json.loads(j.group(1))["__DEFAULT_SCOPE__"]["webapp.video-detail"]
    except Exception:
        return None, None
    if v.get("statusCode") == 10204:
        return "padam", None
    item = (v.get("itemInfo") or {}).get("itemStruct") or {}
    if item.get("id") != vid.group(1):
        return None, None
    return "ada", (item.get("stats") or {}).get("playCount")


def gabung(arkib, mentah, kini, baca=halaman, rehat=0.6):
    """Kemas kini arkib {id: post} dengan bacaan Zernio terkini, dan pulangkan {platform: {id: post}} yang lengkap."""
    ringkas = ("views", "likes", "comments", "shares")
    for p, d in mentah.items():
        for i, x in d.items():
            a = x.get("analytics") or {}
            arkib[i] = {"platform": p, "publishedAt": x["publishedAt"], "content": (x.get("content") or "")[:700],
                        "platformPostUrl": (x.get("platformPostUrl") or "").split("?")[0], "analytics": {k: int(a.get(k) or 0) for k in ringkas}}
    had = (kini - timedelta(days=SIMPAN)).isoformat()
    for i in [i for i, x in arkib.items() if x["publishedAt"][:10] < had]:
        del arkib[i]
    hilang = [i for i, x in arkib.items() if i not in mentah.get(x["platform"], {})]
    lama = (kini - timedelta(days=14)).isoformat()
    perlu = sorted((i for i in hilang if arkib[i]["platform"] == "tiktok" and arkib[i].get("disemak", "") < lama),
                   key=lambda i: (arkib[i].get("disemak", ""), arkib[i]["publishedAt"]))[:SEMAK_MAKS]
    padam = gagal = 0
    for n, i in enumerate(perlu):
        time.sleep(rehat if n else 0)
        status, views = baca(arkib[i]["platformPostUrl"])
        if status == "padam":
            del arkib[i]
            padam += 1
        elif status == "ada":
            arkib[i]["disemak"] = kini.isoformat()
            arkib[i]["analytics"]["views"] = max(arkib[i]["analytics"]["views"], int(views or 0))
        else:
            gagal += 1
            if gagal >= 3:
                break  # TikTok tak beri data: cuba lagi larian esok, post kekal dalam arkib
    print(f"arkib: {len(arkib)} post, {len(hilang) - padam} kekal walaupun tiada lagi di Zernio, {padam} dipadam di TikTok, {gagal} tak dapat disemak")
    return {p: {i: x for i, x in arkib.items() if x["platform"] == p} for p in mentah}


def baca_arkib(fail):
    return json.loads(fail.read_text(encoding="utf-8")) if fail.is_file() else {}


def tulis_arkib(fail, arkib):
    baris = ",\n".join(f"{json.dumps(i)}: {json.dumps(x, ensure_ascii=False)}" for i, x in sorted(arkib.items(), key=lambda r: r[1]["publishedAt"]))
    sementara = fail.with_suffix(".tmp")
    sementara.write_text("{\n" + baris + "\n}\n", encoding="utf-8")
    sementara.replace(fail)


def bersih(teks):
    """Baris pertama caption sebagai tajuk: tiada hashtag, dan tak bermula dengan aksara yang Sheets anggap formula."""
    t = re.sub(r"#\w+", "", teks or "")
    t = re.sub(r"\s+", " ", t).strip().lstrip("=+-@' ")
    if len(t) > 80:
        t = t[:80].rsplit(" ", 1)[0].rstrip(" ,.;:") + "…"
    return t


def susun(mentah):
    hasil = {}
    for p, d in mentah.items():
        senarai = []
        for x in d.values():
            a, isi = x.get("analytics") or {}, (x.get("content") or "").strip()
            n = {k: int(a.get(z) or 0) for k, z in (("views", "views"), ("likes", "likes"), ("komen", "comments"), ("share", "shares"))}
            if not isi and not n["views"]:
                continue  # repost atau post yang dah dipadam: tiada teks, tiada angka
            t = datetime.fromisoformat(x["publishedAt"].replace("Z", "+00:00")).astimezone(TZ).date()
            senarai.append({**n, "platform": p, "tarikh": t, "isi": isi, "tajuk": bersih(isi) or "(tiada caption)",
                            "link": (x.get("platformPostUrl") or "").split("?")[0], "topik": ""})
        if not senarai:
            berhenti(f"{p}: tiada post")
        hasil[p] = sorted(senarai, key=lambda x: (x["tarikh"], x["views"]))
    return hasil


def kata(teks):
    return {w for w in re.findall(r"[a-z0-9]+", re.sub(r"#\w+", "", teks.lower())) if len(w) > 2}


def tanda_topik(pos, kini):
    """Beri kod topik yang sama kepada post yang menang di dua platform (teks serupa, jarak ≤ 14 hari)."""
    semua = [(x, kata(x["isi"])) for p in PLATFORM for x in pos[p] if (kini - x["tarikh"]).days < max(TEMPOH)]
    kerap = Counter(w for _, k in semua for w in k)
    berat = {w: math.log(len(semua) / n) ** 2 for w, n in kerap.items()}
    biasa = {p: statistics.median([x["views"] for x, _ in semua if x["platform"] == p] or [0]) for p in PLATFORM}
    juara = [(x, k) for x, k in semua if x["views"] >= MENANG * max(1, biasa[x["platform"]])]
    pasang = []
    for i, (a, ka) in enumerate(juara):
        for b, kb in juara[i + 1:]:
            if a["platform"] == b["platform"] or abs((a["tarikh"] - b["tarikh"]).days) > 14:
                continue
            bawah = math.sqrt(sum(berat[w] for w in ka) * sum(berat[w] for w in kb))
            s = sum(berat[w] for w in ka & kb) / bawah if bawah else 0
            if s >= SAMA:
                pasang.append((s, a, b))
    n = 0
    for s, a, b in sorted(pasang, key=lambda r: -r[0]):
        if a["topik"] or b["topik"]:
            continue
        n += 1
        a["topik"] = b["topik"] = f"T{n}"
    return n


def followers(stat, kini):
    """{platform: [(tarikh, followers)...]} ikut tarikh."""
    hasil = {}
    for a in stat.get("accounts", []):
        titik = [(datetime.fromisoformat(s["date"][:10]).date(), int(s["followers"])) for s in stat.get("stats", {}).get(a["_id"], [])]
        if a["platform"] in PLATFORM and titik:
            hasil[a["platform"]] = sorted(titik)
    return hasil


def bina(pos, fol, kini):
    akaun, minggu, pilih = [], [], {}
    for p in PLATFORM:
        x, f = pos[p], fol.get(p, [])
        mula = x[0]["tarikh"]
        for h in TEMPOH:
            awal = kini - timedelta(days=h - 1)
            dlm = [r for r in x if r["tarikh"] >= awal]
            lepas = [r for r in x if awal - timedelta(days=h) <= r["tarikh"] < awal]
            # 7 hari tak dibanding: post baru belum habis naik, jadi ia sentiasa nampak jatuh.
            adil = h >= 30 and mula <= awal - timedelta(days=h) and len(lepas) >= 5
            asas = next(((d, n) for d, n in f if d >= awal), None)
            akaun.append([p, h, len(dlm), *(sum(r[k] for r in dlm) for k in ("views", "likes", "komen", "share")),
                          statistics.median([r["views"] for r in dlm]) if dlm else "",
                          sum(r["views"] for r in lepas) if adil else "", len(lepas) if adil else "",
                          f[-1][1] if f else "", f[-1][1] - asas[1] if asas else "", asas[0].isoformat() if asas else "",
                          mula.isoformat(), kini.isoformat()])
            for r in sorted(dlm, key=lambda r: -r["views"])[:ATAS]:
                pilih[id(r)] = r
        for m in range(MINGGU - 1, -1, -1):
            akhir = kini - timedelta(days=7 * m)
            w = [r for r in x if akhir - timedelta(days=6) <= r["tarikh"] <= akhir]
            ada = mula <= akhir - timedelta(days=6)
            minggu.append([p, akhir.isoformat(), sum(r["views"] for r in w) if ada else "", len(w) if ada else ""])
        for r in x:
            if r["topik"]:
                pilih[id(r)] = r
    # Post bertopik dahulu supaya pasangan tak terpotong oleh had baris.
    atas = sorted(pilih.values(), key=lambda r: (not r["topik"], -r["views"]))[:BARIS_POST]
    post = [[r["platform"], r["tarikh"].isoformat(), r["views"], r["likes"], r["komen"], r["share"], r["tajuk"], r["link"], r["topik"]]
            for r in sorted(atas, key=lambda r: (r["platform"], -r["views"]))]
    post += [[""] * len(KEPALA["sosial_post"])] * (BARIS_POST - len(post))
    return {"sosial": akaun, "sosial_minggu": minggu, "sosial_post": post}


def julat(tab, baris):
    v = [KEPALA[tab], *baris]
    return {"range": f"{tab}!A1:{chr(64 + len(KEPALA[tab]))}{len(v)}", "values": v}


def sama(tulis, baca):
    """Bandingkan sel demi sel. Sheets pulangkan teks, dan memotong sel kosong di hujung baris."""
    beza = 0
    for t in tulis:
        lain = next((b for b in baca if b["range"].split("!")[0].strip("'") == t["range"].split("!")[0]), {"values": []})["values"]
        for i, baris in enumerate(t["values"]):
            ada = lain[i] if i < len(lain) else []
            for j, sel in enumerate(baris):
                x = str(ada[j]) if j < len(ada) and ada[j] is not None else ""
                try:
                    sepadan = float(x.replace(",", "")) == float(sel)
                except ValueError:
                    sepadan = x == str(sel)
                if not sepadan:
                    beza += 1
                    print(f"BEZA {t['range'].split('!')[0]} baris {i + 1} lajur {j + 1}: tulis {sel!r}, baca {x!r}")
    print("SAMA" if not beza else f"{beza} sel berbeza")
    return beza


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path)
    ap.add_argument("--semak", type=Path)
    ap.add_argument("--baca", type=Path)
    a = ap.parse_args()
    if a.semak:
        sys.exit(1 if sama(json.loads(a.semak.read_text()), json.loads(a.baca.read_text())) else 0)
    if not a.out:
        ap.error("perlu --out atau --semak")
    kini = datetime.now(TZ).date()
    mentah, stat = ambil()
    fail = cari_zernio()[1]
    arkib = baca_arkib(fail)
    pos = susun(gabung(arkib, mentah, kini))
    tulis_arkib(fail, arkib)
    topik = tanda_topik(pos, kini)
    data = bina(pos, followers(stat, kini), kini)
    a.out.write_text(json.dumps([julat(t, data[t]) for t in KEPALA], ensure_ascii=False, indent=0))
    for r in data["sosial"]:
        print(f"{r[0]:8} {r[1]:3} hari: {r[2]:4} post, {r[3]:>9,} views, biasa {r[7]:,}, followers {r[10]:,}")
    print(f"{topik} topik menang di dua platform, {sum(1 for r in data['sosial_post'] if r[0])} post disimpan, siap: {a.out}")


if __name__ == "__main__":
    main()
