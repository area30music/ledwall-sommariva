"""Farmacie di turno per lo schermo.

Fonte: calendario ufficiale dei turni dell'Ordine dei Farmacisti della Provincia di Cuneo,
zona Alba-Bra. Si tengono solo le colonne di Bra:
 - BRA servizio diurno (feriale 12:30-15:30, festivo 08:30-19:30)
 - ZONA BRA turno notturno (19:30-08:30)

Ogni giorno lo script guarda la pagina dei turni dell'Ordine e scarica da solo
un calendario Alba-Bra nuovo, se c'è. I PDF caricati dalla regia finiscono in
media/farmacie/ e vengono letti allo stesso modo.
"""
import datetime as dt, glob, hashlib, html, json, os, re, urllib.parse, urllib.request
import pdfplumber

PAGINA = "https://www.ordinefarmacisti.it/turni-farmacie.html"
UA = "Mozilla/5.0 (compatible; LEDwall-Sommariva/1.0)"
MESI = {m: i + 1 for i, m in enumerate(['GENNAIO','FEBBRAIO','MARZO','APRILE','MAGGIO','GIUGNO','LUGLIO','AGOSTO','SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE'])}
PAESI = {'SOMMARIVA DEL BOSCO':'Sommariva del Bosco','SOMMARIVA BOSCO':'Sommariva del Bosco','SOMMARIVA PERNO':'Sommariva Perno',
 'RORETO CHERASCO':'Roreto di Cherasco','CHERASCO':'Cherasco','CERESOLE':'Ceresole d\u2019Alba','CERESOLE ALBA':'Ceresole d\u2019Alba',"SANFRE'":'Sanfr\u00e8','SANFRE':'Sanfr\u00e8',
 'POCAPAGLIA':'Pocapaglia','NARZOLE':'Narzole','LA MORRA':'La Morra','S.VITTORIA ALBA':'Santa Vittoria d\u2019Alba','SANTA VITTORIA ALBA ':'Santa Vittoria d\u2019Alba',
 'SANTA VITTORIA ALBA':'Santa Vittoria d\u2019Alba','BRA':'Bra'}

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
        return r.read()

def scarica_nuovi():
    try:
        pag = get(PAGINA).decode("utf-8", "ignore")
    except Exception as e:
        print("pagina dell'Ordine non raggiungibile:", e); return
    for href in re.findall(r'href="([^"]+)"', pag):
        h = html.unescape(href)
        if "sddownload" not in h and not h.lower().endswith(".pdf"):
            continue
        if not re.search(r"alba[-_ ]?bra|(^|[^a-z])bra[-_ ]turni", h, re.I):
            continue
        try:
            dati = get(urllib.parse.urljoin(PAGINA, h))
        except Exception as e:
            print("download non riuscito:", e); continue
        if not dati.startswith(b"%PDF"):
            continue
        nome = "media/farmacie/ordine-" + hashlib.sha1(dati).hexdigest()[:10] + ".pdf"
        if not os.path.exists(nome):
            open(nome, "wb").write(dati); print("nuovo calendario:", nome)

def pulisci(t): return re.sub(r"\s+", " ", t).strip()

def scheda(t):
    t = pulisci(t)
    if not t: return None
    m2 = re.match(r"^([A-Z' .]+?)\s+[-\u2013]\s+(.+)$", t)   # formato 2027: "PAESE - NOME"
    m = re.match(r"^([A-Z' .\-]+?)\s*\((.+)\)$", t)
    if m2 and m2.group(1).strip().upper() == m2.group(1).strip():
        town = re.sub(r"\s+", " ", m2.group(1).replace(" DI ", " ").replace(" D'", " ")).strip()
        paese, nome = PAESI.get(town, m2.group(1).strip().title()), m2.group(2).strip()
    elif m and m.group(1).strip().upper() == m.group(1).strip():
        town, nome = m.group(1).strip(), m.group(2).strip()
        paese = PAESI.get(town, town.title())
        if "(" in nome: nome = re.sub(r"^.*\(", "", nome).rstrip(")")
    else:
        paese, nome = "Bra", t
    if nome.upper() == nome and len(nome) > 3: nome = nome.title()
    nome = re.sub(r"^LA FARMACIA", "La Farmacia", nome).replace("Farmagora'", "Farmagor\u00e0").replace("D'Alba", "d\u2019Alba")
    return {"nome": nome if re.match(r"(?i)^(la\s*)?farmacia", nome) else "Farmacia " + nome, "paese": paese}

