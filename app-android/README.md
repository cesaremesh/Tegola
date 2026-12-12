# EhiRail per Android

L'app è la stessa pagina della PWA (index.html nella radice del repo) impacchettata con Capacitor.
La logica JS resta una sola: chi modifica la PWA aggiorna anche l'app. In più, solo nell'app, `nativo.js`:
- avvisi con suono e vibrazione anche a schermo spento: fine servizio massima (30' prima e all'ora), deadline dei treni (15' prima e all'ora), 6 ore di lavoro continuativo (30' prima e all'ora). Li calcola la pagina stessa (`limiti()`, `deadline()`, `continuo()`);
- copia di sicurezza giornaliera di tutto l'archivio in Documenti/EhiRail (si tiene 31 giorni, resta anche se si disinstalla l'app; si ripristina con Importa file);
- Esporta dati apre la condivisione di Android;
- avviso quando in Releases c'è una versione più nuova.

## Come si costruisce
Lo fa GitHub da solo (`.github/workflows/apk.yml`) ad ogni push su main che tocca la pagina o questa cartella: nuova versione in
[Releases](https://github.com/cesaremesh/EhiRail/releases/latest), scaricabile da
https://github.com/cesaremesh/EhiRail/releases/latest/download/EhiRail.apk

La firma usa due segreti del repository (Settings > Secrets and variables > Actions): `EHIRAIL_CHIAVE` (la chiave, in base64) e
`EHIRAIL_CHIAVE_PASSWORD`. La chiave non va mai cambiata né persa: con una chiave diversa Android rifiuta l'aggiornamento.

In locale (serve Node 24 e l'Android SDK): `npm ci && node prepara_web.mjs && npx cap sync android && cd android && ./gradlew assembleRelease`.
Icone: `python3 risorse/crea_icone.py` (da risorse/icona_base.png, la stessa della PWA).
