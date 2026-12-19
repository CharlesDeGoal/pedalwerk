'use strict';
// ===== Kurbelzeit 3D =====
// Baut aus der GPX-Route eine 3D-Welt (Straße, Gelände, Wald, Himmel) und lässt dich
// darin fahren. Läuft hinter der Player-Oberfläche; Position kommt aus P.dist.
// Three.js (r128) wird beim ersten Öffnen vom CDN geladen – wie Leaflet für die Karte.
(function () {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const MODES = ['off', 'chase', 'drone', 'ego'];
  const LABEL = { off: '🗺 Karte', chase: '🏔 3D', drone: '🚁 Weit', ego: '👀 Ego' };
  let T = null, LP = null;          // THREE, Lade-Promise
  let W = null;                     // aktuelle Welt
  // Laufband-Modus: window.WKP (Lauf auf Route) ersetzt den Rad-Player P, mit eigener Oberfläche #wkp
  const PX = () => window.WKP || (typeof P !== 'undefined' ? P : null);
  const isW = () => !!window.WKP;
  const hostEl = () => document.getElementById(isW() ? 'wkp3d' : 'pl3dWrap');
  const plEl = () => document.getElementById(isW() ? 'wkp' : 'player');

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (LP) return LP;
    LP = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = CDN;
      s.onload = () => res(window.THREE); s.onerror = () => { LP = null; rej(new Error('3D-Bibliothek nicht ladbar')); };
      document.head.appendChild(s);
    });
    return LP;
  }
  const mode = () => { const m = MODES.includes(S.view3d) ? S.view3d : 'chase'; return m === 'off' && isW() ? 'chase' : m; };
  const isTouch = () => matchMedia('(pointer:coarse)').matches || /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- Rauschen ---------- */
  function hash(x, y) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, o = 5) { let s = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; a *= .5; f *= 2.03; } return s / n; }
  const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- Strecke → Weltkoordinaten ---------- */
  function buildPath(r, dem) {
    let e0 = 1e9, e1 = -1e9; for (const q of r.pts) { e0 = Math.min(e0, q[2] || 0); e1 = Math.max(e1, q[2] || 0); }
    const noEle = !r.hasEle || e1 - e0 <= .5;
    const p0 = r.pts[0], k = Math.cos(p0[0] * Math.PI / 180);
    const step = r.dist > 80000 ? 8 : r.dist > 30000 ? 6 : 5, n = Math.max(2, Math.floor(r.dist / step) + 1);
    const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const q = posAt(r, Math.min(r.dist, i * step));
      X[i] = (q[1] - p0[1]) * 111320 * k; Z[i] = -(q[0] - p0[0]) * 110540; Y[i] = q[2] || 0;
      if (dem && noEle) { const h = dem(q[0], q[1]); if (h != null) Y[i] = h; }   // GPX ohne Höhen: Höhe aus dem Geländemodell
    }
    const smooth = (A, w) => { const B = new Float32Array(A.length); for (let i = 0; i < A.length; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(A.length - 1, i + w); j++) { s += A[j]; c++; } B[i] = s / c; } return B; };
    const pa = { X: smooth(X, 3), Y: smooth(Y, Math.round(40 / step)), Z: smooth(Z, 3), n, step, len: r.dist, lat0: p0[0], lon0: p0[1], k };
    // Relief: mittlere Steigung (Betrag) im Umkreis von ±1,5 km → 0 = flach … 1 = Gebirge
    const wN = Math.max(2, Math.round(1500 / step)), cs = new Float64Array(n); for (let i = 1; i < n; i++) cs[i] = cs[i - 1] + Math.abs(pa.Y[i] - pa.Y[i - 1]);
    pa.R = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - wN), b = Math.min(n - 1, i + wN); pa.R[i] = Math.min(1, (cs[b] - cs[a]) / ((b - a) * step || 1) / .05); }
    // Unterschied GPX-Höhe ↔ Geländemodell, geglättet: damit passen Straße und echtes Gelände zusammen
    if (dem) {
      const O = new Float32Array(n); let last = NaN;
      for (let i = 0; i < n; i++) { const h = dem(p0[0] - pa.Z[i] / 110540, p0[1] + pa.X[i] / (111320 * k)); O[i] = h == null ? NaN : pa.Y[i] - h; }
      for (let i = 0; i < n; i++) { if (isNaN(O[i])) O[i] = isNaN(last) ? 0 : last; else last = O[i]; }
      pa.O = smooth(O, Math.max(2, Math.round(250 / step)));
    }
    return pa;
  }
  // Landschaftstyp der ganzen Route: Flachland, Hügel, Hochgebirge, Süden
  function routeTheme(r, pa) {
    let mx = -1e9, rs = 0; for (let i = 0; i < pa.n; i++) { mx = Math.max(mx, pa.Y[i]); rs += pa.R[i]; }
    const rm = rs / pa.n, lat = r.pts[0][0], lon = r.pts[0][1];
    const south = lon > -10 && lon < 30 ? sst(46.3, 44.3, lat) : 0;
    const alpine = Math.max(sst(1000, 1800, mx), sst(.35, .7, rm) * sst(450, 1100, mx));
    const flat = (1 - sst(.12, .35, rm)) * (1 - alpine) * sst(650, 250, mx);
    const TL = 1850 + 300 * south;
    return { south, alpine, flat, TL, SN: TL + 700, maxY: mx };
  }
  function at(pa, d, o) {
    const f = Math.max(0, Math.min(pa.n - 1.001, d / pa.step)), i = Math.floor(f), t = f - i;
    o.x = pa.X[i] + (pa.X[i + 1] - pa.X[i]) * t; o.y = pa.Y[i] + (pa.Y[i + 1] - pa.Y[i]) * t; o.z = pa.Z[i] + (pa.Z[i + 1] - pa.Z[i]) * t;
    const a = Math.max(0, i - 2), b = Math.min(pa.n - 1, i + 3);
    let tx = pa.X[b] - pa.X[a], tz = pa.Z[b] - pa.Z[a]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    o.tx = tx; o.tz = tz; o.g = (pa.Y[b] - pa.Y[a]) / ((b - a) * pa.step || 1); return o;
  }

  /* ---------- Höhenfeld: nächste Straßenhöhe + Abstand ---------- */
  function buildField(pa) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < pa.n; i++) { x0 = Math.min(x0, pa.X[i]); x1 = Math.max(x1, pa.X[i]); z0 = Math.min(z0, pa.Z[i]); z1 = Math.max(z1, pa.Z[i]); }
    const M = 1800; x0 -= M; x1 += M; z0 -= M; z1 += M;
    const cs = Math.max(20, Math.sqrt((x1 - x0) * (z1 - z0) / 300000)), nx = Math.ceil((x1 - x0) / cs) + 1, nz = Math.ceil((z1 - z0) / cs) + 1;
    const D = new Float32Array(nx * nz).fill(1e9), H = new Float32Array(nx * nz), I = new Int32Array(nx * nz);
    for (let i = 0; i < pa.n; i++) {
      const gx = Math.round((pa.X[i] - x0) / cs), gz = Math.round((pa.Z[i] - z0) / cs), k = gz * nx + gx;
      const d = Math.hypot(gx * cs + x0 - pa.X[i], gz * cs + z0 - pa.Z[i]); if (d < D[k]) { D[k] = d; H[k] = pa.Y[i]; I[k] = i; }
    }
    const dg = cs * Math.SQRT2, rel = (k, j, w) => { if (D[j] + w < D[k]) { D[k] = D[j] + w; H[k] = H[j]; I[k] = I[j]; } };
    for (let pass = 0; pass < 2; pass++) {
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const k = z * nx + x; if (x > 0) rel(k, k - 1, cs); if (z > 0) { rel(k, k - nx, cs); if (x > 0) rel(k, k - nx - 1, dg); if (x < nx - 1) rel(k, k - nx + 1, dg); } }
      for (let z = nz - 1; z >= 0; z--) for (let x = nx - 1; x >= 0; x--) { const k = z * nx + x; if (x < nx - 1) rel(k, k + 1, cs); if (z < nz - 1) { rel(k, k + nx, cs); if (x < nx - 1) rel(k, k + nx + 1, dg); if (x > 0) rel(k, k + nx - 1, dg); } }
    }
    // Höhe weichzeichnen, damit zwischen Serpentinen keine Stufen entstehen
    let B = H.slice(), tmp = new Float32Array(H.length);
    for (let it = 0; it < 4; it++) {
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { let s = 0, c = 0; for (let d = -2; d <= 2; d++) { const xx = x + d; if (xx >= 0 && xx < nx) { s += B[z * nx + xx]; c++; } } tmp[z * nx + x] = s / c; }
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { let s = 0, c = 0; for (let d = -2; d <= 2; d++) { const zz = z + d; if (zz >= 0 && zz < nz) { s += tmp[zz * nx + x]; c++; } } B[z * nx + x] = s / c; }
    }
    // Raster für exakte Abstände nahe der Straße
    const HC = 25, hash = new Map();
    for (let i = 0; i < pa.n; i++) { const key = Math.floor(pa.X[i] / HC) + ',' + Math.floor(pa.Z[i] / HC); let a = hash.get(key); if (!a) hash.set(key, a = []); a.push(i); }
    return { x0, z0, cs, nx, nz, D, H: B, I, hash, HC };
  }
  function bil(F, A, x, z) {
    let gx = (x - F.x0) / F.cs, gz = (z - F.z0) / F.cs; gx = Math.max(0, Math.min(F.nx - 1.001, gx)); gz = Math.max(0, Math.min(F.nz - 1.001, gz));
    const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, k = iz * F.nx + ix;
    return (A[k] * (1 - fx) + A[k + 1] * fx) * (1 - fz) + (A[k + F.nx] * (1 - fx) + A[k + F.nx + 1] * fx) * fz;
  }
  // nächster Straßenpunkt: Abstand + Höhe (exakt auf das Segment projiziert)
  function nearRoad(pa, F, x, z, out) {
    const cx = Math.floor(x / F.HC), cz = Math.floor(z / F.HC); let best = 1e9, bi = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = F.hash.get((cx + a) + ',' + (cz + b)); if (L) for (const i of L) { const d = (pa.X[i] - x) ** 2 + (pa.Z[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
    if (bi < 0) { out.d = 1e9; return out; }
    let bd = Math.sqrt(best), by = pa.Y[bi];
    for (const j of [bi - 1, bi]) {
      if (j < 0 || j + 1 >= pa.n) continue;
      const ax = pa.X[j], az = pa.Z[j], ex = pa.X[j + 1] - ax, ez = pa.Z[j + 1] - az, l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), d = Math.hypot(ax + ex * t - x, az + ez * t - z);
      if (d < bd) { bd = d; by = pa.Y[j] + (pa.Y[j + 1] - pa.Y[j]) * t; }
    }
    out.d = bd; out.y = by; out.i = bi; return out;
  }
  const NR = { d: 0, y: 0, i: 0 };
  const cellI = (F, x, z) => F.I[Math.max(0, Math.min(F.nz - 1, Math.round((z - F.z0) / F.cs))) * F.nx + Math.max(0, Math.min(F.nx - 1, Math.round((x - F.x0) / F.cs)))];
  function groundInfo(w, x, z) {
    const F = w.F, pa = w.pa, th = w.th; let d = bil(F, F.D, x, z), hr = bil(F, F.H, x, z), ii = cellI(F, x, z);
    if (d < 90) { nearRoad(pa, F, x, z, NR); if (NR.d < d + 15) { d = NR.d; ii = NR.i; hr = NR.y * (1 - sst(6, 80, d)) + hr * sst(6, 80, d); } }
    const R = pa.R[ii] || 0, bump = (vnoise(x / 23, z / 23) - .5) * 1.8 * sst(6, 30, d);
    let h = null;
    if (w.dem) {   // echtes Gelände, an der Straße auf die GPX-Höhe gezogen
      const dm = w.dem(pa.lat0 - z / 110540, pa.lon0 + x / (111320 * pa.k));
      if (dm != null) { const g = dm + pa.O[ii] * (1 - sst(300, 1200, d)) + (fbm(x / 70, z / 70, 3) - .5) * 5; h = d < 6 ? hr - .3 : hr - .3 + (g - hr + .3) * sst(6, 70, d) + bump; }
    }
    if (h == null) {   // erzeugtes Gelände: Hügel, im Gebirge hohe Grate; je steiler die Straße, desto näher die Berge
      const n = fbm(x / 520, z / 520, 5) - .45, region = .5 + fbm(x / 2600 + 9, z / 2600 - 3, 2);
      const amp = (10 + 45 * region * region) * (1 - .75 * th.flat) * sst(6, 170, d);
      const rg = 1 - Math.abs(2 * fbm(x / 1500 + 3, z / 1500 - 7, 5) - 1), mtn = th.alpine * (150 + 650 * region) * rg * rg * sst(40, 700 - 450 * R, d);
      h = d < 6 ? hr - .3 : hr - .3 + amp * n * 2 + mtn + bump;
    }
    const forest = sst(.48 + .1 * th.flat, .62 + .1 * th.flat, fbm(x / 340 + 40, z / 340 + 11, 4)) * (1 - sst(th.TL - 200, th.TL + 30, h));
    return { h, d, forest, R };
  }

  // Ortschaften: großflächiges Rauschen, 0 = freies Feld, 1 = Ortsmitte
  const settle = (x, z) => sst(.5, .62, fbm(x / 950 + 17.3, z / 950 - 31.1, 3));

  /* ---------- Texturen (aus Canvas, keine Downloads) ---------- */
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding;
    t.anisotropy = W && W.ren ? W.ren.capabilities.getMaxAnisotropy() : 4; if (rep) t.repeat.set(rep[0], rep[1]); return t;
  }
  function speckle(g, w, h, base, n, cols, sz) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const s = sz[0] + Math.random() * sz[1]; g.globalAlpha = .25 + Math.random() * .5; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
    g.globalAlpha = 1;
  }
  const texAsphalt = () => canvasTex(512, 1024, (g, w, h) => {
    speckle(g, w, h, '#4b4e53', 30000, ['#3b3d41', '#5a5d62', '#303235', '#676a6f', '#45474b'], [1, 2.4]);
    // Fahrspuren etwas dunkler und glatter
    for (const cx of [.27, .38, .62, .73]) { const gr = g.createLinearGradient(w * (cx - .06), 0, w * (cx + .06), 0); gr.addColorStop(0, 'rgba(20,21,24,0)'); gr.addColorStop(.5, 'rgba(20,21,24,.22)'); gr.addColorStop(1, 'rgba(20,21,24,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    // Flicken (dezent, unregelmäßig)
    for (let i = 0; i < 3; i++) {
      const x = 60 + Math.random() * (w - 200), y = Math.random() * (h - 200), pw = 40 + Math.random() * 80, ph = 50 + Math.random() * 120, dark = Math.random() < .6;
      g.fillStyle = dark ? 'rgba(30,31,34,.22)' : 'rgba(110,112,116,.16)'; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, rr = .85 + Math.random() * .3; g.lineTo(x + pw / 2 + Math.cos(a) * pw / 2 * rr, y + ph / 2 + Math.sin(a) * ph / 2 * rr); }
      g.closePath(); g.fill(); g.strokeStyle = 'rgba(15,15,17,.25)'; g.lineWidth = 1.5; g.stroke();
    }
    // Risse
    g.strokeStyle = 'rgba(18,18,20,.55)'; g.lineWidth = 1.3;
    for (let i = 0; i < 7; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (Math.random() - .5) * 26; y += 6 + Math.random() * 16; g.lineTo(x, y); } g.stroke(); }
    // Randlinien (leicht abgefahren) + Leitlinie 4 m Strich / 8 m Lücke
    const line = (x, y, lw, lh) => { g.fillStyle = '#ecebe5'; g.fillRect(x, y, lw, lh); g.fillStyle = 'rgba(70,72,76,.35)'; for (let k = 0; k < lh / 3; k++) if (Math.random() < .35) g.fillRect(x + Math.random() * lw, y + Math.random() * lh, 2, 2); };
    line(16, 0, 11, h); line(w - 27, 0, 11, h); line(w / 2 - 6, h * .1, 12, h / 3);
  });
  // Hauswand: weiß (Farbe kommt pro Haus), Fenster mit Läden, Sockel
  const texWall = () => canvasTex(256, 256, (g, w, h) => {
    speckle(g, w, h, '#f4f2ee', 3000, ['#e6e2da', '#fbfaf7', '#ddd8cf'], [1, 2]);
    g.fillStyle = '#b9b3a8'; g.fillRect(0, h * .9, w, h * .1);
    for (const ry of [.22, .55]) for (const rx of [.17, .5, .83]) {
      const x = rx * w - 17, y = ry * h, ww = 34, hh = 44;
      if (ry > .5 && rx === .5) { g.fillStyle = '#6b4a30'; g.fillRect(rx * w - 15, h * .55, 30, h * .35); continue; }
      g.fillStyle = '#ffffff'; g.fillRect(x - 4, y - 4, ww + 8, hh + 8);
      const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, '#5f7f9e'); gr.addColorStop(1, '#2c3a4a'); g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#ffffff'; g.fillRect(x + ww / 2 - 1.5, y, 3, hh); g.fillRect(x, y + hh * .45, ww, 3);
      g.fillStyle = '#4e6b45'; g.fillRect(x - 15, y - 3, 10, hh + 6); g.fillRect(x + ww + 5, y - 3, 10, hh + 6);
    }
  });
  const texRoof = () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y, w, 2); for (let x = (y / 8 % 2) * 6; x < w; x += 12) { g.fillStyle = `rgba(0,0,0,${.05 + Math.random() * .12})`; g.fillRect(x, y + 2, 11, 6); } }
  });
  const texGravel = () => canvasTex(256, 256, (g, w, h) => speckle(g, w, h, '#8b7b62', 7000, ['#a08f74', '#6d604c', '#b7a88e', '#7a6b55'], [1.2, 3]));
  const texGrass = () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgba(${v * .82 | 0},${v},${v * .7 | 0},${.18 + Math.random() * .3})`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y - 2 - Math.random() * 5); g.stroke(); }
  });
  function texBanner(txt, col) {
    return canvasTex(512, 96, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 58px system-ui,-apple-system,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); });
  }
  const texCloud = (seed) => canvasTex(512, 256, (g, w, h) => {
    const puffs = []; for (let i = 0; i < 26; i++) { const t = i / 25, x = 70 + t * (w - 140) + (Math.random() - .5) * 40, top = Math.sin(t * Math.PI); puffs.push([x, 175 - top * (50 + Math.random() * 45), 26 + top * 34 + Math.random() * 18]); }
    for (const [x, y, r] of puffs) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-atop';   // Unterseite grauer, Oberseite warm
    const sh = g.createLinearGradient(0, 60, 0, 215); sh.addColorStop(0, 'rgba(255,246,230,.25)'); sh.addColorStop(.55, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(120,135,160,.55)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  });
  /* ---------- Geometrie-Helfer ---------- */
  function merge(parts) { // parts: [{geo, color, m(Matrix4)}] → eine Geometrie mit Vertexfarben
    let n = 0; const gs = parts.map(p => { const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()); if (p.m) g.applyMatrix4(p.m); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    gs.forEach((g, i) => {
      const c = new T.Color(parts[i].color), P = g.attributes.position, gr = parts[i].grad; if (parts[i].lin) c.convertSRGBToLinear(); pos.set(P.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      let y0 = 1e9, y1 = -1e9; if (gr) for (let k = 0; k < P.count; k++) { y0 = Math.min(y0, P.getY(k)); y1 = Math.max(y1, P.getY(k)); }
      for (let k = 0; k < P.count; k++) { const f = gr ? gr[0] + (gr[1] - gr[0]) * (P.getY(k) - y0) / ((y1 - y0) || 1) : 1; col[(o + k) * 3] = c.r * f; col[(o + k) * 3 + 1] = c.g * f; col[(o + k) * 3 + 2] = c.b * f; }
      o += P.count; g.dispose();
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
  }
  const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(sx, sy, sz));
  function jitter(geo, amt, seed) { // Klumpen mit weichen Normalen (kein Facetten-Look)
    const p = geo.attributes.position, n = geo.attributes.normal, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)); const len = v.length(); v.normalize();
      const r = 1 + (fbm(v.x * 2.3 + seed, v.y * 2.3 + v.z * 1.7, 3) - .5) * amt * 2;
      n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, v.x * len * r, v.y * len * r, v.z * len * r);
    }
    return geo;
  }
  function treeGeos() {
    const fir = merge([
      { geo: new T.CylinderGeometry(.18, .28, 2.2, 8), color: '#7a5a40', lin: 1, m: M4(0, 1.1, 0), grad: [.6, 1] },
      { geo: new T.ConeGeometry(2.6, 4.2, 16, 1, true), color: '#3f7f45', lin: 1, m: M4(0, 3.6, 0), grad: [.45, 1] },
      { geo: new T.ConeGeometry(2.0, 3.6, 16, 1, true), color: '#4a9150', lin: 1, m: M4(0, 5.6, 0, 1, 1, 1, .4), grad: [.5, 1.05] },
      { geo: new T.ConeGeometry(1.3, 3.0, 16), color: '#57a35b', lin: 1, m: M4(0, 7.5, 0, 1, 1, 1, .9), grad: [.55, 1.15] }]);
    const leaf = merge([
      { geo: new T.CylinderGeometry(.2, .32, 3.2, 8), color: '#80634a', lin: 1, m: M4(0, 1.6, 0), grad: [.6, 1] },
      { geo: jitter(new T.IcosahedronGeometry(2.6, 3), .35, 3), color: '#6aa83f', lin: 1, m: M4(0, 4.6, 0, 1, .85, 1), grad: [.5, 1.1] },
      { geo: jitter(new T.IcosahedronGeometry(1.9, 2), .35, 7), color: '#7dbb4b', lin: 1, m: M4(1.2, 5.6, .5), grad: [.6, 1.15] },
      { geo: jitter(new T.IcosahedronGeometry(1.7, 2), .35, 11), color: '#5f9c3a', lin: 1, m: M4(-1.1, 5.2, -.6), grad: [.55, 1.1] }]);
    const bush = merge([{ geo: jitter(new T.IcosahedronGeometry(1, 2), .4, 5), color: '#6fa844', lin: 1, m: M4(0, .5, 0, 1.2, .8, 1.2), grad: [.55, 1.1] }]);
    const rock = merge([{ geo: jitter(new T.DodecahedronGeometry(1, 0), .45, 2), color: '#a5a59e', lin: 1, m: M4(0, .3, 0, 1.3, .7, 1) }]);
    // Ferne: wenige Dreiecke, kein Schattenwurf – hält die Bildrate auf dem iPad hoch
    const firL = merge([{ geo: new T.ConeGeometry(2.4, 7.4, 6, 1, true), color: '#4a9150', lin: 1, m: M4(0, 5.3, 0), grad: [.45, 1.1] }]);
    const leafL = merge([{ geo: new T.CylinderGeometry(.22, .32, 3, 4, 1, true), color: '#80634a', lin: 1, m: M4(0, 1.5, 0) }, { geo: jitter(new T.IcosahedronGeometry(2.9, 1), .3, 3), color: '#6aa83f', lin: 1, m: M4(0, 4.9, 0, 1.1, .9, 1.1), grad: [.5, 1.1] }]);
    return { fir, leaf, bush, rock, firL, leafL };
  }


  /* ---------- Läufer (Laufband-Modus) ---------- */
  function makeWalker(shirtCol) {
    const g = new T.Group(), mats = {};
    const mat = (c, rough = .75) => mats[c] || (mats[c] = new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: rough }));
    const part = (geo, c, parent, x, y, z) => { const m = new T.Mesh(geo, mat(c)); m.castShadow = true; m.position.set(x, y, z); parent.add(m); return m; };
    const shirt = shirtCol || '#ff6b2c', pants = '#1b1e24', skin = '#e3b89a', shoe = '#f4f4f2';
    const body = new T.Group(); body.rotation.x = .05; g.add(body);
    part(new T.CylinderGeometry(.15, .13, .56, 10), shirt, body, 0, 1.2, 0);
    part(new T.CylinderGeometry(.14, .14, .16, 10), pants, body, 0, .93, 0);
    const head = part(new T.SphereGeometry(.105, 14, 10), skin, body, 0, 1.6, .01);
    const cap = part(new T.SphereGeometry(.118, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#10283a', body, 0, 1.615, 0); cap.rotation.x = .2;
    const legs = [], arms = [];
    for (const [sd, ph] of [[-1, 0], [1, Math.PI]]) {
      const hip = new T.Group(); hip.position.set(sd * .09, .92, 0); body.add(hip);
      part(new T.CylinderGeometry(.065, .055, .44, 8), pants, hip, 0, -.22, 0);
      const knee = new T.Group(); knee.position.y = -.44; hip.add(knee);
      part(new T.CylinderGeometry(.052, .042, .44, 8), skin, knee, 0, -.22, 0);
      part(new T.BoxGeometry(.09, .07, .25), shoe, knee, 0, -.46, .05);
      legs.push({ hip, knee, ph });
      const sh = new T.Group(); sh.position.set(sd * .2, 1.42, 0); body.add(sh);
      part(new T.CylinderGeometry(.045, .04, .29, 8), shirt, sh, 0, -.145, 0);
      const el = new T.Group(); el.position.y = -.29; sh.add(el);
      part(new T.CylinderGeometry(.037, .032, .27, 8), skin, el, 0, -.135, 0);
      part(new T.SphereGeometry(.04, 8, 6), skin, el, 0, -.28, 0);
      arms.push({ sh, el, ph });
    }
    function pose(a) {
      for (const L of legs) { const s = Math.sin(a + L.ph); L.hip.rotation.x = -.55 * s; L.knee.rotation.x = Math.max(0, Math.cos(a + L.ph)) * .9; }
      for (const A of arms) { const s = Math.sin(a + A.ph); A.sh.rotation.x = .45 * s; A.el.rotation.x = -(.45 + .25 * Math.max(0, -s)); }
      body.position.y = Math.abs(Math.sin(a)) * .02;
    }
    pose(0);
    return { g, wheels: [], pose, head, helm: cap };
  }

  /* ---------- Fahrer ---------- */
  function makeRider(ghost) {
    if (!ghost && isW()) return makeWalker();
    const g = new T.Group(), mats = {};
    const mat = (c, rough = .7) => mats[c] || (mats[c] = ghost ? new T.MeshLambertMaterial({ color: '#dfe6ff', transparent: true, opacity: .38, depthWrite: false }) : new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: rough, metalness: c === '#c9ccd1' ? .5 : 0 }));
    const up = new T.Vector3(0, 1, 0), tmp = new T.Vector3();
    const tube = (r, c) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 8), mat(c)); m.castShadow = !ghost; g.add(m); return m; };
    const place = (m, a, b) => { tmp.subVectors(b, a); const l = tmp.length(); m.position.copy(a).addScaledVector(tmp, .5); m.quaternion.setFromUnitVectors(up, tmp.normalize()); m.scale.set(1, l, 1); };
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const BB = V(0, .30, -.06), RA = V(0, .34, -.48), FA = V(0, .34, .52), SC = V(0, .86, -.24), HT = V(0, .92, .40), HB = V(0, .74, .44);
    const frame = '#1d2129', acc = '#ff6b2c';
    [[BB, SC, .022, acc], [SC, HT, .02, acc], [BB, HB, .026, acc], [BB, RA, .014, frame], [SC, RA, .012, frame], [HB, FA, .016, frame], [HB, HT, .024, acc]].forEach(([a, b, r, c]) => place(tube(r, c), a, b));
    place(tube(.014, frame), V(0, .92, .40), V(0, .97, .46));
    place(tube(.013, '#c9ccd1'), V(-.21, .97, .48), V(.21, .97, .48));
    const sad = new T.Mesh(new T.BoxGeometry(.12, .04, .26), mat('#111318')); sad.position.set(0, .9, -.26); g.add(sad);
    const wheels = [RA, FA].map(c => {
      const w = new T.Group(); w.position.copy(c);
      const tyre = new T.Mesh(new T.TorusGeometry(.33, .022, 8, 32), mat('#15161a', .9)); tyre.rotation.y = Math.PI / 2; tyre.castShadow = !ghost; w.add(tyre);
      const rim = new T.Mesh(new T.TorusGeometry(.305, .012, 6, 32), mat('#c9ccd1', .3)); rim.rotation.y = Math.PI / 2; w.add(rim);
      for (let k = 0; k < 4; k++) { const s = new T.Mesh(new T.CylinderGeometry(.003, .003, .6, 3), mat('#c9ccd1')); s.rotation.x = k * Math.PI / 4; w.add(s); }
      g.add(w); return w;
    });
    const crank = new T.Group(); crank.position.copy(BB); g.add(crank);
    const ring = new T.Mesh(new T.CylinderGeometry(.1, .1, .012, 20), mat('#c9ccd1', .3)); ring.rotation.z = Math.PI / 2; ring.position.x = .05; crank.add(ring);
    // Körper
    const jersey = '#ff6b2c', dark = '#1b1e24', skin = '#e3b89a';
    const hip = V(0, .98, -.24), sh = V(0, 1.38, .14);
    place(tube(.13, dark), V(0, .96, -.27), V(0, 1.06, -.18));
    const torso = new T.Mesh(new T.CylinderGeometry(.15, .13, 1, 10), mat(jersey)); torso.castShadow = !ghost; g.add(torso); place(torso, V(0, 1.03, -.21), sh);
    const head = new T.Mesh(new T.SphereGeometry(.1, 14, 10), mat(skin)); head.position.set(0, 1.55, .25); g.add(head);
    const helm = new T.Mesh(new T.SphereGeometry(.118, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f4f4f2', .4)); helm.position.set(0, 1.565, .235); helm.rotation.x = .35; helm.castShadow = !ghost; g.add(helm);
    const limbs = [];
    for (const sd of [-1, 1]) {
      const thigh = tube(.065, dark), shin = tube(.045, skin), shoe = new T.Mesh(new T.BoxGeometry(.08, .06, .22), mat('#f4f4f2')); g.add(shoe);
      const ua = tube(.045, jersey), fa = tube(.035, skin);
      limbs.push({ sd, thigh, shin, shoe, ua, fa });
    }
    const crankV = V(0, 0, 0), dir = V(0, 0, 0), side = V(0, 0, 0), fwd = V(0, 0, 1), knee = V(0, 0, 0);
    function ik(a, b, l1, l2, bend, out) { // Zwei-Gelenk-IK in Ebene mit "bend"
      dir.subVectors(b, a); let c = dir.length(); c = Math.min(c, l1 + l2 - 1e-3); dir.normalize();
      const al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + c * c - l2 * l2) / (2 * l1 * c))));
      side.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize();
      return out.copy(a).addScaledVector(dir, Math.cos(al) * l1).addScaledVector(side, Math.sin(al) * l1);
    }
    const bendKnee = V(0, .3, 1), bendElbow = V(0, -1, -.2);
    function pose(crankA) {
      crank.rotation.x = -crankA;
      for (const L of limbs) {
        const a = crankA + (L.sd > 0 ? 0 : Math.PI), h = V(L.sd * .09, hip.y, hip.z);
        crankV.set(L.sd * .13, BB.y - Math.sin(a) * .17, BB.z + Math.cos(a) * .17);
        const pd = crankV.clone(); ik(h, pd, .44, .44, bendKnee, knee);
        place(L.thigh, h, knee); place(L.shin, knee, pd);
        L.shoe.position.set(pd.x, pd.y + .03, pd.z + .03);
        const s = V(L.sd * .19, sh.y - .02, sh.z), hd = V(L.sd * .2, .99, .47), el = V(0, 0, 0); ik(s, hd, .3, .29, bendElbow, el);
        place(L.ua, s, el); place(L.fa, el, hd);
      }
    }
    pose(0);
    return { g, wheels, pose, head, helm };
  }

  /* ---------- Welt aufbauen ---------- */
  function addRibbon(w, width, off, tex, rep, mat) {
    const pa = w.pa, n = pa.n, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), o = {};
    for (let i = 0; i < n; i++) {
      at(pa, i * pa.step, o); const rx = -o.tz, rz = o.tx, h = width / 2;
      pos.set([o.x - rx * h, o.y + off, o.z - rz * h, o.x + rx * h, o.y + off, o.z + rz * h], i * 6);
      uv.set([0, i * pa.step / rep, 1, i * pa.step / rep], i * 4);
    }
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat || new T.MeshStandardMaterial({ map: tex, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true; w.scene.add(m); return m;
  }
  // Querschnitt [[seitlich, Höhe], …] entlang Strecke von Index i0 bis i1 extrudieren
  function addProfile(w, prof, mat, i0, i1) {
    const pa = w.pa, n = i1 - i0 + 1, k = prof.length, pos = new Float32Array(n * k * 3), o = {}, idx = [];
    for (let i = 0; i < n; i++) { at(pa, (i0 + i) * pa.step, o); const rx = -o.tz, rz = o.tx; prof.forEach(([l, y], j) => pos.set([o.x + rx * l, o.y + y, o.z + rz * l], (i * k + j) * 3)); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; w.scene.add(m); return m;
  }
  function prism() { // Satteldach: Grundfläche 1×1 (mit Überstand), First entlang x
    const x = .56, z = .58, y = .55, v = [], add = (...p) => v.push(...p);
    add(-x, 0, -z, x, 0, -z, x, y, 0, -x, 0, -z, x, y, 0, -x, y, 0);   // Dachfläche hinten
    add(-x, 0, z, -x, y, 0, x, y, 0, -x, 0, z, x, y, 0, x, 0, z);      // Dachfläche vorne
    add(-x * .93, 0, -z * .93, -x * .93, y * .93, 0, -x * .93, 0, z * .93, x * .93, 0, -z * .93, x * .93, 0, z * .93, x * .93, y * .93, 0); // Giebel
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    const uv = []; for (let i = 0; i < v.length / 3; i++) uv.push(v[i * 3] + .5, v[i * 3 + 1] * 1.6 + Math.abs(v[i * 3 + 2])); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); return g;
  }
  function lifeGeos() {
    const C = (r, h, s = 6) => new T.CylinderGeometry(r, r, h, s), B = (a, b, c) => new T.BoxGeometry(a, b, c);
    const wall = B(1, 1, 1); wall.translate(0, .5, 0);
    const post = merge([{ geo: B(.12, 1.05, .12), color: '#f4f4f0', m: M4(0, .52, 0) }, { geo: B(.125, .2, .125), color: '#17181b', lin: 1, m: M4(0, .86, 0) }, { geo: B(.07, .11, .02), color: '#ff7b1c', lin: 1, m: M4(0, .86, -.07) }]);
    const fence = merge([{ geo: B(.12, 1.1, .12), color: '#6e5238', lin: 1, m: M4(0, .45, 0), grad: [.7, 1] }, { geo: B(.06, .1, 3.0), color: '#8a6a48', lin: 1, m: M4(0, .5, 1.5) }, { geo: B(.06, .1, 3.0), color: '#8a6a48', lin: 1, m: M4(0, .85, 1.5) }]);
    // Zuschauer: Shirt-Teile (Farbe pro Person) und Rest (Beine, Kopf)
    const shirt = merge([{ geo: new T.CylinderGeometry(.2, .16, .62, 7), color: '#ffffff', m: M4(0, 1.12, 0, 1, 1, .7) }, { geo: C(.05, .6, 5), color: '#ffffff', m: new T.Matrix4().makeRotationZ(.45).setPosition(-.3, 1.55, 0) }, { geo: C(.05, .6, 5), color: '#ffffff', m: new T.Matrix4().makeRotationZ(-.45).setPosition(.3, 1.55, 0) }]);
    const rest = merge([{ geo: new T.CylinderGeometry(.085, .07, .82, 6), color: '#2b3448', lin: 1, m: M4(-.1, .41, 0) }, { geo: new T.CylinderGeometry(.085, .07, .82, 6), color: '#2b3448', lin: 1, m: M4(.1, .41, 0) }, { geo: B(.12, .07, .24), color: '#1b1c20', lin: 1, m: M4(-.1, .035, .04) }, { geo: B(.12, .07, .24), color: '#1b1c20', lin: 1, m: M4(.1, .035, .04) }, { geo: C(.06, .1), color: '#e0b394', lin: 1, m: M4(0, 1.47, 0) }, { geo: new T.SphereGeometry(.125, 8, 6), color: '#e0b394', lin: 1, m: M4(0, 1.6, 0) }, { geo: new T.SphereGeometry(.132, 8, 4, 0, 6.29, 0, 1.3), color: '#4a3526', lin: 1, m: M4(0, 1.63, -.015) }]);
    return { wall, roof: prism(), post, fence, shirt, rest };
  }
  function addArch(w, d, txt, col) {
    const o = at(w.pa, Math.max(1, Math.min(w.pa.len - 1, d)), {}), grp = new T.Group(), pm = new T.MeshStandardMaterial({ color: '#2b313c', roughness: .6 });
    for (const s of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.18, .18, 5.6, 10), pm); p.position.set(s * 4.4, 2.8, 0); p.castShadow = true; grp.add(p); }
    const b = new T.Mesh(new T.BoxGeometry(9.4, 1.3, .25), [pm, pm, pm, pm, new T.MeshBasicMaterial({ map: texBanner(txt, col) }), new T.MeshBasicMaterial({ map: texBanner(txt, col) })]);
    b.position.y = 5.2; b.castShadow = true; grp.add(b);
    grp.position.set(o.x, o.y, o.z); grp.rotation.y = Math.atan2(o.tx, o.tz); w.scene.add(grp);
  }
  function addKmPosts(w) {
    const geo = new T.BoxGeometry(.25, 1.1, .12), m = new T.MeshStandardMaterial({ color: '#f2f2ee', roughness: .5 }), o = {};
    for (let km = 1; km * 1000 < w.pa.len - 200; km++) {
      at(w.pa, km * 1000, o); const rx = -o.tz, rz = o.tx, p = new T.Mesh(geo, m);
      p.position.set(o.x + rx * 5.2, o.y + .55, o.z + rz * 5.2); p.rotation.y = Math.atan2(o.tx, o.tz); p.castShadow = true; w.scene.add(p);
      const lb = new T.Mesh(new T.PlaneGeometry(.6, .3), new T.MeshBasicMaterial({ map: canvasTex(128, 64, (g, cw, ch) => { g.fillStyle = '#1d2129'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#fff'; g.font = '800 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(km + ' km', cw / 2, ch / 2 + 2); }) }));
      lb.position.set(0, .45, -.07); lb.rotation.y = Math.PI; p.add(lb);
    }
  }
  const HOR = '#dcecf6';
  function sky(w) {
    const SUN = new T.Vector3(-.45, .36, -.8).normalize(); w.sunDir = SUN;
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: SUN }, top: { value: new T.Color('#2f86dd') }, mid: { value: new T.Color('#8ac4f0') }, hor: { value: new T.Color(HOR) }, warm: { value: new T.Color('#ffe2b8') } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 sun,top,mid,hor,warm;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.18,h));c=mix(c,top,smoothstep(.15,.85,h));float s=max(dot(vP,sun),0.);c=mix(c,warm,pow(s,6.)*.35*(1.-h));c+=vec3(1.,.93,.78)*(pow(s,900.)*3.+pow(s,90.)*.18+pow(s,10.)*.05);if(vP.y<0.)c=hor;gl_FragColor=vec4(c,1.);}'
    });
    w.sky = new T.Mesh(new T.SphereGeometry(4500, 32, 16), mat); w.sky.renderOrder = -2; w.scene.add(w.sky);
    // zwei Bergketten: hinten hoch mit Schnee, vorne niedriger und dunkler (Luftperspektive)
    const hor = new T.Color(HOR);
    const ridge = (r, seed, base, var1, var2, col, snow) => {
      const N = 260, pos = [], idx = [], cols = [], c = new T.Color(col), cs = new T.Color('#f2f5fa'), foot = c.clone().lerp(hor, .7);
      for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r;
        const h = base + var1 * Math.pow(fbm(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + 2, 5), 2.2) + var2 * fbm(a * 11 + seed, 1.3, 3);
        const top = snow && h > base + var1 * .38 ? cs : c;
        pos.push(ca, -200, sa, ca, h * .72, sa, ca, h, sa);
        cols.push(foot.r, foot.g, foot.b, c.r, c.g, c.b, top.r, top.g, top.b);
        if (i < N) { const k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
      }
      const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mg.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); mg.setIndex(idx);
      const m = new T.Mesh(mg, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })); m.renderOrder = -1; return m;
    };
    w.mount = new T.Group();
    // Höhe der Bergketten nach Landschaftstyp: Flachland kaum, Alpen hoch mit Schnee
    const th = w.th, L = (a, b, c) => a * (1 - th.flat - th.alpine) + b * th.flat + c * th.alpine;
    w.mount.add(ridge(3900, 7, L(160, 30, 520), L(520, 70, 1500), L(160, 30, 380), '#9fb3c9', th.flat < .6), ridge(3400, 23, L(60, 10, 220), L(240, 40, 700), L(90, 20, 220), th.south > .5 ? '#93a07f' : '#7f9a8f', false));
    w.scene.add(w.mount);
    // Wolken: drei Formen, unterschiedlich groß, ziehen langsam
    const ct = [texCloud(), texCloud(), texCloud()]; w.clouds = new T.Group();
    for (let i = 0; i < 30; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: ct[i % 3], fog: false, transparent: true, opacity: .8 + Math.random() * .2, depthWrite: false })); const a = Math.random() * 6.28, r = 700 + Math.random() * 2700; s.position.set(Math.cos(a) * r, 480 + Math.random() * 520, Math.sin(a) * r); const sc = 420 + Math.random() * 700; s.scale.set(sc, sc / 2, 1); w.clouds.add(s); }
    w.scene.add(w.clouds);
  }
  function buildWorld(r, host, dem) {
    const w = W = { r, dem, pa: buildPath(r, dem), q: isTouch() ? 'mittel' : 'hoch', d: 0, v: 0, camP: null, lastT: performance.now(), frames: [], pr: 1 };
    w.th = routeTheme(r, w.pa); w.F = buildField(w.pa);
    const ren = w.ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    w.pr = w.prMax = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((w.q === 'hoch' ? 5.5e6 : 3.2e6) / Math.max(1, innerWidth * innerHeight)))); ren.setPixelRatio(w.pr);
    ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12;
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(ren.domElement);
    // iPadOS kann den Grafikkontext im Hintergrund verwerfen → Welt neu aufbauen
    ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (W !== w || !w.on) return; w.on = false; setTimeout(() => { if (W === w && PX() && PX().route) { dispose(); show(PX().route); } }, 400); });
    const sc = w.scene = new T.Scene(); sc.fog = new T.Fog(HOR, 420 + 300 * w.th.alpine, 3600 + 1600 * w.th.alpine);   // klare Bergluft: weiter sehen
    w.cam = new T.PerspectiveCamera(60, 1, .2, 6000);
    sky(w);
    sc.add(new T.HemisphereLight('#e4f1ff', '#7d8f55', .72));
    const sun = w.sun = new T.DirectionalLight('#fff0d4', 1.65); sun.castShadow = true;
    const sm = 2048; sun.shadow.mapSize.set(sm, sm);
    Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 500 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
    sc.add(sun, sun.target);
    // Straße + Bankett
    addRibbon(w, 8.6, .02, null, 6, new T.MeshStandardMaterial({ map: texGravel(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })).material.map.repeat.set(2, 1);
    addRibbon(w, 6, .07, texAsphalt(), 12);
    addArch(w, Math.min(18, w.pa.len / 2), 'START', '#ff6b2c'); addArch(w, w.pa.len - 4, 'ZIEL', '#22a05a');
    (typeof findClimbs === 'function' ? findClimbs(r) : []).forEach(c => { addArch(w, c.d0, '⛰ ' + c.cat.n, '#c0392b'); addArch(w, c.d1, 'GIPFEL', '#2b6cb0'); });
    addKmPosts(w);
    // Bordsteine: nur wo die Strecke durch Ortschaften führt
    { const pa = w.pa, o = {}, cm = new T.MeshStandardMaterial({ color: '#928f88', roughness: .95, side: T.DoubleSide }); let i0 = -1;
      w.inTown = new Uint8Array(pa.n);
      for (let i = 0; i <= pa.n; i++) {
        const on = i < pa.n && (at(pa, i * pa.step, o), settle(o.x, o.z) * (1 - .65 * w.th.alpine) > .5); if (i < pa.n) w.inTown[i] = on ? 1 : 0;
        if (on && i0 < 0) i0 = i; else if (!on && i0 >= 0) { if (i - 1 - i0 > 4) { addProfile(w, [[3.0, .03], [3.03, .15], [4.6, .15], [4.62, -.3]], cm, i0, i - 1); addProfile(w, [[-4.62, -.3], [-4.6, .15], [-3.03, .15], [-3.0, .03]], cm, i0, i - 1); } i0 = -1; }
      } }
    const LG = lifeGeos(), lm = new T.MeshLambertMaterial({ vertexColors: true }), touch = w.q !== 'hoch';
    const mkInst = (geo, mat, n, shadow) => { const im = new T.InstancedMesh(geo, mat, n); im.castShadow = shadow; im.receiveShadow = true; im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.count = 0; im.frustumCulled = false; sc.add(im); return im; };
    w.life = {
      wall: mkInst(LG.wall, new T.MeshLambertMaterial({ map: texWall() }), touch ? 500 : 900, true),
      roof: mkInst(LG.roof, new T.MeshLambertMaterial({ map: texRoof(), side: T.DoubleSide }), touch ? 500 : 900, true),
      post: mkInst(LG.post, lm, 700, false),
      fence: mkInst(LG.fence, lm, touch ? 1400 : 2400, !touch),
      shirt: mkInst(LG.shirt, lm, 900, !touch),
      rest: mkInst(LG.rest, lm, 900, !touch)
    };
    // Zuschauer: letzte 40 % jedes Anstiegs + rund um Start/Ziel
    { const zones = [[0, 45], [w.pa.len - 60, w.pa.len]]; (typeof findClimbs === 'function' ? findClimbs(r) : []).forEach(c => zones.push([c.d1 - (c.d1 - c.d0) * .4, c.d1 + 25]));
      const cols = ['#e63946', '#f1c40f', '#2a9d8f', '#ffffff', '#1d4ed8', '#ff7b1c', '#9b5de5', '#111827', '#22c55e', '#f472b6'];
      w.fans = []; let k = 0;
      for (const [a, b] of zones) for (let d = Math.max(2, a); d < Math.min(w.pa.len - 2, b) && w.fans.length < 900; d += 1.6) for (const sd of [-1, 1]) {
        k++; if (hash(k, 7) > .55 || w.fans.length >= 900) continue;
        w.fans.push({ d, lat: sd * (4.4 + hash(k, 9) * 1.6), rot: sd > 0 ? -Math.PI / 2 : Math.PI / 2, ph: hash(k, 3) * 6.28, sc: .9 + hash(k, 5) * .2, col: new T.Color(cols[(hash(k, 11) * cols.length) | 0]).convertSRGBToLinear() });
      }
      w.fans.sort((x, y) => x.d - y.d); w.fanKey = -1e9; }
    // Gelände (wandert mit)
    const TS = 2400, seg = w.q === 'hoch' ? 300 : 220;
    const tg = new T.PlaneGeometry(TS, TS, seg, seg); tg.rotateX(-Math.PI / 2);
    tg.setAttribute('color', new T.BufferAttribute(new Float32Array(tg.attributes.position.count * 3), 3));
    w.base = tg.attributes.position.array.slice();
    w.terrain = new T.Mesh(tg, new T.MeshLambertMaterial({ map: texGrass(), vertexColors: true }));
    w.terrain.receiveShadow = true; sc.add(w.terrain); w.TS = TS;
    const fg = new T.PlaneGeometry(8000, 8000, 110, 110); fg.rotateX(-Math.PI / 2);
    fg.setAttribute('color', new T.BufferAttribute(new Float32Array(fg.attributes.position.count * 3), 3));
    w.farBase = fg.attributes.position.array.slice();
    w.far = new T.Mesh(fg, new T.MeshLambertMaterial({ map: w.terrain.material.map, vertexColors: true })); sc.add(w.far);
    // Bäume
    const tgeo = treeGeos(), tm = new T.MeshLambertMaterial({ vertexColors: true }), cap = w.q === 'hoch' ? 9000 : 5000;
    w.inst = {};
    for (const [k, n] of [['fir', 1600], ['leaf', 1400], ['firL', cap], ['leafL', cap * .7 | 0], ['bush', 2500], ['rock', 700]]) {
      const im = new T.InstancedMesh(tgeo[k], tm, n); im.castShadow = k === 'fir' || k === 'leaf'; im.receiveShadow = true; im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.count = 0; im.frustumCulled = false; sc.add(im); w.inst[k] = im;
    }
    // Fahrer + Geist
    w.me = makeRider(false); sc.add(w.me.g);
    w.gh = makeRider(true); w.gh.g.visible = false; sc.add(w.gh.g);
    w.crank = 0; w.ghCrank = 0;
    regen(w, at(w.pa, 0, {}));
    return w;
  }
  function* fillTerrain(w, mesh, base, cx, cz, drop, hole) {
    const g = mesh.geometry, P0 = g.attributes.position, A = P0.array, C = g.attributes.color.array, U = g.attributes.uv.array, B = base;
    const info = new Float32Array(P0.count * 3), th = w.th;
    for (let i = 0; i < P0.count; i++) {
      if ((i & 255) === 255) yield;
      const x = B[i * 3] + cx, z = B[i * 3 + 2] + cz, gi = groundInfo(w, x, z);
      A[i * 3] = B[i * 3]; A[i * 3 + 1] = gi.h - (hole && Math.abs(x - hole.x) < hole.r && Math.abs(z - hole.z) < hole.r ? 40 : drop); A[i * 3 + 2] = B[i * 3 + 2]; U[i * 2] = x / 18; U[i * 2 + 1] = z / 18; info[i * 3] = gi.d; info[i * 3 + 1] = gi.forest; info[i * 3 + 2] = gi.h;
    }
    yield; g.computeVertexNormals(); yield;
    const N = g.attributes.normal.array;
    for (let i = 0; i < P0.count; i++) {
      if ((i & 511) === 511) yield;
      const x = B[i * 3] + cx, z = B[i * 3 + 2] + cz, d = info[i * 3], f = info[i * 3 + 1], hh = info[i * 3 + 2], ny = N[i * 3 + 1];
      const m = fbm(x / 90, z / 90, 3), dry = Math.min(1, sst(.55, .75, fbm(x / 400 + 3, z / 400 - 8, 3)) + th.south * .45);
      let r = .20 + m * .10 + dry * .17, gg = .43 + m * .12 + dry * .05 - th.south * .05, b = .085 + m * .035;
      if (th.flat > .3 && d > 12 && f < .2) {   // Flachland: Feldermosaik
        const hs = hash(Math.floor((x * .8 + z * .6) / 140), Math.floor((z * .8 - x * .6) / 90));
        if (hs < .6 * th.flat) { const c = FIELDC[(hs * 97 | 0) % FIELDC.length]; r = c[0] + m * .05; gg = c[1] + m * .05; b = c[2]; }
      }
      r *= 1 - f * .35; gg *= 1 - f * .25; b *= 1 - f * .3;
      const al = sst(th.TL - 100, th.TL + 250, hh) * .6; r += (.30 - r) * al; gg += (.36 - gg) * al; b += (.17 - b) * al;   // Almwiese
      const rock = Math.max(sst(.86, .74, ny), sst(th.TL + 250, th.TL + 750, hh) * sst(.97, .82, ny)); r += (.34 - r) * rock; gg += (.33 - gg) * rock; b += (.29 - b) * rock;
      const sh = sst(7.5, 5, d); r += (.33 - r) * sh; gg += (.30 - gg) * sh; b += (.19 - b) * sh;
      const snow = sst(th.SN - 120, th.SN + 120, hh + (m - .5) * 260) * sst(.5, .72, ny); r += (.86 - r) * snow; gg += (.88 - gg) * snow; b += (.93 - b) * snow;
      C[i * 3] = r; C[i * 3 + 1] = gg; C[i * 3 + 2] = b;
    }
    return () => { for (const k of ['position', 'uv', 'normal', 'color']) g.attributes[k].needsUpdate = true; g.computeBoundingSphere(); mesh.position.set(cx, 0, cz); };
  }
  // Rechnet schrittweise; erst wenn alles fertig ist, wird die neue Umgebung auf einmal sichtbar
  function regen(w, o) { w.job = null; const j = regenJob(w, o); while (!j.next().done); }
  function pump(w, ms) { if (!w.job) return; const t = performance.now(); while (performance.now() - t < ms) if (w.job.next().done) { w.job = null; return; } }
  const FIELDC = [[.56, .47, .13], [.30, .50, .10], [.34, .25, .14], [.64, .58, .09], [.40, .52, .16]];   // Weizen, Wiese, Acker, Raps, Klee
  function* regenJob(w, o) {
    const cx = Math.round(o.x / 50) * 50, cz = Math.round(o.z / 50) * 50;
    const c1 = yield* fillTerrain(w, w.terrain, w.base, cx, cz, 0);
    const c2 = yield* fillTerrain(w, w.far, w.farBase, Math.round(cx / 200) * 200, Math.round(cz / 200) * 200, 2.5, { x: cx, z: cz, r: w.TS / 2 - 100 });
    // Bäume streuen
    const cell = w.q === 'hoch' ? 11 : 15, half = w.TS / 2 - 20, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), col = new T.Color();
    const cnt = { fir: 0, leaf: 0, firL: 0, leafL: 0, bush: 0, rock: 0 };
    const put = (k, x, y, z, sc, ry, tint, nw = 1) => { const im = w.inst[k]; if (cnt[k] >= im.instanceMatrix.count) return; e.set(0, ry, 0); q.setFromEuler(e); v.set(x, y, z); s.set(sc * nw, sc * (.85 + tint * .3) * (nw < 1 ? 1.45 : 1), sc * nw); m4.compose(v, q, s); im.setMatrixAt(cnt[k], m4); col.setRGB(.82 + tint * .3, .85 + tint * .25, .8 + tint * .2); im.setColorAt(cnt[k], col); cnt[k]++; };
    const gx0 = Math.floor((cx - half) / cell), gx1 = Math.floor((cx + half) / cell), gz0 = Math.floor((cz - half) / cell), gz1 = Math.floor((cz + half) / cell);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      if (((gx - gx0) & 31) === 31) yield;
      const h1 = hash(gx, gz), h2 = hash(gx + 71, gz - 13), x = (gx + h2) * cell, z = (gz + hash(gx - 7, gz + 29)) * cell;
      const fo = sst(.48, .62, fbm(x / 340 + 40, z / 340 + 11, 4)), p = .03 + fo * .85;
      if (h1 > p && h1 > .992 - .05 * w.th.alpine) { /* vereinzelte Steine */ const gi = groundInfo(w, x, z); if (gi.d > 9) put('rock', x, gi.h, z, .5 + h2 * 1.4, h1 * 9, h2); continue; }
      if (h1 > p) { if (h1 < p + .02) { const gi = groundInfo(w, x, z); if (gi.d > 8) put('bush', x, gi.h, z, .6 + h2, h2 * 6, h1); } continue; }
      const gi = groundInfo(w, x, z); if (gi.d < 12 + h2 * 6 || gi.h > w.th.TL + (h2 - .5) * 160) continue;
      if (gi.d < 160 && settle(x, z) > .3 && h1 > p * .2) continue;
      const conifer = fbm(x / 700 - 5, z / 700 + 5, 2) + (h2 - .5) * .3 + w.th.alpine * .25 + sst(w.th.TL - 700, w.th.TL - 200, gi.h) > .5;
      const near = gi.d < 70 && (x - cx) ** 2 + (z - cz) ** 2 < 520 * 520, kind = conifer ? 'fir' : 'leaf', full = cnt[kind] >= w.inst[kind].instanceMatrix.count;
      put(near && !full ? kind : kind + 'L', x, gi.h - .2, z, .75 + h2 * .7, h1 * 20, hash(gx * 3, gz * 5), conifer && w.th.south > .5 && h2 < .55 ? .42 : 1);   // im Süden: Zypressen
    }
    const c3 = yield* placeLife(w, cx, cz, half);
    yield; c1(); c2(); c3(); w.tc = { x: cx, z: cz };
    for (const k in w.inst) { const im = w.inst[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }

  const WALLS = ['#f3e3c3', '#ead2a8', '#f6efe2', '#e9c99b', '#f1e0c8'], ROOFS = ['#c0582f', '#b24c28', '#cf6a3c', '#b85a36'];
  const WALLC = ['#f6f1e4', '#efe2c4', '#f1dfd3', '#e4e8e6', '#f3e8cc', '#ffffff', '#e8d6b8'], ROOFC = ['#a3432a', '#86321f', '#5d6168', '#b0552f', '#6e3b2a', '#8f4a35'];
  function* placeLife(w, cx, cz, half) {
    const L = w.life, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sv = new T.Vector3(), col = new T.Color(), nr = {};
    const n = { wall: 0, post: 0, fence: 0 };
    const put = (im, i, x, y, z, ry, sx, sy, sz, c) => { e.set(0, ry, 0); q.setFromEuler(e); v.set(x, y, z); sv.set(sx, sy, sz); m4.compose(v, q, sv); im.setMatrixAt(i, m4); if (c) im.setColorAt(i, c); };
    // Häuser im Raster, Front zur Straße
    const cell = 21, gx0 = Math.floor((cx - half) / cell), gx1 = Math.floor((cx + half) / cell), gz0 = Math.floor((cz - half) / cell), gz1 = Math.floor((cz + half) / cell);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      if (((gx - gx0) & 31) === 31) yield;
      if (n.wall >= L.wall.instanceMatrix.count) break;
      const x = (gx + .2 + hash(gx + 5, gz - 9) * .6) * cell, z = (gz + .2 + hash(gx - 3, gz + 17) * .6) * cell, st = settle(x, z) * (1 - .65 * w.th.alpine);
      if (st < .05 || hash(gx * 7 + 1, gz * 3 - 2) > st * .85) continue;
      const F = w.F, dRough = bil(F, F.D, x, z); if (dRough > 95 || dRough < 6) continue;
      nearRoad(w.pa, F, x, z, nr); if (nr.d < 11 || nr.d > 25 + 70 * st) continue;
      const gi = groundInfo(w, x, z), h1 = hash(gx, gz), h2 = hash(gz, gx + 3); if (gi.h > w.th.TL || Math.abs(gi.h - nr.y) > 7) continue;
      const sud = w.th.south > .5, WC = sud ? WALLS : WALLC, RC = sud ? ROOFS : ROOFC;
      const ry = Math.atan2(w.pa.X[nr.i] - x, w.pa.Z[nr.i] - z) + (h1 < .3 ? Math.PI / 2 : 0);
      const sx = 8 + h1 * 5, sz = 7 + h2 * 3, sy = 5.2 + (h1 > .7 ? 2.8 : h2 * 1.4), y0 = gi.h - .6;
      put(L.wall, n.wall, x, y0, z, ry, sx, sy + .6, sz, col.set(WC[(h2 * WC.length) | 0]).convertSRGBToLinear());
      put(L.roof, n.wall, x, y0 + sy + .6, z, ry, sx, sy * .78, sz, col.set(RC[(h1 * 7.3 % 1 * RC.length) | 0]).convertSRGBToLinear());
      n.wall++;
    }
    // entlang der Straße: Leitpfosten (außerorts, alle 50 m) und Weidezäune
    const pa = w.pa, o = {}, r2 = half * half;
    for (let i = 0; i < pa.n; i++) {
      if ((i & 127) === 127) yield;
      const dx = pa.X[i] - cx, dz = pa.Z[i] - cz; if (dx * dx + dz * dz > r2) continue;
      const d = i * pa.step, town = w.inTown[i];
      if (!town && d % 50 < pa.step && n.post < L.post.instanceMatrix.count - 1) {
        at(pa, d, o); const rx = -o.tz, rz = o.tx, ry = Math.atan2(o.tx, o.tz);
        for (const sd of [-1, 1]) { const x = o.x + rx * sd * 4.75, z = o.z + rz * sd * 4.75; put(L.post, n.post++, x, groundInfo(w, x, z).h, z, ry, 1, 1, 1); }
      }
      if (!town && d % 3 < pa.step) for (const sd of [-1, 1]) {
        if (n.fence >= L.fence.instanceMatrix.count) break;
        if (fbm(d / 260 + sd * 40, sd * 3.3, 2) < .5) continue;
        at(pa, d, o); const rx = -o.tz, rz = o.tx, x = o.x + rx * sd * 8.5, z = o.z + rz * sd * 8.5, gi = groundInfo(w, x, z);
        if (gi.forest > .35) continue;
        put(L.fence, n.fence++, x, gi.h, z, Math.atan2(o.tx, o.tz), 1, 1, 1);
      }
    }
    return () => {
    L.wall.count = L.roof.count = n.wall; L.post.count = n.post; L.fence.count = n.fence;
    for (const k of ['wall', 'roof', 'post', 'fence']) { L[k].instanceMatrix.needsUpdate = true; L[k].instanceColor.needsUpdate = true; }
    };
  }
  // Zuschauer im Umkreis ±350 m einsetzen; in Rufweite hüpfen sie und jubeln
  function updateFans(w, now) {
    const L = w.life, F = w.fans; if (!F || !F.length) return;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sv = new T.Vector3(), o = {};
    let c = 0; const t = now / 1000;
    for (const f of F) {
      if (f.d < w.d - 120 || f.d > w.d + 350) continue;
      if (f.y == null) { at(w.pa, f.d, o); const x = o.x - o.tz * f.lat, z = o.z + o.tx * f.lat; f.x = x; f.z = z; f.y = groundInfo(w, x, z).h; f.ry = Math.atan2(o.tx, o.tz) + f.rot; }
      const near = Math.abs(f.d - w.d) < 45, jump = near ? Math.abs(Math.sin(t * 7 + f.ph)) * .28 : 0;
      e.set(0, f.ry + (near ? Math.sin(t * 3 + f.ph) * .3 : 0), 0); q.setFromEuler(e); v.set(f.x, f.y + jump, f.z); sv.set(f.sc, f.sc, f.sc); m4.compose(v, q, sv);
      L.shirt.setMatrixAt(c, m4); L.rest.setMatrixAt(c, m4); L.shirt.setColorAt(c, f.col); c++;
    }
    L.shirt.count = L.rest.count = c;
    L.shirt.instanceMatrix.needsUpdate = L.rest.instanceMatrix.needsUpdate = true; if (c) L.shirt.instanceColor.needsUpdate = true;
  }

  /* ---------- Bewegung & Kamera ---------- */
  const o1 = {}, o2 = {}, o3 = {};
  function placeRider(w, R, d, lat) {
    at(w.pa, d, o1); const rx = -o1.tz, rz = o1.tx;
    R.g.position.set(o1.x + rx * lat, o1.y + .07, o1.z + rz * lat);
    R.g.rotation.set(-Math.atan(Math.max(-.25, Math.min(.25, o1.g))), Math.atan2(o1.tx, o1.tz), 0, 'YXZ');
    return o1;
  }
  function frame(now) {
    const w = W; if (!w || !w.on) return; w.raf = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - w.lastT) / 1000); w.lastT = now;
    if (!PX() || !PX().route) return;
    const running = !!PX().run;
    // geglättete Position (P.dist springt alle 250 ms)
    const target = PX().dist || 0; const err = target - w.d;
    if (Math.abs(err) > 60) w.d = target; else { w.v += ((running ? Math.max(0, err * 2.2) : 0) - w.v) * Math.min(1, dt * 2.5); w.d += w.v * dt; if (w.d > target + 3) w.d = target + 3; }
    const lane = 1.3, me = Object.assign({}, placeRider(w, w.me, w.d, lane)), spd = w.v;
    w.crank += (isW() ? spd * 4.9 : ((typeof fresh === 'function' && fresh() && BT.cad) ? BT.cad : running && spd > .5 ? 82 : 0) / 60 * Math.PI * 2) * dt; w.me.pose(w.crank);
    w.me.wheels.forEach(x => x.rotation.x += spd / .34 * dt);
    // Geist (Bestfahrt oder letzte Fahrt) – nur im Streckenmodus; im ERG ist die Position vorgegeben
    const gh = PX().ghost && PX().recSec != null && typeof BT !== 'undefined' && BT.ctl === 'sim' ? PX().ghost[Math.min(PX().recSec, PX().ghost.length - 1)] : null;
    w.gh.g.visible = gh != null && Math.abs(gh - w.d) < 400;
    if (w.gh.g.visible) { w.ghD = w.ghD == null ? gh : w.ghD + (gh - w.ghD) * Math.min(1, dt * 2); placeRider(w, w.gh, w.ghD, .35); w.ghCrank += (running ? 85 : 0) / 60 * 6.283 * dt; w.gh.pose(w.ghCrank); }
    // Gelände nachziehen
    const off = Math.hypot(me.x - w.tc.x, me.z - w.tc.z);
    if (off > 900) regen(w, me); else if (off > 300 && !w.job) w.job = regenJob(w, me);
    pump(w, 3.5);
    // Kamera
    const md = mode(), cam = w.cam, rx = -me.tz, rz = me.tx;
    w.me.g.visible = md !== 'ego';
    let px, py, pz, lx, ly, lz;
    if (md === 'ego') { at(w.pa, w.d + 25, o2); px = me.x + rx * lane + me.tx * .35; pz = me.z + rz * lane + me.tz * .35; py = me.y + 1.62; lx = o2.x + rx * lane; ly = o2.y + 1.3; lz = o2.z + rz * lane; }
    else if (md === 'drone') { at(w.pa, Math.max(0, w.d - 15), o2); at(w.pa, w.d + 22, o3); px = o2.x + rx * 5; pz = o2.z + rz * 5; py = Math.max(o2.y, me.y) + 8.5; lx = o3.x; ly = o3.y; lz = o3.z; }
    else { at(w.pa, Math.max(0, w.d - 4.6), o2); at(w.pa, w.d + 12, o3); px = o2.x + rx * (lane + .25); pz = o2.z + rz * (lane + .25); py = Math.max(o2.y, me.y) + 2.0; lx = o3.x + rx * lane; ly = o3.y + .9; lz = o3.z + rz * lane; }
    const k = w.camP ? 1 - Math.exp(-dt * (md === 'ego' ? 10 : 3.2)) : 1;
    if (!w.camP || Math.hypot(w.camP.x - px, w.camP.z - pz) > 40) w.camP = { x: px, y: py, z: pz, lx, ly, lz };
    const C = w.camP; C.x += (px - C.x) * k; C.y += (py - C.y) * k; C.z += (pz - C.z) * k; C.lx += (lx - C.lx) * k; C.ly += (ly - C.ly) * k; C.lz += (lz - C.lz) * k;
    const gy = groundInfo(w, C.x, C.z).h; if (C.y < gy + 1.2) C.y = gy + 1.2;
    // Umsehen per Wischen; nach dem Loslassen schwenkt die Kamera zurück
    if (!LOOK.on) { const b = Math.exp(-dt * 1.6); LOOK.yaw *= b; LOOK.pitch *= b; }
    let cx = C.x, cy = C.y, cz = C.z, tx = C.lx, ty = C.ly, tz = C.lz;
    if (Math.abs(LOOK.yaw) + Math.abs(LOOK.pitch) > .002) {
      const s = Math.sin(LOOK.yaw), c = Math.cos(LOOK.yaw), turn = (x, z, ox, oz) => [ox + (x - ox) * c + (z - oz) * s, oz - (x - ox) * s + (z - oz) * c];
      if (md === 'ego') { [tx, tz] = turn(tx, tz, cx, cz); ty += LOOK.pitch * 18; }
      else { const ax = me.x + rx * lane, az = me.z + rz * lane;[cx, cz] = turn(cx, cz, ax, az);[tx, tz] = turn(tx, tz, ax, az); cy = Math.max(groundInfo(w, cx, cz).h + .8, cy - LOOK.pitch * 8); }
    }
    cam.position.set(cx, cy, cz); cam.lookAt(tx, ty, tz);
    // in Kurven legt sich der Fahrer leicht hinein
    { at(w.pa, w.d + 6, o2); const turnR = Math.atan2(me.tx * o2.tz - me.tz * o2.tx, me.tx * o2.tx + me.tz * o2.tz); w.lean = (w.lean || 0) + (Math.max(-.32, Math.min(.32, turnR * Math.min(1, spd / 8) * .9)) - (w.lean || 0)) * Math.min(1, dt * 3); w.me.g.rotation.z = w.lean; }
    w.sky.position.copy(cam.position); w.mount.position.set(cam.position.x, me.y - 60, cam.position.z); w.clouds.position.set(w.tc.x * .6, me.y, w.tc.z * .6); w.clouds.rotation.y += dt * .004;
    w.sun.position.set(me.x + w.sunDir.x * 200, me.y + w.sunDir.y * 200, me.z + w.sunDir.z * 200); w.sun.target.position.set(me.x, me.y, me.z);
    updateFans(w, now);
    w.ren.render(w.scene, cam);
    adapt(w, dt);
  }
  // Leistung: bei Ruckeln automatisch Auflösung bzw. Schatten reduzieren
  function adapt(w, dt) {
    w.frames.push(dt); if (w.frames.length < 90) return;
    const avg = w.frames.reduce((a, b) => a + b, 0) / w.frames.length; w.frames = [];
    if (avg < .0185 && w.pr < w.prMax && !w.slow) { w.pr = Math.min(w.prMax, w.pr + .25); w.ren.setPixelRatio(w.pr); resize(); }
    if (avg > .028) {
      w.slow = true;
      if (w.pr > 1) { w.pr = Math.max(1, w.pr - .25); w.ren.setPixelRatio(w.pr); resize(); }
      else if (w.ren.shadowMap.enabled) { w.ren.shadowMap.enabled = false; w.scene.traverse(m => { if (m.material) [].concat(m.material).forEach(x => x.needsUpdate = true); }); }
      else if (w.pr > .7) { w.pr -= .15; w.ren.setPixelRatio(w.pr); resize(); }
    }
  }
  function resize() { if (!W || !W.ren) return; const el = W.ren.domElement.parentElement, wd = el.clientWidth || innerWidth, ht = el.clientHeight || innerHeight; W.ren.setSize(wd, ht, false); const a = W.cam.aspect = wd / ht;
    W.cam.fov = a < 1 ? 70 : a < 1.5 ? 60 : 54;                                  // iPad hoch / iPad quer / Breitbild
    W.cam.setViewOffset(wd, ht, 0, ht * .07, wd, ht); }                           // Bildmitte über die Anzeigen unten heben
  addEventListener('resize', resize);

  /* ---------- Echtes Gelände: Terrarium-Höhenkacheln (AWS Open Data, frei, ohne Anmeldung) ---------- */
  // Kacheln werden in IndexedDB zwischengespeichert, beim zweiten Mal geht es auch offline.
  const DEMURL = k => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`, TILES = new Map();
  const tX = (lon, z) => (lon + 180) / 360 * 2 ** z;
  const tY = (lat, z) => { const a = lat * Math.PI / 180; return (1 - Math.log(Math.tan(a) + 1 / Math.cos(a)) / Math.PI) / 2 * 2 ** z; };
  function tilesFor(pts, z, buf) {   // alle Kacheln im Korridor ±buf Meter um die Strecke
    const set = new Set(), n = 2 ** z, st = Math.max(1, Math.floor(pts.length / 5000));
    for (let i = 0; i < pts.length; i += st) {
      const la = pts[i][0], lo = pts[i][1], dla = buf / 110540, dlo = buf / (111320 * Math.cos(la * Math.PI / 180));
      for (let x = Math.floor(tX(lo - dlo, z)); x <= Math.floor(tX(lo + dlo, z)); x++) for (let y = Math.floor(tY(la + dla, z)); y <= Math.floor(tY(la - dla, z)); y++) set.add(z + '/' + ((x % n + n) % n) + '/' + y);
    }
    return [...set];
  }
  const kvGet = k => typeof DB !== 'undefined' && DB.db ? idbTx('kv', 'readonly', t => t.objectStore('kv').get(k)).then(r => r.result).catch(() => null) : Promise.resolve(null);
  const kvPut = (k, v) => { if (typeof DB !== 'undefined' && DB.db) idbTx('kv', 'readwrite', t => t.objectStore('kv').put(v, k)).catch(() => { }); };
  async function decode(buf) {
    const blob = new Blob([buf], { type: 'image/png' }); let img;
    if (window.createImageBitmap) img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    else { img = new Image(); const u = URL.createObjectURL(blob); img.src = u; await img.decode(); URL.revokeObjectURL(u); }
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    return h;
  }
  async function getTile(k) {
    if (TILES.has(k)) return;
    let buf = await kvGet('dem:' + k);
    if (!buf) {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 15000);
      try { const res = await fetch(DEMURL(k), { signal: ac.signal }); if (!res.ok) throw new Error('HTTP ' + res.status); buf = await res.arrayBuffer(); } finally { clearTimeout(to); }
      kvPut('dem:' + k, buf);
    }
    TILES.set(k, await decode(buf));
    while (TILES.size > 220) TILES.delete(TILES.keys().next().value);
  }
  async function loadKeys(keys, prog) {
    if (!keys.length) return null;
    const q = keys.slice(); let done = 0, fail = 0;
    const worker = async () => { while (q.length) { const k = q.shift(); try { await getTile(k); } catch (e) { fail++; } done++; prog && prog(done, keys.length); } };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (fail > keys.length * .25) return null;
    const lv = [...new Set(keys.map(k => +k.split('/')[0]))].sort((a, b) => b - a);   // feinste Kacheln zuerst
    return (lat, lon) => {
      for (const z of lv) {
        const fx = tX(lon, z), fy = tY(lat, z), X = Math.floor(fx), Y = Math.floor(fy), h = TILES.get(z + '/' + X + '/' + Y); if (!h) continue;
        const px = Math.min(254.999, Math.max(0, (fx - X) * 256 - .5)), py = Math.min(254.999, Math.max(0, (fy - Y) * 256 - .5)), ix = px | 0, iy = py | 0, ax = px - ix, ay = py - iy, k = iy * 256 + ix;
        return (h[k] * (1 - ax) + h[k + 1] * ax) * (1 - ay) + (h[k + 256] * (1 - ax) + h[k + 257] * ax) * ay;
      }
      return null;
    };
  }
  // Nahbereich fein (z12, ~25 m), Umgebung bis 4,5 km gröber; sehr lange Routen eine Stufe gröber
  function loadDEM(r, prog) {
    let near = tilesFor(r.pts, 12, 1500), far = tilesFor(r.pts, 11, 4500);
    if (near.length > 70) near = [];
    if (far.length > 40) { far = tilesFor(r.pts, 10, 4500); if (far.length > 40) far = []; }
    return loadKeys([...near, ...far], prog);
  }

  /* ---------- Umsehen per Finger oder Maus ---------- */
  const LOOK = { on: false, yaw: 0, pitch: 0, x: 0, y: 0, id: null };
  { for (const id of ['player', 'wkp']) { const pl = document.getElementById(id); if (!pl) continue;
    pl.addEventListener('pointerdown', e => { if (!W || !W.on || LOOK.on || e.target.closest('button,.pl-route,.pl-tiles,.pl-main,.wkp-hud')) return; LOOK.on = true; LOOK.id = e.pointerId; LOOK.x = e.clientX; LOOK.y = e.clientY; }); }
    addEventListener('pointermove', e => { if (!LOOK.on || e.pointerId !== LOOK.id) return; LOOK.yaw = Math.max(-3.1, Math.min(3.1, LOOK.yaw - (e.clientX - LOOK.x) * .006)); LOOK.pitch = Math.max(-.5, Math.min(.5, LOOK.pitch - (e.clientY - LOOK.y) * .003)); LOOK.x = e.clientX; LOOK.y = e.clientY; });
    const up = e => { if (e.pointerId === LOOK.id) { LOOK.on = false; LOOK.id = null; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); }

  /* ---------- An/Aus ---------- */
  function dispose() {
    if (!W) return; W.on = false; cancelAnimationFrame(W.raf);
    try { W.scene.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); W.ren.dispose(); W.ren.forceContextLoss && W.ren.forceContextLoss(); } catch (e) { }
    W.ren.domElement.remove(); W = null;
  }
  function label() { for (const id of ['pl3d', 'wk3d']) { const b = document.getElementById(id); if (b) b.textContent = LABEL[mode()]; } }
  async function show(route) {
    const host = hostEl(), pl = plEl();
    if (!route || mode() === 'off') { dispose(); pl.classList.remove('v3d'); return; }
    pl.classList.add('v3d', 'v3dload'); pl.dataset.load = '🏔 3D-Welt wird gebaut …';
    if (W && W.r === route) { W.camP = null; pl.classList.remove('v3dload'); return; }
    dispose();
    try {
      T = await loadThree(); if (!PX() || PX().route !== route || mode() === 'off') return;
      let dem = null;
      if (S.dem3d !== false) {
        pl.dataset.load = '⛰ Echtes Gelände wird geladen …';
        try { dem = await loadDEM(route, (a, b) => { pl.dataset.load = `⛰ Echtes Gelände: ${Math.round(a / b * 100)} %`; }); } catch (e) { console.warn(e); }
        if (!PX() || PX().route !== route || mode() === 'off') return;
        if (!dem) toast('Geländedaten nicht erreichbar – Landschaft wird aus der GPX-Datei erzeugt', 3000);
        pl.dataset.load = '🏔 3D-Welt wird gebaut …';
      }
      await new Promise(r => setTimeout(r, 30));
      if (W) return;
      const w = buildWorld(route, host, dem); w.d = PX().dist || 0; w.on = true; resize(); w.lastT = performance.now(); w.raf = requestAnimationFrame(frame);
    } catch (e) {
      console.error(e); dispose(); pl.classList.remove('v3d'); S.view3d = 'off'; label();
      toast('3D nicht verfügbar: ' + (e.message || e), 3500);
    } finally { pl.classList.remove('v3dload'); }
  }
  /* ---------- Stadion: 400-m-Bahn mit Tribünen, Zuschauern und Rundenanzeige (Laufband-Modus) ---------- */
  // Bahnmaße nach Leichtathletik-Norm: Geraden 84,39 m, Innenradius 36,5 m; gemessen wird 0,3 m neben dem Innenrand
  // (Radius 36,8 m) → 2·84,39 + 2·π·36,8 = 400,0 m. Gelaufen wird gegen den Uhrzeigersinn (innen links).
  const ST = { L: 84.39, R0: 36.5, RM: 36.8, LANE: 1.22, NL: 8 };
  ST.HL = ST.L / 2; ST.LAP = 2 * ST.L + 2 * Math.PI * ST.RM;
  function stAt(s, r, o) {           // Position auf der Bahn bei Strecke s (m) mit Radius r (Abstand zur Mittelachse)
    s = ((s % ST.LAP) + ST.LAP) % ST.LAP; const L = ST.L, A = Math.PI * ST.RM, H = ST.HL;
    if (s < L) { const f = s / L; o.x = H - f * L; o.z = -r; o.tx = -1; o.tz = 0; }
    else if (s < L + A) { const a = -Math.PI / 2 - (s - L) / A * Math.PI; o.x = -H + r * Math.cos(a); o.z = r * Math.sin(a); o.tx = Math.sin(a); o.tz = -Math.cos(a); }
    else if (s < 2 * L + A) { const f = (s - L - A) / L; o.x = -H + f * L; o.z = r; o.tx = 1; o.tz = 0; }
    else { const a = Math.PI / 2 - (s - 2 * L - A) / A * Math.PI; o.x = H + r * Math.cos(a); o.z = r * Math.sin(a); o.tx = Math.sin(a); o.tz = -Math.cos(a); }
    return o;
  }
  function stShape(r, sh) {          // Umriss der Bahn (abgerundetes Rechteck) im x/−z-System der Shape-Ebene
    const H = ST.HL; sh = sh || new T.Shape();
    sh.moveTo(H, -r); sh.lineTo(-H, -r); sh.absarc(-H, 0, r, -Math.PI / 2, -3 * Math.PI / 2, true); sh.lineTo(H, r); sh.absarc(H, 0, r, Math.PI / 2, -Math.PI / 2, true);
    return sh;
  }
  function stRing(r0, r1, mat, y) {  // flacher Ring zwischen r0 und r1 auf Höhe y
    const sh = stShape(r1), hole = stShape(r0, new T.Path()); sh.holes.push(hole);
    mat.side = T.DoubleSide; const m = new T.Mesh(new T.ShapeGeometry(sh, 48), mat); m.rotation.x = Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
  }
  function stTiers(r0, n, depth, rise, mat) { // Tribünenstufen als gestapelte Ringe
    const g = new T.Group();
    for (let k = 0; k < n; k++) {
      const a = r0 + k * depth, sh = stShape(a + depth), hole = stShape(a - .35, new T.Path()); sh.holes.push(hole);
      const geo = new T.ExtrudeGeometry(sh, { depth: 1.2 + k * rise, bevelEnabled: false, curveSegments: 40 });
      const m = new T.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.castShadow = k === n - 1; g.add(m);
    }
    return g;
  }
  function stBoard(w) {               // Anzeigetafel: Canvas, das jede Sekunde neu beschrieben wird
    const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const g = new T.Group();
    const frameM = new T.Mesh(new T.BoxGeometry(26, 11, .8), new T.MeshStandardMaterial({ color: '#20252c', roughness: .6 })); frameM.position.y = 0; g.add(frameM);
    for (const sd of [1, -1]) { const scr = new T.Mesh(new T.PlaneGeometry(24.6, 9.6), new T.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.z = .41 * sd; if (sd < 0) scr.rotation.y = Math.PI; g.add(scr); }   // Bildschirm auf beiden Seiten
    for (const sx of [-8, 8]) { const p = new T.Mesh(new T.CylinderGeometry(.5, .6, 16, 10), new T.MeshStandardMaterial({ color: '#7d858f', metalness: .4, roughness: .5 })); p.position.set(sx, -13, -.4); g.add(p); }
    w.board = { c, t, key: '' };
    return g;
  }
  function stDrawBoard(w, B) {
    const key = JSON.stringify(B); if (key === w.board.key) return; w.board.key = key;
    const c = w.board.c, x = c.getContext('2d'), W2 = c.width, H2 = c.height;
    x.fillStyle = '#05080c'; x.fillRect(0, 0, W2, H2);
    // Zeile 1: Name, Abstand zum Tempomacher, Uhrzeit
    x.fillStyle = '#ffb020'; x.font = 'bold 50px system-ui,sans-serif'; x.textAlign = 'left'; x.fillText('KURBELZEIT ARENA', 36, 64);
    if (B.gap) { x.textAlign = 'center'; x.fillStyle = B.gapC || '#7ee08a'; x.font = 'bold 46px system-ui,sans-serif'; x.fillText(B.gap, W2 / 2 + 110, 64); }
    x.textAlign = 'right'; x.fillStyle = '#9fb3c8'; x.font = 'bold 46px system-ui,sans-serif'; x.fillText(B.clock, W2 - 36, 64);
    // Zeile 2: Runde groß
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'bold 118px system-ui,sans-serif'; x.fillText('RUNDE ' + B.lap, W2 / 2, 190);
    // Zeile 3: Tempo pro km, letzte km-Zeit, Hochrechnung
    x.font = 'bold 40px system-ui,sans-serif';
    x.textAlign = 'left'; x.fillStyle = '#8fd3ff'; x.fillText(B.pace ? B.pace + ' /km' : '', 36, 268);
    x.textAlign = 'center'; x.fillStyle = '#d6dde6'; x.fillText(B.split || '', W2 / 2, 268);
    x.textAlign = 'right'; x.fillStyle = '#c7a6ff'; x.fillText(B.proj || '', W2 - 36, 268);
    x.fillStyle = '#1c2530'; x.fillRect(36, 296, W2 - 72, 3);
    // Zeile 4: Rundenzeiten
    x.font = 'bold 44px system-ui,sans-serif';
    x.textAlign = 'left'; x.fillStyle = '#7ee08a'; x.fillText('Jetzt ' + B.cur, 36, 362);
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(B.last ? 'Letzte ' + B.last : '', W2 / 2, 362);
    x.textAlign = 'right'; x.fillStyle = '#ffd54a'; x.fillText(B.best ? 'Beste ' + B.best : '', W2 - 36, 362);
    w.board.t.needsUpdate = true;
  }
  function buildStadium(host) {
    const w = W = { stadium: true, q: isTouch() ? 'mittel' : 'hoch', d: 0, v: 0, camP: null, lastT: performance.now(), frames: [], pr: 1, crank: 0, fanT: 0 };
    const ren = w.ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    w.pr = w.prMax = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((w.q === 'hoch' ? 5.5e6 : 3.2e6) / Math.max(1, innerWidth * innerHeight)))); ren.setPixelRatio(w.pr);
    ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.1;
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(ren.domElement);
    ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (W !== w || !w.on) return; w.on = false; setTimeout(() => { if (W === w && PX() && PX().stadium) { dispose(); showStadium(); } }, 400); });
    const sc = w.scene = new T.Scene();
    // Flutlicht-Abend: dunkler Himmel, schwaches Umgebungslicht, Licht kommt steil von oben (von den Masten)
    const night = w.night = !!(PX() && PX().night);
    const sky = night ? ['#060b16', '#16233a', '#2b3550'] : ['#4f8fd0', '#9cc9ee', '#e6f1f8'];
    sc.background = canvasTex(4, 256, (g, cw, ch) => { const gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, sky[0]); gr.addColorStop(.55, sky[1]); gr.addColorStop(1, sky[2]); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); });
    sc.fog = night ? new T.Fog('#141c2c', 180, 700) : new T.Fog('#cfe3f2', 260, 900);
    if (night) ren.toneMappingExposure = 1.0;
    w.cam = new T.PerspectiveCamera(60, 1, .2, 2000);
    sc.add(night ? new T.HemisphereLight('#9fb4d8', '#26301f', .32) : new T.HemisphereLight('#e8f3ff', '#5d7a45', .75));
    const sun = w.sun = night ? new T.DirectionalLight('#eef2ff', 1.3) : new T.DirectionalLight('#fff2da', 1.55); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 400 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
    sc.add(sun, sun.target); w.sunDir = (night ? new T.Vector3(.18, .95, .22) : new T.Vector3(.45, .8, .35)).normalize();
    const std = (c, r = .9) => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: r, side: T.DoubleSide });   // gespiegelte Extrusionen → beidseitig
    // Boden außen, Innenraum (Rasen mit Mähstreifen), Bahn, Linien
    const ground = new T.Mesh(new T.PlaneGeometry(1600, 1600), std('#6f8f57', 1)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; ground.receiveShadow = true; sc.add(ground);
    const grass = canvasTex(256, 256, (g, cw, ch) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4f9a3c' : '#58a744'; g.fillRect(i * cw / 8, 0, cw / 8, ch); } }, [1 / 20, 1 / 20]);
    const inner = new T.Mesh(new T.ShapeGeometry(stShape(ST.R0), 48), new T.MeshStandardMaterial({ map: grass, roughness: 1 })); inner.rotation.x = Math.PI / 2; inner.position.y = .01; inner.receiveShadow = true; sc.add(inner);
    // ShapeGeometry liegt nach der Drehung auf der Unterseite → beidseitig zeichnen
    inner.material.side = T.DoubleSide;
    const rOut = ST.R0 + ST.NL * ST.LANE, trackM = std('#b4482e', .95); trackM.side = T.DoubleSide;
    sc.add(stRing(ST.R0, rOut, trackM, .02));
    const apron = std('#9a3d27', .95); apron.side = T.DoubleSide; sc.add(stRing(rOut, rOut + 3, apron, .015));
    const lineM = new T.MeshBasicMaterial({ color: '#f4f4f0', side: T.DoubleSide });
    for (let k = 0; k <= ST.NL; k++) { const r = ST.R0 + k * ST.LANE; sc.add(stRing(r - .025, r + .025, lineM, .03)); }
    const curbM = std('#e8e8e4', .6); const curb = stRing(ST.R0 - .12, ST.R0, curbM, .06); sc.add(curb);
    // Start/Ziel-Linie (Strecke 0) und Schachbrett
    { const o = stAt(0, ST.RM, {}); const m = new T.Mesh(new T.PlaneGeometry(.12, rOut - ST.R0), lineM); m.rotation.x = -Math.PI / 2; m.position.set(o.x, .035, -(ST.R0 + rOut) / 2); sc.add(m);
      const chk = canvasTex(64, 16, (g, cw, ch) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); } });
      const cm = new T.Mesh(new T.PlaneGeometry(rOut - ST.R0, 1.2), new T.MeshBasicMaterial({ map: chk, side: T.DoubleSide })); cm.rotation.set(-Math.PI / 2, 0, Math.PI / 2); cm.position.set(o.x + .8, .034, -(ST.R0 + rOut) / 2); sc.add(cm); }
    // Bahnnummern am Start
    for (let k = 1; k <= ST.NL; k++) { const tex = canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.font = 'bold 54px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k), 32, 34); });
      const m = new T.Mesh(new T.PlaneGeometry(.9, .9), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide })); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(ST.HL - 3, .036, -(ST.R0 + (k - .5) * ST.LANE)); sc.add(m); }
    // Tribünen rundum (Gegengerade etwas niedriger), Dachkante, Flutlichtmasten
    const tierM = std('#8e959e', .95), rT = rOut + 5;
    const tiers = stTiers(rT, 14, 1.5, .85, tierM); sc.add(tiers);
    const wall = new T.Mesh(new T.ExtrudeGeometry((() => { const s = stShape(rT); s.holes.push(stShape(rT - .4, new T.Path())); return s; })(), { depth: 1.3, bevelEnabled: false, curveSegments: 40 }), std('#2c5d8a', .7)); wall.rotation.x = -Math.PI / 2; sc.add(wall);
    const rTop = rT + 14 * 1.5, hTop = 1.2 + 13 * .85;
    const roof = new T.Mesh(new T.ExtrudeGeometry((() => { const s = stShape(rTop + 2); s.holes.push(stShape(rTop - 6, new T.Path())); return s; })(), { depth: .6, bevelEnabled: false, curveSegments: 40 }), std('#e9edf1', .5)); roof.rotation.x = -Math.PI / 2; roof.position.y = hTop + 7; roof.castShadow = true; sc.add(roof);
    const backW = new T.Mesh(new T.ExtrudeGeometry((() => { const s = stShape(rTop + .6); s.holes.push(stShape(rTop, new T.Path())); return s; })(), { depth: hTop + 7, bevelEnabled: false, curveSegments: 40 }), std('#6d747d', .9)); backW.rotation.x = -Math.PI / 2; sc.add(backW);
    const o = {};
    for (const s of [ST.L * .5, ST.L + Math.PI * ST.RM * .5, ST.L * 1.5 + Math.PI * ST.RM, 2 * ST.L + Math.PI * ST.RM * 1.5]) {
      stAt(s, rTop - 2, o); const mast = new T.Mesh(new T.CylinderGeometry(.6, .9, hTop + 30, 10), std('#9aa3ad', .5)); mast.position.set(o.x, (hTop + 30) / 2, o.z); mast.castShadow = true; sc.add(mast);
      const lamp = new T.Mesh(new T.BoxGeometry(8, 4, 1), new T.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff4c2', emissiveIntensity: night ? 3.2 : 1.2 })); lamp.position.set(o.x, hTop + 31, o.z); lamp.lookAt(0, 0, 0); sc.add(lamp);
      if (night) { // Lichtschein um die Strahler
        w.halo = w.halo || canvasTex(128, 128, (g, cw, ch) => { const gr = g.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(.25, 'rgba(255,240,200,.45)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); });
        const hs = new T.Sprite(new T.SpriteMaterial({ map: w.halo, color: '#fff6d8', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); hs.scale.set(30, 30, 1); hs.position.copy(lamp.position); sc.add(hs);
      }
    }
    // Anzeigetafel hinter der Kurve am Ende der Gegengeraden
    const board = stBoard(w); board.position.set(-ST.HL - 20, 14, 0); board.rotation.y = Math.PI / 2; sc.add(board);
    // Zuschauer: zwei Instanz-Meshes (Shirt + Kopf/Beine), Farbe pro Person
    const nT = 14, people = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const per = (r) => 2 * ST.L + 2 * Math.PI * r;
    for (let k = 0; k < nT; k++) {
      const r = rT + k * 1.5 + .75, y = 1.2 + k * .85, n = Math.floor(per(r) / .75);
      for (let i = 0; i < n; i++) { if (rnd() < .28) continue; const s0 = i / n * ST.LAP; stAt(s0, r, o); people.push({ x: o.x, y, z: o.z, s: s0, ph: rnd() * 6.28, sc: .9 + rnd() * .2, tx: o.tx, tz: o.tz }); }
    }
    const NP = people.length, shirtG = new T.CylinderGeometry(.19, .21, .55, 6); shirtG.translate(0, .62, 0);
    const restG = (() => { const h = new T.SphereGeometry(.12, 8, 6); h.translate(0, 1.03, 0); const l = new T.BoxGeometry(.3, .38, .3); l.translate(0, .19, .05); return mergeSimple([h, l]); })();
    const shirts = new T.InstancedMesh(shirtG, new T.MeshLambertMaterial({ color: '#ffffff' }), NP), rest = new T.InstancedMesh(restG, new T.MeshLambertMaterial({ color: '#c99878' }), NP);
    const cols = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#ffffff', '#fb8c00', '#8e24aa', '#212121', '#00acc1', '#ff6b2c'].map(c => new T.Color(c));
    people.forEach((p, i) => { p.col = cols[Math.floor(rnd() * cols.length)]; shirts.setColorAt(i, p.col); });
    sc.add(shirts, rest); w.fans = { people, shirts, rest };
    stFans(w, 0, true);
    // Läufer
    w.me = makeWalker(); sc.add(w.me.g);
    // Tempomacher: grüne Figur auf Bahn 2 und ein Lichtband auf der Innenkante, das im Zieltempo mitläuft
    w.pacer = makeWalker('#21c46b'); w.pacer.g.visible = false; sc.add(w.pacer.g); w.pd = null; w.pcr = 0;
    const plM = new T.MeshBasicMaterial({ color: '#3dff86', toneMapped: false }); w.plights = [];
    for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.BoxGeometry(.1, .05, .38), plM); m.visible = false; sc.add(m); w.plights.push(m); }
    return w;
  }
  function mergeSimple(geos) { // mehrere nicht-indizierte Geometrien zu einer zusammenfügen
    const pos = [], nor = [];
    for (let g of geos) { g = g.index ? g.toNonIndexed() : g; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return out;
  }
  function stFans(w, now, all) {      // Zuschauer schauen zur Bahn; in der Nähe des Läufers springen und jubeln sie
    const F = w.fans, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sv = new T.Vector3(), t = now / 1000;
    const myS = ((w.d % ST.LAP) + ST.LAP) % ST.LAP;
    F.people.forEach((p, i) => {
      let ds = Math.abs(p.s - myS); ds = Math.min(ds, ST.LAP - ds);
      const near = ds < 30; if (!all && !near && !p.was) return; p.was = near;
      const jump = near ? Math.abs(Math.sin(t * 7 + p.ph)) * .3 : 0;
      e.set(0, Math.atan2(p.tz, -p.tx), 0); q.setFromEuler(e); v.set(p.x, p.y + jump, p.z); sv.set(p.sc, p.sc, p.sc); m4.compose(v, q, sv);
      F.shirts.setMatrixAt(i, m4); F.rest.setMatrixAt(i, m4);
    });
    F.shirts.instanceMatrix.needsUpdate = F.rest.instanceMatrix.needsUpdate = true; if (all && F.shirts.instanceColor) F.shirts.instanceColor.needsUpdate = true;
  }
  const so1 = {}, so2 = {}, so3 = {}, so4 = {};
  function stFrame(now) {
    const w = W; if (!w || !w.on || !w.stadium) return; w.raf = requestAnimationFrame(stFrame);
    const dt = Math.min(.1, (now - w.lastT) / 1000); w.lastT = now;
    const p = PX(); if (!p || !p.stadium) return;
    const running = !!p.run, target = p.dist || 0, err = target - w.d;
    if (Math.abs(err) > 60) w.d = target; else { w.v += ((running ? Math.max(0, err * 2.2) : 0) - w.v) * Math.min(1, dt * 2.5); w.d += w.v * dt; if (w.d > target + 3) w.d = target + 3; }
    const lane = ST.RM + .31;                     // Mitte Bahn 1
    const me = stAt(w.d, lane, so1); w.me.g.position.set(me.x, .03, me.z); w.me.g.rotation.set(0, Math.atan2(me.tx, me.tz), 0);
    w.crank += w.v * 4.9 * dt; w.me.pose(w.crank);
    if (p.paceOn) {   // Tempomacher läuft mit seinem Tempo weiter und wird sanft auf den gemeldeten Stand gezogen
      if (w.pd == null || Math.abs(p.pd - w.pd) > 60) w.pd = p.pd; else { w.pd += (p.pv || 0) * dt; w.pd += (p.pd - w.pd) * Math.min(1, dt * 1.5); }
      const o = stAt(w.pd, lane + ST.LANE, so4); w.pacer.g.visible = true; w.pacer.g.position.set(o.x, .03, o.z); w.pacer.g.rotation.set(0, Math.atan2(o.tx, o.tz), 0);
      w.pcr += (p.pv || 0) * 4.9 * dt; w.pacer.pose(w.pcr);
      w.plights.forEach((m, i) => { stAt(w.pd - i * .55, ST.R0 - .06, so4); m.visible = true; m.position.set(so4.x, .09, so4.z); m.rotation.y = Math.atan2(so4.tx, so4.tz); m.scale.y = 1 - i / 20; });
    } else if (w.pacer.g.visible) { w.pacer.g.visible = false; w.plights.forEach(m => m.visible = false); w.pd = null; }
    const md = mode(), cam = w.cam; w.me.g.visible = md !== 'ego';
    let px, py, pz, lx, ly, lz;
    if (md === 'ego') { stAt(w.d + 20, lane, so2); px = me.x + me.tx * .35; pz = me.z + me.tz * .35; py = 1.62; lx = so2.x; ly = 1.3; lz = so2.z; }
    else if (md === 'drone') { stAt(w.d - 25, lane + 22, so2); px = so2.x; pz = so2.z; py = 24; lx = me.x; ly = 0; lz = me.z; }
    else { stAt(w.d - 4.8, lane + .3, so2); stAt(w.d + 12, lane, so3); px = so2.x; pz = so2.z; py = 2.1; lx = so3.x; ly = .9; lz = so3.z; }
    const k = w.camP ? 1 - Math.exp(-dt * (md === 'ego' ? 10 : 3.2)) : 1;
    if (!w.camP || Math.hypot(w.camP.x - px, w.camP.z - pz) > 60) w.camP = { x: px, y: py, z: pz, lx, ly, lz };
    const C = w.camP; C.x += (px - C.x) * k; C.y += (py - C.y) * k; C.z += (pz - C.z) * k; C.lx += (lx - C.lx) * k; C.ly += (ly - C.ly) * k; C.lz += (lz - C.lz) * k;
    cam.position.set(C.x, C.y, C.z); cam.lookAt(C.lx, C.ly, C.lz);
    w.sun.position.set(me.x + w.sunDir.x * 150, w.sunDir.y * 150, me.z + w.sunDir.z * 150); w.sun.target.position.set(me.x, 0, me.z);
    w.fanT += dt; if (w.fanT > 1 / 30) { w.fanT = 0; stFans(w, now, false); }
    if (p.board) stDrawBoard(w, p.board);
    w.ren.render(w.scene, cam);
    adapt(w, dt);
  }
  async function showStadium() {
    const host = hostEl(), pl = plEl();
    pl.classList.add('v3d', 'v3dload'); pl.dataset.load = '🏟 Stadion wird gebaut …';
    dispose();
    try {
      T = await loadThree(); if (!PX() || !PX().stadium) return;
      await new Promise(r => setTimeout(r, 30)); if (W) return;
      const w = buildStadium(host); w.d = PX().dist || 0; w.on = true; resize(); w.lastT = performance.now(); w.raf = requestAnimationFrame(stFrame);
    } catch (e) { console.error(e); dispose(); pl.classList.remove('v3d'); toast('3D nicht verfügbar: ' + (e.message || e), 3500); }
    finally { pl.classList.remove('v3dload'); }
  }
  window.W3D = {
    _w: () => W,
    // Höhen für GPX-Punkte aus dem Geländemodell (für Routen ohne Höhendaten)
    async elevations(pts, prog) { let k = tilesFor(pts, 12, 150); if (k.length > 90) k = tilesFor(pts, 11, 150); const s = await loadKeys(k, prog); return s ? pts.map(p => s(p[0], p[1])) : null; },
    open(route) {
      if (!isW()) { const b = document.getElementById('pl3d'); if (b) b.style.display = route ? '' : 'none'; }
      label(); show(route);
    },
    // Laufband: 400-m-Stadion statt GPX-Route (window.WKP.stadium)
    stadium() { label(); showStadium(); },
    close() { dispose(); for (const id of ['player', 'wkp']) { const pl = document.getElementById(id); pl && pl.classList.remove('v3d', 'v3dload'); } },
    cycle() {
      const i = MODES.indexOf(mode()); S.view3d = MODES[(i + 1) % MODES.length]; save(); label();
      if (PX() && PX().route) show(PX().route);
      toast({ off: 'Ansicht: Karte & Profil', chase: '3D: Kamera hinter dir', drone: '3D: Weitblick von oben', ego: '3D: aus deiner Sicht' }[S.view3d], 1500);
    }
  };
  document.addEventListener('visibilitychange', () => { if (W && W.on && !document.hidden) W.lastT = performance.now(); });
})();
