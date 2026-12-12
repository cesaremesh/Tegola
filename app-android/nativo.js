// EhiRail, solo nell'app Android (aggiunto da prepara_web.mjs, la PWA non lo carica).
// Non contiene regole CCNL: chiede alla pagina i suoi calcoli (limiti(), deadline(), continuo()) e li trasforma in
// sveglie di Android, che suonano e vibrano anche a schermo spento e con l'app chiusa.
// In più: vibrazione vera, Esporta con la condivisione di Android, copia di sicurezza giornaliera in Documenti/EhiRail.
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const { LocalNotifications: LN, Filesystem: FS, Share, Haptics, App } = C.Plugins;
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, "0");
  const giorno = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const hm = d => pad(d.getHours()) + ":" + pad(d.getMinutes());
  const avviso = t => { const m = $("msg"); if (m) m.textContent = t; };

  // 1) vibrazione: nella WebView di Android navigator.vibrate non fa nulla, la passo al telefono
  if (Haptics) navigator.vibrate = p => { const ms = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : +p || 0; if (ms > 0) Haptics.vibrate({ duration: Math.min(ms, 5000) }).catch(() => {}); return true; };

  // 2) Esporta dati: la pagina usa navigator.share con un file, che la WebView non ha. Lo salvo e apro la condivisione di Android
  async function salvaFile(nome, testo, dir) {
    const r = await FS.writeFile({ path: nome, data: testo, directory: dir, encoding: "utf8", recursive: true });
    return r.uri;
  }
  if (FS && Share) {
    navigator.canShare = o => !!(o && o.files && o.files.length);
    navigator.share = async o => {
      const f = o.files[0], testo = await f.text();
      const uri = await salvaFile(f.name, testo, "CACHE");
      try { await salvaFile("EhiRail/" + f.name, testo, "DOCUMENTS"); } catch (e) {}
      await Share.share({ title: o.title || f.name, files: [uri], dialogTitle: "Invia il file dei dati" });
      avviso("Esportato " + f.name + " (una copia resta anche in Documenti/EhiRail).");
    };
  }

  // 3) copia di sicurezza: una volta al giorno tutto l'archivio in Documenti/EhiRail (resta anche se l'app viene disinstallata).
  //    Per ripristinarla: Importa file e scegliere il file da Documenti/EhiRail.
  function archivio() {
    const out = { app: "dashboard-attivita", versione: 1, esportato: new Date().toISOString(), servizi: {}, turni: {} };
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); let v; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
      if (k.startsWith("turno.v2.")) out.servizi[k.slice(9)] = v; else if (k.startsWith("turno.prog.")) out.turni[k.slice(11)] = v;
    }
    return out;
  }
  let ultimaCopia = "";
  async function copiaSicurezza() {
    const oggi = giorno(new Date()), a = archivio();
    if (!Object.keys(a.servizi).length && !Object.keys(a.turni).length) return;
    const testo = JSON.stringify(a); if (testo === ultimaCopia) return;
    try {
      await salvaFile("EhiRail/ehirail_copia_" + oggi + ".json", testo, "DOCUMENTS"); ultimaCopia = testo;
      const el = await FS.readdir({ path: "EhiRail", directory: "DOCUMENTS" }), lim = giorno(new Date(Date.now() - 31 * 864e5));
      for (const f of el.files || []) { const m = /^ehirail_copia_(\d{4}-\d\d-\d\d)\.json$/.exec(f.name || f); if (m && m[1] < lim) FS.deleteFile({ path: "EhiRail/" + m[0], directory: "DOCUMENTS" }).catch(() => {}); }
    } catch (e) { console.warn("copia di sicurezza non riuscita", e); }
  }

  // 4) avvisi a schermo spento: fine servizio massima, deadline dei treni, 6 h di lavoro continuativo
  const CANALE = "turno";
  let pronte = false;
  async function preparaNotifiche() {
    if (!LN) return false;
    try {
      let p = await LN.checkPermissions();
      if (p.display !== "granted") p = await LN.requestPermissions();
      if (p.display !== "granted") { avviso("Senza il permesso per le notifiche l'app non può avvisarti a schermo spento."); return false; }
      await LN.createChannel({ id: CANALE, name: "Avvisi del turno", description: "Fine servizio massima, deadline e 6 ore", importance: 5, visibility: 1, vibration: true });
      return true;
    } catch (e) { console.warn(e); return false; }
  }
  const idDi = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 || 1; };
  function avvisiDelTurno() {
    const d = $("dd") && $("dd").value, ora = new Date(), oggi = giorno(ora), ieri = giorno(new Date(ora - 864e5));
    if (d !== oggi && d !== ieri) return null; // sto guardando un altro giorno: lascio gli avvisi com'erano
    let st = null; try { st = JSON.parse(localStorage.getItem("turno.v2." + d) || "null"); } catch (e) {}
    if (!st || !st.seq || !st.seq.length) return d === oggi ? [] : null;
    if (st.chiuso) return d === oggi ? [] : null;
    if (typeof window.limiti !== "function") return null;
    const out = [], add = (quando, titolo, testo) => { if (quando instanceof Date && quando > ora) out.push({ quando, titolo, testo }); };
    const lm = window.limiti();
    if (lm && lm.fine_max) {
      const fm = lm.fine_max;
      add(new Date(fm - 30 * 6e4), "Fine servizio massima alle " + hm(fm), "Mancano 30 minuti alla fine servizio massima.");
      add(fm, "Fine servizio massima: adesso", "Sono le " + hm(fm) + ": raggiunta la fine servizio massima.");
    }
    try {
      for (const x of (typeof window.deadline === "function" ? window.deadline() : [])) {
        if (x.fatto) continue;
        const cosa = (x.tipo === "arrivo" ? "arrivo a " : "partenza da ") + (x.stazione || "?");
        add(new Date(x.entro - 15 * 6e4), "Deadline " + (x.treno || "treno") + " alle " + hm(x.entro), "Tra 15 minuti: " + cosa + " entro le " + hm(x.entro) + ".");
        add(x.entro, "Deadline " + (x.treno || "treno") + ": adesso", cosa + " entro le " + hm(x.entro) + ".");
      }
    } catch (e) {}
    try {
      const co = typeof window.continuo === "function" ? window.continuo(ora) : null;
      if (co && co.limite) {
        add(new Date(co.limite - 30 * 6e4), "Pausa entro le " + hm(co.limite), "Tra 30 minuti finiscono le 6 ore di lavoro continuativo.");
        add(co.limite, "6 ore di lavoro continuativo", "Sono le " + hm(co.limite) + ": serve la pausa.");
      }
    } catch (e) {}
    return out;
  }
  let ultimiAvvisi = "";
  async function aggiornaAvvisi() {
    if (!pronte) return;
    const lista = avvisiDelTurno(); if (lista === null) return;
    const firma = JSON.stringify(lista.map(a => [+a.quando, a.titolo])); if (firma === ultimiAvvisi) return;
    try {
      const pend = await LN.getPending();
      if (pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) });
      if (lista.length) await LN.schedule({ notifications: lista.map(a => ({
        id: idDi(a.titolo + "|" + +a.quando), title: a.titolo, body: a.testo, channelId: CANALE, smallIcon: "ic_stat_ehirail", iconColor: "#b5e61d",
        schedule: { at: a.quando, allowWhileIdle: true } })) });
      ultimiAvvisi = firma;
    } catch (e) { console.warn("avvisi non programmati", e); }
  }

  // ogni volta che la pagina salva, ricalcolo avvisi e copia (con un attimo di ritardo: la pagina finisce prima i suoi calcoli)
  let t1 = null;
  const dopoSalvataggio = () => { clearTimeout(t1); t1 = setTimeout(() => { aggiornaAvvisi(); copiaSicurezza(); }, 1500); };
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { orig.call(this, k, v); if (this === localStorage && /^turno\.(v2|prog)\./.test(k)) dopoSalvataggio(); };
  document.addEventListener("change", e => { if (e.target && e.target.id === "dd") dopoSalvataggio(); });
  if (App) App.addListener("appStateChange", s => { if (s.isActive) { ultimiAvvisi = ""; dopoSalvataggio(); } else { aggiornaAvvisi(); copiaSicurezza(); } });
  setInterval(aggiornaAvvisi, 60000);

  // 5) nuova versione dell'app su GitHub: un avviso in basso con il tasto per scaricarla
  async function controllaVersione() {
    const mia = window.EHIRAIL_APK; if (!mia || mia === "sviluppo") return;
    try {
      const r = await fetch("https://api.github.com/repos/cesaremesh/EhiRail/releases/latest", { cache: "no-store" }); if (!r.ok) return;
      const j = await r.json(), ult = String(j.tag_name || "").replace(/^v/, ""), apk = (j.assets || []).find(a => /\.apk$/.test(a.name));
      const n = s => s.split(".").map(Number); const [a1, b1, c1] = n(ult), [a2, b2, c2] = n(mia);
      const piuNuova = a1 > a2 || (a1 === a2 && (b1 > b2 || (b1 === b2 && c1 > c2)));
      if (!piuNuova || !apk) return;
      const b = document.createElement("div");
      b.style.cssText = "position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#b5e61d;color:#0d1626;border-radius:10px;padding:10px 12px;font:600 15px system-ui;display:flex;gap:10px;align-items:center;box-shadow:0 4px 16px #0008";
      b.innerHTML = '<span style="flex:1">C\'è una nuova versione di EhiRail (' + ult + ').</span><button style="font:inherit;padding:8px 12px;border-radius:8px;border:0;background:#0d1626;color:#fff">Scarica</button><button aria-label="Chiudi" style="font:inherit;border:0;background:none;color:#0d1626;font-size:20px">×</button>';
      b.children[1].onclick = () => { location.href = apk.browser_download_url; };
      b.children[2].onclick = () => b.remove();
      document.body.append(b);
    } catch (e) {}
  }

  window.addEventListener("load", async () => {
    pronte = await preparaNotifiche();
    dopoSalvataggio();
    setTimeout(controllaVersione, 4000);
  });
})();
