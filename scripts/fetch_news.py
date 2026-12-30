import time
"""Prende le notizie dalle testate locali e sceglie le piu vicine a Sommariva.

Gira su GitHub ogni ora: lo schermo legge solo data/news.json, quindi i siti
delle testate non vedono mai l'indirizzo del ledwall.
"""
import datetime as dt
import glob
import hashlib
import io
import os
import email.utils
import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET

FEEDS = [
    {"name": "TargatoCN Bra e Roero", "url": "https://www.targatocn.it/mobile/istituzionale/rss/argomenti/bra-e-roero/rss.xml", "locale": True, "roero": True},
    {"name": "TargatoCN", "url": "https://www.targatocn.it/rss.xml", "locale": True},
    {"name": "Gazzetta d\u2019Alba Roero", "url": "https://www.gazzettadalba.it/category/roero/feed/", "locale": True, "roero": True},
    {"name": "Gazzetta d\u2019Alba", "url": "https://www.gazzettadalba.it/feed/", "locale": True},
    {"name": "IdeaWebTV", "url": "https://www.ideawebtv.it/feed/", "locale": True},
    {"name": "La Voce di Alba", "url": "https://www.lavocedialba.it/rss.xml", "locale": False},
    # in piu, da accendere o spegnere dalla regia (Notizie > Testate)
    {"name": "Cuneo24", "url": "https://www.cuneo24.it/feed/", "locale": False},
    {"name": "Torino Oggi", "url": "https://www.torinoggi.it/rss.xml", "locale": False},
]
# spente finche non le accendi dalla regia
NUOVE = {"Cuneo24", "Torino Oggi"}
UA = "Mozilla/5.0 (compatible; LEDwall-Sommariva/1.0; +https://area30music.github.io/ledwall-sommariva/)"
NS = {"media": "http://search.yahoo.com/mrss/", "content": "http://purl.org/rss/1.0/modules/content/"}

# cerchi intorno a Sommariva: prima il Roero, poi i paesi vicini scelti in regia, poi le Langhe, poi la zona larga
ROERO = ["roero", "sommariva perno", "sanfre", "ceresole", "pocapaglia", "bra", "canalese", "montaldo roero", "monteu roero",
         "santo stefano roero", "vezza d'alba", "vezza", "montà", "castellinaldo", "castagnito", "guarene", "govone",
         "priocca", "magliano alfieri", "corneliano", "piobesi", "monticello", "santa vittoria", "baldissero", "cisterna d'asti", "sinio"]
LANGHE = ["langhe", "alba", "la morra", "barolo", "cherasco", "narzole", "dogliani", "verduno", "roddi", "grinzane", "diano d'alba",
          "barbaresco", "neive", "monforte", "serralunga", "novello", "bossolasco", "cortemilia"]
# sport e simili: vanno in fondo, solo se manca altro
SPORT = ["pallavolo", "volley", "superlega", "basket", "pallacanestro", "calcio", "campionato", "serie b", "serie c", "serie d",
         "eccellenza", "promozione", "partita", "gol ", "playoff", "coppa italia", "allenatore", "rugby", "hockey", "tennis",
         "ciclismo", "atletica", "nuoto", "podismo", "maratona", "classifica", "vittoria per", "sconfitta"]
# zona larga: dopo i paesi vicini
ZONA = ["alba", "cuneo", "cuneese", "roero", "langhe", "granda", "saluzzo", "mondovi", "cherasco", "pocapaglia",
        "monticello", "santa vittoria", "canale", "baldissero", "montaldo roero", "piobesi", "corneliano",
        "guarene", "busca", "dronero", "borgo san dalmazzo", "provincia", "carru", "carmagnola", "dogliani", "bene vagienna",
        "cavallermaggiore", "marene", "narzole", "la morra", "barolo", "piemonte"]
# notizie nazionali da scartare quando non citano la zona
NAZIONALI = ["italpress", "governo", "camera dei deputati", "senato", "parlamento", "ministro", "ministero",
             "meloni", "palazzo chigi", "quirinale", "manovra", "ucraina", "russia", "putin", "trump", "gaza",
             "israele", "bruxelles", "roma,", "milano,", "napoli", "serie a", "champions", "william e kate", "covid"]