CITTA = r"(?:BRA|POCAPAGLIA|RORETO DI CHERASCO|CHERASCO|NARZOLE|SANFRE'|CERESOLE D'ALBA|SOMMARIVA DEL BOSCO|SOMMARIVA PERNO|SANTA VITTORIA D'ALBA|LA MORRA)"

def leggi_righe(path):
    """Formato 2027: una riga per giorno, "G 14 GENNAIO BRA - FARMACIA X SOMMARIVA DEL BOSCO - FARMACIA Y"."""
    giorni, anno = {}, None
    pdf = pdfplumber.open(path)
    for p in pdf.pages:
        t = (p.extract_text() or "").replace("\u2013", "-")
        ma = re.search(r"Anno\s+(20\d\d)", t)
        if ma: anno = int(ma.group(1))
        for riga in t.splitlines():
            m = re.match(r"^[LMGVSD]\s+(\d{1,2})\s+(" + "|".join(MESI) + r")\s+(.+)$", riga.strip())
            if not m or not anno: continue
            resto = m.group(3)
            pos = [x.start() for x in re.finditer(r"(?:^|\s)" + CITTA + r"\s+-\s+", resto)]
            if len(pos) < 2: continue
            a, b = resto[:pos[1]].strip(), resto[pos[1]:].strip()
            giorni[dt.date(anno, MESI[m.group(2)], int(m.group(1))).isoformat()] = {"giorno": scheda(a), "notte": scheda(b)}
    return giorni

def leggi(path):
    g = leggi_righe(path)
    if len(g) > 300 or (g and len(g) >= 28):
        return g
    giorni = {}
    pdf = pdfplumber.open(path)
    testo1 = pdf.pages[0].extract_text() or ""
    ma = re.findall(r"(?i)(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|anno)\s+(20\d\d)", testo1)
    if not ma: return giorni
    anno = int(ma[-1])
    prec = None
    for p in pdf.pages:
        ws = p.extract_words()
        h1 = [w for w in ws if w["text"] == "12:30-15:30"]; h2 = [w for w in ws if w["text"] == "19:30-08:30"]
        if not h1 or not h2: continue
        b0 = h1[0]["x0"] - 50; z0 = h2[0]["x0"] - 50; z1 = z0 + (z0 - b0)
        righe = []
        for i, w in enumerate(ws):
            if w["text"].upper() in MESI and i > 0 and ws[i-1]["text"].isdigit() and abs(ws[i-1]["top"] - w["top"]) < 3 and w["x0"] < 200:
                righe.append((w["top"], int(ws[i-1]["text"]), MESI[w["text"].upper()]))
        righe.sort()
        for k, (top, g, mm) in enumerate(righe):
            fine = righe[k+1][0] - 2 if k + 1 < len(righe) else top + 60
            def cella(a, b):
                sel = [w for w in ws if top - 2 <= w["top"] < fine and a <= w["x0"] < b and not re.search(r"Protocollo|ORDINE|DELIBERAZIONE", w["text"])]
                return " ".join(w["text"] for w in sorted(sel, key=lambda w: (round(w["top"]), w["x0"])))
            if prec and mm < prec: anno += 1   # calendario a cavallo d'anno
            prec = mm
            giorni[dt.date(anno, mm, g).isoformat()] = {"giorno": scheda(cella(b0, z0)), "notte": scheda(cella(z0, z1))}
    return giorni

def main():
    scarica_nuovi()
    tutti = {}
    for f in sorted(glob.glob("media/farmacie/*.pdf"), key=os.path.getmtime):
        try:
            g = leggi(f); tutti.update(g); print(f, len(g), "giorni")
        except Exception as e:
            print("non leggibile:", f, e)
    oggi = dt.date.today().isoformat(); da = (dt.date.today() - dt.timedelta(days=3)).isoformat()
    tutti = {k: v for k, v in tutti.items() if k >= da}
    if not tutti:
        print("nessun turno futuro trovato")
    ks = sorted(tutti)
    out = {"fonte": "Ordine dei Farmacisti della Provincia di Cuneo, calendario turni zona Alba-Bra (colonne di Bra)",
           "pagina": PAGINA, "al": ks[-1] if ks else oggi, "giorni": tutti, "aggiornato": oggi}
    json.dump(out, open("data/farmacie.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("turni fino al", out["al"])

if __name__ == "__main__":
    main()
