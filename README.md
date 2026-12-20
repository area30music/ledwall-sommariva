# LEDwall Sommariva del Bosco

Schermo informativo in piazza (624 × 416) e la sua regia.

- **Schermo** (il link da mettere su VNNOX): https://area30music.github.io/ledwall-sommariva/
- **Regia** (da iPhone, iPad o PC): https://area30music.github.io/ledwall-sommariva/regia/

## Cosa fa

Un giro unico che si ripete da solo: auguri delle feste, video del comune con le scritte animate,
prossimi eventi, meteo a 7 giorni, news locali con QR code, farmacia di turno e raccolta rifiuti.
Gli avvisi passano sempre per primi. Di giorno usa la versione chiara, di notte quella scura,
in base ad alba e tramonto. I temi delle feste (Natale, Halloween, Pasqua, festa patronale) si scelgono dalla regia.

## Da fare una volta sola

1. **Attivare la pubblicazione**: Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, cartella `/ (root)` → Save.
2. **Creare la chiave della regia**: github.com → foto profilo → Settings → Developer settings →
   Personal access tokens → *Fine-grained tokens* → Generate new token.
   - Repository access: *Only select repositories* → `ledwall-sommariva`
   - Permissions → Repository permissions → **Contents: Read and write**
   - Scadenza: la più lunga che vuoi (poi si rinnova).
   Copia la chiave e incollala nella regia, in Impostazioni → Chiave della regia, su ogni dispositivo.
3. **Mettere il link dello schermo su VNNOX**, al posto delle due pagine vecchie (meteo e news).

## Come funziona dentro

- `data/config.json`: tutto quello che decidi dalla regia (eventi, avvisi, auguri, scaletta, scritte del video, tema).
- `data/news.json`: le notizie, aggiornate ogni ora da `scripts/fetch_news.py` (GitHub Actions).
  Lo schermo non contatta mai i siti delle testate, quindi l'indirizzo del ledwall non viene bloccato.
- `media/`: video, stemma, foto di sfondo e le locandine caricate dalla regia (in `media/eventi/`).
- `sw.js`: memoria offline. Se internet salta, lo schermo continua a far girare l'ultima versione buona,
  video e locandine compresi, e si aggiorna da solo quando la rete torna.
- Meteo: Open-Meteo, letto direttamente dallo schermo ogni 30 minuti.