def norm(s):
    s = html.unescape(s or "").lower().replace("\u2019", "'").replace("\u00e8", "e").replace("\u00e9", "e")
    return re.sub(r"\s+", " ", s)

def strip_tags(s):
    return re.sub(r"<[^>]+>", " ", html.unescape(s or ""))

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/xml, text/xml, */*"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()

def grande(url):
    """WordPress mette miniature tipo foto-150x150.jpg: si prende l'originale."""
    return re.sub(r"-\d{2,4}x\d{2,4}(?=\.(?:jpe?g|png|webp)(?:\?|$))", "", url, flags=re.I)

def og_image(link):
    try:
        pag = get(link)[:400000].decode("utf-8", "ignore")
    except Exception:
        return ""
    for pat in (r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image', r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)'):
        m = re.search(pat, pag, re.I)
        if m:
            return html.unescape(m.group(1)).replace("http://", "https://", 1)
    return ""

def contiene(testo, parola):
    return re.search(r"(?<![a-z])" + re.escape(parola) + r"(?![a-z])", testo) is not None

def immagine(item, home):
    cands = []
    for e in item.findall("enclosure"):
        if (e.get("type") or "image").startswith("image"):
            cands.append(e.get("url"))
    for tag in ("media:content", "media:thumbnail"):
        for e in item.findall(tag, NS):
            cands.append(e.get("url"))
    for tag in ("description", "content:encoded"):
        e = item.find(tag, NS) if ":" in tag else item.find(tag)
        if e is not None and e.text:
            m = re.search(r'<img[^>]+src=["\']([^"\']+)', html.unescape(e.text))
            if m:
                cands.append(m.group(1))
    for c in cands:
        if not c:
            continue
        c = c.strip()
        if c.rstrip("/") == home.rstrip("/"):
            continue
        if re.search(r"\.(jpe?g|png|webp)(\?|$)", c, re.I) or "image" in c.lower():
            return grande(c.replace("http://", "https://", 1))
    return ""

def data_pub(item):
    for tag in ("pubDate", "{http://purl.org/dc/elements/1.1/}date"):
        e = item.find(tag)
        if e is not None and e.text:
            try:
                d = email.utils.parsedate_to_datetime(e.text.strip())
            except Exception:
                try:
                    d = dt.datetime.fromisoformat(e.text.strip().replace("Z", "+00:00"))
                except Exception:
                    continue
            if d.tzinfo is None:
                d = d.replace(tzinfo=dt.timezone.utc)
            return d
    return dt.datetime.now(dt.timezone.utc)

def main():
    try:
        cfg = json.load(open("data/config.json", encoding="utf-8"))
    except Exception:
        cfg = {}
    paesi = cfg.get("paesi") or ["Sommariva del Bosco"]
    quante = 2 * int(cfg.get("nNum") or 10)  # due giri: mattina e pomeriggio
    accese = cfg.get("testate") or {}
    def accesa(nome):
        return accese.get(nome, nome not in NUOVE)
    vicini = set()
    for p in paesi:
        n = norm(p)
        vicini.add(n)
        first = n.split(" ")[0]
        if len(first) >= 5:
            vicini.add(first)

    ora = dt.datetime.now(dt.timezone.utc)
    tutte, stato = [], []
    for f in FEEDS:
        home = re.match(r"https?://[^/]+/", f["url"]).group(0)
        try:
            root = ET.fromstring(get(f["url"]))
            items = root.findall(".//item")[:40]
            n = 0
            for it in items:
                tit = (it.findtext("title") or "").strip()
                link = (it.findtext("link") or "").strip()
                if not tit or not link:
                    continue
                desc = strip_tags(it.findtext("description") or "")
                cats = " ".join(c.text or "" for c in it.findall("category"))
                testo = norm(tit + " " + desc + " " + cats)
                if re.search(r"italpress|adnkronos|ansa\.it", link + " " + cats, re.I):
                    continue
                quando = data_pub(it)
                nostra = bool(re.search(r"\bsommariva (del )?bosco\b", testo))
                if (ora - quando).days > (7 if nostra else 4):
                    continue
                if nostra:
                    punti = 9  # Sommariva del Bosco: sempre in cima
                elif any(contiene(testo, r) for r in ROERO) or f.get("roero"):
                    punti = 6
                elif any(contiene(testo, v) for v in vicini):
                    punti = 5
                elif any(contiene(testo, l) for l in LANGHE):
                    punti = 4
                elif any(contiene(testo, z) for z in ZONA):
                    punti = 2
                elif any(x in testo for x in NAZIONALI):
                    continue
                else:
                    punti = 1 if f["locale"] else 0
                if punti == 0:
                    continue
                if not nostra and any(x in testo for x in SPORT):
                    punti = min(punti, 1) - 0.5  # sport in fondo
                n += 1
                if not accesa(f["name"]):
                    continue
                tutte.append({"source": f["name"], "title": html.unescape(tit), "link": link,
                              "image": immagine(it, home), "date": quando.isoformat(), "score": punti})
            stato.append({"name": f["name"], "ok": True, "count": n, "on": accesa(f["name"]), "time": ora.isoformat()})
        except Exception as e:
            stato.append({"name": f["name"], "ok": False, "on": accesa(f["name"]), "error": str(e)[:120], "time": ora.isoformat()})

    viste, scelte, per_fonte = set(), [], {}
    tutte.sort(key=lambda x: (x["score"], x["date"]), reverse=True)
    for giro in (6, 99):  # prima al massimo 4 per testata (tranne Sommariva del Bosco), poi si riempie
        for n in tutte:
            k = re.sub(r"[^a-z0-9]", "", norm(n["title"]))[:28]
            if k in viste or (n["score"] < 9 and per_fonte.get(n["source"].split(" ")[0], 0) >= giro):
                continue
            viste.add(k)
            per_fonte[n["source"].split(" ")[0]] = per_fonte.get(n["source"].split(" ")[0], 0) + 1
            scelte.append(n)
            if len(scelte) >= quante:
                break
        if len(scelte) >= quante:
            break

    for n in scelte:  # foto mancante o piccola: si prende quella dell'articolo
        if not n["image"] or re.search(r"\d{2,3}x\d{2,3}", n["image"]):
            og = og_image(n["link"])
            if og:
                n["image"] = grande(og)

    # le foto si scaricano qui e si salvano nel sito: alcuni giornali bloccano
    # le immagini mostrate da altri siti, e cosi restano anche senza internet
    os.makedirs("media/news", exist_ok=True)
    usate = set()
    for n in scelte:
        src = n.get("image") or ""
        n["orig"] = src
        n["image"] = ""
        if not src:
            continue
        nome = "media/news/" + hashlib.sha1(src.encode()).hexdigest()[:16] + "-v.jpg"
        if not os.path.exists(nome):
            try:
                req = urllib.request.Request(src, headers={"User-Agent": UA, "Referer": n["link"]})
                with urllib.request.urlopen(req, timeout=20) as r:
                    dati = r.read(8_000_000)
                from PIL import Image
                im = Image.open(io.BytesIO(dati)).convert("RGB")
                if im.width < 200 or im.height < 120:
                    continue
                # taglio centrato alla forma del riquadro foto sul ledwall (circa 4:5, verticale)
                W, H = 520, 600
                r = max(W / im.width, H / im.height)
                im = im.resize((max(W, round(im.width * r)), max(H, round(im.height * r))), Image.LANCZOS)
                x, y = (im.width - W) // 2, (im.height - H) // 2
                im = im.crop((x, y, x + W, y + H))
                im.save(nome, "JPEG", quality=82, optimize=True)
            except Exception as e:
                print("foto non scaricata:", src[:80], e)
                continue
        n["image"] = nome
        usate.add(nome)
    # le foto non piu usate si tengono 2 giorni: uno schermo con la lista vecchia le trova ancora
    for vecchia in glob.glob("media/news/*.jpg"):
        if vecchia not in usate and time.time() - os.path.getmtime(vecchia) > 2 * 86400:
            os.remove(vecchia)

    if scelte:  # se tutte le testate falliscono, si tiene il file vecchio
        json.dump(scelte, open("data/news.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(stato, open("data/news-status.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(scelte)} notizie scelte su {len(tutte)}")

if __name__ == "__main__":
    main()
