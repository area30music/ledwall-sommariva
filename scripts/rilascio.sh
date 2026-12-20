#!/bin/sh
# Da lanciare prima di ogni pubblicazione: aggiorna il numero di versione,
# così schermo e regia si ricaricano da soli con i file nuovi.
V=$(date +%y%m%d%H%M)
sed -i -E "s#\?v=[0-9]+#?v=$V#g" index.html regia/index.html sw.js
sed -i -E "s#const C = 'ledwall-[0-9]+'#const C = 'ledwall-$V'#" sw.js
sed -i -E "s#var VER = '[^']*'#var VER = '$V'#" index.html
printf '%s\n' "$V" > versione.txt
echo "versione $V"
