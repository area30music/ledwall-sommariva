"""Guarda se il ledwall manda ancora il suo segnale; se no, avvisa sul telefono (app ntfy).
Gira su GitHub ogni 10 minuti. Non salva niente nel repo: lo stato lo legge dagli avvisi gia mandati."""
import json, time, urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

SEGNALI = "lw-sommariva-r7Kq2Vb9mX4"
AVVISI = "lw-sommariva-avvisi-Hq83tZp2"
GIU_DOPO = 30 * 60      # nessun segnale da mezz'ora -> avviso
SU_ENTRO = 15 * 60      # segnale recente -> e' tornato

def leggi(topic, since):
    req = urllib.request.Request(f"https://ntfy.sh/{topic}/json?poll=1&since={since}", headers={"User-Agent": "ledwall-sommariva"})
    out = []
    with urllib.request.urlopen(req, timeout=30) as r:
        for l in r.read().decode("utf-8").splitlines():
            try:
                o = json.loads(l)
                if o.get("event") == "message":
                    out.append(o)
            except Exception:
                pass
    return out

def manda(titolo, testo, tag, prio):
    req = urllib.request.Request(f"https://ntfy.sh/{AVVISI}", data=testo.encode("utf-8"), method="POST",
        headers={"Title": titolo, "Tags": tag, "Priority": prio,
                 "Click": "https://area30music.github.io/ledwall-sommariva/regia/", "User-Agent": "ledwall-sommariva"})
    urllib.request.urlopen(req, timeout=30).read()

def main():
    now = time.time()
    ultimo = None
    for o in leggi(SEGNALI, "12h"):
        try:
            m = json.loads(o["message"])
            if not ultimo or m["t"] > ultimo["t"]:
                ultimo = m
        except Exception:
            pass
    stato = "su"
    giu_da = None
    for o in leggi(AVVISI, "72h"):
        tags = o.get("tags") or []
        if "rotating_light" in tags:
            stato, giu_da = "giu", o.get("time")
        elif "white_check_mark" in tags:
            stato, giu_da = "su", None
    gap = now - ultimo["t"] / 1000 if ultimo else 10 ** 9
    print("ultimo segnale", round(gap / 60), "min fa; stato", stato)
    if gap > GIU_DOPO and stato == "su":
        da = ("Dalle " + datetime.fromtimestamp(ultimo["t"] / 1000, ZoneInfo("Europe/Rome")).strftime("%H:%M")) if ultimo else "Da piu di mezz'ora"
        manda("Ledwall: nessun segnale", f"{da} il ledwall in piazza non risponde: spento oppure senza internet.", "rotating_light", "high")
        print("avviso mandato")
    elif gap <= SU_ENTRO and stato == "giu":
        fermo = (ultimo["t"] / 1000 - giu_da) if giu_da else 0
        acceso_da = ultimo.get("up", 10 ** 9)
        motivo = "si era spento o riavviato" if acceso_da < fermo + GIU_DOPO + 600 else "era rimasto senza internet"
        manda("Ledwall tornato", f"Il ledwall in piazza e' di nuovo in onda ({motivo}).", "white_check_mark", "default")
        print("ritorno mandato")

if __name__ == "__main__":
    main()
