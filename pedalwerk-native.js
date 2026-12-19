'use strict';
// ===== Kurbelzeit als Mac-App (Tauri) =====
// Im Browser tut diese Datei nichts. In der App ersetzt sie, was WebKit nicht kann:
//  • Web-Bluetooth (navigator.bluetooth) → natives Bluetooth über die App
//  • Daten zusätzlich als Dateien in ~/Dokumente/Pedalwerk (daten.json + sekundendaten/<id>.json)
//  • Downloads (Backup, FIT-Export) → Ordner Dokumente/Pedalwerk/Exporte
//  • Bildschirm wach halten, Vollbild, externe Links im Standardbrowser
(function () {
  if (!(window.__TAURI__ && window.__TAURI__.core)) return;
  const inv = (c, a = {}) => window.__TAURI__.core.invoke(c, a);
  const listen = (e, f) => window.__TAURI__.event.listen(e, f);
  window.PW_NATIVE = true;

  /* ---------- kleine Ereignis-Basis ---------- */
  class Em {
    constructor() { this._l = {}; }
    addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }
    removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter(x => x !== f); }
    _emit(t, ev) { (this._l[t] || []).slice().forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); }
  }
  const err = (name, msg) => { const e = new Error(msg); e.name = name; return e; };

  /* ---------- UUIDs wie bei Web-Bluetooth ---------- */
  const BASE = '-0000-1000-8000-00805f9b34fb';
  const NAMED = { fitness_machine: 0x1826, heart_rate: 0x180d, battery_service: 0x180f, cycling_power: 0x1818, cycling_speed_and_cadence: 0x1816,
    indoor_bike_data: 0x2ad2, fitness_machine_control_point: 0x2ad9, fitness_machine_status: 0x2ada, heart_rate_measurement: 0x2a37, battery_level: 0x2a19 };
  function uu(x) {
    if (typeof x === 'number') return x.toString(16).padStart(8, '0') + BASE;
    x = String(x).toLowerCase();
    if (NAMED[x] != null) return uu(NAMED[x]);
    if (/^(0x)?[0-9a-f]{4}$/.test(x)) return '0000' + x.replace(/^0x/, '') + BASE;
    if (/^[0-9a-f]{8}$/.test(x)) return x + BASE;
    return x;
  }

  /* ---------- Geräte, Dienste, Merkmale ---------- */
  const DEVS = new Map(), CHARS = new Map();
  class Char extends Em {
    constructor(dev, svc, info) { super(); this.service = svc; this._dev = dev; this.uuid = info.uuid; this.properties = {}; (info.props || []).forEach(p => this.properties[p.toLowerCase()] = true); this.value = null; }
    async startNotifications() { await inv('ble_subscribe', { id: this._dev.id, ch: this.uuid }); CHARS.set(this._dev.id + '|' + this.uuid, this); return this; }
    async stopNotifications() { return this; }
    writeValue(b) { return this._w(b, true); }
    writeValueWithResponse(b) { return this._w(b, true); }
    writeValueWithoutResponse(b) { return this._w(b, false); }
    async _w(b, wr) {
      const u = b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(b);
      await inv('ble_write', { id: this._dev.id, ch: this.uuid, data: Array.from(u), withResponse: wr });
    }
    async readValue() { const d = await inv('ble_read', { id: this._dev.id, ch: this.uuid }); this.value = new DataView(new Uint8Array(d).buffer); return this.value; }
  }
  class Svc {
    constructor(dev, info) { this.device = dev; this.uuid = info.uuid; this.isPrimary = true; this._info = info; this._chars = new Map(); }
    async getCharacteristic(x) {
      const u = uu(x), i = this._info.chars.find(c => c.uuid === u);
      if (!i) throw err('NotFoundError', `Merkmal ${x} nicht gefunden`);
      const key = this.device.id + '|' + u;
      // gleiche Objekte wie in Chrome wiederverwenden (die App hängt ihre Zuhörer nur einmal an)
      let c = this._chars.get(u) || CHARS.get(key);
      if (!c) c = new Char(this.device, this, i);
      this._chars.set(u, c);
      return c;
    }
    async getCharacteristics() { return Promise.all(this._info.chars.map(c => this.getCharacteristic(c.uuid))); }
  }
  class Dev extends Em {
    constructor(f) {
      super(); this.id = f.id; this.name = f.name || 'Unbekanntes Gerät'; this._svcs = [];
      const self = this;
      this.gatt = {
        device: self, connected: false,
        async connect() {
          const svcs = await inv('ble_connect', { id: self.id });
          self._svcs = svcs.map(s => ({ uuid: s.uuid.toLowerCase(), chars: s.chars.map(c => ({ uuid: c.uuid.toLowerCase(), props: c.props })) }));
          self.gatt.connected = true;
          return self.gatt;
        },
        disconnect() { inv('ble_disconnect', { id: self.id }).catch(() => { }); },
        async getPrimaryService(x) {
          const u = uu(x), i = self._svcs.find(s => s.uuid === u);
          if (!i) throw err('NotFoundError', `Dienst ${x} nicht gefunden`);
          return new Svc(self, i);
        },
        async getPrimaryServices() { return self._svcs.map(i => new Svc(self, i)); },
      };
    }
  }
  listen('ble-notify', e => {
    const { id, ch, data } = e.payload, c = CHARS.get(id + '|' + ch.toLowerCase());
    if (!c) return;
    c.value = new DataView(new Uint8Array(data).buffer);
    c._emit('characteristicvaluechanged', { target: c });
  });
  listen('ble-disconnected', e => {
    const d = DEVS.get(e.payload.id); if (!d || !d.gatt.connected) return;
    d.gatt.connected = false; d._emit('gattserverdisconnected', { target: d });
  });

  /* ---------- Geräteauswahl (statt des Chrome-Dialogs) ---------- */
  function matches(f, o) {
    if (o.acceptAllDevices) return true;
    const svcs = (f.services || []).map(s => s.toLowerCase());
    return (o.filters || []).some(fl => {
      if (fl.services && !fl.services.every(s => svcs.includes(uu(s)))) return false;
      if (fl.namePrefix && !(f.name || '').startsWith(fl.namePrefix)) return false;
      if (fl.name && f.name !== fl.name) return false;
      if (fl.manufacturerData && !fl.manufacturerData.every(m => (f.mfr || []).includes(m.companyIdentifier))) return false;
      return !!(fl.services || fl.namePrefix || fl.name || fl.manufacturerData);
    });
  }
  function pickerCss() {
    if (document.getElementById('pwBtCss')) return;
    const st = document.createElement('style'); st.id = 'pwBtCss';
    st.textContent = `#pwBt{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:inherit}
      #pwBt .b{background:#fff;color:#10283a;border:1px solid #dbe4ea;border-radius:16px;padding:20px 22px;width:min(440px,92vw);box-shadow:0 20px 60px rgba(16,40,58,.25)}
      #pwBt h3{margin:0 0 4px;font-size:18px} #pwBt .m{color:#546a7a;font-size:13px;margin-bottom:12px}
      #pwBt ul{list-style:none;margin:0;padding:0;max-height:300px;overflow:auto} #pwBt li{display:flex;justify-content:space-between;align-items:center;padding:11px 12px;border:1px solid #dbe4ea;border-radius:10px;margin-bottom:6px;cursor:pointer}
      #pwBt li:hover{border-color:#ff6b2c;background:#fff0e8} #pwBt li small{color:#546a7a} #pwBt .sp{display:inline-block;width:14px;height:14px;border:2px solid #ff6b2c;border-right-color:transparent;border-radius:50%;animation:pwsp 1s linear infinite;vertical-align:-2px;margin-right:6px}
      @keyframes pwsp{to{transform:rotate(360deg)}} #pwBt button{margin-top:10px;background:transparent;color:#10283a;border:1px solid #dbe4ea;border-radius:9px;padding:8px 14px;font:inherit;cursor:pointer}`;
    document.head.appendChild(st);
  }
  navigator.bluetooth = {
    getAvailability: async () => true,
    // zuletzt benutztes Gerät ohne Liste: die App sucht es beim Verbinden selbst
    pwKnown(id, name) { let d = DEVS.get(id); if (!d) { d = new Dev({ id, name }); DEVS.set(id, d); } return d; },
    requestDevice(opts = {}) {
      return new Promise(async (resolve, reject) => {
        pickerCss();
        const box = document.createElement('div'); box.id = 'pwBt';
        box.innerHTML = `<div class="b"><h3>Gerät auswählen</h3><div class="m"><span class="sp"></span>Suche läuft … Gerät einschalten bzw. kurz treten.</div><ul></ul><button>Abbrechen</button></div>`;
        document.body.appendChild(box);
        const ul = box.querySelector('ul'), seen = new Map();
        let unlisten = null, done = false;
        const finish = async (dev, e) => {
          if (done) return; done = true;
          box.remove(); if (unlisten) unlisten(); await inv('ble_scan', { on: false }).catch(() => { });
          dev ? resolve(dev) : reject(e || err('NotFoundError', 'Abgebrochen'));
        };
        const show = f => {
          if (!matches(f, opts)) return;
          seen.set(f.id, f);
          ul.innerHTML = [...seen.values()].sort((a, b) => (b.rssi || -999) - (a.rssi || -999))
            .map(x => `<li data-id="${x.id}"><span>${(x.name || 'Unbekanntes Gerät').replace(/</g, '&lt;')}</span><small>${x.rssi != null ? x.rssi + ' dBm' : ''}</small></li>`).join('');
        };
        ul.onclick = e => {
          const li = e.target.closest('li'); if (!li) return;
          const f = seen.get(li.dataset.id);
          let d = DEVS.get(f.id); if (!d) { d = new Dev(f); DEVS.set(f.id, d); } else if (f.name) d.name = f.name;
          finish(d);
        };
        box.querySelector('button').onclick = () => finish(null);
        box.onclick = e => { if (e.target === box) finish(null); };
        try {
          unlisten = await listen('ble-found', e => show(e.payload));
          (await inv('ble_scan', { on: true })).forEach(show);
        } catch (e) { finish(null, err('NetworkError', String(e))); }
      });
    },
  };

  /* ---------- Bildschirm wach halten ---------- */
  try {
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
      async request() {
        await inv('awake', { on: true });
        const s = new Em(); s.released = false; s.type = 'screen';
        s.release = async () => { if (s.released) return; s.released = true; await inv('awake', { on: false }).catch(() => { }); s._emit('release', {}); };
        return s;
      } } });
  } catch (e) { console.warn('WakeLock', e); }

  /* ---------- Vollbild über das App-Fenster ---------- */
  let FS = null;
  const win = () => window.__TAURI__.window.getCurrentWindow();
  try {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => FS });
    Element.prototype.requestFullscreen = async function () { await win().setFullscreen(true); FS = this; };
    document.exitFullscreen = async () => { FS = null; await win().setFullscreen(false); };
  } catch (e) { console.warn('Vollbild', e); }

  /* ---------- externe Links im Standardbrowser ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="http"]');
    if (!a) return;
    e.preventDefault(); inv('open_url', { url: a.href }).catch(x => console.warn(x));
  }, true);

  /* ---------- Daten als Dateien (wird nach dem Laden der App aufgerufen) ---------- */
  const STATE_FILE = 'daten.json', SDIR = 'sekundendaten', EXDIR = 'Exporte';
  let stateTimer = null;
  const stateJson = () => JSON.stringify({ ...S, routes: ROUTES });
  function writeState() { clearTimeout(stateTimer); stateTimer = setTimeout(() => inv('write_text', { rel: STATE_FILE, data: stateJson() }).catch(e => { console.warn(e); toast('Speichern als Datei fehlgeschlagen: ' + e); }), 600); }
  const sname = id => `${SDIR}/${String(id).replace(/[^A-Za-z0-9_-]/g, '_')}.json`;
  window.PW_AFTERLOAD = async function () {
    // 1) Datei-Stand einlesen und zusammenführen (Datei ist die Sicherung – nichts geht verloren)
    let added = 0, sAdded = 0;
    try {
      const raw = await inv('read_text', { rel: STATE_FILE });
      if (raw) {
        const o = JSON.parse(raw);
        added = mergeState(o);
        if (Array.isArray(o.routes)) { const ids = new Set(ROUTES.map(r => r.id)); o.routes.forEach(r => { if (r && !ids.has(r.id)) ROUTES.push(r); }); saveRoutes(); }
      }
      const files = await inv('list_dir', { rel: SDIR });
      const known = new Set(Object.keys(STREAMS).map(id => sname(id).slice(SDIR.length + 1)));
      for (const f of files) {
        if (!f.endsWith('.json') || known.has(f)) continue;
        const rs = await inv('read_text', { rel: `${SDIR}/${f}` }); if (!rs) continue;
        try { const o = JSON.parse(rs); if (o && o.id && o.st) { STREAMS[o.id] = o.st; persistStreams([o.id], []); sAdded++; } } catch (e) { }
      }
    } catch (e) { console.warn('Datei-Daten', e); }
    if (added) { save(); toast(`✔ ${added} Einheit(en) aus Dokumente/Pedalwerk übernommen`, 4000); }
    // 2) ab jetzt jede Änderung auch als Datei schreiben
    const _save = save; save = function () { _save(); writeState(); };
    const _sr = saveRoutes; saveRoutes = function () { _sr(); writeState(); };
    const _put = putStream; putStream = function (id, st) { _put(id, st); inv('write_text', { rel: sname(id), data: JSON.stringify({ id, st }) }).catch(e => console.warn(e)); };
    const _drop = dropStream; dropStream = function (id) { _drop(id); inv('delete_file', { rel: sname(id) }).catch(() => { }); };
    const _clear = clearStreams; clearStreams = function () { _clear(); inv('list_dir', { rel: SDIR }).then(fs => fs.forEach(f => inv('delete_file', { rel: `${SDIR}/${f}` }))).catch(() => { }); };
    // 3) fehlende Dateien anlegen (erster Start / ältere Einheiten)
    try {
      const have = new Set(await inv('list_dir', { rel: SDIR }));
      for (const id of Object.keys(STREAMS)) { const n = sname(id).slice(SDIR.length + 1); if (!have.has(n)) await inv('write_text', { rel: sname(id), data: JSON.stringify({ id, st: STREAMS[id] }) }); }
    } catch (e) { console.warn(e); }
    await inv('write_text', { rel: STATE_FILE, data: stateJson() }).catch(e => console.warn(e));
    if (sAdded) recoverData && recoverData();
    await routeFolder();
    await garminRun(); setInterval(garminRun, 30 * 60000);
  };

  /* ---------- Garmin-Dashboard: 10-km-Prognose, Bereitschaft, harte Tage (nur lesen) ---------- */
  function csv(s) { const L = String(s || '').trim().split(/\r?\n/), h = (L.shift() || '').split(','); return L.map(l => { const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')); return Object.fromEntries(h.map((k, i) => [k, c[i]])); }); }
  async function garminRun() {
    try {
      const o = await inv('garmin_run'); if (!o || !o.prognose) return;
      const last = (L, ok) => L.filter(ok).sort((a, b) => a.datum < b.datum ? -1 : 1).pop();
      const p = last(csv(o.prognose), r => +r.t10k > 0), b = last(csv(o.bereit), r => r.score !== '' && isFinite(+r.score));
      let e = {}; try { e = JSON.parse(o.einst || '{}') || {}; } catch (x) { }
      const hf = +e.hfmax || null, ftp = +e.ftp || S.ftp, from = isoDate(new Date(Date.now() - 14 * 864e5));
      const hard = [...new Set(csv(o.akt).filter(r => !/strength/.test(r.typ) && (r.start_lokal || '') >= from && (+r.te_aerob >= 3.5 || (hf && +r.hf_avg >= .85 * hf && +r.dauer_s >= 1200) || (/cycl|bik/.test(r.typ) && +r.watt_np >= .88 * ftp && +r.dauer_s >= 1800))).map(r => r.start_lokal.slice(0, 10)))].sort();
      // für die Trainingsvorschläge: Kraft-Einheiten und Läufe draußen (nicht Laufband) der letzten 28 Tage
      const f28 = isoDate(new Date(Date.now() - 28 * 864e5)), A = csv(o.akt).filter(r => (r.start_lokal || '') >= f28);
      const kraft = A.filter(r => /strength/.test(r.typ || '')).length, out = A.filter(r => /running/.test(r.typ || '') && !/treadmill|indoor|virtual/.test(r.typ)).length;
      const n = { t10k: p ? Math.round(+p.t10k) : null, ready: b ? +b.score : null, readyD: b ? b.datum : null, hfmax: hf, hard, kraft, out };
      const { at, ...old } = S.garRun || {};
      if (JSON.stringify(old) !== JSON.stringify(n)) { S.garRun = { ...n, at: Date.now() }; save(); renderWalk(); }
    } catch (x) { console.warn('Garmin-Dashboard', x); }
  }

  /* ---------- Routen als GPX-Dateien in Dokumente/Pedalwerk/Routen ---------- */
  // Jede Route, die du importierst, liegt auch als Datei dort. GPX-Dateien, die du in den Ordner legst,
  // erscheinen beim nächsten Start automatisch. Löschst du eine Route in der App, verschwindet auch ihre Datei.
  const RDIR = 'Routen', KNOWN = new Set();
  const fsafe = n => String(n || 'route.gpx').replace(/[^\p{L}\p{N} ._(),'+&-]/gu, '_');
  async function routeFolder() {
    const _parse = parseGpx;
    let files = [];
    try { files = (await inv('list_dir', { rel: RDIR })).filter(f => /\.(gpx|xml)$/i.test(f)); } catch (e) { console.warn(e); }
    ROUTES.forEach(r => { if (r.file) KNOWN.add(r.file); });
    let n = 0;
    for (const f of files) {
      if (KNOWN.has(f)) continue;
      try {
        const txt = await inv('read_text', { rel: `${RDIR}/${f}` }); if (!txt) continue;
        const r = _parse(txt, f); r.file = f; ROUTES.push(r); KNOWN.add(f); n++;
      } catch (e) { console.warn('GPX', f, e); }
    }
    if (n) { saveRoutes(); renderRoutes(); toast(`🗺 ${n} Route(n) aus Dokumente/Pedalwerk/Routen geladen`, 4000); }
    // neu importierte Routen auch als Datei ablegen
    parseGpx = function (txt, fname) {
      const r = _parse(txt, fname);
      let f = fsafe(fname || r.name + '.gpx'); if (!/\.(gpx|xml)$/i.test(f)) f += '.gpx';
      while (KNOWN.has(f)) f = f.replace(/(\.\w+)$/, '_1$1');
      r.file = f; KNOWN.add(f);
      inv('write_text', { rel: `${RDIR}/${f}`, data: txt }).catch(e => console.warn(e));
      return r;
    };
    // gelöschte Routen: Datei mitlöschen (nur Dateien, die die App selbst kennt)
    const _sr = saveRoutes;
    saveRoutes = function () {
      _sr();
      const live = new Set(ROUTES.map(r => r.file).filter(Boolean));
      for (const f of [...KNOWN]) if (!live.has(f)) { KNOWN.delete(f); inv('delete_file', { rel: `${RDIR}/${f}` }).catch(() => { }); }
    };
  }

  /* ---------- Downloads → Dokumente/Pedalwerk/Exporte ---------- */
  window.PW_DOWNLOAD = async function (name, data) {
    const safe = String(name).replace(/[^A-Za-z0-9 ._()-]/g, '_');
    try {
      // Text (z. B. das Backup) direkt als Text übergeben – als Zahlenliste wäre es bei großen Backups sehr langsam
      if (typeof data === 'string') await inv('write_text', { rel: `${EXDIR}/${safe}`, data });
      else {
        const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data);
        await inv('write_bytes', { rel: `${EXDIR}/${safe}`, data: Array.from(bytes) });
      }
      toast(`💾 Gespeichert in Dokumente/Pedalwerk/${EXDIR}`, 3000);
      inv('reveal', { rel: `${EXDIR}/${safe}` }).catch(() => { });
    } catch (e) { toast('Speichern fehlgeschlagen: ' + e); }
  };
  // Still in den Export-Ordner schreiben, ohne Finder und Meldung (z. B. die Kraft-CSV für Shiny nach jeder Einheit)
  window.PW_WRITE_QUIET = (name, text) => inv('write_text', { rel: `${EXDIR}/${String(name).replace(/[^A-Za-z0-9 ._()-]/g, '_')}`, data: text }).catch(e => console.warn(e));
  window.PW_REVEAL = () => inv('reveal', { rel: '' });
})();
