'use strict';
// ===== Pedalwerk · Kraft =====
// Übernommen aus der Hantelbank-App (07_Hantelbank): Übungsbibliothek, Pläne A/B, freies Training, Supersätze,
// EMOM/AMRAP, Pausenuhr, Gewichtsvorschläge, Verlauf, Auswertung und CSV-Export für die Shiny-App.
// Neu: Belastung nach Foster (Session-RPE): Anstrengung der ganzen Einheit auf der CR-10-Skala × Dauer in Minuten
// = Belastung in Einheiten (AU). Foster et al. 2001, J Strength Cond Res 15:109–115; Übersicht: Haddad et al. 2017,
// Front Neurosci 11:612. Monotonie = Mittel der Tagesbelastung ÷ Standardabweichung (7 Tage), Beanspruchung = Wochenlast × Monotonie.
// Die Kraft-Belastung wird bewusst nicht mit Rad und Laufband (TSS) verrechnet.
// Daten: Einheiten in S.kraft (wie Logbuch: Backup und Dropbox-Abgleich), getauschte Übungen in S.kSwaps,
// das laufende Training nur auf diesem Gerät (localStorage), damit es nicht zwischen Geräten hin- und herspringt.
(function () {
  /* ================= Übungsbibliothek ================= */
  const GRP = { BV: 'Beine vorn', BH: 'Beine hinten/Po', WA: 'Waden', BR: 'Brust', RU: 'Rücken', SC: 'Schultern', AR: 'Arme', RM: 'Rumpf', GK: 'Ganzkörper' };
  const PATL = { knie: 'Beine (Knie-dominant)', huefte: 'Hüfte / Gesäß', push: 'Drücken', pull: 'Rudern / Ziehen', schulter: 'Schulter / Nacken', arme: 'Arme', core: 'Rumpf', waden: 'Waden', kondi: 'Kondition' };
  const LIB = [];
  function E(id, name, g, pat, equip, type, o = {}) { LIB.push({ id, name, g, pat, equip, type, side: !!o.side, step: o.step || 2, loaded: !!o.loaded, cue: o.cue || '', w0: o.w0 || '' }); }
  E('goblet_squat', 'Goblet Squat', 'BV', 'knie', 'KH / Kettlebell', 'wr', { cue: 'Hantel vor der Brust, Fersen bleiben unten' });
  E('bulgarian_split', 'Bulgarian Split Squat', 'BV', 'knie', 'KH + Bank', 'wr', { side: 1, cue: 'Hinterer Fuß auf der Bank, gerade nach unten' });
  E('lunge_back', 'Ausfallschritt rückwärts', 'BV', 'knie', 'KH', 'wr', { side: 1, cue: 'Großer Schritt zurück, vordere Ferse drückt' });
  E('split_squat', 'Split Squat (statisch)', 'BV', 'knie', 'KH', 'wr', { side: 1, cue: 'Wie Ausfallschritt, aber Füße bleiben stehen' });
  E('step_up', 'Step-up auf die Bank', 'BV', 'knie', 'KH + Bank', 'wr', { side: 1, cue: 'Mit dem oberen Bein hochdrücken, Bank stabil' });
  E('lateral_lunge', 'Seitlicher Ausfallschritt', 'BV', 'knie', 'KH', 'wr', { side: 1, cue: 'Hüfte nach hinten, Standbein bleibt gebeugt' });
  E('sumo_goblet', 'Sumo-Goblet-Squat', 'BV', 'knie', 'KH / Kettlebell', 'wr', { cue: 'Breiter Stand, Fußspitzen nach außen' });
  E('pistol_bench', 'Einbeinige Kniebeuge zur Bank', 'BV', 'knie', 'Bank', 'reps', { side: 1, cue: 'Auf die Bank setzen, ohne Schwung aufstehen' });
  E('rdl', 'Rumänisches Kreuzheben', 'BH', 'huefte', 'Langhantel', 'wr', { step: 2.5, cue: 'Hüfte nach hinten, Rücken gerade, Stange am Bein' });
  E('rdl_single', 'Einbeiniges Rumänisches Kreuzheben', 'BH', 'huefte', 'KH', 'wr', { side: 1, cue: 'Hüfte nach hinten, Becken bleibt gerade' });
  E('deadlift', 'Kreuzheben', 'BH', 'huefte', 'Langhantel', 'wr', { step: 2.5, cue: 'Spannung aufbauen, Rücken neutral, aus den Beinen drücken' });
  E('hip_thrust', 'Hip Thrust', 'BH', 'huefte', 'Langhantel + Bank', 'wr', { step: 2.5, cue: 'Kinn zur Brust, oben Po anspannen' });
  E('hip_thrust_single', 'Einbeiniger Hip Thrust', 'BH', 'huefte', 'Bank', 'wr', { side: 1, cue: 'Becken waagerecht halten' });
  E('glute_bridge', 'Glute Bridge', 'BH', 'huefte', 'Körpergewicht / KH', 'wr', { cue: 'Rücken am Boden, Hüfte hoch, oben anspannen' });
  E('kb_swing', 'Kettlebell-Swing', 'BH', 'huefte', 'Kettlebell', 'wr', { step: 4, w0: 12, cue: 'Kraft aus der Hüfte, nur bis Brusthöhe' });
  E('kb_swing_1', 'Einarmiger Kettlebell-Swing', 'BH', 'huefte', 'Kettlebell', 'wr', { side: 1, step: 4, cue: 'Schulter bleibt stabil, nur bis Brusthöhe' });
  E('calf_raise', 'Wadenheben einbeinig', 'WA', 'waden', 'KH', 'wr', { side: 1, cue: 'Ganz hoch, unten dehnen, an der Wand festhalten' });
  E('bench_db', 'Kurzhantel-Bankdrücken', 'BR', 'push', 'KH + Bank', 'wr', { cue: 'Schulterblätter zusammen, Ellbogen ca. 45°' });
  E('incline_db', 'Schrägbankdrücken', 'BR', 'push', 'KH + Bank', 'wr', { cue: 'Lehne ca. 30°, senkrecht nach oben' });
  E('floor_press', 'Bodendrücken (Floor Press)', 'BR', 'push', 'KH', 'wr', { cue: 'Ellbogen berühren kurz den Boden' });
  E('bench_bb', 'Langhantel-Bankdrücken', 'BR', 'push', 'Langhantel + Bank', 'wr', { step: 2.5, cue: 'Nur mit Safety-Ständern oder Spotter' });
  E('fly_db', 'Fliegende liegend', 'BR', 'push', 'KH + Bank', 'wr', { step: 1, cue: 'Ellbogen leicht gebeugt, Bogen bis auf Brusthöhe' });
  E('pushup', 'Liegestütz', 'BR', 'push', 'Körpergewicht', 'reps', { cue: 'Körper als Brett, Ellbogen ca. 45°' });
  E('pushup_feet', 'Liegestütz, Füße erhöht', 'BR', 'push', 'Körpergewicht + Bank', 'reps', { cue: 'Füße auf der Bank, Körper bleibt gerade' });
  E('pushup_narrow', 'Enge Liegestütz', 'AR', 'push', 'Körpergewicht', 'reps', { cue: 'Hände unter der Brust, Ellbogen am Körper' });
  E('row_1arm', 'Einarmiges Rudern', 'RU', 'pull', 'KH + Bank', 'wr', { side: 1, cue: 'Rücken flach, Ellbogen zur Hüfte' });
  E('row_bb', 'Langhantel-Rudern vorgebeugt', 'RU', 'pull', 'Langhantel', 'wr', { step: 2.5, cue: 'Oberkörper still, Stange zum Bauchnabel' });
  E('row_chest', 'Brustgestütztes Rudern', 'RU', 'pull', 'KH + Schrägbank', 'wr', { cue: 'Brust auf der Lehne, Schulterblätter zusammen' });
  E('pullover', 'Kurzhantel-Pullover', 'RU', 'pull', 'KH + Bank', 'wr', { cue: 'Arme fast gestreckt, Bogen hinter den Kopf' });
  E('superman', 'Superman (Rückenstrecker)', 'RU', 'pull', 'Körpergewicht', 'reps', { cue: 'Arme und Beine kontrolliert heben, kurz halten' });
  E('reverse_fly', 'Reverse Fly (vorgebeugt)', 'SC', 'schulter', 'KH', 'wr', { step: 1, cue: 'Hintere Schulter, Arme seitlich anheben' });
  E('lateral_raise', 'Seitheben', 'SC', 'schulter', 'KH', 'wr', { step: 1, cue: 'Nur bis Schulterhöhe, kein Schwung' });
  E('front_raise', 'Frontheben (bis Schulterhöhe)', 'SC', 'schulter', 'KH', 'wr', { step: 1, cue: 'Nur bis Schulterhöhe' });
  E('shrug', 'Schulterzucken', 'SC', 'schulter', 'KH / Langhantel', 'wr', { cue: 'Schultern gerade hoch, oben kurz halten' });
  E('curl_db', 'Bizeps-Curl', 'AR', 'arme', 'KH', 'wr', { cue: 'Ellbogen am Körper, ohne Schwung' });
  E('hammer_curl', 'Hammer-Curl', 'AR', 'arme', 'KH', 'wr', { cue: 'Daumen zeigen nach oben' });
  E('curl_bb', 'Langhantel-Curl', 'AR', 'arme', 'Langhantel', 'wr', { step: 2.5, cue: 'Ellbogen am Körper, Oberkörper still' });
  E('tri_ext', 'Trizepsdrücken liegend', 'AR', 'arme', 'KH + Bank', 'wr', { cue: 'Oberarme senkrecht, nur Unterarme bewegen' });
  E('kickback', 'Trizeps-Kickback', 'AR', 'arme', 'KH', 'wr', { step: 1, cue: 'Oberarm parallel zum Körper, Arm strecken' });
  E('dips_bench', 'Dips an der Bank', 'AR', 'arme', 'Bank', 'reps', { cue: 'Rücken nah an der Bank, nicht zu tief' });
  E('dead_bug', 'Dead Bug', 'RM', 'core', 'Körpergewicht', 'reps', { side: 1, cue: 'Unterer Rücken bleibt am Boden' });
  E('side_plank', 'Seitstütz', 'RM', 'core', 'Körpergewicht', 'hold', { side: 1, cue: 'Gerade Linie, Ellbogen unter der Schulter' });
  E('plank', 'Unterarmstütz (Plank)', 'RM', 'core', 'Körpergewicht', 'hold', { cue: 'Bauch und Po fest, kein Hohlkreuz' });
  E('bird_dog', 'Bird Dog', 'RM', 'core', 'Körpergewicht', 'reps', { side: 1, cue: 'Rücken ruhig, Arm und Gegenbein strecken' });
  E('hollow', 'Hollow Hold', 'RM', 'core', 'Körpergewicht', 'hold', { cue: 'Unterer Rücken am Boden, Beine so tief wie möglich' });
  E('leg_raise', 'Beinheben liegend', 'RM', 'core', 'Körpergewicht', 'reps', { cue: 'Rücken am Boden, Beine langsam senken' });
  E('bicycle', 'Bicycle Crunch', 'RM', 'core', 'Körpergewicht', 'reps', { cue: 'Langsam, Ellbogen zum Gegenknie' });
  E('russian_twist', 'Russian Twist', 'RM', 'core', 'Kettlebell / KH', 'wr', { cue: 'Oberkörper leicht zurück, Rumpf dreht' });
  E('suitcase', 'Suitcase Hold', 'RM', 'core', 'KH / Kettlebell', 'hold', { side: 1, loaded: 1, w0: 15, cue: 'Schultern gleich hoch, nicht zur Seite ziehen lassen' });
  E('kb_clean', 'Kettlebell Clean', 'GK', 'kondi', 'Kettlebell', 'wr', { side: 1, step: 4, cue: 'Kettlebell eng am Körper in die Rack-Position' });
  E('burpee', 'Burpee (ohne Sprung)', 'GK', 'kondi', 'Körpergewicht', 'reps', { cue: 'Ohne Sprung nach oben, Decke beachten' });
  E('mountain_climber', 'Mountain Climber', 'GK', 'kondi', 'Körpergewicht', 'reps', { cue: 'Hüfte tief, schnell und kontrolliert' });
  const EX = Object.fromEntries(LIB.map(e => [e.id, e]));

  /* ================= Pläne ================= */
  const WARM = '2 Runden: 10 Goblet Squats (leicht), 10 Hüftbeugen ohne Gewicht, 10 Liegestütz, 10 Swings mit 8 kg';
  const PLANS = {
    A: { name: 'Einheit A', sub: 'Beine · Rücken · Brust · Kondition', warm: WARM, blocks: [
      { id: 'a1', title: 'Block 1 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'bulgarian_split', target: '8–10 pro Bein', lo: 8, hi: 10 }, { ex: 'row_1arm', target: '10 pro Seite', lo: 10, hi: 10 }] },
      { id: 'a2', title: 'Block 2 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'rdl', target: '10 (3 Sek. absenken)', lo: 10, hi: 10 }, { ex: 'bench_db', target: '10–12', lo: 10, hi: 12 }] },
      { id: 'a3', title: 'Block 3 · EMOM 10 Min', kind: 'emom', minutes: 10, slots: [{ ex: 'kb_swing', per: 15, parity: 'odd', w: 12 }, { ex: 'pushup', per: 10, parity: 'even' }] },
      { id: 'a4', title: 'Abschluss', kind: 'superset', rounds: 2, rest: 30, slots: [{ ex: 'dead_bug', target: '8 pro Seite', lo: 8, hi: 8 }, { ex: 'side_plank', target: '30 Sek. pro Seite', secs: 30 }] }] },
    B: { name: 'Einheit B', sub: 'Beine · Gesäß · Schulter-schonend drücken · Kondition', warm: WARM, blocks: [
      { id: 'b1', title: 'Block 1 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'goblet_squat', target: '12–15 (3 Sek. absenken)', lo: 12, hi: 15 }, { ex: 'row_bb', target: '10', lo: 10, hi: 10 }] },
      { id: 'b2', title: 'Block 2 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'hip_thrust', target: '12–15', lo: 12, hi: 15 }, { ex: 'incline_db', target: '10–12', lo: 10, hi: 12 }] },
      { id: 'b3', title: 'Block 3 · AMRAP 10 Min', kind: 'amrap', minutes: 10, slots: [{ ex: 'kb_swing', per: 10, w: 12 }, { ex: 'lunge_back', per: 6 }, { ex: 'pushup', per: 8 }] },
      { id: 'b4', title: 'Abschluss', kind: 'superset', rounds: 2, rest: 30, slots: [{ ex: 'suitcase', target: '30–45 Sek. pro Seite', secs: 30 }, { ex: 'pullover', target: '12', lo: 12, hi: 12 }] }] }
  };
  // modifizierte CR-10-Skala nach Foster (deutsche Anker)
  const CR10 = [[0, 'Ruhe'], [1, 'sehr, sehr leicht'], [2, 'leicht'], [3, 'mittel'], [4, 'etwas schwer'], [5, 'schwer'], [6, ''], [7, 'sehr schwer'], [8, ''], [9, ''], [10, 'maximal']];

  /* ================= Hilfen ================= */
  const pad = n => String(n).padStart(2, '0');
  const today = () => isoDate();
  const fmt = (n, d = 1) => (n == null || n === '' || isNaN(n)) ? '–' : (+n).toLocaleString('de-DE', { maximumFractionDigits: d });
  const num = v => { if (v === '' || v == null) return null; const x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; };
  const e1rm = (w, r) => (w > 0 && r > 0 && r <= 12) ? w * (1 + r / 30) : null;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + pad(s % 60); };
  function weekStart(ds) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDate(d.getTime()); }
  function isoWeek(ds) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); }
  const dateDE = ds => new Date(ds + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  const SES = () => (S.kraft || (S.kraft = []));
  const SW = () => (S.kSwaps || (S.kSwaps = {}));
  const planName = p => PLANS[p] ? PLANS[p].name : p === 'Frei' ? 'Freies Training' : p;
  const loadOf = s => s.rpe != null && s.dur ? s.rpe * s.dur : null;

  /* ================= Speicher ================= */
  const DKEY = 'pedalwerk_kraft_draft';
  let D = null;
  try { D = JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) { D = null; }
  function saveDraft() { try { if (D) localStorage.setItem(DKEY, JSON.stringify(D)); else localStorage.removeItem(DKEY); } catch (e) { toast('Speichern fehlgeschlagen'); } }
  function commit() { save(); }   // Pedalwerk-Speichern: Backup-Spiegel, Dropbox-Abgleich

  /* ================= Historie / Progression ================= */
  const sessionsDesc = ex => SES().filter(s => s.id !== ex).sort((a, b) => (b.start || 0) - (a.start || 0));
  function lastRows(exId, ex) { for (const s of sessionsDesc(ex)) { const r = s.rows.filter(x => x.uebung_id === exId); if (r.length) return { ses: s, rows: r }; } return null; }
  function suggest(slot) {
    const ex = EX[slot.ex], last = lastRows(slot.ex), out = { w: slot.w || ex.w0 || '', up: false, lastTxt: '', lastReps: [], lastSecs: [] };
    if (!last) return out;
    const rows = last.rows.slice().sort((a, b) => (a.runde || 0) - (b.runde || 0));
    out.lastReps = rows.map(r => r.wdh); out.lastSecs = rows.map(r => r.sek);
    if (ex.type === 'wr') {
      const ws = rows.map(r => r.gewicht_kg).filter(x => x != null);
      if (ws.length) { const top = Math.max(...ws); out.w = top; const at = rows.filter(r => r.gewicht_kg === top);
        if (slot.hi && at.length >= 2 && at.every(r => (r.wdh || 0) >= slot.hi)) { out.w = Math.round((top + ex.step) * 100) / 100; out.up = true; } }
      out.lastTxt = rows.map(r => (r.gewicht_kg != null ? fmt(r.gewicht_kg) + ' kg × ' : '') + (r.wdh ?? '–')).join(' · ');
    } else if (ex.type === 'reps') out.lastTxt = rows.map(r => r.wdh ?? '–').join(' · ') + ' Wdh';
    else { const ws = rows.map(r => r.gewicht_kg).filter(x => x != null); if (ws.length) out.w = Math.max(...ws); out.lastTxt = rows.map(r => (r.sek ?? '–') + ' s').join(' · '); }
    out.lastTxt = dateDE(last.ses.date) + ': ' + out.lastTxt;
    return out;
  }
  function bestE1(exId, ex) { let b = 0; for (const s of SES()) { if (s.id === ex) continue; for (const r of s.rows) if (r.uebung_id === exId) { const e = e1rm(r.gewicht_kg, r.wdh); if (e && e > b) b = e; } } return b; }

  /* ================= Entwurf (laufendes Training) ================= */
  function prefill(slot, r, sg) {
    const ex = EX[slot.ex];
    return { w: sg.w === '' ? '' : String(sg.w).replace('.', ','), r: (sg.lastReps[r] != null ? String(sg.lastReps[r]) : (slot.lo != null ? String(slot.lo) : '')), s: (ex.type === 'hold' ? String(sg.lastSecs[r] != null ? sg.lastSecs[r] : (slot.secs || 30)) : '') };
  }
  const makeSlots = (pk, b) => b.slots.map((s, i) => Object.assign({}, s, { ex: SW()[pk + ':' + b.id + ':' + i] || s.ex }));
  function newDraft(pk) {
    const p = PLANS[pk], d = { id: uid(), plan: pk, start: Date.now(), date: today(), blocks: [] };
    for (const b of p.blocks) {
      const slots = makeSlots(pk, b), blk = { id: b.id, title: b.title, kind: b.kind, rest: b.rest || 0, minutes: b.minutes || 0, slots, timer: null };
      if (b.kind === 'superset') { const sgs = slots.map(suggest); blk.rounds = Array.from({ length: b.rounds }, (_, r) => ({ done: false, vals: slots.map((s, i) => prefill(s, r, sgs[i])) })); }
      else { blk.result = { n: 0, w: {} }; slots.forEach(s => { const sg = suggest(s); blk.result.w[s.ex] = sg.w === '' ? '' : String(sg.w).replace('.', ','); }); }
      d.blocks.push(blk);
    }
    return d;
  }
  const newFree = () => ({ id: uid(), plan: 'Frei', start: Date.now(), date: today(), blocks: [] });
  function addExtra(d, exId, rounds = 3) {
    const slot = { ex: exId }, sg = suggest(slot), ex = EX[exId];
    if (ex.type === 'hold') slot.secs = 30; else slot.lo = ex.type === 'wr' ? 8 : 10; slot.hi = ex.type === 'wr' ? 12 : null;
    d.blocks.push({ id: 'x' + uid(), title: ex.name, kind: 'superset', extra: true, rest: 90, minutes: 0, slots: [slot], timer: null, rounds: Array.from({ length: rounds }, (_, r) => ({ done: false, vals: [prefill(slot, r, sg)] })) });
  }

  /* ================= Zeilen und Export (gleiches CSV-Format wie die Hantelbank → Shiny-App läuft weiter) ================= */
  const COLS = ['einheit_id', 'datum', 'plan', 'block_typ', 'block', 'runde', 'uebung_id', 'uebung', 'muskelgruppe', 'bewegungsmuster', 'geraet', 'typ', 'gewicht_kg', 'wdh', 'sek', 'pro_seite', 'volumen_kg', 'runden', 'dauer_min', 'rpe', 'last_au'];
  function mkRow(d, blk, exId, runde, w, r, s, runden) {
    const ex = EX[exId], wn = num(w), rn = num(r), sn = num(s), vol = (ex.type === 'wr' && wn != null && rn != null) ? wn * rn * (ex.side ? 2 : 1) : 0;
    return { einheit_id: d.id, datum: d.date, plan: d.plan, block_typ: blk.extra ? 'frei' : blk.kind, block: blk.title, runde, uebung_id: exId, uebung: ex.name, muskelgruppe: GRP[ex.g], bewegungsmuster: PATL[ex.pat], geraet: ex.equip, typ: ex.type,
      gewicht_kg: wn, wdh: rn, sek: sn, pro_seite: ex.side ? 1 : 0, volumen_kg: Math.round(vol * 10) / 10, runden: runden == null ? '' : runden, dauer_min: '' };
  }
  function draftRows(d, mins) {
    const rows = [];
    for (const blk of d.blocks) {
      if (blk.kind === 'superset') blk.rounds.forEach((rd, ri) => { if (rd.done) blk.slots.forEach((sl, si) => { const v = rd.vals[si]; rows.push(mkRow(d, blk, sl.ex, ri + 1, v.w, v.r, v.s)); }); });
      else { const n = blk.result.n; if (!n) continue;
        blk.slots.forEach(sl => { let cnt = n; if (blk.kind === 'emom') cnt = sl.parity === 'odd' ? Math.ceil(n / 2) : Math.floor(n / 2); if (cnt > 0) rows.push(mkRow(d, blk, sl.ex, 1, blk.result.w[sl.ex], sl.per * cnt, '', n)); }); }
    }
    rows.forEach(r => r.dauer_min = mins);
    return rows;
  }
  function toCSV(rows, cols) { const q = v => { if (v == null) return ''; v = String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '\ufeff' + [cols.join(',')].concat(rows.map(r => cols.map(c => q(r[c])).join(','))).join('\n') + '\n'; }
  const allRows = () => SES().slice().sort((a, b) => (a.start || 0) - (b.start || 0)).flatMap(s => s.rows.map(r => Object.assign({}, r, { rpe: s.rpe ?? '', last_au: loadOf(s) ?? '' })));
  const exportSets = () => download('hantelbank_saetze.csv', toCSV(allRows(), COLS), 'text/csv');
  function exportLib() { download('hantelbank_uebungen.csv', toCSV(LIB.map(e => ({ uebung_id: e.id, uebung: e.name, muskelgruppe: GRP[e.g], bewegungsmuster: PATL[e.pat], geraet: e.equip, typ: e.type, pro_seite: e.side ? 1 : 0 })), ['uebung_id', 'uebung', 'muskelgruppe', 'bewegungsmuster', 'geraet', 'typ', 'pro_seite']), 'text/csv'); }
  function importSessions(j) {
    const have = new Map(SES().map(s => [s.id, s])); let n = 0;
    (j.sessions || []).forEach(s => { if (!s || !s.id || !Array.isArray(s.rows)) return; const o = have.get(s.id); if (!o) { SES().push(s); n++; } else if (o.rpe == null && s.rpe != null) { o.rpe = s.rpe; o.dur = s.dur; } });
    Object.entries(j.swaps || {}).forEach(([k, v]) => { if (!SW()[k] && EX[v]) SW()[k] = v; });
    commit(); return n;
  }

  /* ================= Timer & Ton ================= */
  let KAC = null, REST = null, WL = null;
  function kbeep(n = 1, hi = false) {
    try { KAC = KAC || new (window.AudioContext || window.webkitAudioContext)(); if (KAC.state === 'suspended') KAC.resume();
      for (let i = 0; i < n; i++) { const o = KAC.createOscillator(), g = KAC.createGain(); o.frequency.value = hi ? 1175 : 880; o.connect(g); g.connect(KAC.destination);
        const t = KAC.currentTime + i * .22; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.start(t); o.stop(t + .2); }
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate(n > 1 ? [120, 60, 120] : 120); } catch (e) { }
  }
  const restStart = sec => { if (sec) { REST = { end: Date.now() + sec * 1000, total: sec, fired: false }; restTick(); } };
  function restTick() {
    const bar = document.getElementById('krRest'); if (!bar) return;
    if (!REST) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    const left = (REST.end - Date.now()) / 1000;
    if (left <= 0) { if (!REST.fired) { REST.fired = true; kbeep(2, true); } bar.querySelector('.t').textContent = 'Los!'; bar.querySelector('i').style.width = '0%'; if (left < -4) { REST = null; bar.style.display = 'none'; } return; }
    bar.querySelector('.t').textContent = mmss(left); bar.querySelector('i').style.width = Math.min(100, left / REST.total * 100) + '%';
  }
  async function wake(on) { try { if (on && navigator.wakeLock && !WL) { WL = await navigator.wakeLock.request('screen'); WL.addEventListener('release', () => WL = null); } else if (!on && WL) { await WL.release(); WL = null; } } catch (e) { } }
  const LASTMIN = {};
  function blockTick() {
    if (!D) return;
    D.blocks.forEach((blk, bi) => {
      if (!blk.timer || !blk.timer.running) return;
      const el = Date.now() - blk.timer.start, total = blk.minutes * 60000, tEl = document.getElementById('krBt' + bi), kEl = document.getElementById('krBk' + bi);
      if (el >= total) { blk.timer.running = false; blk.timer.done = true; if (blk.kind === 'emom') blk.result.n = blk.minutes; kbeep(3, true); saveDraft(); render(); return; }
      const m = Math.floor(el / 60000) + 1;
      if (blk.kind === 'emom') {
        if (LASTMIN[bi] !== m) { if (LASTMIN[bi] !== undefined) kbeep(1, true); LASTMIN[bi] = m; }
        const sl = blk.slots.find(s => s.parity === (m % 2 ? 'odd' : 'even'));
        if (tEl) tEl.textContent = mmss((60000 - el % 60000) / 1000);
        if (kEl) kEl.innerHTML = 'Minute ' + m + ' / ' + blk.minutes + ' · <b>' + esc(sl.per + ' × ' + EX[sl.ex].name) + '</b>';
      } else { if (tEl) tEl.textContent = mmss((total - el) / 1000); if (LASTMIN[bi] !== m) { if (LASTMIN[bi] !== undefined && m <= blk.minutes) kbeep(1); LASTMIN[bi] = m; } }
    });
  }
  setInterval(() => { restTick(); blockTick(); const t = document.getElementById('krEl'); if (t && D) t.textContent = mmss((Date.now() - D.start) / 1000); }, 250);

  /* ================= Diagramme (helles Pedalwerk-Design) ================= */
  function barChart(data, dec = 0) {
    const W = 320, H = 150, pl = 6, pb = 22, pt = 18, n = data.length, mx = Math.max(1, ...data.map(d => d.v)), bw = (W - pl * 2) / n;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:220px">`;
    data.forEach((d, i) => { const h = (H - pb - pt) * d.v / mx, x = pl + i * bw + bw * .15, y = H - pb - h;
      s += `<rect x="${x}" y="${y}" width="${bw * .7}" height="${Math.max(h, d.v ? 2 : 0)}" rx="4" fill="${d.cur ? '#ee5a1c' : '#9fb3c2'}"/>`;
      if (d.v) s += `<text x="${x + bw * .35}" y="${y - 4}" text-anchor="middle" font-size="10" fill="#10283a">${fmt(d.v, dec)}</text>`;
      s += `<text x="${x + bw * .35}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#546a7a">${d.l}</text>`; });
    return s + '</svg>';
  }
  function lineChart(pts) {
    const W = 320, H = 150, pl = 34, pr = 8, pt = 14, pb = 22; if (!pts.length) return '';
    const ys = pts.map(p => p.y); let mn = Math.min(...ys), mx = Math.max(...ys); if (mn === mx) { mn -= 1; mx += 1; } const sp = mx - mn; mn -= sp * .1; mx += sp * .1;
    const X = i => pts.length === 1 ? (pl + (W - pl - pr) / 2) : pl + (W - pl - pr) * i / (pts.length - 1), Y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:220px">`;
    for (let k = 0; k < 3; k++) { const v = mn + (mx - mn) * k / 2, y = Y(v); s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#dbe4ea"/><text x="${pl - 4}" y="${y + 3}" text-anchor="end" font-size="10" fill="#546a7a">${fmt(v, v < 10 ? 1 : 0)}</text>`; }
    s += `<polyline fill="none" stroke="#ee5a1c" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((p, i) => X(i) + ',' + Y(p.y)).join(' ')}"/>`;
    pts.forEach((p, i) => { s += `<circle cx="${X(i)}" cy="${Y(p.y)}" r="3.5" fill="#ee5a1c"/>`; });
    const step = Math.ceil(pts.length / 5); pts.forEach((p, i) => { if (i % step === 0 || i === pts.length - 1) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#546a7a">${p.l}</text>`; });
    return s + '</svg>';
  }

  /* ================= Ansichten ================= */
  let VIEW = 'train', STAT = { ex: null, metric: 'w' }, LIBQ = '', HISTOPEN = null;
  function render() {
    const el = document.getElementById('krBody'); if (!el) return;
    const v = document.getElementById('v-kraft'); if (v && !v.classList.contains('on')) return;
    const y = window.scrollY;
    const tabs = [['train', D ? '● Training läuft' : 'Training'], ['hist', 'Verlauf'], ['stat', 'Auswertung'], ['more', 'Daten & Übungen']];
    el.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">${tabs.map(([k, l]) => `<button class="chip${VIEW === k ? ' on' : ''}" data-kr="nav" data-v="${k}">${l}</button>`).join('')}</div>`
      + (VIEW === 'train' ? (D ? sessionView() : homeView()) : VIEW === 'hist' ? histView() : VIEW === 'stat' ? statView() : moreView());
    window.scrollTo(0, y); restTick();
  }

  function homeView() {
    const last = sessionsDesc()[0], next = last && last.plan === 'A' ? 'B' : 'A', wk = weekStart(today()), tw = SES().filter(s => weekStart(s.date) === wk);
    const au = tw.reduce((a, s) => a + (loadOf(s) || 0), 0);
    let h = `<div class="mut" style="margin-bottom:10px">${tw.length} Einheit${tw.length === 1 ? '' : 'en'} diese Woche${au ? ` · Belastung ${fmt(au, 0)} AU` : ''} · ${SES().length} insgesamt</div><div class="kr-grid">`;
    for (const k of ['A', 'B']) {
      const p = PLANS[k];
      h += `<div class="panel" style="margin:0${k === next ? ';border-color:var(--acc)' : ''}"><div class="row" style="justify-content:space-between;gap:8px"><div><h3 style="margin:0">${p.name}</h3><div class="mut" style="font-size:13.5px">${p.sub}</div></div>${k === next ? '<span class="kr-pill up">als Nächstes</span>' : ''}</div>
        <div class="mut" style="font-size:13px;margin:8px 0">${p.blocks.map(b => b.slots.map((s, i) => EX[SW()[k + ':' + b.id + ':' + i] || s.ex].name).join(' + ')).join(' · ')}</div>
        <button class="btn pri kr-wide" data-kr="start" data-p="${k}">${p.name} starten</button></div>`;
    }
    h += `<div class="panel" style="margin:0"><h3 style="margin:0">Freies Training</h3><div class="mut" style="font-size:13.5px;margin:4px 0 8px">Übungen aus der Bibliothek frei wählen</div><button class="btn kr-wide" data-kr="startFree">Freies Training starten</button></div></div>`;
    if (last) h += `<div class="mut" style="margin-top:14px;font-size:13.5px">Zuletzt: ${dateDE(last.date)} · ${esc(planName(last.plan))} · ${last.rows.length} Sätze${last.rpe != null ? ` · Anstrengung ${last.rpe}/10` : ''}</div>`;
    return h;
  }
  function slotInputs(bi, ri, si, sl, v) {
    const ex = EX[sl.ex], k = `data-b="${bi}" data-r="${ri}" data-s="${si}"`;
    const inp = (lab, kind, val, mode) => `<div><div class="kr-lbl">${lab}</div><input class="f" inputmode="${mode}" value="${esc(val)}" data-kin="${kind}" ${k}></div>`;
    if (ex.type === 'wr') return `<div class="kr-inp">${inp('kg', 'w', v.w, 'decimal')}${inp('Wdh' + (ex.side ? ' / Seite' : ''), 'r', v.r, 'numeric')}</div>`;
    if (ex.type === 'reps') return `<div class="kr-inp one">${inp('Wdh' + (ex.side ? ' / Seite' : ''), 'r', v.r, 'numeric')}</div>`;
    return `<div class="kr-inp${ex.loaded ? '' : ' one'}">${ex.loaded ? inp('kg', 'w', v.w, 'decimal') : ''}${inp('Sek' + (ex.side ? ' / Seite' : ''), 's', v.s, 'numeric')}</div>`;
  }
  function sessionView() {
    const d = D, p = PLANS[d.plan];
    let h = `<div class="row" style="justify-content:space-between;gap:8px;margin-bottom:6px"><div><h3 style="margin:0;font-size:20px">${p ? p.name : 'Freies Training'}</h3><div class="mut">Dauer <span id="krEl">0:00</span></div></div><button class="btn pri" data-kr="finish">Beenden</button></div>`;
    if (p) h += `<details class="panel"><summary><b>Aufwärmen (5 Min.)</b></summary><div class="mut" style="margin-top:6px">${esc(p.warm)}</div></details>`;
    h += '<div class="kr-grid">';
    d.blocks.forEach((blk, bi) => {
      if (blk.kind !== 'superset') { h += timerBlock(blk, bi); return; }
      h += `<div class="panel" style="margin:0"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(blk.title)}</h3><span class="kr-pill">${blk.rest ? blk.rest + ' Sek. Pause' : ''}</span></div>`;
      blk.rounds.forEach((rd, ri) => {
        h += `<div class="kr-round${rd.done ? ' done' : ''}"><div class="row" style="justify-content:space-between"><b>${blk.extra ? 'Satz' : 'Runde'} ${ri + 1}</b>${rd.done ? '<span class="kr-pill up">erledigt</span>' : ''}</div>`;
        blk.slots.forEach((sl, si) => {
          const ex = EX[sl.ex], sg = suggest(sl);
          h += `<div class="kr-slot"><div class="kr-nm" data-kr="swap" data-b="${bi}" data-s="${si}">${esc(ex.name)}<u>tauschen</u></div>
            <div class="mut" style="font-size:13px">${esc(sl.target || '')}${ri === 0 && sg.lastTxt ? (sl.target ? ' · ' : '') + esc(sg.lastTxt) : ''} ${ri === 0 && sg.up ? '<span class="kr-pill up">↑ Gewicht steigern</span>' : ''}</div>
            ${ri === 0 && ex.cue ? `<div class="mut" style="font-size:12.5px">${esc(ex.cue)}</div>` : ''}${slotInputs(bi, ri, si, sl, rd.vals[si])}</div>`;
        });
        h += `<button class="btn${rd.done ? '' : ' pri'} kr-wide" data-kr="round" data-b="${bi}" data-r="${ri}">${rd.done ? 'Zurücknehmen' : '✓ ' + (blk.extra ? 'Satz' : 'Runde') + ' fertig'}</button></div>`;
      });
      if (blk.extra) h += `<div class="row" style="gap:8px"><button class="btn sm" data-kr="addSet" data-b="${bi}">+ Satz</button><button class="btn sm" style="color:var(--bad)" data-kr="delBlock" data-b="${bi}">Übung entfernen</button></div>`;
      h += '</div>';
    });
    return h + `</div><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn" data-kr="extra">+ Zusatzübung aus der Bibliothek</button><button class="btn" style="color:var(--bad)" data-kr="discard">Training verwerfen</button></div>`;
  }
  function timerBlock(blk, bi) {
    const t = blk.timer, run = t && t.running, isE = blk.kind === 'emom';
    const desc = isE ? 'Jede Minute neu starten, Restzeit der Minute = Pause. ' + blk.slots.map(s => (s.parity === 'odd' ? 'Ungerade' : 'Gerade') + ': ' + s.per + ' × ' + EX[s.ex].name).join(' · ')
      : 'So viele Runden wie möglich: ' + blk.slots.map(s => s.per + ' × ' + EX[s.ex].name + (EX[s.ex].side ? ' / Seite' : '')).join(' + ');
    let h = `<div class="panel" style="margin:0"><h3 style="margin:0 0 4px">${esc(blk.title)}</h3><div class="mut" style="font-size:13.5px">${esc(desc)}</div>
      <div class="kr-inp" style="margin:8px 0">${blk.slots.filter(s => EX[s.ex].type === 'wr').map(s => `<div><div class="kr-lbl">kg ${esc(EX[s.ex].name)}</div><input class="f" inputmode="decimal" value="${esc(blk.result.w[s.ex])}" data-kin="bw" data-b="${bi}" data-x="${s.ex}"></div>`).join('')}</div>
      <div class="kr-big" id="krBt${bi}">${run ? '' : mmss(blk.minutes * 60)}</div><div class="kr-task" id="krBk${bi}">${t && t.done ? 'Fertig!' : ''}</div>`;
    if (!run && !(t && t.done)) h += `<button class="btn pri kr-wide" data-kr="tstart" data-b="${bi}">Timer starten (${blk.minutes} Min.)</button>`;
    if (run) h += `<div class="row" style="gap:8px">${!isE ? `<button class="btn pri kr-wide" style="font-size:20px;min-height:60px;margin:0" data-kr="plus" data-b="${bi}">+ Runde (${blk.result.n})</button>` : ''}<button class="btn" style="color:var(--bad)" data-kr="tstop" data-b="${bi}">Stopp</button></div>`;
    if (!run) {
      h += `<div class="kr-lbl" style="text-align:center;margin-top:8px">${isE ? 'Minuten geschafft' : 'Runden geschafft'}</div><div class="kr-step"><button class="btn" data-kr="minus" data-b="${bi}">−</button><b>${blk.result.n}</b><button class="btn" data-kr="plus" data-b="${bi}">+</button></div>`;
      if (t && t.done) h += `<button class="btn kr-wide" data-kr="treset" data-b="${bi}">Timer zurücksetzen</button>`;
    }
    return h + '</div>';
  }

  function histView() {
    const L = sessionsDesc();
    if (!L.length) return '<div class="panel mut">Noch keine Krafteinheit gespeichert. Hast du Einheiten in der Hantelbank-App? Unter „Daten &amp; Übungen“ kannst du sie übernehmen.</div>';
    let h = '';
    for (const s of L) {
      const vol = s.rows.reduce((a, r) => a + (+r.volumen_kg || 0), 0), open = HISTOPEN === s.id, au = loadOf(s);
      h += `<div class="panel"><div class="row" data-kr="histopen" data-id="${s.id}" style="justify-content:space-between;cursor:pointer"><div><h3 style="margin:0">${dateDE(s.date)} · ${esc(planName(s.plan))}</h3>
        <div class="mut" style="font-size:13.5px">${s.rows.length} Zeilen · ${fmt(vol, 0)} kg Volumen · ${s.dur || (s.rows[0] && s.rows[0].dauer_min) || '–'} Min.${s.rpe != null ? ` · Anstrengung ${s.rpe}/10 · <b>${fmt(au, 0)} AU</b>` : ' · Anstrengung fehlt'}</div></div><span class="mut">${open ? '▲' : '▼'}</span></div>`;
      if (open) {
        const by = {}; s.rows.forEach(r => (by[r.uebung_id] = by[r.uebung_id] || []).push(r));
        h += '<table style="margin-top:8px">';
        for (const id in by) { const rs = by[id], ex = EX[id];
          h += `<tr><td><b>${esc(rs[0].uebung)}</b><br><span class="mut">${rs.map(r => ex && ex.type === 'hold' ? (r.sek || '–') + ' s' + (r.gewicht_kg != null ? ' (' + fmt(r.gewicht_kg) + ' kg)' : '') : (r.gewicht_kg != null ? fmt(r.gewicht_kg) + '×' : '') + (r.wdh ?? '–')).join(' · ')}${rs[0].runden !== '' && rs[0].runden != null ? ' · ' + rs[0].runden + (rs[0].block_typ === 'emom' ? ' Min.' : ' Runden') : ''}</span></td></tr>`; }
        h += `</table><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-kr="rpeEdit" data-id="${s.id}">${s.rpe != null ? 'Anstrengung ändern' : 'Anstrengung eintragen'}</button><button class="btn sm" style="color:var(--bad)" data-kr="histdel" data-id="${s.id}">Einheit löschen</button></div>`;
      }
      h += '</div>';
    }
    return h;
  }

  // Belastung nach Foster: Tageswerte der letzten n Tage (0 an Tagen ohne Kraft)
  function dayLoads(n) { const out = []; for (let i = n - 1; i >= 0; i--) { const ds = isoDate(Date.now() - i * 864e5); out.push(SES().filter(s => s.date === ds).reduce((a, s) => a + (loadOf(s) || 0), 0)); } return out; }
  function fosterPanel() {
    const wk0 = weekStart(today()), weeks = []; for (let i = 7; i >= 0; i--) { const d = new Date(wk0 + 'T12:00:00'); d.setDate(d.getDate() - 7 * i); weeks.push(isoDate(d.getTime())); }
    const wl = weeks.map(w => SES().filter(s => weekStart(s.date) === w).reduce((a, s) => a + (loadOf(s) || 0), 0));
    const L7 = dayLoads(7), sum7 = L7.reduce((a, x) => a + x, 0), mean = sum7 / 7, sd = Math.sqrt(L7.reduce((a, x) => a + (x - mean) ** 2, 0) / 7), mono = sd > 0 ? mean / sd : null;
    const rated = SES().filter(s => s.rpe != null), miss = SES().length - rated.length, avgR = rated.length ? rated.slice(-10).reduce((a, s) => a + s.rpe, 0) / Math.min(10, rated.length) : null;
    return `<div class="panel"><h3 style="margin:0 0 4px">Belastung nach Foster</h3><div class="mut" style="font-size:13px">Anstrengung der ganzen Einheit (0–10) × Dauer in Minuten = Belastung in AU (Arbeitseinheiten). Nur Krafttraining, nicht mit Rad und Laufband verrechnet.</div>
      <div class="kr-kpis" style="margin:10px 0"><div class="stat"><div class="l">Letzte 7 Tage</div><div class="v">${fmt(sum7, 0)} AU</div></div>
        <div class="stat"><div class="l">Monotonie (7 Tage)</div><div class="v">${mono != null ? fmt(mono, 2) : '–'}</div><div class="s">Tagesmittel ÷ Schwankung</div></div>
        <div class="stat"><div class="l">Beanspruchung</div><div class="v">${mono != null ? fmt(sum7 * mono, 0) : '–'}</div><div class="s">Wochenlast × Monotonie</div></div>
        <div class="stat"><div class="l">Ø Anstrengung</div><div class="v">${avgR != null ? fmt(avgR, 1) + '/10' : '–'}</div><div class="s">letzte ${Math.min(10, rated.length)} Einheiten</div></div></div>
      ${barChart(weeks.map((w, i) => ({ l: 'KW' + isoWeek(w), v: wl[i], cur: i === 7 })))}
      <div class="mut" style="font-size:12.5px;margin-top:6px">Hohe Monotonie heißt: jeden Tag ähnlich viel, ohne lockere Tage dazwischen. Zusammen mit hoher Wochenlast gilt das als Hinweis auf zu wenig Erholung.${miss ? ` ${miss} Einheit${miss === 1 ? '' : 'en'} ohne Anstrengungswert zählen nicht mit – im Verlauf nachtragen.` : ''}</div>
      <details style="margin-top:6px"><summary class="mut" style="font-size:13px">Quellen</summary><div class="mut" style="font-size:12px;line-height:1.5">Foster et al. (2001), A new approach to monitoring exercise training, J Strength Cond Res 15:109–115. Übersicht: Haddad et al. (2017), Session-RPE method for training load monitoring, Frontiers in Neuroscience 11:612.</div></details></div>`;
  }
  function statView() {
    if (!SES().length) return '<div class="panel mut">Sobald du Einheiten gespeichert hast, erscheinen hier Verläufe. Die ausführliche Auswertung läuft weiter in der Shiny-App (CSV unter „Daten &amp; Übungen“).</div>';
    const wk0 = weekStart(today()), weeks = []; for (let i = 7; i >= 0; i--) { const d = new Date(wk0 + 'T12:00:00'); d.setDate(d.getDate() - 7 * i); weeks.push(isoDate(d.getTime())); }
    const inW = w => SES().filter(s => weekStart(s.date) === w), vol = s => s.rows.reduce((b, r) => b + (+r.volumen_kg || 0), 0);
    const cnt = weeks.map(w => inW(w).length), vw = weeks.map(w => inW(w).reduce((a, s) => a + vol(s), 0)), tot = SES().reduce((a, s) => a + vol(s), 0);
    let h = `<div class="kr-kpis"><div class="stat"><div class="l">Einheiten</div><div class="v">${SES().length}</div></div><div class="stat"><div class="l">diese Woche</div><div class="v">${cnt[7]}</div></div><div class="stat"><div class="l">Gesamtvolumen</div><div class="v">${fmt(tot / 1000, 1)} t</div></div></div>`;
    h += fosterPanel();
    h += `<div class="kr-grid"><div class="panel" style="margin:0"><h3 style="margin:0">Einheiten pro Woche</h3>${barChart(weeks.map((w, i) => ({ l: 'KW' + isoWeek(w), v: cnt[i], cur: i === 7 })))}</div>
      <div class="panel" style="margin:0"><h3 style="margin:0">Volumen pro Woche (Tonnen)</h3><div class="mut" style="font-size:12.5px">Gewicht × Wiederholungen aller Sätze mit Zusatzgewicht</div>${barChart(weeks.map((w, i) => ({ l: 'KW' + isoWeek(w), v: vw[i] / 1000, cur: i === 7 })), 1)}</div></div>`;
    const ids = [...new Set(allRows().map(r => r.uebung_id))].filter(id => EX[id]);
    if (ids.length) {
      if (!STAT.ex || !ids.includes(STAT.ex)) STAT.ex = ids[0];
      const bys = SES().slice().sort((a, b) => (a.start || 0) - (b.start || 0)).map(s => ({ s, rs: s.rows.filter(r => r.uebung_id === STAT.ex) })).filter(x => x.rs.length);
      const pts = bys.map(x => { let y; if (STAT.metric === 'w') y = Math.max(...x.rs.map(r => r.gewicht_kg || 0)); else if (STAT.metric === 'e') y = Math.max(...x.rs.map(r => e1rm(r.gewicht_kg, r.wdh) || 0)); else if (STAT.metric === 'v') y = x.rs.reduce((a, r) => a + (+r.volumen_kg || 0), 0); else y = x.rs.reduce((a, r) => a + (r.wdh || 0), 0); return { y, l: x.s.date.slice(5).replace('-', '.') }; }).filter(p => p.y > 0);
      const mets = [['w', 'Top-Gewicht'], ['e', 'gesch. 1RM'], ['v', 'Volumen'], ['r', 'Wdh gesamt']];
      h += `<div class="panel" style="margin-top:14px"><h3 style="margin:0 0 6px">Übungsverlauf</h3><select class="f" data-kin="statex">${ids.map(id => `<option value="${id}" ${id === STAT.ex ? 'selected' : ''}>${esc(EX[id].name)}</option>`).join('')}</select>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${mets.map(([k, l]) => `<button class="chip${STAT.metric === k ? ' on' : ''}" data-kr="metric" data-m="${k}">${l}</button>`).join('')}</div>
        ${pts.length ? lineChart(pts) : '<div class="mut">Für diese Auswahl gibt es noch keine Werte.</div>'}</div>`;
      const prs = ids.map(id => { const rs = allRows().filter(r => r.uebung_id === id); return { id, w: Math.max(0, ...rs.map(r => r.gewicht_kg || 0)), e: Math.max(0, ...rs.map(r => e1rm(r.gewicht_kg, r.wdh) || 0)) }; }).filter(p => p.w > 0);
      if (prs.length) h += `<div class="panel"><h3 style="margin:0 0 6px">Bestleistungen</h3><table><tr><th>Übung</th><th style="text-align:right">Top-Gewicht</th><th style="text-align:right">gesch. 1RM</th></tr>${prs.map(p => `<tr><td>${esc(EX[p.id].name)}</td><td style="text-align:right">${fmt(p.w)} kg</td><td style="text-align:right">${p.e > 0 ? fmt(p.e) + ' kg' : '–'}</td></tr>`).join('')}</table><div class="mut" style="font-size:12.5px;margin-top:6px">Geschätzter 1RM = Gewicht × (1 + Wdh/30), nur für Sätze bis 12 Wdh.</div></div>`;
    }
    const cs = isoDate(Date.now() - 28 * 864e5), grp = {};
    SES().filter(s => s.date >= cs).forEach(s => s.rows.forEach(r => { if (r.typ === 'hold' && !r.sek) return; grp[r.muskelgruppe] = (grp[r.muskelgruppe] || 0) + 1; }));
    const gl = Object.entries(grp).sort((a, b) => b[1] - a[1]);
    if (gl.length) { const mx = gl[0][1]; h += `<div class="panel"><h3 style="margin:0 0 6px">Sätze nach Muskelgruppe (28 Tage)</h3>${gl.map(([g, n]) => `<div style="margin:6px 0"><div class="row" style="justify-content:space-between"><span>${esc(g)}</span><span class="mut">${n}</span></div><div style="height:8px;background:var(--panel2);border-radius:4px"><div style="height:8px;width:${n / mx * 100}%;background:var(--acc);border-radius:4px"></div></div></div>`).join('')}<div class="mut" style="font-size:12.5px">EMOM/AMRAP zählen je Übung als eine Zeile.</div></div>`; }
    return h;
  }

  function hbLocal() { try { const j = JSON.parse(localStorage.getItem('hantelbank-v1') || 'null'); if (j && Array.isArray(j.sessions)) { const have = new Set(SES().map(s => s.id)); const n = j.sessions.filter(s => s && !have.has(s.id)).length; return n ? { j, n } : null; } } catch (e) { } return null; }
  function moreView() {
    const hb = hbLocal();
    let h = `<div class="panel"><h3 style="margin:0 0 4px">Daten</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Krafteinheiten gehören zu deinen Pedalwerk-Daten: Sie sind im Backup und werden über Dropbox mit dem iPad abgeglichen.
      Für die Shiny-App gibt es die Sätze als CSV im gewohnten Format, mit zwei neuen Spalten (rpe, last_au)${window.PW_WRITE_QUIET ? '. Die Mac-App aktualisiert sie nach jeder Einheit still im Export-Ordner von Dokumente/Pedalwerk' : ''}.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" data-kr="exSets">Sätze als CSV (für Shiny)</button><button class="btn" data-kr="exLib">Übungsliste als CSV</button></div>
      <div class="mut" style="font-size:13px;margin-top:8px">${SES().length} Einheiten · ${allRows().length} Zeilen gespeichert</div></div>
      <div class="panel"><h3 style="margin:0 0 4px">Aus der Hantelbank-App übernehmen</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Auf dem iPhone in der Hantelbank unter „Mehr“ → „In iCloud sichern“ oder „Backup (JSON) speichern“. Dann hier die Datei <b>hantelbank_backup.json</b> wählen. Schon vorhandene Einheiten werden übersprungen.</div>
      ${hb ? `<button class="btn pri" data-kr="hbLocal">${hb.n} Einheit${hb.n === 1 ? '' : 'en'} aus der Hantelbank in diesem Browser übernehmen</button> ` : ''}<button class="btn" data-kr="imp">Hantelbank-Backup einlesen</button><input type="file" id="krImpF" accept=".json,application/json" style="display:none"></div>
      <div class="panel"><h3 style="margin:0 0 4px">Pläne zurücksetzen</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Entfernt dauerhaft getauschte Übungen in den Plänen A und B.</div><button class="btn" data-kr="resetSwaps" ${Object.keys(SW()).length ? '' : 'disabled'}>${Object.keys(SW()).length} Tausch${Object.keys(SW()).length === 1 ? '' : 'e'} zurücksetzen</button></div>
      <div class="panel"><h3 style="margin:0 0 6px">Übungsbibliothek (${LIB.length})</h3><input class="f" type="search" placeholder="Suchen …" value="${esc(LIBQ)}" data-kin="libq" style="margin-bottom:6px;text-align:left">`;
    const q = LIBQ.trim().toLowerCase();
    for (const g of Object.keys(GRP)) {
      const items = LIB.filter(e => e.g === g && (!q || e.name.toLowerCase().includes(q) || e.equip.toLowerCase().includes(q))); if (!items.length) continue;
      h += `<div class="mut" style="margin:12px 0 2px;text-transform:uppercase;letter-spacing:.5px;font-size:12px">${GRP[g]}</div>` + items.map(e => { const l = lastRows(e.id); return `<div class="kr-opt" data-kr="libinfo" data-id="${e.id}"><div><b>${esc(e.name)}</b><div class="mut" style="font-size:13px">${esc(e.equip)}${e.side ? ' · pro Seite' : ''}</div></div><span class="mut">${l ? dateDE(l.ses.date) : ''}</span></div>`; }).join('');
    }
    return h + '</div>';
  }

  /* ================= Dialoge (Pedalwerk-Dialog #mGen) ================= */
  const pickList = (items, act) => items.map(e => `<div class="kr-opt" data-kr="${act}" data-id="${e.id}"><div><b>${esc(e.name)}</b><div class="mut" style="font-size:13px">${esc(e.equip)} · ${GRP[e.g]}</div></div></div>`).join('');
  function swapSheet(bi, si) {
    const blk = D.blocks[bi], cur = EX[blk.slots[si].ex], same = LIB.filter(e => e.pat === cur.pat && e.id !== cur.id && e.type === cur.type), other = LIB.filter(e => !(e.pat === cur.pat && e.type === cur.type));
    openGen(`<h3>${esc(cur.name)} ersetzen</h3><div class="mut" style="margin-bottom:6px">Ähnliche Übungen (${PATL[cur.pat]})</div>
      ${PLANS[D.plan] && !blk.extra ? '<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" id="krPersist"> Dauerhaft im Plan übernehmen</label>' : ''}
      <div data-sw="${bi}:${si}">${pickList(same, 'doswap') || '<div class="mut">Keine ähnlichen Übungen.</div>'}<details><summary style="padding:8px 0;font-weight:600">Alle anderen Übungen</summary>${pickList(other, 'doswap')}</details></div>
      <button class="btn kr-wide" data-kr="close">Abbrechen</button>`);
  }
  const extraSheet = () => openGen(`<h3>Zusatzübung wählen</h3><input class="f" type="search" placeholder="Suchen …" data-kin="exq" style="margin:6px 0;text-align:left"><div id="krExList">${pickList(LIB, 'doextra')}</div><button class="btn kr-wide" data-kr="close">Abbrechen</button>`);
  function libSheet(id) {
    const e = EX[id], l = lastRows(id), b = bestE1(id);
    openGen(`<h3>${esc(e.name)}</h3><div class="mut">${GRP[e.g]} · ${esc(e.equip)}${e.side ? ' · pro Seite' : ''}</div>${e.cue ? `<p>${esc(e.cue)}</p>` : ''}
      <div class="mut">${l ? 'Zuletzt ' + dateDE(l.ses.date) + ': ' + esc(suggest({ ex: id }).lastTxt.replace(/^[^:]*: /, '')) : 'Noch nicht trainiert.'}</div>${b ? `<div class="mut">Bester geschätzter 1RM: ${fmt(b)} kg</div>` : ''}
      <button class="btn kr-wide" data-kr="close">Schließen</button>`);
  }
  // Anstrengung nach Foster abfragen (beim Beenden und zum Nachtragen im Verlauf)
  let RPEFOR = null;
  function rpeSheet(mins, cur, title, btn) {
    openGen(`<h3>${title}</h3><p class="mut" style="margin:4px 0 0">Wie anstrengend war die Einheit <b>insgesamt</b>? Bewerte die ganze Einheit, nicht den härtesten Satz.</p>
      <div class="kr-rpe">${CR10.map(([v, l]) => `<button class="btn${cur === v ? ' on' : ''}" data-kr="rpe" data-v="${v}"><b style="font-size:19px">${v}</b><small>${l || '&nbsp;'}</small></button>`).join('')}</div>
      <div class="row" style="gap:8px;align-items:center"><label for="krDur">Dauer</label><input class="f" id="krDur" inputmode="numeric" value="${mins}" style="width:90px;text-align:center"><span>Minuten</span><span class="mut" id="krAu" style="margin-left:auto"></span></div>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn pri" id="krRpeOk" data-kr="rpeOk" ${cur == null ? 'disabled' : ''}>${btn}</button><button class="btn" data-kr="close">Zurück</button></div>`);
    $('#genBody').dataset.rpe = cur == null ? '' : cur; auTxt();
  }
  function auTxt() { const r = $('#genBody').dataset.rpe, m = num($('#krDur') && $('#krDur').value), el = $('#krAu'); if (el) el.textContent = r !== '' && m ? `Belastung ${fmt(+r * m, 0)} AU` : ''; }
  function finishDraft() {
    const mins = Math.max(1, Math.round((Date.now() - D.start) / 60000));
    if (!draftRows(D, mins).length) { toast('Noch nichts eingetragen'); return; }
    RPEFOR = { draft: true }; rpeSheet(mins, null, 'Einheit beenden', 'Speichern');
  }
  function saveSession(rpe, mins) {
    const d = D; d.end = Date.now();
    const rows = draftRows(d, mins), prs = [];
    [...new Set(rows.map(r => r.uebung_id))].forEach(id => { const best = Math.max(0, ...rows.filter(r => r.uebung_id === id).map(r => e1rm(r.gewicht_kg, r.wdh) || 0)), old = bestE1(id, d.id); if (best > 0 && old > 0 && best > old + .05) prs.push(EX[id].name); });
    SES().push({ id: d.id, date: d.date, plan: d.plan, start: d.start, end: d.end, dur: mins, rpe, rows });
    D = null; saveDraft(); commit(); wake(false); REST = null; restTick();
    VIEW = 'train'; render();
    const vol = rows.reduce((a, r) => a + (+r.volumen_kg || 0), 0);
    openGen(`<h3>Einheit gespeichert</h3><div class="kr-kpis" style="margin:10px 0"><div class="stat"><div class="l">Minuten</div><div class="v">${mins}</div></div><div class="stat"><div class="l">Volumen</div><div class="v">${fmt(vol, 0)} kg</div></div><div class="stat"><div class="l">Belastung</div><div class="v">${fmt(rpe * mins, 0)} AU</div><div class="s">Anstrengung ${rpe}/10</div></div></div>
      ${prs.length ? `<div class="panel" style="border-color:var(--acc)"><b>Neue Bestleistung (gesch. 1RM)</b><div class="mut">${prs.map(esc).join(', ')}</div></div>` : ''}
      <div class="row" style="gap:8px"><button class="btn" data-kr="exSets">Sätze als CSV (für Shiny)</button><button class="btn pri" data-kr="close">Fertig</button></div>`);
    if (window.PW_WRITE_QUIET) PW_WRITE_QUIET('hantelbank_saetze.csv', toCSV(allRows(), COLS));   // Mac-App: CSV für Shiny still aktualisieren
  }

  /* ================= Aktionen ================= */
  function setVal(t) {
    if (!D) return; const kind = t.dataset.kin;
    if (kind === 'bw') { D.blocks[+t.dataset.b].result.w[t.dataset.x] = t.value; saveDraft(); return; }
    const b = +t.dataset.b, r = +t.dataset.r, s = +t.dataset.s, blk = D.blocks[b];
    blk.rounds[r].vals[s][kind] = t.value;
    if (kind === 'w' || kind === 'r') for (let i = r + 1; i < blk.rounds.length; i++) if (!blk.rounds[i].done) { blk.rounds[i].vals[s][kind] = t.value; const inp = document.querySelector(`input[data-kin="${kind}"][data-b="${b}"][data-r="${i}"][data-s="${s}"]`); if (inp) inp.value = t.value; }
    saveDraft();
  }
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-kr]'); if (!t || !t.closest('#krBody,#genBody')) return;
    const a = t.dataset.kr, d = D, B = () => d.blocks[+t.dataset.b];
    switch (a) {
      case 'nav': VIEW = t.dataset.v; render(); window.scrollTo(0, 0); break;
      case 'start': D = newDraft(t.dataset.p); saveDraft(); wake(true); kbeep(0); render(); window.scrollTo(0, 0); break;
      case 'startFree': D = newFree(); saveDraft(); wake(true); render(); extraSheet(); break;
      case 'finish': finishDraft(); break;
      case 'discard': armBtn(t, 'Wirklich verwerfen?', () => { D = null; saveDraft(); wake(false); REST = null; restTick(); render(); }); break;
      case 'round': { const blk = B(), rd = blk.rounds[+t.dataset.r]; rd.done = !rd.done; saveDraft(); if (rd.done) restStart(blk.rest); else { REST = null; restTick(); } render(); break; }
      case 'addSet': { const blk = B(), last = blk.rounds[blk.rounds.length - 1]; blk.rounds.push({ done: false, vals: last.vals.map(v => Object.assign({}, v)) }); saveDraft(); render(); break; }
      case 'delBlock': armBtn(t, 'Wirklich entfernen?', () => { d.blocks.splice(+t.dataset.b, 1); saveDraft(); render(); }); break;
      case 'swap': swapSheet(+t.dataset.b, +t.dataset.s); break;
      case 'doswap': {
        const [bi, si] = t.closest('[data-sw]').dataset.sw.split(':').map(Number), blk = d.blocks[bi], exId = t.dataset.id, ps = document.getElementById('krPersist');
        blk.slots[si].ex = exId; if (ps && ps.checked) { SW()[d.plan + ':' + blk.id + ':' + si] = exId; commit(); }
        const sg = suggest(blk.slots[si]);
        if (blk.kind === 'superset') blk.rounds.forEach((rd, ri) => { if (!rd.done) rd.vals[si] = prefill(blk.slots[si], ri, sg); }); else blk.result.w[exId] = sg.w === '' ? '' : String(sg.w).replace('.', ',');
        saveDraft(); closeGen(); render(); break; }
      case 'extra': extraSheet(); break;
      case 'doextra': addExtra(d, t.dataset.id); saveDraft(); closeGen(); render(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50); break;
      case 'tstart': { const blk = B(); blk.timer = { running: true, start: Date.now() }; LASTMIN[+t.dataset.b] = undefined; kbeep(1, true); saveDraft(); render(); break; }
      case 'tstop': { const blk = B(), el = Date.now() - blk.timer.start; blk.timer.running = false; if (blk.kind === 'emom') blk.result.n = Math.min(blk.minutes, Math.floor(el / 60000)); blk.timer.done = true; saveDraft(); render(); break; }
      case 'treset': B().timer = null; saveDraft(); render(); break;
      case 'plus': { const blk = B(); blk.result.n++; if (blk.kind === 'emom') blk.result.n = Math.min(blk.minutes, blk.result.n); saveDraft(); render(); break; }
      case 'minus': { const blk = B(); blk.result.n = Math.max(0, blk.result.n - 1); saveDraft(); render(); break; }
      case 'restAdd': if (REST) { REST.end += 15000; REST.total += 15; REST.fired = false; } break;
      case 'restSkip': REST = null; restTick(); break;
      case 'histopen': HISTOPEN = HISTOPEN === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'histdel': armBtn(t, 'Wirklich löschen?', () => { S.kraft = SES().filter(s => s.id !== t.dataset.id); commit(); render(); }); break;
      case 'rpeEdit': { const s = SES().find(x => x.id === t.dataset.id); if (!s) break; RPEFOR = { id: s.id }; rpeSheet(s.dur || (s.rows[0] && s.rows[0].dauer_min) || 45, s.rpe ?? null, 'Anstrengung der Einheit', 'Übernehmen'); break; }
      case 'rpe': $$('#genBody .kr-rpe .btn').forEach(b => b.classList.toggle('on', b === t)); $('#genBody').dataset.rpe = t.dataset.v; $('#krRpeOk').disabled = false; auTxt(); break;
      case 'rpeOk': {
        const r = +$('#genBody').dataset.rpe, m = Math.round(num($('#krDur').value) || 0);
        if (!(m >= 1 && m <= 600)) { toast('Bitte die Dauer in Minuten eingeben'); break; }
        if (RPEFOR && RPEFOR.draft && D) saveSession(r, m);
        else if (RPEFOR && RPEFOR.id) { const s = SES().find(x => x.id === RPEFOR.id); if (s) { s.rpe = r; s.dur = m; s.rows.forEach(x => x.dauer_min = m); commit(); } closeGen(); render(); }
        RPEFOR = null; break; }
      case 'metric': STAT.metric = t.dataset.m; render(); break;
      case 'exSets': exportSets(); break;
      case 'exLib': exportLib(); break;
      case 'imp': document.getElementById('krImpF').click(); break;
      case 'hbLocal': { const hb = hbLocal(); if (hb) { const n = importSessions(hb.j); render(); toast(n + ' Einheiten übernommen'); } break; }
      case 'resetSwaps': S.kSwaps = {}; commit(); render(); toast('Pläne zurückgesetzt'); break;
      case 'libinfo': libSheet(t.dataset.id); break;
      case 'close': closeGen(); break;
    }
  });
  document.addEventListener('input', ev => {
    const t = ev.target; if (!t.dataset || !t.dataset.kin || !t.closest('#krBody,#genBody')) { if (t.id === 'krDur') auTxt(); return; }
    const k = t.dataset.kin;
    if (k === 'w' || k === 'r' || k === 's' || k === 'bw') setVal(t);
    else if (k === 'exq') { const q = t.value.trim().toLowerCase(); $('#krExList').innerHTML = pickList(LIB.filter(e => !q || e.name.toLowerCase().includes(q) || e.equip.toLowerCase().includes(q)), 'doextra'); }
    else if (k === 'libq') { LIBQ = t.value; const pos = t.selectionStart; render(); const n = document.querySelector('input[data-kin="libq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset && t.dataset.kin === 'statex') { STAT.ex = t.value; render(); }
    if (t.id === 'krImpF' && t.files[0]) {
      const fr = new FileReader(); fr.onload = () => { try { const n = importSessions(JSON.parse(fr.result)); render(); toast(n + ' Einheiten übernommen'); } catch (e) { toast('Datei nicht lesbar'); } };
      fr.readAsText(t.files[0]); t.value = '';
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && D) wake(true); });

  /* ================= Einbau ================= */
  const css = document.createElement('style');
  css.textContent = `.kr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-bottom:14px}
.kr-round{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--panel2)}
.kr-round.done{border-color:#9ad3b3;background:#eaf7ef}
.kr-slot{padding:8px 0;border-top:1px solid var(--line)}.kr-round .kr-slot:nth-child(2){border-top:0}
.kr-nm{font-weight:700;cursor:pointer}.kr-nm u{text-decoration:none;color:var(--acc2);font-size:12px;margin-left:6px}
.kr-inp{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:6px}.kr-inp.one{grid-template-columns:1fr}
.kr-inp input.f,#krBody .kr-step+*{font-size:17px}.kr-inp input.f{text-align:center;min-height:42px}
.kr-lbl{font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px}
.kr-big{font-size:54px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0}
.kr-task{text-align:center;font-size:18px;font-weight:700;color:var(--acc2);min-height:26px}
.kr-step{display:flex;align-items:center;gap:12px;justify-content:center}.kr-step b{font-size:28px;min-width:56px;text-align:center}.kr-step .btn{width:54px;justify-content:center;font-size:22px}
.kr-wide{width:100%;justify-content:center;padding:11px;font-size:15.5px;margin-top:8px}
.kr-pill{display:inline-block;font-size:12px;padding:2px 8px;border-radius:99px;background:var(--panel2);border:1px solid var(--line);color:var(--mut)}
.kr-pill.up{color:var(--ok);border-color:#9ad3b3;background:#eaf7ef}
.kr-opt{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 4px;border-bottom:1px solid var(--line);cursor:pointer}.kr-opt:hover{background:var(--panel2)}
.kr-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px}
.kr-rpe{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:6px;margin:12px 0}
.kr-rpe .btn{flex-direction:column;justify-content:center;gap:0;min-height:58px;padding:6px}.kr-rpe .btn small{font-weight:400;font-size:11px;line-height:1.2;text-align:center}
.kr-rpe .btn.on{background:var(--acc);border-color:var(--acc);color:#fff}
#krRest{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(560px,calc(100% - 20px));background:var(--acc);color:#fff;border-radius:14px;padding:10px 12px;display:none;align-items:center;gap:10px;z-index:80;box-shadow:0 8px 24px rgba(0,0,0,.25)}
#krRest .t{font-size:26px;font-weight:800;min-width:74px;font-variant-numeric:tabular-nums}#krRest .bar{flex:1;height:6px;background:rgba(255,255,255,.3);border-radius:3px;overflow:hidden}#krRest .bar i{display:block;height:100%;background:#fff;width:100%}
#krRest button{background:rgba(0,0,0,.18);color:#fff;border:0;border-radius:8px;padding:7px 11px;font-weight:700;cursor:pointer}`;
  document.head.appendChild(css);
  const rb = document.createElement('div'); rb.id = 'krRest';
  rb.innerHTML = '<div class="t">1:00</div><div class="bar"><i></i></div><button type="button" id="krRAdd">+15</button><button type="button" id="krRSkip">Weiter</button>';
  document.body.appendChild(rb);
  document.getElementById('krRAdd').onclick = () => { if (REST) { REST.end += 15000; REST.total += 15; REST.fired = false; } };
  document.getElementById('krRSkip').onclick = () => { REST = null; restTick(); };
  if (D && D.blocks) wake(true);

  // Schnittstelle für Pedalwerk
  window.KR = {
    render,
    // Krafteinheiten der letzten n Tage (für die Laufvorschläge)
    count: (days = 28) => { const cs = isoDate(Date.now() - days * 864e5); return SES().filter(s => s.date >= cs).length; },
    has: () => SES().length > 0,
    running: () => !!D
  };
})();
