'use strict';
// ===== Pedalwerk 3D =====
// Baut aus der GPX-Route eine 3D-Welt (Straße, Gelände, Wald, Himmel) und lässt dich
// darin fahren. Läuft hinter der Player-Oberfläche; Position kommt aus P.dist.
// Three.js (r128) wird beim ersten Öffnen vom CDN geladen – wie Leaflet für die Karte.
(function () {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const MODES = ['off', 'chase', 'ego'];
  const LABEL = { off: '🗺 Karte', chase: '🏔 3D', ego: '👀 Ego' };
  let T = null, LP = null;          // THREE, Lade-Promise
  let W = null;                     // aktuelle Welt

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
  const mode = () => (MODES.includes(S.view3d) ? S.view3d : 'chase');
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
  function buildPath(r) {
    const p0 = r.pts[0], k = Math.cos(p0[0] * Math.PI / 180);
    const step = r.dist > 80000 ? 8 : r.dist > 30000 ? 6 : 5, n = Math.max(2, Math.floor(r.dist / step) + 1);
    const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const q = posAt(r, Math.min(r.dist, i * step));
      X[i] = (q[1] - p0[1]) * 111320 * k; Z[i] = -(q[0] - p0[0]) * 110540; Y[i] = q[2] || 0;
    }
    const smooth = (A, w) => { const B = new Float32Array(A.length); for (let i = 0; i < A.length; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(A.length - 1, i + w); j++) { s += A[j]; c++; } B[i] = s / c; } return B; };
    return { X: smooth(X, 3), Y: smooth(Y, Math.round(40 / step)), Z: smooth(Z, 3), n, step, len: r.dist };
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
    const D = new Float32Array(nx * nz).fill(1e9), H = new Float32Array(nx * nz);
    for (let i = 0; i < pa.n; i++) {
      const gx = Math.round((pa.X[i] - x0) / cs), gz = Math.round((pa.Z[i] - z0) / cs), k = gz * nx + gx;
      const d = Math.hypot(gx * cs + x0 - pa.X[i], gz * cs + z0 - pa.Z[i]); if (d < D[k]) { D[k] = d; H[k] = pa.Y[i]; }
    }
    const dg = cs * Math.SQRT2, rel = (k, j, w) => { if (D[j] + w < D[k]) { D[k] = D[j] + w; H[k] = H[j]; } };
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
    return { x0, z0, cs, nx, nz, D, H: B, hash, HC };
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
    out.d = bd; out.y = by; return out;
  }
  const NR = { d: 0, y: 0 };
  function groundInfo(w, x, z) {
    const F = w.F; let d = bil(F, F.D, x, z), hr = bil(F, F.H, x, z);
    if (d < 90) { nearRoad(w.pa, F, x, z, NR); if (NR.d < d + 15) { d = NR.d; hr = NR.y * (1 - sst(6, 80, d)) + hr * sst(6, 80, d); } }
    const n = fbm(x / 520, z / 520, 5) - .45, region = .5 + fbm(x / 2600 + 9, z / 2600 - 3, 2);
    const amp = (10 + 45 * region * region) * sst(6, 170, d);
    const bump = (vnoise(x / 23, z / 23) - .5) * 1.8 * sst(6, 30, d);
    return { h: (d < 6 ? hr - .3 : hr - .3 + amp * n * 2 + bump), d, forest: sst(.48, .62, fbm(x / 340 + 40, z / 340 + 11, 4)) };
  }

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
  const texAsphalt = () => canvasTex(256, 512, (g, w, h) => {
    speckle(g, w, h, '#4a4d52', 9000, ['#3a3c40', '#5b5e63', '#2f3134', '#66696e'], [1, 2.2]);
    g.fillStyle = '#e9e9e4'; g.fillRect(10, 0, 7, h); g.fillRect(w - 17, 0, 7, h);
    g.fillRect(w / 2 - 3, 0, 6, h * .42);
  });
  const texGravel = () => canvasTex(256, 256, (g, w, h) => speckle(g, w, h, '#8b7b62', 7000, ['#a08f74', '#6d604c', '#b7a88e', '#7a6b55'], [1.2, 3]));
  const texGrass = () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgba(${v * .82 | 0},${v},${v * .7 | 0},${.18 + Math.random() * .3})`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y - 2 - Math.random() * 5); g.stroke(); }
  });
  function texBanner(txt, col) {
    return canvasTex(512, 96, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 58px system-ui,-apple-system,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); });
  }
  const texCloud = () => canvasTex(256, 128, (g, w, h) => {
    for (let i = 0; i < 18; i++) { const x = 40 + Math.random() * (w - 80), y = 50 + Math.random() * 40, r = 18 + Math.random() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  });

  /* ---------- Geometrie-Helfer ---------- */
  function merge(parts) { // parts: [{geo, color, m(Matrix4)}] → eine Geometrie mit Vertexfarben
    let n = 0; const gs = parts.map(p => { const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()); if (p.m) g.applyMatrix4(p.m); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    gs.forEach((g, i) => {
      const c = new T.Color(parts[i].color), P = g.attributes.position, gr = parts[i].grad; pos.set(P.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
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
      { geo: new T.CylinderGeometry(.18, .28, 2.2, 8), color: '#5a3f2a', m: M4(0, 1.1, 0), grad: [.6, 1] },
      { geo: new T.ConeGeometry(2.6, 4.2, 16, 1, true), color: '#2c5a32', m: M4(0, 3.6, 0), grad: [.45, 1] },
      { geo: new T.ConeGeometry(2.0, 3.6, 16, 1, true), color: '#33683a', m: M4(0, 5.6, 0, 1, 1, 1, .4), grad: [.5, 1.05] },
      { geo: new T.ConeGeometry(1.3, 3.0, 16), color: '#3b7442', m: M4(0, 7.5, 0, 1, 1, 1, .9), grad: [.55, 1.15] }]);
    const leaf = merge([
      { geo: new T.CylinderGeometry(.2, .32, 3.2, 8), color: '#5e4630', m: M4(0, 1.6, 0), grad: [.6, 1] },
      { geo: jitter(new T.IcosahedronGeometry(2.6, 3), .35, 3), color: '#4b7d33', m: M4(0, 4.6, 0, 1, .85, 1), grad: [.5, 1.1] },
      { geo: jitter(new T.IcosahedronGeometry(1.9, 2), .35, 7), color: '#5a8c3a', m: M4(1.2, 5.6, .5), grad: [.6, 1.15] },
      { geo: jitter(new T.IcosahedronGeometry(1.7, 2), .35, 11), color: '#447530', m: M4(-1.1, 5.2, -.6), grad: [.55, 1.1] }]);
    const bush = merge([{ geo: jitter(new T.IcosahedronGeometry(1, 2), .4, 5), color: '#4f7f36', m: M4(0, .5, 0, 1.2, .8, 1.2), grad: [.55, 1.1] }]);
    const rock = merge([{ geo: jitter(new T.DodecahedronGeometry(1, 0), .45, 2), color: '#8a8a84', m: M4(0, .3, 0, 1.3, .7, 1) }]);
    return { fir, leaf, bush, rock };
  }

  /* ---------- Fahrer ---------- */
  function makeRider(ghost) {
    const g = new T.Group(), mats = {};
    const mat = (c, rough = .7) => mats[c] || (mats[c] = ghost ? new T.MeshLambertMaterial({ color: '#dfe6ff', transparent: true, opacity: .38, depthWrite: false }) : new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: c === '#c9ccd1' ? .6 : 0 }));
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
  function sky(w) {
    const SUN = new T.Vector3(-.45, .42, -.78).normalize(); w.sunDir = SUN;
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: SUN }, top: { value: new T.Color('#3d7fd6') }, hor: { value: new T.Color('#cfe2f2') } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 sun,top,hor;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,top,pow(h,.55));float s=max(dot(vP,sun),0.);c+=vec3(1.,.9,.7)*(pow(s,600.)*3.+pow(s,12.)*.25);if(vP.y<0.)c=mix(hor,vec3(.55,.62,.55),min(-vP.y*4.,1.));gl_FragColor=vec4(c,1.);}'
    });
    w.sky = new T.Mesh(new T.SphereGeometry(4500, 32, 16), mat); w.sky.renderOrder = -1; w.scene.add(w.sky);
    // Bergkette am Horizont
    const N = 220, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, r = 3700, h = 120 + 420 * Math.pow(fbm(Math.cos(a) * 3 + 7, Math.sin(a) * 3 + 2, 5), 2.2) + 140 * fbm(a * 9, 1.3, 3);
      pos.push(Math.cos(a) * r, -200, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); mg.setIndex(idx);
    const cols = []; for (let i = 0; i <= N; i++) cols.push(.62, .7, .78, .55, .63, .74); mg.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    w.mount = new T.Mesh(mg, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })); w.mount.renderOrder = -1; w.scene.add(w.mount);
    // Wolken
    const ct = texCloud(); w.clouds = new T.Group();
    for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: ct, fog: false, transparent: true, opacity: .75 + Math.random() * .2, depthWrite: false })); const a = Math.random() * 6.28, r = 600 + Math.random() * 2600; s.position.set(Math.cos(a) * r, 520 + Math.random() * 420, Math.sin(a) * r); const sc = 380 + Math.random() * 520; s.scale.set(sc, sc / 2, 1); w.clouds.add(s); }
    w.scene.add(w.clouds);
  }
  function buildWorld(r, host) {
    const w = W = { r, pa: buildPath(r), q: isTouch() ? 'mittel' : 'hoch', d: 0, v: 0, camP: null, lastT: performance.now(), frames: [], pr: 1 };
    w.F = buildField(w.pa);
    const ren = w.ren = new T.WebGLRenderer({ antialias: w.q === 'hoch', powerPreference: 'high-performance' });
    w.pr = Math.min(window.devicePixelRatio || 1, w.q === 'hoch' ? 2 : 1.5); ren.setPixelRatio(w.pr);
    ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(ren.domElement);
    const sc = w.scene = new T.Scene(); sc.fog = new T.Fog('#cfe2f2', 260, 3100);
    w.cam = new T.PerspectiveCamera(60, 1, .2, 6000);
    sky(w);
    sc.add(new T.HemisphereLight('#cfe6ff', '#4a5a32', .62));
    const sun = w.sun = new T.DirectionalLight('#fff3df', 1.55); sun.castShadow = true;
    const sm = w.q === 'hoch' ? 2048 : 1024; sun.shadow.mapSize.set(sm, sm);
    Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 500 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
    sc.add(sun, sun.target);
    // Straße + Bankett
    addRibbon(w, 8.6, .02, null, 6, new T.MeshStandardMaterial({ map: texGravel(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })).material.map.repeat.set(2, 1);
    addRibbon(w, 6, .07, texAsphalt(), 12);
    addArch(w, Math.min(18, w.pa.len / 2), 'START', '#ff6b2c'); addArch(w, w.pa.len - 4, 'ZIEL', '#22a05a');
    (typeof findClimbs === 'function' ? findClimbs(r) : []).forEach(c => { addArch(w, c.d0, '⛰ ' + c.cat.n, '#c0392b'); addArch(w, c.d1, 'GIPFEL', '#2b6cb0'); });
    addKmPosts(w);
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
    for (const [k, n] of [['fir', cap], ['leaf', cap * .7 | 0], ['bush', 2500], ['rock', 700]]) {
      const im = new T.InstancedMesh(tgeo[k], tm, n); im.castShadow = k !== 'rock' && k !== 'bush'; im.receiveShadow = true; im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); im.count = 0; im.frustumCulled = false; sc.add(im); w.inst[k] = im;
    }
    // Fahrer + Geist
    w.me = makeRider(false); sc.add(w.me.g);
    w.gh = makeRider(true); w.gh.g.visible = false; sc.add(w.gh.g);
    w.crank = 0; w.ghCrank = 0;
    regen(w, at(w.pa, 0, {}));
    return w;
  }
  function fillTerrain(w, mesh, base, cx, cz, drop, hole) {
    const g = mesh.geometry, P0 = g.attributes.position, A = P0.array, C = g.attributes.color.array, U = g.attributes.uv.array, B = base;
    const info = new Float32Array(P0.count * 2);
    for (let i = 0; i < P0.count; i++) {
      const x = B[i * 3] + cx, z = B[i * 3 + 2] + cz, gi = groundInfo(w, x, z);
      A[i * 3] = B[i * 3]; A[i * 3 + 1] = gi.h - (hole && Math.abs(x - hole.x) < hole.r && Math.abs(z - hole.z) < hole.r ? 40 : drop); A[i * 3 + 2] = B[i * 3 + 2]; U[i * 2] = x / 18; U[i * 2 + 1] = z / 18; info[i * 2] = gi.d; info[i * 2 + 1] = gi.forest;
    }
    P0.needsUpdate = true; g.attributes.uv.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    const N = g.attributes.normal.array;
    for (let i = 0; i < P0.count; i++) {
      const x = B[i * 3] + cx, z = B[i * 3 + 2] + cz, d = info[i * 2], f = info[i * 2 + 1], ny = N[i * 3 + 1];
      const m = fbm(x / 90, z / 90, 3), dry = sst(.55, .75, fbm(x / 400 + 3, z / 400 - 8, 3));
      let r = .36 + m * .12 + dry * .18, gg = .55 + m * .12 + dry * .05, b = .22 + m * .05;
      r *= 1 - f * .35; gg *= 1 - f * .25; b *= 1 - f * .3;
      const rock = sst(.86, .74, ny); r += (.5 - r) * rock; gg += (.49 - gg) * rock; b += (.45 - b) * rock;
      const sh = sst(7.5, 5, d); r += (.55 - r) * sh; gg += (.48 - gg) * sh; b += (.38 - b) * sh;
      C[i * 3] = r; C[i * 3 + 1] = gg; C[i * 3 + 2] = b;
    }
    g.attributes.color.needsUpdate = true;
    mesh.position.set(cx, 0, cz);
  }
  function regen(w, o) {
    const cx = Math.round(o.x / 50) * 50, cz = Math.round(o.z / 50) * 50; w.tc = { x: cx, z: cz };
    fillTerrain(w, w.terrain, w.base, cx, cz, 0);
    fillTerrain(w, w.far, w.farBase, Math.round(cx / 200) * 200, Math.round(cz / 200) * 200, 2.5, { x: cx, z: cz, r: w.TS / 2 - 100 });
    // Bäume streuen
    const cell = w.q === 'hoch' ? 11 : 15, half = w.TS / 2 - 20, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), col = new T.Color();
    const cnt = { fir: 0, leaf: 0, bush: 0, rock: 0 };
    const put = (k, x, y, z, sc, ry, tint) => { const im = w.inst[k]; if (cnt[k] >= im.instanceMatrix.count) return; e.set(0, ry, 0); q.setFromEuler(e); v.set(x, y, z); s.set(sc, sc * (.85 + tint * .3), sc); m4.compose(v, q, s); im.setMatrixAt(cnt[k], m4); col.setRGB(.82 + tint * .3, .85 + tint * .25, .8 + tint * .2); im.setColorAt(cnt[k], col); cnt[k]++; };
    const gx0 = Math.floor((cx - half) / cell), gx1 = Math.floor((cx + half) / cell), gz0 = Math.floor((cz - half) / cell), gz1 = Math.floor((cz + half) / cell);
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const h1 = hash(gx, gz), h2 = hash(gx + 71, gz - 13), x = (gx + h2) * cell, z = (gz + hash(gx - 7, gz + 29)) * cell;
      const fo = sst(.48, .62, fbm(x / 340 + 40, z / 340 + 11, 4)), p = .03 + fo * .85;
      if (h1 > p && h1 > .992) { /* vereinzelte Steine */ const gi = groundInfo(w, x, z); if (gi.d > 9) put('rock', x, gi.h, z, .5 + h2 * 1.4, h1 * 9, h2); continue; }
      if (h1 > p) { if (h1 < p + .02) { const gi = groundInfo(w, x, z); if (gi.d > 8) put('bush', x, gi.h, z, .6 + h2, h2 * 6, h1); } continue; }
      const gi = groundInfo(w, x, z); if (gi.d < 12 + h2 * 6) continue;
      const conifer = fbm(x / 700 - 5, z / 700 + 5, 2) + (h2 - .5) * .3 > .5;
      put(conifer ? 'fir' : 'leaf', x, gi.h - .2, z, .75 + h2 * .7, h1 * 20, hash(gx * 3, gz * 5));
    }
    for (const k in w.inst) { const im = w.inst[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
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
    if (!P || !P.route) return;
    const running = !!P.run;
    // geglättete Position (P.dist springt alle 250 ms)
    const target = P.dist || 0; const err = target - w.d;
    if (Math.abs(err) > 60) w.d = target; else { w.v += ((running ? Math.max(0, err * 2.2) : 0) - w.v) * Math.min(1, dt * 2.5); w.d += w.v * dt; if (w.d > target + 3) w.d = target + 3; }
    const lane = 1.3, me = Object.assign({}, placeRider(w, w.me, w.d, lane)), spd = w.v;
    w.crank += ((typeof fresh === 'function' && fresh() && BT.cad) ? BT.cad : running && spd > .5 ? 82 : 0) / 60 * Math.PI * 2 * dt; w.me.pose(w.crank);
    w.me.wheels.forEach(x => x.rotation.x += spd / .34 * dt);
    // Geist (Bestfahrt)
    const gh = P.ghost && P.recSec != null ? P.ghost[Math.min(P.recSec, P.ghost.length - 1)] : null;
    w.gh.g.visible = gh != null && Math.abs(gh - w.d) < 400;
    if (w.gh.g.visible) { w.ghD = w.ghD == null ? gh : w.ghD + (gh - w.ghD) * Math.min(1, dt * 2); placeRider(w, w.gh, w.ghD, .35); w.ghCrank += (running ? 85 : 0) / 60 * 6.283 * dt; w.gh.pose(w.ghCrank); }
    // Gelände nachziehen
    if (Math.hypot(me.x - w.tc.x, me.z - w.tc.z) > 420) regen(w, me);
    // Kamera
    const md = mode(), cam = w.cam, rx = -me.tz, rz = me.tx;
    w.me.g.visible = md !== 'ego';
    let px, py, pz, lx, ly, lz;
    if (md === 'ego') { at(w.pa, w.d + 25, o2); px = me.x + rx * lane + me.tx * .35; pz = me.z + rz * lane + me.tz * .35; py = me.y + 1.62; lx = o2.x + rx * lane; ly = o2.y + 1.3; lz = o2.z + rz * lane; }
    else { at(w.pa, Math.max(0, w.d - 4.6), o2); at(w.pa, w.d + 12, o3); px = o2.x + rx * (lane + .25); pz = o2.z + rz * (lane + .25); py = Math.max(o2.y, me.y) + 2.0; lx = o3.x + rx * lane; ly = o3.y + .9; lz = o3.z + rz * lane; }
    const k = w.camP ? 1 - Math.exp(-dt * (md === 'ego' ? 10 : 3.2)) : 1;
    if (!w.camP || Math.hypot(w.camP.x - px, w.camP.z - pz) > 40) w.camP = { x: px, y: py, z: pz, lx, ly, lz };
    const C = w.camP; C.x += (px - C.x) * k; C.y += (py - C.y) * k; C.z += (pz - C.z) * k; C.lx += (lx - C.lx) * k; C.ly += (ly - C.ly) * k; C.lz += (lz - C.lz) * k;
    const gy = groundInfo(w, C.x, C.z).h; if (C.y < gy + 1.2) C.y = gy + 1.2;
    cam.position.set(C.x, C.y, C.z); cam.lookAt(C.lx, C.ly, C.lz);
    w.sky.position.copy(cam.position); w.mount.position.set(cam.position.x, me.y - 60, cam.position.z); w.clouds.position.set(w.tc.x * .6, me.y, w.tc.z * .6);
    w.sun.position.set(me.x + w.sunDir.x * 200, me.y + w.sunDir.y * 200, me.z + w.sunDir.z * 200); w.sun.target.position.set(me.x, me.y, me.z);
    w.ren.render(w.scene, cam);
    adapt(w, dt);
  }
  // Leistung: bei Ruckeln automatisch Auflösung bzw. Schatten reduzieren
  function adapt(w, dt) {
    w.frames.push(dt); if (w.frames.length < 90) return;
    const avg = w.frames.reduce((a, b) => a + b, 0) / w.frames.length; w.frames = [];
    if (avg > .028) {
      if (w.pr > 1) { w.pr = Math.max(1, w.pr - .25); w.ren.setPixelRatio(w.pr); resize(); }
      else if (w.ren.shadowMap.enabled) { w.ren.shadowMap.enabled = false; w.scene.traverse(m => { if (m.material) [].concat(m.material).forEach(x => x.needsUpdate = true); }); }
      else if (w.pr > .7) { w.pr -= .15; w.ren.setPixelRatio(w.pr); resize(); }
    }
  }
  function resize() { if (!W || !W.ren) return; const el = W.ren.domElement.parentElement, wd = el.clientWidth || innerWidth, ht = el.clientHeight || innerHeight; W.ren.setSize(wd, ht, false); W.cam.aspect = wd / ht; W.cam.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  /* ---------- An/Aus ---------- */
  function dispose() {
    if (!W) return; W.on = false; cancelAnimationFrame(W.raf);
    try { W.scene.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); W.ren.dispose(); W.ren.forceContextLoss && W.ren.forceContextLoss(); } catch (e) { }
    W.ren.domElement.remove(); W = null;
  }
  function label() { const b = document.getElementById('pl3d'); if (b) b.textContent = LABEL[mode()]; }
  async function show(route) {
    const host = document.getElementById('pl3dWrap'), pl = document.getElementById('player');
    if (!route || mode() === 'off') { dispose(); pl.classList.remove('v3d'); return; }
    pl.classList.add('v3d', 'v3dload');
    if (W && W.r === route) { W.camP = null; pl.classList.remove('v3dload'); return; }
    dispose();
    try {
      T = await loadThree(); if (!P || P.route !== route || mode() === 'off') return;
      await new Promise(r => setTimeout(r, 30));
      const w = buildWorld(route, host); w.d = P.dist || 0; w.on = true; resize(); w.lastT = performance.now(); w.raf = requestAnimationFrame(frame);
    } catch (e) {
      console.error(e); dispose(); pl.classList.remove('v3d'); S.view3d = 'off'; label();
      toast('3D nicht verfügbar: ' + (e.message || e), 3500);
    } finally { pl.classList.remove('v3dload'); }
  }
  window.W3D = {
    _w: () => W,
    open(route) {
      const b = document.getElementById('pl3d'); if (b) b.style.display = route ? '' : 'none';
      label(); show(route);
    },
    close() { dispose(); const pl = document.getElementById('player'); pl && pl.classList.remove('v3d', 'v3dload'); },
    cycle() {
      const i = MODES.indexOf(mode()); S.view3d = MODES[(i + 1) % MODES.length]; save(); label();
      if (P && P.route) show(P.route);
      toast({ off: 'Ansicht: Karte & Profil', chase: '3D: Kamera hinter dir', ego: '3D: aus deiner Sicht' }[S.view3d], 1500);
    }
  };
  document.addEventListener('visibilitychange', () => { if (W && W.on && !document.hidden) W.lastT = performance.now(); });
})();
