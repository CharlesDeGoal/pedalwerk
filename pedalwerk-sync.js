'use strict';
// ===== Kurbelzeit ↔ Dropbox =====
// Gleicht Logbuch, eigene Workouts, Plan, Einstellungen, Routen und Sekundendaten
// zwischen allen Geräten über deine Dropbox ab (Ordner Apps/Pedalwerk).
// Läuft im Browser (z. B. Bluefy/Safari auf dem iPad) und in der Mac-App gleich.
// Anmeldung: einmal pro Gerät, ohne Passwort-Weitergabe (Dropbox zeigt einen Code an, den du einfügst).
(function () {
  const APP_KEY = 'c20ogv39jc6ddr0';                     // ← Dropbox App key (nicht geheim)
  const LS = 'pedalwerk_dropbox';           // Token & Sync-Stand pro Gerät
  const F_STATE = '/daten.json', D_STREAMS = '/sekundendaten';
  const API = 'https://api.dropboxapi.com/2', CONTENT = 'https://content.dropboxapi.com/2';

  let C = {}; try { C = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { }
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(C)); } catch (e) { } };
  const connected = () => !!(C.refresh && APP_KEY);
  // Änderungszähler: daten.json wird nur hochgeladen, wenn sich hier seit dem letzten Upload etwas geändert hat
  const dirty = () => C.chg == null || C.chg !== C.done;
  const bump = () => { C.chg = (C.chg || 0) + 1; keep(); };
  let ready = false, busy = Promise.resolve(), pushTimer = null, pulling = false, lastErr = null, prevIds = null;

  /* ---------- Hilfen ---------- */
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const asciiJson = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const sfile = id => `${D_STREAMS}/${String(id).replace(/[^A-Za-z0-9_-]/g, '_')}.json`;
  const say = (m, ms) => { try { toast(m, ms); } catch (e) { } };
  const serial = fn => (busy = busy.then(fn, fn));

  /* ---------- Anmeldung (OAuth mit PKCE, Code zum Einfügen) ---------- */
  async function authUrl() {
    const v = b64url(crypto.getRandomValues(new Uint8Array(48)));
    C.verifier = v; keep();
    const ch = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    return `https://www.dropbox.com/oauth2/authorize?client_id=${APP_KEY}&response_type=code&code_challenge=${ch}&code_challenge_method=S256&token_access_type=offline`;
  }
  async function tokenReq(params) {
    const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: APP_KEY, ...params }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.error || 'Anmeldung fehlgeschlagen');
    return j;
  }
  async function finishAuth(code) {
    const j = await tokenReq({ grant_type: 'authorization_code', code: code.trim(), code_verifier: C.verifier });
    C.refresh = j.refresh_token; C.access = j.access_token; C.exp = Date.now() + (j.expires_in - 60) * 1000;
    delete C.verifier; C.rev = null; keep();
  }
  async function access() {
    if (C.access && Date.now() < C.exp) return C.access;
    const j = await tokenReq({ grant_type: 'refresh_token', refresh_token: C.refresh });
    C.access = j.access_token; C.exp = Date.now() + (j.expires_in - 60) * 1000; keep();
    return C.access;
  }

  /* ---------- Dropbox-Aufrufe ---------- */
  async function call(url, opts, retry = true) {
    const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + await access() } });
    if (r.status === 401 && retry) { C.access = null; keep(); return call(url, opts, false); }
    if (r.status === 400 || r.status === 401) { const t = await r.text(); if (/invalid_access_token|expired|invalid_grant/.test(t)) { disconnect(true); } throw new Error(t || 'Dropbox-Fehler'); }
    return r;
  }
  async function rpc(ep, body) {
    const r = await call(`${API}/${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 409) return { _notFound: true, ...j };
    if (!r.ok) throw new Error(j.error_summary || 'Dropbox ' + r.status);
    return j;
  }
  async function download(path) {
    const r = await call(`${CONTENT}/files/download`, { method: 'POST', headers: { 'Dropbox-API-Arg': asciiJson({ path }) } });
    if (r.status === 409) return null;
    if (!r.ok) throw new Error('Download ' + r.status);
    const meta = JSON.parse(r.headers.get('Dropbox-API-Result') || '{}');
    return { text: await r.text(), rev: meta.rev };
  }
  // mode: 'overwrite' (Standard), 'add' (nur wenn es die Datei noch nicht gibt) oder { '.tag': 'update', update: rev }
  // (nur wenn die Datei noch diesen Stand hat). Bei einem Konflikt kommt null zurück statt eines Fehlers.
  async function upload(path, text, mode = 'overwrite') {
    const r = await call(`${CONTENT}/files/upload`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': asciiJson({ path, mode, mute: true }) }, body: new TextEncoder().encode(text) });
    if (r.status === 409) { const t = await r.text(); if (/conflict/.test(t)) return null; throw new Error('Upload 409: ' + t.slice(0, 120)); }
    if (!r.ok) throw new Error('Upload ' + r.status);
    return (await r.json()).rev;
  }
  // höchstens n Aufgaben gleichzeitig
  async function pool(items, n, fn) {
    let i = 0;
    const run = async () => { while (i < items.length) await fn(items[i++]); };
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
  }
  async function listAll(path) {
    let j = await rpc('files/list_folder', { path }); if (j._notFound) return [];
    const out = [...j.entries];
    while (j.has_more) { j = await rpc('files/list_folder/continue', { cursor: j.cursor }); out.push(...j.entries); }
    return out.filter(e => e['.tag'] === 'file').map(e => e.name);
  }

  /* ---------- Gelöschtes merken, damit es nicht von anderen Geräten zurückkommt ---------- */
  const idsNow = () => ({ log: new Set(S.log.map(x => x.id)), custom: new Set(S.custom.map(x => x.id)), routes: new Set(ROUTES.map(x => x.id)), walks: new Set((S.walks || []).map(x => x.id)), wkPlans: new Set((S.wkPlans || []).map(x => x.id)), kraft: new Set((S.kraft || []).map(x => x.id)), kEx: new Set((S.kEx || []).map(x => x.id)), kPlans: new Set((S.kPlans || []).map(x => x.id)) });
  function trackDeletes() {
    const now = idsNow(); S.tomb = S.tomb || {};
    if (prevIds) for (const k of ['log', 'custom', 'routes', 'walks', 'wkPlans', 'kraft', 'kEx', 'kPlans']) { if (!prevIds[k]) continue;
      prevIds[k].forEach(id => { if (!now[k].has(id)) S.tomb[k + ':' + id] = Date.now(); });
      now[k].forEach(id => { delete S.tomb[k + ':' + id]; });
    }
    const ent = Object.entries(S.tomb); if (ent.length > 800) S.tomb = Object.fromEntries(ent.sort((a, b) => b[1] - a[1]).slice(0, 800));
    prevIds = now;
  }
  function applyTombs() {
    const t = S.tomb || {}; let n = 0;
    const f = (arr, k) => arr.filter(x => { const gone = t[k + ':' + x.id]; if (gone) n++; return !gone; });
    S.log = f(S.log, 'log'); S.custom = f(S.custom, 'custom'); ROUTES = f(ROUTES, 'routes'); S.walks = f(S.walks || [], 'walks'); S.wkPlans = f(S.wkPlans || [], 'wkPlans'); if (S.kraft) S.kraft = f(S.kraft, 'kraft'); if (S.kEx) S.kEx = f(S.kEx, 'kEx'); if (S.kPlans) S.kPlans = f(S.kPlans, 'kPlans');
    return n;
  }

  /* ---------- Zusammenführen ---------- */
  function mergeRemote(o) {
    let changed = 0;
    const before = JSON.stringify([S.log.length, S.custom.length, S.ftp, S.weight, Object.keys(S.plan).length, ROUTES.length, (S.walks || []).length, S.wkPlans || [], (S.garRun || {}).at || 0, setSig(), (S.kraft || []).map(k => k.id + ':' + (k.rpe ?? '') + ':' + (k.dur ?? '')).join(), [...(S.kEx || []), ...(S.kPlans || [])].map(x => x.id + ':' + (x.t || 0)).join()]);
    const newer = (o.savedAt || 0) > (S.savedAt || 0);
    walkMax0 = S.wkMax;
    const mine = Object.fromEntries(SETK.map(k => [k, S[k]]));
    changed += mergeState(o);
    // Einstellungen (FTP, Gewicht …): es gewinnt die zuletzt wirklich geänderte, nicht die zuletzt gespeicherte
    if ((o.setAt || 0) > (S.setAt || 0)) { SETK.forEach(k => { if (o[k] != null) S[k] = o[k]; }); S.setAt = o.setAt; }
    else SETK.forEach(k => { if (mine[k] === undefined) delete S[k]; else S[k] = mine[k]; });
    if (o.garRun && (o.garRun.at || 0) > ((S.garRun || {}).at || 0)) S.garRun = o.garRun;   // Garmin-Werte kommen vom Mac, der neuere Stand gilt
    if (C.v !== 2) firstWalkMerge(o);
    lastSig = setSig();
    { const ids = new Set((S.wkPlans || []).map(w => w.id)); S.wkPlans = (S.wkPlans || []).concat((o.wkPlans || []).filter(w => w && w.id && !ids.has(w.id))); }
    S.tomb = Object.assign({}, o.tomb || {}, S.tomb || {});
    if (newer) {   // bearbeitete eigene Workouts und Plan-Häkchen vom neueren Stand übernehmen
      const byId = new Map((o.custom || []).map(w => [w.id, w]));
      S.custom = S.custom.map(w => byId.get(w.id) || w);
      const wp = new Map((o.wkPlans || []).map(w => [w.id, w]));
      S.wkPlans = S.wkPlans.map(w => wp.get(w.id) || w);
      Object.assign(S.plan, o.plan || {});
    }
    if (Array.isArray(o.routes)) { const ids = new Set(ROUTES.map(r => r.id)); o.routes.forEach(r => { if (r && r.id && !ids.has(r.id)) ROUTES.push(r); }); }
    applyTombs();
    const after = JSON.stringify([S.log.length, S.custom.length, S.ftp, S.weight, Object.keys(S.plan).length, ROUTES.length, (S.walks || []).length, S.wkPlans || [], (S.garRun || {}).at || 0, setSig(), (S.kraft || []).map(k => k.id + ':' + (k.rpe ?? '') + ':' + (k.dur ?? '')).join(), [...(S.kEx || []), ...(S.kPlans || [])].map(x => x.id + ':' + (x.t || 0)).join()]);
    return changed || before !== after || newer;
  }
  const SETK = ['ftp', 'weight', 'goal', 'vgear', 'gear', 'gen', 'clickMap', 'zone', 'month', 'voice', 'speedSrc', 'road', 'cDur', 'dem3d', 'wkMax', 'wkPlan', 'birthYear', 'sex', 'runLv', 'run10k', 'wkHr', 'runHab', 'stPace', 'stNight', 'stSound', 'kSwaps', 'kGear', 'kInv', 'kNoGen', 'kUsers', 'kInvM1'];
  // Einmalig pro Gerät: Laufband-Einstellungen wurden früher nicht abgeglichen. Lücken füllen;
  // beim Höchsttempo schlägt ein selbst gesetzter Wert den Standard (13,5), sonst gilt der niedrigere.
  function firstWalkMerge(o) {
    const was = setSig();
    for (const k of ['wkPlan', 'birthYear', 'sex']) if (S[k] == null && o[k] != null) S[k] = o[k];
    const own = [walkMax0, o.wkMax].filter(v => v != null && v !== 13.5);
    if (own.length) S.wkMax = Math.min(...own);
    if (setSig() !== was) { S.setAt = Date.now(); bump(); }
  }
  let walkMax0 = null;
  const setSig = () => JSON.stringify(SETK.map(k => S[k] ?? null));
  let lastSig = null;
  function noteSettings() { const g = setSig(); if (lastSig != null && g !== lastSig) S.setAt = Date.now(); lastSig = g; }
  const stateJson = () => JSON.stringify({ ...S, routes: ROUTES });

  /* ---------- Abgleich ---------- */
  async function pull(force) {
    const meta = await rpc('files/get_metadata', { path: F_STATE });
    let changed = false;
    if (!meta._notFound && (force || C.v !== 2 || meta.rev !== C.rev)) {
      const d = await download(F_STATE);
      if (d) {
        let o = null; try { o = JSON.parse(d.text); } catch (e) { }
        if (o) {
          pulling = true;
          try { changed = mergeRemote(o); } finally { pulling = false; }
          C.rev = d.rev; C.v = 2; keep();
        }
      }
    }
    // Sekundendaten: nur für Einheiten im Logbuch, die hier fehlen
    const names = await listAll(D_STREAMS);
    const want = new Set([...S.log, ...(S.walks || [])].map(l => sfile(l.id).slice(D_STREAMS.length + 1)));
    const have = new Set(Object.keys(STREAMS).map(id => sfile(id).slice(D_STREAMS.length + 1)));
    let got = 0;
    // Ist der Speicher voll (Grenze in streamLimit), nur Einheiten laden, die neuer sind als die älteste hier gespeicherte –
    // ältere würden sofort wieder herausfallen und bei jedem Abgleich erneut geladen.
    const lim = typeof streamLimit === 'function' ? streamLimit() : Infinity, local = Object.values(STREAMS);
    const oldest = local.length >= lim ? Math.min(...local.map(s => s.start || 0)) : -Infinity;
    const dateOf = new Map([...S.log, ...(S.walks || [])].map(l => [sfile(l.id).slice(D_STREAMS.length + 1), l.date || 0]));
    await pool(names.filter(n => want.has(n) && !have.has(n) && dateOf.get(n) > oldest), 4, async n => {
      const d = await download(`${D_STREAMS}/${n}`); if (!d) return;
      try { const o = JSON.parse(d.text); if (o && o.id && o.st) { pulling = true; try { putStream(o.id, o.st); } finally { pulling = false; } got++; } } catch (e) { }
    });
    if (changed) { pulling = true; try { save(); saveRoutes(); } finally { pulling = false; } trackDeletes(); }
    if (changed || got) { try { const fi = document.getElementById('ftpIn'); if (fi) fi.value = S.ftp; renderAll(); const vw = document.getElementById('v-walk'); if (vw && vw.classList.contains('on') && typeof renderWalk === 'function') renderWalk(); } catch (e) { } }
    return { changed, got, remoteNames: names, missing: !!meta._notFound };
  }
  // pre: Ergebnis eines gerade gelaufenen pull() – dann wird nicht ein zweites Mal abgefragt
  async function push(pre) {
    let r = pre || await pull(false);
    if (dirty() || r.missing) {
      // Nur hochladen, wenn die Datei in der Dropbox noch den zuletzt geholten Stand hat. War ein anderes
      // Gerät schneller, erst dessen Stand holen und zusammenführen – so geht keine Änderung verloren.
      for (let i = 0; ; i++) {
        const at = C.chg = C.chg || 0;
        S.savedAt = S.savedAt || Date.now();
        const mode = r.missing ? 'add' : C.rev ? { '.tag': 'update', update: C.rev } : 'overwrite';
        const rev = await upload(F_STATE, stateJson(), mode);
        if (rev) { C.rev = rev; C.done = at; break; }
        if (i >= 2) throw new Error('Die Dropbox-Datei wurde gerade mehrfach von einem anderen Gerät geändert – nächster Versuch später');
        r = await pull(false);
      }
    }
    C.last = Date.now(); keep();
    // fehlende Sekundendaten hochladen, gelöschte entfernen
    const names = new Set(r.remoteNames);
    const used = new Set([...S.log, ...(S.walks || [])].map(l => l.id));
    const miss = Object.keys(STREAMS).filter(id => used.has(id) && !names.has(sfile(id).slice(D_STREAMS.length + 1)));
    await pool(miss, 4, async id => { await upload(sfile(id), JSON.stringify({ id, st: STREAMS[id] })); names.add(sfile(id).slice(D_STREAMS.length + 1)); });
    const t = S.tomb || {};
    for (const k of Object.keys(t)) if (k.startsWith('log:') || k.startsWith('walks:')) {
      const n = sfile(k.slice(k.indexOf(':') + 1)).slice(D_STREAMS.length + 1);
      if (names.has(n)) { await rpc('files/delete_v2', { path: `${D_STREAMS}/${n}` }).catch(() => { }); names.delete(n); }
    }
  }
  function sync(full) {
    if (!connected()) return Promise.resolve();
    return serial(async () => {
      try {
        if (full) { const r = await pull(false); await push(r); }
        else await push();
        lastErr = null;
      } catch (e) { lastErr = String(e.message || e); console.warn('Dropbox', e); }
      renderPanel();
    });
  }
  // Während der Fahrt (Player offen) nichts hochladen – z. B. speichert jeder Gangwechsel. Nach dem Schließen wird nachgeholt.
  let afterRide = false;
  function schedule() { if (!connected() || pulling) return; clearTimeout(pushTimer); pushTimer = setTimeout(() => { if (inPlayer()) afterRide = true; else sync(false); }, 2500); }

  /* ---------- Einhängen in die App ---------- */
  function hook() {
    const _save = save; save = function () { if (!pulling) noteSettings(); _save(); if (!pulling) { bump(); trackDeletes(); schedule(); } };
    const _sr = saveRoutes; saveRoutes = function () { _sr(); if (!pulling) { bump(); trackDeletes(); schedule(); } };
    const _put = putStream; putStream = function (id, st) {
      _put(id, st);
      if (!pulling && connected()) serial(() => upload(sfile(id), JSON.stringify({ id, st })).catch(e => console.warn('Dropbox', e)));
    };
    const _cp = closePlayer; closePlayer = function () { _cp(); if (afterRide) { afterRide = false; schedule(); } };
    // Gerät wieder aufgeweckt / App wieder im Vordergrund → neuen Stand holen
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !inPlayer()) sync(true); });
    setInterval(() => { if (document.visibilityState === 'visible' && !inPlayer()) sync(true); }, 5 * 60 * 1000);
  }
  const inPlayer = () => { const p = document.getElementById('player'); return !!(p && p.classList.contains('on')); };

  /* ---------- Oberfläche ---------- */
  function panel() {
    let el = document.getElementById('dbxPanel'); if (el) return el;
    const anchor = document.getElementById('backupBtn'); if (!anchor) return null;
    const bk = anchor.closest('.panel');
    el = document.createElement('div'); el.className = 'panel'; el.id = 'dbxPanel';
    bk.parentNode.insertBefore(el, bk);
    return el;
  }
  function renderPanel() {
    const el = panel(); if (!el) return;
    if (!APP_KEY) { el.innerHTML = '<h3>Dropbox-Abgleich</h3><p class="mut" style="font-size:13.5px;margin:0">Noch nicht eingerichtet (App key fehlt).</p>'; return; }
    if (!connected()) {
      el.innerHTML = `<h3>Dropbox-Abgleich</h3>
        <p class="mut" style="font-size:13.5px;margin-top:0">Verbinde Kurbelzeit mit deiner Dropbox – dann sind Logbuch, Workouts, Routen, Laufband-Einheiten und Sekundendaten auf Mac und iPad automatisch gleich.</p>
        <div class="row"><button class="btn pri" id="dbxGo">🔗 Mit Dropbox verbinden</button></div>
        <div id="dbxStep2" style="display:none;margin-top:12px">
          <div class="mut" style="font-size:13.5px">Dropbox öffnet sich. Melde dich an, tippe auf <b>Zulassen</b> und kopiere den angezeigten Code hierher:</div>
          <div class="row" style="margin-top:8px"><input class="f" id="dbxCode" placeholder="Code einfügen" style="flex:1;min-width:180px" autocomplete="off"><button class="btn pri" id="dbxOk">Fertig</button></div>
          <div class="mut" style="font-size:12.5px;margin-top:6px">Kein Fenster aufgegangen? <a id="dbxLink" target="_blank" rel="noopener" style="color:var(--acc)">Hier öffnen</a></div>
        </div>`;
      document.getElementById('dbxGo').onclick = async () => {
        const url = await authUrl();
        document.getElementById('dbxLink').href = url;
        document.getElementById('dbxStep2').style.display = '';
        if (window.PW_NATIVE && window.__TAURI__) window.__TAURI__.core.invoke('open_url', { url }).catch(() => window.open(url, '_blank'));
        else window.open(url, '_blank');
      };
      document.getElementById('dbxOk').onclick = async () => {
        const code = document.getElementById('dbxCode').value; if (!code.trim()) return say('Erst den Code einfügen');
        try { await finishAuth(code); say('✔ Mit Dropbox verbunden – gleiche ab …', 2500); renderPanel(); await sync(true); say('✔ Dropbox-Abgleich fertig', 2500); }
        catch (e) { say('Anmeldung fehlgeschlagen: ' + e.message, 4000); }
      };
      return;
    }
    const when = C.last ? new Date(C.last).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie';
    el.innerHTML = `<h3>Dropbox-Abgleich</h3>
      <p class="mut" style="font-size:13.5px;margin-top:0">${lastErr ? `⚠️ Letzter Abgleich fehlgeschlagen (${esc(lastErr.slice(0, 120))}). Kurbelzeit speichert weiter lokal und versucht es erneut.` : `✔ Verbunden · zuletzt abgeglichen: ${when}`}<br>Änderungen werden automatisch hochgeladen; beim Öffnen holt Kurbelzeit den neuesten Stand. Deine Daten liegen in deiner Dropbox unter <b>Apps/Pedalwerk</b>.</p>
      <div class="row"><button class="btn" id="dbxNow">🔄 Jetzt abgleichen</button><button class="btn ghost" id="dbxOff">Trennen</button></div>`;
    document.getElementById('dbxNow').onclick = async () => { say('Gleiche ab …', 1200); await sync(true); say(lastErr ? 'Abgleich fehlgeschlagen' : '✔ Abgeglichen', 2000); };
    document.getElementById('dbxOff').onclick = () => { disconnect(); say('Dropbox getrennt – deine Daten bleiben auf diesem Gerät'); };
  }
  function disconnect(expired) {
    if (C.access && !expired) fetch(`${API}/auth/token/revoke`, { method: 'POST', headers: { Authorization: 'Bearer ' + C.access } }).catch(() => { });
    C = {}; keep(); renderPanel();
    if (expired) say('Dropbox-Anmeldung abgelaufen – bitte neu verbinden', 4000);
  }

  /* ---------- Start (wird nach dem Laden der Daten aufgerufen) ---------- */
  window.PW_SYNC = async function () {
    if (ready) return; ready = true;
    prevIds = idsNow();
    if (S.setAt == null) S.setAt = S.log.length ? 1 : 0;   // Gerät mit Daten schlägt ein frisches Gerät
    lastSig = setSig();
    hook();
    renderPanel();
    if (connected()) { await sync(true); prevIds = idsNow(); }
  };
})();
