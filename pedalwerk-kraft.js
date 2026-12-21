'use strict';
// ===== Kurbelzeit · Kraft =====
// Übernommen aus der Hantelbank-App (07_Hantelbank): Übungsbibliothek, Pläne A/B, freies Training, Supersätze,
// EMOM/AMRAP, Pausenuhr, Gewichtsvorschläge, Verlauf, Auswertung und CSV-Export für die Shiny-App.
// Belastung nach Foster (Session-RPE): Anstrengung der ganzen Einheit auf der CR-10-Skala × Dauer in Minuten
// = Belastung in Einheiten (AU). Foster et al. 2001, J Strength Cond Res 15:109–115; Übersicht: Haddad et al. 2017,
// Front Neurosci 11:612. Monotonie = Mittel der Tagesbelastung ÷ Standardabweichung (7 Tage), Beanspruchung = Wochenlast × Monotonie.
// Die Kraft-Belastung wird bewusst nicht mit Rad und Laufband (TSS) verrechnet.
// Erweiterung: eigene Übungen (S.kEx), eigene Trainings mit Planeditor (S.kPlans), Gerätefilter (S.kGear),
// größere Bibliothek und Bewegungsanimationen (pedalwerk-kraft-anim.js).
// Daten: Einheiten in S.kraft (Backup und Dropbox-Abgleich), getauschte Übungen in S.kSwaps,
// das laufende Training nur auf diesem Gerät (localStorage), damit es nicht zwischen Geräten hin- und herspringt.
(function () {
  /* ================= Übungsbibliothek ================= */
  const GRP = { BV: 'Beine vorn', BH: 'Beine hinten/Po', WA: 'Waden', BR: 'Brust', RU: 'Rücken', SC: 'Schultern', AR: 'Arme', RM: 'Rumpf', GK: 'Ganzkörper', MO: 'Mobilität' };
  const PATL = { knie: 'Beine (Knie-dominant)', huefte: 'Hüfte / Gesäß', push: 'Drücken', pull: 'Rudern / Ziehen', schulter: 'Schulter / Nacken', arme: 'Arme', core: 'Rumpf', waden: 'Waden', kondi: 'Kondition', mobil: 'Mobilität / Dehnen' };
  const LIB = [];
  // a: Animation (Vorlage aus pedalwerk-kraft-anim.js), tl: Gerät in der Animation (db/kb/bb, mit 1 = nur eine Hand)
  function E(id, name, g, pat, equip, type, o = {}) { LIB.push({ id, name, g, pat, equip, type, side: !!o.side, step: o.step || 2, loaded: !!o.loaded, cue: o.cue || '', w0: o.w0 || '', anim: o.a || '', tool: o.tl }); }
  // --- Beine vorn
  E('goblet_squat', 'Goblet Squat', 'BV', 'knie', 'KH / Kettlebell', 'wr', { a: 'squat', cue: 'Hantel vor der Brust, Fersen bleiben unten' });
  E('bulgarian_split', 'Bulgarian Split Squat', 'BV', 'knie', 'KH + Bank', 'wr', { side: 1, a: 'bulgarian', cue: 'Hinterer Fuß auf der Bank, gerade nach unten' });
  E('lunge_back', 'Ausfallschritt rückwärts', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'lunge', cue: 'Großer Schritt zurück, vordere Ferse drückt' });
  E('split_squat', 'Split Squat (statisch)', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'split', cue: 'Wie Ausfallschritt, aber Füße bleiben stehen' });
  E('step_up', 'Step-up auf die Bank', 'BV', 'knie', 'KH + Bank', 'wr', { side: 1, a: 'stepup', cue: 'Mit dem oberen Bein hochdrücken, Bank stabil' });
  E('lateral_lunge', 'Seitlicher Ausfallschritt', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'latlunge', cue: 'Hüfte nach hinten, Standbein bleibt gebeugt' });
  E('sumo_goblet', 'Sumo-Goblet-Squat', 'BV', 'knie', 'KH / Kettlebell', 'wr', { a: 'squat', cue: 'Breiter Stand, Fußspitzen nach außen' });
  E('pistol_bench', 'Einbeinige Kniebeuge zur Bank', 'BV', 'knie', 'Bank', 'reps', { side: 1, a: 'squat', cue: 'Auf die Bank setzen, ohne Schwung aufstehen' });
  E('bw_squat', 'Kniebeuge ohne Gewicht', 'BV', 'knie', 'Körpergewicht', 'reps', { a: 'squat', cue: 'Arme nach vorn, Knie zeigen über die Fußspitzen' });
  E('squat_db', 'Kniebeuge mit Kurzhanteln', 'BV', 'knie', 'KH', 'wr', { a: 'squath', cue: 'Hanteln seitlich, Brust aufrecht' });
  E('squat_bb', 'Langhantel-Kniebeuge', 'BV', 'knie', 'Langhantel + Ständer', 'wr', { step: 2.5, a: 'squatbb', cue: 'Nur mit Safety-Ständern, Stange auf dem oberen Rücken' });
  E('front_squat_kb', 'Kettlebell-Frontkniebeuge', 'BV', 'knie', 'Kettlebell', 'wr', { step: 4, a: 'squat', cue: 'Kettlebell in Rack-Position, Ellbogen unten' });
  E('wall_sit', 'Wandsitzen', 'BV', 'knie', 'Körpergewicht', 'hold', { a: 'wallsit', cue: 'Oberschenkel waagerecht, Rücken an der Wand' });
  E('lunge_front', 'Ausfallschritt vorwärts', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'lunge', cue: 'Oberkörper aufrecht, hinteres Knie Richtung Boden' });
  E('lunge_walk', 'Ausfallschritte gehend', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'lunge', cue: 'Schritt für Schritt nach vorn, Knie über dem Fuß' });
  E('curtsy', 'Knicks-Ausfallschritt (Curtsy Lunge)', 'BV', 'knie', 'KH', 'wr', { side: 1, a: 'lunge', cue: 'Hinteres Bein diagonal hinter das vordere setzen' });
  E('cossack', 'Cossack Squat', 'BV', 'knie', 'Körpergewicht', 'reps', { side: 1, a: 'latlunge', cue: 'Weiter Stand, langsam zur Seite absenken, anderes Bein gestreckt' });
  // --- Beine hinten / Po
  E('rdl', 'Rumänisches Kreuzheben', 'BH', 'huefte', 'Langhantel', 'wr', { step: 2.5, a: 'hinge', cue: 'Hüfte nach hinten, Rücken gerade, Stange am Bein' });
  E('rdl_db', 'Rumänisches Kreuzheben mit Kurzhanteln', 'BH', 'huefte', 'KH', 'wr', { a: 'hinge', tl: 'db', cue: 'Hanteln nah am Bein, Rücken gerade' });
  E('rdl_single', 'Einbeiniges Rumänisches Kreuzheben', 'BH', 'huefte', 'KH', 'wr', { side: 1, a: 'hinge', tl: 'db1', cue: 'Hüfte nach hinten, Becken bleibt gerade' });
  E('deadlift', 'Kreuzheben', 'BH', 'huefte', 'Langhantel', 'wr', { step: 2.5, a: 'deadlift', cue: 'Spannung aufbauen, Rücken neutral, aus den Beinen drücken' });
  E('kb_deadlift', 'Kettlebell-Kreuzheben', 'BH', 'huefte', 'Kettlebell', 'wr', { step: 4, a: 'deadlift', cue: 'Kettlebell zwischen den Füßen, Rücken gerade' });
  E('sumo_dl', 'Sumo-Kreuzheben mit Kettlebell', 'BH', 'huefte', 'Kettlebell', 'wr', { step: 4, a: 'deadlift', cue: 'Breiter Stand, Knie nach außen' });
  E('good_morning', 'Good Morning', 'BH', 'huefte', 'Langhantel', 'wr', { step: 2.5, a: 'goodmorning', cue: 'Leichtes Gewicht, Stange im Nacken, Hüfte nach hinten' });
  E('hip_thrust', 'Hip Thrust', 'BH', 'huefte', 'Langhantel + Bank', 'wr', { step: 2.5, a: 'thrust', cue: 'Kinn zur Brust, oben Po anspannen' });
  E('hip_thrust_single', 'Einbeiniger Hip Thrust', 'BH', 'huefte', 'Bank', 'wr', { side: 1, a: 'thrust', tl: '', cue: 'Becken waagerecht halten' });
  E('glute_bridge', 'Glute Bridge', 'BH', 'huefte', 'Körpergewicht / KH', 'wr', { a: 'bridge', cue: 'Rücken am Boden, Hüfte hoch, oben anspannen' });
  E('single_bridge', 'Einbeinige Glute Bridge', 'BH', 'huefte', 'Körpergewicht', 'reps', { side: 1, a: 'bridge', cue: 'Ein Bein gestreckt in der Luft, Becken bleibt gerade' });
  E('frog_pump', 'Frog Pumps', 'BH', 'huefte', 'Körpergewicht', 'reps', { a: 'bridge', cue: 'Fußsohlen zusammen, Knie nach außen, schnell hoch und runter' });
  E('ham_walkout', 'Beinbeuger-Walkout', 'BH', 'huefte', 'Körpergewicht', 'reps', { a: 'bridge', cue: 'Aus der Brücke mit kleinen Schritten nach vorn und zurück' });
  E('nordic', 'Nordic Curl (Beinbeuger)', 'BH', 'huefte', 'Fußhalter', 'reps', { a: 'nordic', cue: 'Füße fixieren, so langsam wie möglich nach vorn absenken, mit den Händen abfangen' });
  E('quad_kick', 'Kickback im Vierfüßlerstand', 'BH', 'huefte', 'Körpergewicht', 'reps', { side: 1, a: 'quadkick', cue: 'Ferse Richtung Decke, kein Hohlkreuz' });
  E('pull_through', 'Band Pull-Through', 'BH', 'huefte', 'Band', 'reps', { a: 'hinge', tl: '', cue: 'Band hinter dir befestigt, aus der Hüfte nach vorn strecken' });
  E('clamshell', 'Clamshell mit Band', 'BH', 'huefte', 'Band', 'reps', { side: 1, cue: 'Seitlage, Füße zusammen, oberes Knie öffnen' });
  E('band_walk', 'Seitschritte mit Band', 'BH', 'huefte', 'Band', 'reps', { side: 1, a: 'bandwalk', cue: 'Band über den Knien, leicht in die Hocke, Knie nach außen' });
  E('kb_swing', 'Kettlebell-Swing', 'BH', 'huefte', 'Kettlebell', 'wr', { step: 4, w0: 12, a: 'swing', cue: 'Kraft aus der Hüfte, nur bis Brusthöhe' });
  E('kb_swing_1', 'Einarmiger Kettlebell-Swing', 'BH', 'huefte', 'Kettlebell', 'wr', { side: 1, step: 4, a: 'swing', tl: 'kb1', cue: 'Schulter bleibt stabil, nur bis Brusthöhe' });
  // --- Waden
  E('calf_raise', 'Wadenheben einbeinig', 'WA', 'waden', 'KH', 'wr', { side: 1, a: 'calf', tl: 'db1', cue: 'Ganz hoch, unten dehnen, an der Wand festhalten' });
  E('calf_both', 'Wadenheben beidbeinig', 'WA', 'waden', 'KH', 'wr', { a: 'calf', cue: 'Langsam hoch und runter, oben kurz halten' });
  E('calf_seated', 'Wadenheben sitzend', 'WA', 'waden', 'KH + Bank', 'wr', { cue: 'Hanteln auf den Knien, Fersen hoch' });
  E('tibialis', 'Schienbeinheben an der Wand', 'WA', 'waden', 'Körpergewicht', 'reps', { cue: 'Rücken an der Wand, Fersen vorn, Fußspitzen hochziehen' });
  // --- Brust
  E('bench_db', 'Kurzhantel-Bankdrücken', 'BR', 'push', 'KH + Bank', 'wr', { a: 'bench', cue: 'Schulterblätter zusammen, Ellbogen ca. 45°' });
  E('incline_db', 'Schrägbankdrücken', 'BR', 'push', 'KH + Bank', 'wr', { a: 'incline', cue: 'Lehne ca. 30°, senkrecht nach oben' });
  E('floor_press', 'Bodendrücken (Floor Press)', 'BR', 'push', 'KH', 'wr', { a: 'floor', cue: 'Ellbogen berühren kurz den Boden' });
  E('bench_bb', 'Langhantel-Bankdrücken', 'BR', 'push', 'Langhantel + Bank', 'wr', { step: 2.5, a: 'bench', cue: 'Nur mit Safety-Ständern oder Spotter' });
  E('squeeze_press', 'Squeeze Press', 'BR', 'push', 'KH + Bank', 'wr', { a: 'bench', cue: 'Hanteln fest aneinanderdrücken, eng nach oben' });
  E('fly_db', 'Fliegende liegend', 'BR', 'push', 'KH + Bank', 'wr', { step: 1, a: 'fly', cue: 'Ellbogen leicht gebeugt, Bogen bis auf Brusthöhe' });
  E('pushup', 'Liegestütz', 'BR', 'push', 'Körpergewicht', 'reps', { a: 'pushup', cue: 'Körper als Brett, Ellbogen ca. 45°' });
  E('pushup_knee', 'Liegestütz auf den Knien', 'BR', 'push', 'Körpergewicht', 'reps', { a: 'pushup', cue: 'Knie am Boden, Körper von Knie bis Kopf gerade' });
  E('pushup_incline', 'Liegestütz mit Händen auf der Bank', 'BR', 'push', 'Bank', 'reps', { a: 'pushup', cue: 'Leichtere Variante, Körper bleibt gerade' });
  E('pushup_feet', 'Liegestütz, Füße erhöht', 'BR', 'push', 'Körpergewicht + Bank', 'reps', { a: 'pushup', cue: 'Füße auf der Bank, Körper bleibt gerade' });
  E('band_chest', 'Brustdrücken mit Band', 'BR', 'push', 'Band', 'reps', { a: 'bandpress', cue: 'Band hinter dir befestigt, Arme nach vorn strecken' });
  // --- Rücken
  E('row_1arm', 'Einarmiges Rudern', 'RU', 'pull', 'KH + Bank', 'wr', { side: 1, a: 'row1', tl: 'db1', cue: 'Rücken flach, Ellbogen zur Hüfte' });
  E('row_db', 'Kurzhantel-Rudern vorgebeugt', 'RU', 'pull', 'KH', 'wr', { a: 'row', cue: 'Rücken gerade, beide Ellbogen nach hinten' });
  E('row_bb', 'Langhantel-Rudern vorgebeugt', 'RU', 'pull', 'Langhantel', 'wr', { step: 2.5, a: 'row', cue: 'Oberkörper still, Stange zum Bauchnabel' });
  E('kb_row', 'Kettlebell-Rudern', 'RU', 'pull', 'Kettlebell', 'wr', { side: 1, step: 4, a: 'row1', tl: 'kb1', cue: 'Andere Hand abstützen, Ellbogen nah am Körper' });
  E('row_chest', 'Brustgestütztes Rudern', 'RU', 'pull', 'KH + Schrägbank', 'wr', { a: 'row', cue: 'Brust auf der Lehne, Schulterblätter zusammen' });
  E('renegade', 'Renegade Row', 'RU', 'pull', 'KH', 'wr', { side: 1, a: 'renegade', tl: 'db1', cue: 'Liegestützposition, Hüfte ruhig, abwechselnd rudern' });
  E('pullover', 'Kurzhantel-Pullover', 'RU', 'pull', 'KH + Bank', 'wr', { a: 'pullover', tl: 'db1', cue: 'Arme fast gestreckt, Bogen hinter den Kopf' });
  E('pullup', 'Klimmzug', 'RU', 'pull', 'Klimmzugstange', 'reps', { a: 'pullup', cue: 'Aus dem Hang ohne Schwung bis Kinn über die Stange' });
  E('chinup', 'Klimmzug im Untergriff', 'RU', 'pull', 'Klimmzugstange', 'reps', { a: 'pullup', cue: 'Handflächen zu dir, Schultern nach unten ziehen' });
  E('neg_pullup', 'Negativ-Klimmzug', 'RU', 'pull', 'Klimmzugstange', 'reps', { a: 'pullup', cue: 'Oben starten (Hocker), 3–5 Sek. kontrolliert ablassen' });
  E('inverted_row', 'Rudern unter Tisch oder Stange', 'RU', 'pull', 'Tisch / Stange', 'reps', { a: 'invrow', cue: 'Körper gerade, Brust zur Kante ziehen' });
  E('band_row', 'Rudern mit Band', 'RU', 'pull', 'Band', 'reps', { a: 'bandrow', cue: 'Band auf Brusthöhe befestigt, Ellbogen nach hinten' });
  E('band_pulldown', 'Latziehen mit Band', 'RU', 'pull', 'Band', 'reps', { a: 'pulldown', cue: 'Band oben befestigt, Ellbogen zur Hüfte ziehen' });
  E('superman', 'Superman (Rückenstrecker)', 'RU', 'pull', 'Körpergewicht', 'reps', { a: 'superman', cue: 'Arme und Beine kontrolliert heben, kurz halten' });
  E('yt_raise', 'Y-T-Heben bäuchlings', 'RU', 'pull', 'KH', 'wr', { step: 1, a: 'superman', tl: '', cue: 'Leichte Hanteln, Arme als Y und T anheben' });
  // --- Schultern
  E('reverse_fly', 'Reverse Fly (vorgebeugt)', 'SC', 'schulter', 'KH', 'wr', { step: 1, a: 'rfly', cue: 'Hintere Schulter, Arme seitlich anheben' });
  E('lateral_raise', 'Seitheben', 'SC', 'schulter', 'KH', 'wr', { step: 1, a: 'lat', cue: 'Nur bis Schulterhöhe, kein Schwung' });
  E('front_raise', 'Frontheben (bis Schulterhöhe)', 'SC', 'schulter', 'KH', 'wr', { step: 1, a: 'front', cue: 'Nur bis Schulterhöhe' });
  E('shrug', 'Schulterzucken', 'SC', 'schulter', 'KH / Langhantel', 'wr', { a: 'shrug', cue: 'Schultern gerade hoch, oben kurz halten' });
  E('ohp_db', 'Schulterdrücken mit Kurzhanteln', 'SC', 'schulter', 'KH', 'wr', { a: 'press', cue: 'Nur wenn Drücken über Kopf schmerzfrei ist; Rumpf fest' });
  E('arnold', 'Arnold Press', 'SC', 'schulter', 'KH', 'wr', { a: 'press', cue: 'Handflächen vorn zu dir, beim Drücken nach außen drehen' });
  E('ohp_bb', 'Langhantel-Schulterdrücken', 'SC', 'schulter', 'Langhantel', 'wr', { step: 2.5, a: 'press', cue: 'Nur wenn über Kopf schmerzfrei; Po und Bauch fest' });
  E('band_pull_apart', 'Band Pull-Apart', 'SC', 'schulter', 'Band', 'reps', { a: 'pullapart', cue: 'Arme gestreckt, Band bis zur Brust auseinanderziehen' });
  E('face_pull', 'Face Pull mit Band', 'SC', 'schulter', 'Band', 'reps', { a: 'facepull', cue: 'Zum Gesicht ziehen, Ellbogen hoch und weit' });
  E('ext_rot', 'Außenrotation mit Band', 'SC', 'schulter', 'Band', 'reps', { side: 1, cue: 'Ellbogen am Körper, Unterarm nach außen drehen' });
  E('kb_halo', 'Kettlebell-Halo', 'SC', 'schulter', 'Kettlebell', 'wr', { step: 4, cue: 'Kettlebell eng um den Kopf kreisen, Rumpf fest' });
  // --- Arme
  E('curl_db', 'Bizeps-Curl', 'AR', 'arme', 'KH', 'wr', { a: 'curl', cue: 'Ellbogen am Körper, ohne Schwung' });
  E('hammer_curl', 'Hammer-Curl', 'AR', 'arme', 'KH', 'wr', { a: 'curl', cue: 'Daumen zeigen nach oben' });
  E('curl_bb', 'Langhantel-Curl', 'AR', 'arme', 'Langhantel', 'wr', { step: 2.5, a: 'curl', cue: 'Ellbogen am Körper, Oberkörper still' });
  E('conc_curl', 'Konzentrationscurl', 'AR', 'arme', 'KH + Bank', 'wr', { side: 1, a: 'curl', tl: 'db1', cue: 'Sitzend, Ellbogen am Oberschenkel abgestützt' });
  E('zottman', 'Zottman-Curl', 'AR', 'arme', 'KH', 'wr', { a: 'curl', cue: 'Hoch im Untergriff, oben drehen, im Obergriff langsam runter' });
  E('band_curl', 'Bizeps-Curl mit Band', 'AR', 'arme', 'Band', 'reps', { a: 'bandcurl', cue: 'Auf das Band stellen, Ellbogen am Körper' });
  E('tri_ext', 'Trizepsdrücken liegend', 'AR', 'arme', 'KH + Bank', 'wr', { a: 'triext', cue: 'Oberarme senkrecht, nur Unterarme bewegen' });
  E('skull_bb', 'French Press mit Lang- oder SZ-Hantel', 'AR', 'arme', 'Langhantel + Bank', 'wr', { step: 2.5, a: 'triext', cue: 'Oberarme still, Stange zur Stirn absenken' });
  E('oh_tri', 'Trizepsdrücken über Kopf', 'AR', 'arme', 'KH', 'wr', { a: 'ohtri', tl: 'db1', cue: 'Eine Hantel mit beiden Händen, Ellbogen zeigen nach vorn oben' });
  E('kickback', 'Trizeps-Kickback', 'AR', 'arme', 'KH', 'wr', { step: 1, a: 'kickback', cue: 'Oberarm parallel zum Körper, Arm strecken' });
  E('close_bench', 'Enges Kurzhantel-Bankdrücken', 'AR', 'arme', 'KH + Bank', 'wr', { a: 'bench', cue: 'Hanteln eng, Ellbogen am Körper' });
  E('dips_bench', 'Dips an der Bank', 'AR', 'arme', 'Bank', 'reps', { a: 'dips', cue: 'Rücken nah an der Bank, nicht zu tief' });
  E('pushup_narrow', 'Enge Liegestütz', 'AR', 'push', 'Körpergewicht', 'reps', { a: 'pushup', cue: 'Hände unter der Brust, Ellbogen am Körper' });
  // --- Rumpf
  E('dead_bug', 'Dead Bug', 'RM', 'core', 'Körpergewicht', 'reps', { side: 1, a: 'deadbug', cue: 'Unterer Rücken bleibt am Boden' });
  E('side_plank', 'Seitstütz', 'RM', 'core', 'Körpergewicht', 'hold', { side: 1, a: 'sideplank', cue: 'Gerade Linie, Ellbogen unter der Schulter' });
  E('copenhagen', 'Copenhagen-Seitstütz', 'RM', 'core', 'Bank', 'hold', { side: 1, a: 'sideplank', cue: 'Oberes Bein auf der Bank, Hüfte hoch – für Fortgeschrittene' });
  E('plank', 'Unterarmstütz (Plank)', 'RM', 'core', 'Körpergewicht', 'hold', { a: 'plank', cue: 'Bauch und Po fest, kein Hohlkreuz' });
  E('shoulder_tap', 'Plank mit Schulter-Tippen', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'renegade', tl: '', cue: 'Hüfte ruhig halten, abwechselnd zur Gegenschulter tippen' });
  E('bear_hold', 'Bärenstand (Bear Hold)', 'RM', 'core', 'Körpergewicht', 'hold', { a: 'bear', cue: 'Vierfüßlerstand, Knie zwei Fingerbreit über dem Boden' });
  E('bird_dog', 'Bird Dog', 'RM', 'core', 'Körpergewicht', 'reps', { side: 1, a: 'birddog', cue: 'Rücken ruhig, Arm und Gegenbein strecken' });
  E('hollow', 'Hollow Hold', 'RM', 'core', 'Körpergewicht', 'hold', { a: 'hollow', cue: 'Unterer Rücken am Boden, Beine so tief wie möglich' });
  E('leg_raise', 'Beinheben liegend', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'legraise', cue: 'Rücken am Boden, Beine langsam senken' });
  E('reverse_crunch', 'Reverse Crunch', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'revcrunch', cue: 'Becken einrollen, Knie zur Brust, langsam zurück' });
  E('crunch', 'Crunch', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'crunch', cue: 'Schulterblätter vom Boden lösen, Nacken locker' });
  E('bicycle', 'Bicycle Crunch', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'crunch', cue: 'Langsam, Ellbogen zum Gegenknie' });
  E('v_up', 'V-up', 'RM', 'core', 'Körpergewicht', 'reps', { a: 'vup', cue: 'Arme und Beine gleichzeitig heben, oben treffen' });
  E('russian_twist', 'Russian Twist', 'RM', 'core', 'Kettlebell / KH', 'wr', { a: 'twist', tl: 'kb1', cue: 'Oberkörper leicht zurück, Rumpf dreht' });
  E('ab_rollout', 'Ab-Rollout', 'RM', 'core', 'Bauchrad / Langhantel', 'reps', { a: 'rollout', tl: 'bb', cue: 'Kniend nach vorn rollen, nur so weit, wie der Rücken gerade bleibt' });
  E('pallof', 'Pallof Press mit Band', 'RM', 'core', 'Band', 'reps', { side: 1, a: 'pallof', cue: 'Band seitlich, gegen den Zug gerade nach vorn drücken' });
  E('woodchop', 'Holzhacker diagonal', 'RM', 'core', 'KH', 'wr', { side: 1, a: 'woodchop', tl: 'db1', cue: 'Von oben seitlich diagonal nach unten, Rumpf dreht mit' });
  E('suitcase', 'Suitcase Hold', 'RM', 'core', 'KH / Kettlebell', 'hold', { side: 1, loaded: 1, w0: 15, a: 'farmer', tl: 'kb1', cue: 'Schultern gleich hoch, nicht zur Seite ziehen lassen' });
  // --- Ganzkörper / Kondition
  E('farmer', 'Farmer’s Walk (Tragen)', 'GK', 'kondi', 'KH / Kettlebell', 'hold', { loaded: 1, w0: 20, a: 'farmer', tl: 'kb', cue: 'Aufrecht gehen, Schultern nach hinten unten' });
  E('kb_clean', 'Kettlebell Clean', 'GK', 'kondi', 'Kettlebell', 'wr', { side: 1, step: 4, a: 'clean', tl: 'kb1', cue: 'Kettlebell eng am Körper in die Rack-Position' });
  E('kb_snatch', 'Kettlebell-Snatch', 'GK', 'kondi', 'Kettlebell', 'wr', { side: 1, step: 4, a: 'snatch', tl: 'kb1', cue: 'Aus dem Swing in einem Zug über Kopf, Arm gestreckt' });
  E('getup', 'Turkish Get-up', 'GK', 'kondi', 'Kettlebell', 'wr', { side: 1, step: 4, a: 'getup', tl: 'kb1', cue: 'Leicht beginnen, Blick zur Kettlebell, jeden Schritt kontrolliert' });
  E('thruster', 'Thruster (Kniebeuge + Drücken)', 'GK', 'kondi', 'KH', 'wr', { a: 'thruster', cue: 'Aus der tiefen Kniebeuge direkt über Kopf drücken' });
  E('burpee', 'Burpee (ohne Sprung)', 'GK', 'kondi', 'Körpergewicht', 'reps', { a: 'burpee', cue: 'Ohne Sprung nach oben, Decke beachten' });
  E('mountain_climber', 'Mountain Climber', 'GK', 'kondi', 'Körpergewicht', 'reps', { a: 'climber', cue: 'Hüfte tief, schnell und kontrolliert' });
  E('jump_squat', 'Hocksprung', 'GK', 'kondi', 'Körpergewicht', 'reps', { a: 'jumpsquat', cue: 'Weich landen, Knie über den Füßen' });
  E('jumping_jack', 'Hampelmann', 'GK', 'kondi', 'Körpergewicht', 'reps', { a: 'jack', cue: 'Locker auf den Fußballen' });
  E('skater', 'Skater-Sprünge', 'GK', 'kondi', 'Körpergewicht', 'reps', { a: 'skater', cue: 'Seitlich springen, auf einem Bein abfangen' });
  E('rope', 'Seilspringen', 'GK', 'kondi', 'Springseil', 'hold', { a: 'rope', cue: 'Kleine Sprünge auf den Fußballen, Handgelenke drehen' });
  // --- Mobilität
  E('cat_cow', 'Katze-Kuh', 'MO', 'mobil', 'Körpergewicht', 'reps', { a: 'cat', cue: 'Im Vierfüßlerstand Rücken abwechselnd rund und lang machen' });
  E('wgs', 'World’s Greatest Stretch', 'MO', 'mobil', 'Körpergewicht', 'reps', { side: 1, a: 'hipflex', cue: 'Ausfallschritt, Ellbogen zum Fuß, dann Arm zur Decke drehen' });
  E('hip_flexor', 'Hüftbeuger-Dehnung im Halbknien', 'MO', 'mobil', 'Körpergewicht', 'hold', { side: 1, a: 'hipflex', cue: 'Po anspannen, Hüfte sanft nach vorn schieben' });
  E('ham_stretch', 'Beinrückseite dehnen (sitzend)', 'MO', 'mobil', 'Körpergewicht', 'hold', { a: 'fold', cue: 'Rücken lang, aus der Hüfte nach vorn' });
  E('child', 'Kindhaltung', 'MO', 'mobil', 'Körpergewicht', 'hold', { a: 'child', cue: 'Auf die Fersen sitzen, Arme weit nach vorn, ruhig atmen' });
  E('calf_stretch', 'Waden dehnen an der Wand', 'MO', 'mobil', 'Körpergewicht', 'hold', { side: 1, a: 'calfstretch', cue: 'Hintere Ferse am Boden, Bein gestreckt' });
  E('t_rot', 'Brustwirbel-Rotation im Vierfüßlerstand', 'MO', 'mobil', 'Körpergewicht', 'reps', { side: 1, cue: 'Hand hinter den Kopf, Ellbogen zur Decke aufdrehen' });
  E('pigeon', 'Taube (Gesäß-Dehnung)', 'MO', 'mobil', 'Körpergewicht', 'hold', { side: 1, cue: 'Vorderes Bein gebeugt quer, Hüfte sinkt Richtung Boden' });
  E('chest_stretch', 'Brust dehnen am Türrahmen', 'MO', 'mobil', 'Körpergewicht', 'hold', { side: 1, cue: 'Unterarm am Rahmen, Oberkörper sanft wegdrehen' });
  E('hip_9090', 'Hüftrotation 90/90', 'MO', 'mobil', 'Körpergewicht', 'reps', { cue: 'Sitzend, beide Knie 90°, Beine von Seite zu Seite kippen' });
  const BASE = Object.fromEntries(LIB.map(e => [e.id, e]));

  // Übungen: eingebaute und eigene. Unbekannte (z. B. gelöschte eigene) bekommen einen Platzhalter, damit nichts abstürzt.
  const OWN = () => (S.kEx || (S.kEx = []));
  const exAll = () => LIB.concat(OWN());
  const known = id => !!(BASE[id] || OWN().some(x => x.id === id));
  const GHOST = {};
  function ghost(id) {
    if (!GHOST[id]) { let name = id; for (const s of (S.kraft || [])) { const r = s.rows.find(r => r.uebung_id === id); if (r) { name = r.uebung; break; } }
      GHOST[id] = { id, name, g: 'GK', pat: 'kondi', equip: '', type: 'wr', side: false, step: 2, cue: '', w0: '', anim: '', gone: true }; }
    return GHOST[id];
  }
  const EX = new Proxy({}, { get: (_, id) => typeof id !== 'string' ? undefined : BASE[id] || OWN().find(x => x.id === id) || ghost(id) });
  const animOf = e => e && e.anim && window.KRANIM && KRANIM.has(e.anim) ? e.anim : '';
  function toolOf(e) {
    if (e.tool != null) return e.tool;
    const q = (e.equip || '').split(/[+/]/)[0].trim();
    return /^Langhantel/i.test(q) ? 'bb' : /^Kettlebell/i.test(q) ? 'kb' : /^KH|^Kurzhantel/i.test(q) ? 'db' : '';
  }

  /* ================= Geräte ================= */
  const GEAR = [['KH', 'Kurzhanteln', /^KH|Kurzhantel/i], ['LH', 'Langhantel', /Langhantel|SZ/i], ['KB', 'Kettlebell', /Kettlebell/i], ['BANK', 'Bank', /Bank/i],
    ['BAND', 'Widerstandsband', /Band(?!rad)/i], ['STANGE', 'Klimmzugstange', /Klimmzugstange/i], ['ROLLE', 'Bauchrad', /Bauchrad/i], ['FH', 'Fußhalter', /Fußhalter/i], ['SEIL', 'Springseil', /Springseil/i], ['STAND', 'Langhantel-Ständer', /Ständer/i]];
  const myGear = () => S.kGear || [];
  function canDo(e) {
    const G = myGear(); if (!G.length) return true;
    return (e.equip || '').split('+').every(part => part.split('/').some(alt => { const g = GEAR.find(x => x[2].test(alt.trim())); return !g || G.includes(g[0]); }));
  }

  /* ================= Gewichte-Inventar und Workout nach Bedingungen ================= */
  // Standard: die vorhandenen Gewichte (Langhanteln 35/32 kg fest, verstellbare Kurzhanteln 2–18 kg ×2, KH 7,5 kg ×2, KH 15 kg, KB 8 kg ×2, KB 12 kg)
  const INV0 = [{ id: 'lh35', k: 'LH', kg: 35, n: 1 }, { id: 'lh32', k: 'LH', kg: 32, n: 1 }, { id: 'khv', k: 'KHV', min: 2, max: 18, step: 2, n: 2 },
    { id: 'kh1', k: 'KH', kg: 1, n: 2 }, { id: 'kh25', k: 'KH', kg: 2.5, n: 2 }, { id: 'kh75', k: 'KH', kg: 7.5, n: 2 }, { id: 'kh15', k: 'KH', kg: 15, n: 1 }, { id: 'kb8', k: 'KB', kg: 8, n: 2 }, { id: 'kb12', k: 'KB', kg: 12, n: 1 }];
  const INV = () => {
    if (S.kInv && !S.kInvM1) { S.kInvM1 = 1; ['kh25', 'kh1'].forEach(id => { if (!S.kInv.some(i => i.id === id)) { const d = INV0.find(i => i.id === id), at = S.kInv.findIndex(i => i.id === 'kh75'); S.kInv.splice(at < 0 ? S.kInv.length : at, 0, Object.assign({}, d)); } }); }
    return S.kInv || INV0;
  };
  const kgS = v => (+v).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  function invLabel(i) {
    const n = (i.n || 1) > 1 ? ` (${i.n}×)` : '';
    if (i.k === 'KHV') return `Kurzhanteln ${kgS(i.min)}–${kgS(i.max)} kg verstellbar${n}`;
    return `${i.k === 'KH' ? ((i.n || 1) > 1 ? 'Kurzhanteln' : 'Kurzhantel') : i.k === 'KB' ? ((i.n || 1) > 1 ? 'Kettlebells' : 'Kettlebell') : 'Langhantel'} ${kgS(i.kg)} kg${n}`;
  }
  const PRESETS = [['Nur 7,5-kg-Kurzhanteln', ['kh75']], ['Nur 8-kg-Kettlebells', ['kb8']], ['Leichte Hanteln 1 + 2,5 kg', ['kh1', 'kh25']], ['7,5-kg-Hanteln + 8-kg-Kettlebells', ['kh75', 'kb8']],
    ['Kettlebells 8 + 12 kg', ['kb8', 'kb12']], ['Verstellbare Kurzhanteln', ['khv']], ['Kurzhantel 15 kg + Kettlebell 12 kg', ['kh15', 'kb12']],
    ['Langhantel + Kettlebell 12 kg', ['lh35', 'lh32', 'kb12']], ['Ohne Gewichte', []], ['Alles verfügbar', null]];
  function presetList() {
    return PRESETS.map(([l, ids]) => { const v = ids == null ? INV().map(i => i.id) : ids.filter(id => INV().some(i => i.id === id)); return ids && ids.length && !v.length ? null : [l, v]; }).filter(Boolean);
  }
  // sinnvoller Gewichtsbereich je Hand (kg); darunter: mehr Wdh + langsam, darüber: wenige Wdh
  const DEM = { lateral_raise: [2, 8], front_raise: [2, 8], reverse_fly: [2, 8], kickback: [3, 9], fly_db: [4, 12], yt_raise: [1, 5], curl_db: [6, 15], hammer_curl: [6, 16], zottman: [5, 12], conc_curl: [5, 14],
    tri_ext: [5, 14], oh_tri: [8, 20], ohp_db: [6, 18], arnold: [6, 16], bench_db: [12, 30], incline_db: [10, 26], floor_press: [10, 28], squeeze_press: [8, 20], close_bench: [8, 20], row_1arm: [12, 32],
    row_db: [10, 24], kb_row: [12, 28], renegade: [6, 15], pullover: [8, 22], row_chest: [8, 22], goblet_squat: [12, 32], sumo_goblet: [12, 32], front_squat_kb: [12, 28], squat_db: [10, 24],
    bulgarian_split: [6, 20], lunge_back: [6, 20], lunge_front: [6, 20], lunge_walk: [6, 20], curtsy: [5, 16], split_squat: [6, 20], step_up: [6, 18], lateral_lunge: [6, 16], rdl_db: [12, 30],
    rdl_single: [8, 22], kb_deadlift: [16, 40], sumo_dl: [16, 40], kb_swing: [12, 24], kb_swing_1: [8, 16], kb_clean: [8, 16], kb_snatch: [8, 16], getup: [6, 16], thruster: [6, 16], russian_twist: [4, 12],
    woodchop: [4, 12], suitcase: [12, 32], farmer: [12, 32], calf_raise: [8, 24], calf_both: [10, 30], calf_seated: [10, 30], glute_bridge: [10, 30], shrug: [10, 30], kb_halo: [6, 12],
    rdl: [30, 80], deadlift: [40, 120], hip_thrust: [30, 100], row_bb: [25, 60], good_morning: [20, 40], curl_bb: [15, 25], ohp_bb: [20, 45], skull_bb: [15, 30] };
  const PDEM = { knie: [10, 24], huefte: [12, 32], push: [8, 22], pull: [8, 22], schulter: [4, 12], arme: [5, 14], core: [4, 16], kondi: [8, 20], waden: [8, 30] };
  const ONE = new Set(['goblet_squat', 'sumo_goblet', 'front_squat_kb', 'kb_swing', 'kb_deadlift', 'sumo_dl', 'pullover', 'oh_tri', 'russian_twist', 'woodchop', 'glute_bridge', 'kb_halo']);
  const OVER = new Set(['ohp_db', 'arnold', 'ohp_bb', 'thruster', 'kb_snatch', 'getup', 'oh_tri', 'kb_halo']);   // über Kopf: nur auf Wunsch
  const NOGEN = new Set(['bench_bb', 'squat_bb']);   // ohne Ständer nicht vorschlagen
  function altKind(a) {
    if (/^KH|Kurzhantel/i.test(a)) return 'D'; if (/Kettlebell/i.test(a)) return 'K'; if (/Langhantel|SZ/i.test(a)) return 'L';
    const g = GEAR.find(x => x[2].test(a)); return !g || g[0] === 'BANK' ? 'free' : 'g:' + g[0];
  }
  function wCands(kinds, c, sel) {
    const out = [];
    for (const i of INV()) {
      if (!sel.has(i.id) || (i.n || 1) < c) continue;
      const k = i.k === 'KB' ? 'K' : i.k === 'LH' ? 'L' : 'D'; if (!kinds.includes(k)) continue;
      if (i.k === 'KHV') { const st = i.step || 2; for (let w = i.min; w <= i.max + 1e-9; w += st) out.push(Math.round(w * 100) / 100); } else out.push(i.kg);
    }
    return [...new Set(out)].sort((a, b) => a - b);
  }
  // Passt die Übung zu den heute verfügbaren Gewichten? → {mode: ok|light|heavy|bw, w, c} oder null
  function genFit(e, sel) {
    if (e.gone || e.g === 'MO' || NOGEN.has(e.id) || (S.kNoGen || []).includes(e.id) || (!GEN.over && OVER.has(e.id))) return null;
    let kinds = null, optional = false;
    for (const part of (e.equip || '').split('+')) {
      const ks = part.split('/').map(a => altKind(a.trim())), wk = ks.filter(k => k === 'D' || k === 'K' || k === 'L');
      if (wk.length) { kinds = (kinds || []).concat(wk); if (ks.includes('free')) optional = true; continue; }
      if (!ks.some(k => k === 'free' || (k.startsWith('g:') && myGear().includes(k.slice(2))))) return null;
    }
    if (!kinds) return { mode: 'bw' };
    const needW = e.type === 'wr' || (e.type === 'hold' && e.loaded);
    const c = /1$/.test(toolOf(e)) || ONE.has(e.id) || kinds.every(k => k === 'L') ? 1 : 2;
    const cs = wCands(kinds, c, sel);
    if (!cs.length) return optional ? { mode: 'bw' } : null;
    if (!needW) return { mode: 'bw' };
    const [lo, hi] = DEM[e.id] || PDEM[e.pat] || [6, 20];
    const inb = cs.filter(w => w >= lo && w <= hi);
    if (inb.length) {
      const s = lastRows(e.id) ? num(suggest({ ex: e.id }).w) : null;
      const up = inb.filter(w => w >= s), w = s != null ? (up.length ? up[0] : inb[inb.length - 1]) : inb[GEN.lvl === 'h' ? inb.length - 1 : Math.ceil((inb.length - 1) * .7)];
      return { mode: 'ok', w, c };
    }
    const light = cs.filter(w => w < lo && w >= lo * .5), heavy = cs.filter(w => w > hi && w <= hi * 1.3);
    if (light.length) return { mode: 'light', w: light[light.length - 1], c };
    if (heavy.length) return { mode: 'heavy', w: heavy[0], c };
    return optional ? { mode: 'bw' } : null;
  }
  const FOC = { gk: ['Ganzkörper', [['knie', 'pull'], ['huefte', 'push'], ['schulter|arme', 'core'], ['kondi|huefte', 'core']]],
    uk: ['Unterkörper', [['knie', 'huefte'], ['knie', 'huefte'], ['waden', 'core'], ['kondi|huefte', 'knie']]],
    ok: ['Oberkörper', [['push', 'pull'], ['push', 'pull'], ['schulter', 'arme'], ['kondi', 'core']]],
    ko: ['Kondition', [['kondi|huefte', 'push'], ['knie', 'pull', 'core'], ['huefte', 'push'], ['kondi', 'core']]] };
  // [Art s=Sätze e=EMOM a=AMRAP, Musterliste, Runden bzw. Minuten, Pause]
  // fordernd: dichte Supersätze mit kurzen Pausen und ein Finisher am Ende; „Hart“ kürzt die Pausen weiter und erhöht Wdh/Runden
  const LAY = { 20: [['s', 0, 4, 30], ['s', 1, 4, 30], ['a', 3, 5]], 30: [['s', 0, 4, 40], ['s', 1, 4, 40], ['e', 2, 8], ['a', 3, 6]],
    45: [['s', 0, 5, 45], ['s', 1, 5, 45], ['s', 2, 4, 30], ['e', 3, 10], ['a', 4, 6]] };
  const LAYKO = { 20: [['e', 0, 12], ['a', 1, 8]], 30: [['e', 0, 12], ['a', 1, 12], ['s', 2, 3, 30]], 45: [['e', 0, 14], ['a', 1, 14], ['s', 2, 4, 30], ['a', 3, 8]] };
  const LVL = { f: ['Fordernd', 'Ziel-Anstrengung 7–8 von 10 · Pausen konsequent einhalten'], h: ['Hart', 'Ziel-Anstrengung 8–9 von 10 · letzter Satz bis kurz vor Schluss'] };
  // schwierigere Varianten bevorzugen, leichte meiden
  const DIFF = { bulgarian_split: 1.2, pistol_bench: 1.2, cossack: .8, lunge_walk: .6, step_up: .5, front_squat_kb: .6, squat_db: .4, rdl_single: 1, hip_thrust_single: .8, nordic: 1, ham_walkout: .6,
    kb_swing: 1, kb_swing_1: 1, kb_clean: .8, kb_snatch: 1, thruster: 1, getup: .6, burpee: 1, jump_squat: .9, skater: .7, mountain_climber: .7, pushup: .6, pushup_feet: 1, renegade: 1, row_1arm: .5,
    pullup: 1.2, chinup: 1.2, neg_pullup: .8, farmer: .5, v_up: .8, hollow: .8, ab_rollout: 1, copenhagen: .8, dips_bench: .3, rdl_db: .4,
    bw_squat: -1.5, pushup_knee: -1.5, pushup_incline: -.8, frog_pump: -1, quad_kick: -1.2, clamshell: -1.5, crunch: -1, bird_dog: -1, dead_bug: -.8, superman: -.8, yt_raise: -.8, calf_seated: -1,
    tibialis: -1.5, jumping_jack: -.8, wall_sit: -.5, shrug: -.8, front_raise: -.6, conc_curl: -.5, band_curl: -.8, kickback: -.5, split_squat: -.3, plank: -.5, reverse_crunch: -.4, glute_bridge: -.4 };
  let GEN = { sel: null, dur: 30, foc: 'gk', lvl: 'f', over: false, seed: Date.now() % 100000, plan: null };
  const genSel = () => GEN.sel || (GEN.sel = new Set(INV().map(i => i.id)));
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function genSlot(e, f, k) {
    const s = { ex: e.id }, hold = e.type === 'hold', H = GEN.lvl === 'h';
    if (f.w != null) { s.w = f.w; s.fixW = true; }
    if (k === 's') {
      // Wdh-Bereiche [beidseitig fordernd, hart, pro Seite fordernd, hart]
      const RG = { light: [[15, 20], [20, 25], [12, 15], [15, 18]], heavy: [[6, 8], [8, 10], [5, 6], [6, 8]], ok: [[10, 12], [12, 15], [8, 10], [10, 12]],
        bw: DIFF[e.id] >= 1 && e.pat !== 'core' ? [[10, 15], [12, 18], [8, 10], [10, 12]] : [[15, 20], [20, 25], [10, 12], [12, 15]] };
      if (hold) s.secs = H ? 60 : 45;
      else [s.lo, s.hi] = RG[f.mode][(e.side ? 2 : 0) + (H ? 1 : 0)];
      s.target = tgt(s);
    } else {
      s.per = hold ? (H ? 45 : 40) : f.mode === 'light' ? (H ? 18 : 15) : f.mode === 'heavy' ? (H ? 10 : 8) : e.id === 'burpee' || e.id === 'pullup' || e.id === 'chinup' ? (H ? 10 : 8) : H ? 15 : 12;
      if (e.side && !hold) s.per = Math.min(s.per, H ? 10 : 8);
      if (e.pat === 'kondi' && f.mode === 'bw' && !hold && DIFF[e.id] < 1) s.per = H ? 30 : 25;
    }
    const ball = /swing|clean|snatch|thruster|jump|skater|burpee|climber/.test(e.id), tempo = H ? ' · 3 Sek. ab, 1 Sek. Pause unten' : ' · 3 Sek. absenken';
    if (f.w != null) s.note = `${kgS(f.w)} kg${f.c === 2 ? ' je Hand' : ''}` + (f.mode === 'light' ? (ball ? ' · explosiv' : hold ? '' : tempo) : f.mode === 'heavy' ? ' · schwer: sauber bleiben' : '');
    else if (f.mode === 'bw' && k === 's' && !hold && !ball && e.pat !== 'kondi') s.note = H ? '3 Sek. absenken, 1 Sek. halten' : '3 Sek. absenken';
    if (s.target && s.note) s.target += ' · ' + s.note;
    return s;
  }
  function genScore(e, f, k, hasW) {
    let sc = f.mode === 'bw' ? (hasW && e.pat !== 'core' && e.pat !== 'kondi' ? 1.6 : 2.8) : f.mode === 'ok' ? 3 : f.mode === 'light' ? 2.3 : 1.9;
    if (k !== 's' && e.type === 'hold' && !e.loaded) sc -= .6;   // im EMOM/AMRAP lieber Wiederholungen
    return sc + (DIFF[e.id] || 0) * (GEN.lvl === 'h' ? 1.3 : 1);
  }
  // Ersatzvorschläge für eine Übung im Vorschlag: gleiche Bewegung zuerst, dann andere passende
  function genAlts(bi, si) {
    const p = GEN.plan, sl = p.blocks[bi].slots[si], cur = EX[sl.ex], sel = genSel(), k = sl.k || 's', pats = (sl.pp || cur.pat).split('|');
    const used = new Set(p.blocks.flatMap(b => b.slots.map(x => x.ex)));
    const L = exAll().filter(e => !used.has(e.id)).map(e => ({ e, f: genFit(e, sel) })).filter(x => x.f)
      .map(x => Object.assign(x, { sc: genScore(x.e, x.f, k, sel.size > 0) + (x.e.g === cur.g ? .5 : 0) })).sort((a, b) => b.sc - a.sc);
    return { same: L.filter(x => pats.includes(x.e.pat)).slice(0, 8), other: L.filter(x => !pats.includes(x.e.pat) && x.e.pat !== 'mobil').slice(0, 10) };
  }
  function genSlotInfo(s, kind) { const e = EX[s.ex]; return kind === 'superset' ? s.target : s.per + (e.type === 'hold' ? ' Sek.' : ' Wdh') + (e.side ? ' pro Seite' : '') + (s.note ? ' · ' + s.note : ''); }
  function genSwapSheet(bi, si) {
    const p = GEN.plan, b = p.blocks[bi], cur = EX[b.slots[si].ex], k = b.slots[si].k || 's', A = genAlts(bi, si);
    const row = x => { const ns = genSlot(x.e, x.f, k); return `<div class="kr-opt" data-kr="genPick" data-b="${bi}" data-s="${si}" data-id="${x.e.id}"><div class="kr-sh" style="flex:1;min-width:0">${thumb(x.e)}<div style="min-width:0"><b>${esc(x.e.name)}</b><div class="mut" style="font-size:13px">${esc(genSlotInfo(ns, b.kind))}</div></div></div></div>`; };
    gen(`<h3>${esc(cur.name)} ersetzen</h3><div class="mut" style="font-size:13.5px;margin-bottom:6px">Vorschläge passend zu deinen Gewichten von heute, Gewicht und Wiederholungen werden angepasst.</div>
      <label class="row mut" style="gap:8px;margin:4px 0 8px;font-size:13.5px"><input type="checkbox" id="krNoGen"> ${esc(cur.name)} künftig nicht mehr vorschlagen</label>
      <div class="kr-scroll">${A.same.length ? `<div class="kr-gh">Gleiche Bewegung (${PATL[cur.pat] || ''})</div>` + A.same.map(row).join('') : ''}${A.other.length ? '<div class="kr-gh">Andere passende Übungen</div>' + A.other.map(row).join('') : ''}${A.same.length || A.other.length ? '' : '<div class="mut">Keine passende Übung gefunden.</div>'}</div>
      <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" data-kr="genAll" data-b="${bi}" data-s="${si}">Alle Übungen durchsuchen</button><button class="btn" data-kr="genDrop" data-b="${bi}" data-s="${si}">Übung weglassen</button><button class="btn" data-kr="close">Abbrechen</button></div>`);
    anims(document.getElementById('genBody'));
  }
  function genReplace(bi, si, id) {
    const b = GEN.plan.blocks[bi], old = b.slots[si], ng = document.getElementById('krNoGen');
    if (ng && ng.checked) { S.kNoGen = [...new Set((S.kNoGen || []).concat(old.ex))]; commit(); }
    if (id == null) { b.slots.splice(si, 1); if (!b.slots.length) GEN.plan.blocks.splice(bi, 1); }
    else { const e = EX[id], f = genFit(e, genSel()) || { mode: 'bw' }; b.slots[si] = Object.assign(genSlot(e, f, old.k || 's'), { pp: old.pp, k: old.k }); }
    closeGen(); render();
  }
  function generate() {
    const sel = genSel(), R = rng(GEN.seed), used = new Set(), [fname, PAT] = FOC[GEN.foc], lay = (GEN.foc === 'ko' ? LAYKO : LAY)[GEN.dur], all = exAll(), hasW = sel.size > 0;
    const pickEx = (pats, k) => {
      let best = null, bs = -1;
      for (const e of all) {
        if (used.has(e.id) || !pats.split('|').includes(e.pat)) continue;
        const f = genFit(e, sel); if (!f) continue;
        const sc = genScore(e, f, k, hasW) + R() * 1.2;
        if (sc > bs) { bs = sc; best = { e, f }; }
      }
      if (best) used.add(best.e.id); return best;
    };
    const blocks = [];
    lay.forEach(([k, pi, x, rest], bi) => {
      const slots = [];
      for (const pp of (PAT[pi] || ['kondi', 'knie|huefte', 'core'])) { const r = pickEx(pp, k); if (r) slots.push(Object.assign(genSlot(r.e, r.f, k), { pp, k })); }
      if (!slots.length) return;
      const b = { id: 'g' + bi, title: '', kind: k === 's' ? 'superset' : k === 'e' ? 'emom' : 'amrap', rounds: k === 's' ? x : 0, rest: k === 's' ? rest : 0, minutes: k === 's' ? 0 : x, slots };
      b.title = autoTitle(b, blocks.length); blocks.push(b);
    });
    const names = INV().filter(i => sel.has(i.id)).map(invLabel);
    return { id: 'gen', name: `${fname} · ${GEN.dur} Min · ${LVL[GEN.lvl][0]}`, sub: (names.length ? names.join(' · ') : 'ohne Gewichte') + ' · ' + LVL[GEN.lvl][1],
      warm: '5 Min.: 2 Runden 10 Kniebeugen, 10 Hüftbeugen ohne Gewicht, 10 Liegestütz, 30 Sek. Hampelmann', blocks };
  }
  function applyPreset(i) { const p = presetList()[i]; if (p) GEN.sel = new Set(p[1]); GEN.plan = null; }

  /* ================= Pläne ================= */
  const WARM = '2 Runden: 10 Goblet Squats (leicht), 10 Hüftbeugen ohne Gewicht, 10 Liegestütz, 10 Swings mit 8 kg';
  const PLANS = {
    A: { name: 'Einheit A', sub: 'Beine · Rücken · Brust · Kondition', warm: WARM, blocks: [
      { id: 'a1', title: 'Block 1 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'bulgarian_split', target: '8–10 pro Bein', lo: 8, hi: 10 }, { ex: 'row_1arm', target: '10 pro Seite', lo: 10, hi: 10 }] },
      { id: 'a2', title: 'Block 2 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'rdl', target: '10 (3 Sek. absenken)', lo: 10, hi: 10 }, { ex: 'bench_db', target: '10–12', lo: 10, hi: 12 }] },
      { id: 'a3', title: 'Block 3 · EMOM 10 Min', kind: 'emom', minutes: 10, slots: [{ ex: 'kb_swing', per: 15, w: 12 }, { ex: 'pushup', per: 10 }] },
      { id: 'a4', title: 'Abschluss', kind: 'superset', rounds: 2, rest: 30, slots: [{ ex: 'dead_bug', target: '8 pro Seite', lo: 8, hi: 8 }, { ex: 'side_plank', target: '30 Sek. pro Seite', secs: 30 }] }] },
    B: { name: 'Einheit B', sub: 'Beine · Gesäß · Schulter-schonend drücken · Kondition', warm: WARM, blocks: [
      { id: 'b1', title: 'Block 1 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'goblet_squat', target: '12–15 (3 Sek. absenken)', lo: 12, hi: 15 }, { ex: 'row_bb', target: '10', lo: 10, hi: 10 }] },
      { id: 'b2', title: 'Block 2 · Supersatz', kind: 'superset', rounds: 4, rest: 60, slots: [{ ex: 'hip_thrust', target: '12–15', lo: 12, hi: 15 }, { ex: 'incline_db', target: '10–12', lo: 10, hi: 12 }] },
      { id: 'b3', title: 'Block 3 · AMRAP 10 Min', kind: 'amrap', minutes: 10, slots: [{ ex: 'kb_swing', per: 10, w: 12 }, { ex: 'lunge_back', per: 6 }, { ex: 'pushup', per: 8 }] },
      { id: 'b4', title: 'Abschluss', kind: 'superset', rounds: 2, rest: 30, slots: [{ ex: 'suitcase', target: '30–45 Sek. pro Seite', secs: 30 }, { ex: 'pullover', target: '12', lo: 12, hi: 12 }] }] }
  };
  const MYPL = () => (S.kPlans || (S.kPlans = []));
  const planOf = k => PLANS[k] || MYPL().find(p => p.id === k) || null;
  const KINDS = [['superset', 'Sätze / Supersatz'], ['emom', 'EMOM (jede Minute)'], ['amrap', 'AMRAP (Runden auf Zeit)']];
  function autoTitle(b, i) { return `Block ${i + 1} · ` + (b.kind === 'emom' ? `EMOM ${b.minutes || 10} Min` : b.kind === 'amrap' ? `AMRAP ${b.minutes || 10} Min` : (b.slots.length > 1 ? 'Supersatz' : 'Sätze')); }
  function tgt(sl) { const ex = EX[sl.ex], ps = ex.side ? ' pro Seite' : ''; if (ex.type === 'hold') return (sl.secs || 30) + ' Sek.' + ps; const lo = sl.lo || 10, hi = sl.hi || lo; return (lo === hi ? lo : lo + '–' + hi) + ps; }
  function normSlot(s, kind) {
    const ex = EX[s.ex];
    if (kind === 'superset') { if (ex.type === 'hold') { if (!s.secs) s.secs = 30; } else { if (!s.lo) s.lo = ex.type === 'wr' ? 8 : 10; if (!s.hi || s.hi < s.lo) s.hi = ex.type === 'wr' ? Math.max(12, s.lo) : s.lo; } }
    else if (!s.per) s.per = ex.type === 'hold' ? 30 : 10;
    return s;
  }
  // modifizierte CR-10-Skala nach Foster (deutsche Anker)
  const CR10 = [[0, 'Ruhe'], [1, 'sehr, sehr leicht'], [2, 'leicht'], [3, 'mittel'], [4, 'etwas schwer'], [5, 'schwer'], [6, ''], [7, 'sehr schwer'], [8, ''], [9, ''], [10, 'maximal']];

  /* ================= Hilfen ================= */
  const pad = n => String(n).padStart(2, '0');
  const today = () => isoDate();
  const fmt = (n, d = 1) => (n == null || n === '' || isNaN(n)) ? '–' : (+n).toLocaleString('de-DE', { maximumFractionDigits: d });
  const num = v => { if (v === '' || v == null) return null; const x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; };
  const int = (v, lo, hi, d) => { const x = num(v); return x == null ? d : Math.min(hi, Math.max(lo, Math.round(x))); };
  const e1rm = (w, r) => (w > 0 && r > 0 && r <= 12) ? w * (1 + r / 30) : null;
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + pad(s % 60); };
  function weekStart(ds) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDate(d.getTime()); }
  function isoWeek(ds) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); }
  const dateDE = ds => new Date(ds + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  const SES = () => (S.kraft || (S.kraft = []));   // alle Einheiten aller Personen
  // Personen: Namen in S.kUsers (abgeglichen); wer gerade trainiert, merkt sich jedes Gerät selbst. Einheiten ohne u gehören zur ersten Person (u1).
  const UKEY = 'pedalwerk_kraft_user';
  const KU = () => S.kUsers && S.kUsers.length ? S.kUsers : [{ id: 'u1', name: 'Ich' }];
  function CU() { let u = null; try { u = localStorage.getItem(UKEY); } catch (e) { } return KU().some(x => x.id === u) ? u : KU()[0].id; }
  const uName = id => (KU().find(x => x.id === id) || {}).name || '';
  const MY = () => SES().filter(s => (s.u || 'u1') === CU());   // Einheiten der aktuellen Person
  const SW = () => (S.kSwaps || (S.kSwaps = {}));
  const sesName = s => s.plan === 'Frei' ? 'Freies Training' : (planOf(s.plan) || {}).name || s.pname || s.plan;
  const loadOf = s => s.rpe != null && s.dur ? s.rpe * s.dur : null;
  const thumb = (e, big) => { const a = animOf(e); return a ? `<div class="kr-anim${big ? ' big' : ''}" data-anim="${a}" data-tool="${toolOf(e)}"${big ? '' : ` data-kr="libinfo" data-id="${e.id}" title="Ausführung ansehen"`}></div>` : ''; };
  const anims = root => { if (window.KRANIM && root) KRANIM.scan(root); };

  /* ================= Speicher ================= */
  // laufendes Training je Person (so können zwei abwechselnd am selben Gerät trainieren)
  const DKEY0 = 'pedalwerk_kraft_draft', dkey = () => CU() === 'u1' ? DKEY0 : DKEY0 + '_' + CU();
  let D = null;
  function loadDraft() { try { D = JSON.parse(localStorage.getItem(dkey()) || 'null'); } catch (e) { D = null; } }
  loadDraft();
  function saveDraft() { try { if (D) localStorage.setItem(dkey(), JSON.stringify(D)); else localStorage.removeItem(dkey()); } catch (e) { toast('Speichern fehlgeschlagen'); } }
  const draftOf = id => { try { return !!localStorage.getItem(id === 'u1' ? DKEY0 : DKEY0 + '_' + id); } catch (e) { return false; } };
  function setUser(id) { saveDraft(); try { localStorage.setItem(UKEY, id); } catch (e) { } loadDraft(); REST = null; GEN.plan = null; STAT.ex = null; if (D && D.blocks) wake(true); }
  function commit() { save(); }   // Kurbelzeit-Speichern: Backup-Spiegel, Dropbox-Abgleich

  /* ================= Historie / Progression ================= */
  const sessionsDesc = ex => MY().filter(s => s.id !== ex).sort((a, b) => (b.start || 0) - (a.start || 0));
  function lastRows(exId, ex) { for (const s of sessionsDesc(ex)) { const r = s.rows.filter(x => x.uebung_id === exId); if (r.length) return { ses: s, rows: r }; } return null; }
  function suggest(slot) {
    const ex = EX[slot.ex], last = lastRows(slot.ex), out = { w: slot.w || ex.w0 || '', up: false, lastTxt: '', lastReps: [], lastSecs: [] };
    if (!last) return out;
    const rows = last.rows.slice().sort((a, b) => (a.runde || 0) - (b.runde || 0));
    out.lastReps = rows.map(r => r.wdh); out.lastSecs = rows.map(r => r.sek);
    if (ex.type === 'wr') {
      const ws = rows.map(r => r.gewicht_kg).filter(x => x != null);
      if (ws.length) { const top = Math.max(...ws); out.w = top; const at = rows.filter(r => r.gewicht_kg === top);
        if (slot.hi && at.length >= 2 && at.every(r => (r.wdh || 0) >= slot.hi)) { out.w = Math.round((top + (+ex.step || 2)) * 100) / 100; out.up = true; } }
      out.lastTxt = rows.map(r => (r.gewicht_kg != null ? fmt(r.gewicht_kg) + ' kg × ' : '') + (r.wdh ?? '–')).join(' · ');
    } else if (ex.type === 'reps') out.lastTxt = rows.map(r => r.wdh ?? '–').join(' · ') + ' Wdh';
    else { const ws = rows.map(r => r.gewicht_kg).filter(x => x != null); if (ws.length) out.w = Math.max(...ws); out.lastTxt = rows.map(r => (r.sek ?? '–') + ' s').join(' · '); }
    out.lastTxt = dateDE(last.ses.date) + ': ' + out.lastTxt;
    return out;
  }
  function bestE1(exId, ex) { let b = 0; for (const s of MY()) { if (s.id === ex) continue; for (const r of s.rows) if (r.uebung_id === exId) { const e = e1rm(r.gewicht_kg, r.wdh); if (e && e > b) b = e; } } return b; }

  /* ================= Entwurf (laufendes Training) ================= */
  function prefill(slot, r, sg) {
    const ex = EX[slot.ex];
    return { w: sg.w === '' ? '' : String(sg.w).replace('.', ','), r: (sg.lastReps[r] != null ? String(sg.lastReps[r]) : (slot.lo != null ? String(slot.lo) : '')), s: (ex.type === 'hold' ? String(sg.lastSecs[r] != null ? sg.lastSecs[r] : (slot.secs || 30)) : '') };
  }
  const makeSlots = (pk, b) => b.slots.map((s, i) => { const o = Object.assign({}, s, { ex: SW()[pk + ':' + b.id + ':' + i] || s.ex }); if (o.ex !== s.ex) delete o.target; return o; });
  function newDraft(pk, pObj) {
    const p = pObj || planOf(pk), d = { id: uid(), plan: pk, pname: p.name, warm: p.warm || '', start: Date.now(), date: today(), blocks: [] };
    p.blocks.forEach((b, i) => {
      const slots = makeSlots(pk, b).map(s => { normSlot(s, b.kind); if (b.kind === 'superset' && !s.target) s.target = tgt(s); return s; });
      const blk = { id: b.id, title: b.title || autoTitle(b, i), kind: b.kind, rest: b.rest || 0, minutes: b.minutes || 0, slots, timer: null };
      const sugg = s => { const g = suggest(s); if (s.fixW && s.w != null && s.w !== '') { g.w = s.w; g.up = false; } return g; };   // vorgegebenes Gewicht (Workout nach Bedingungen)
      if (b.kind === 'superset') { const sgs = slots.map(sugg); blk.rounds = Array.from({ length: b.rounds || 3 }, (_, r) => ({ done: false, vals: slots.map((s, i) => prefill(s, r, sgs[i])) })); }
      else { blk.minutes = blk.minutes || 10; blk.result = { n: 0, w: {} }; slots.forEach(s => { const sg = sugg(s); blk.result.w[s.ex] = sg.w === '' ? '' : String(sg.w).replace('.', ','); }); }
      d.blocks.push(blk);
    });
    return d;
  }
  const newFree = () => ({ id: uid(), plan: 'Frei', pname: 'Freies Training', start: Date.now(), date: today(), blocks: [] });
  function addExtra(d, exId, rounds = 3) {
    const slot = normSlot({ ex: exId }, 'superset'), sg = suggest(slot), ex = EX[exId];
    d.blocks.push({ id: 'x' + uid(), title: ex.name, kind: 'superset', extra: true, rest: 90, minutes: 0, slots: [slot], timer: null, rounds: Array.from({ length: rounds }, (_, r) => ({ done: false, vals: [prefill(slot, r, sg)] })) });
  }
  // EMOM: Minute m gehört zur Übung (m-1) mod Anzahl → wie viele Minuten bekam Übung i bei n Minuten?
  const emomCount = (n, i, len) => n > i ? Math.floor((n - 1 - i) / len) + 1 : 0;

  /* ================= Zeilen und Export (gleiches CSV-Format wie die Hantelbank → Shiny-App läuft weiter) ================= */
  const COLS = ['einheit_id', 'datum', 'plan', 'block_typ', 'block', 'runde', 'uebung_id', 'uebung', 'muskelgruppe', 'bewegungsmuster', 'geraet', 'typ', 'gewicht_kg', 'wdh', 'sek', 'pro_seite', 'volumen_kg', 'runden', 'dauer_min', 'rpe', 'last_au'];
  function mkRow(d, blk, exId, runde, w, r, s, runden) {
    const ex = EX[exId], wn = num(w), rn = num(r), sn = num(s), vol = (ex.type === 'wr' && wn != null && rn != null) ? wn * rn * (ex.side ? 2 : 1) : 0;
    return { einheit_id: d.id, datum: d.date, plan: (PLANS[d.plan] || d.plan === 'Frei') ? d.plan : (d.pname || d.plan), block_typ: blk.extra ? 'frei' : blk.kind, block: blk.title, runde, uebung_id: exId, uebung: ex.name, muskelgruppe: GRP[ex.g] || '', bewegungsmuster: PATL[ex.pat] || '', geraet: ex.equip, typ: ex.type,
      gewicht_kg: wn, wdh: rn, sek: sn, pro_seite: ex.side ? 1 : 0, volumen_kg: Math.round(vol * 10) / 10, runden: runden == null ? '' : runden, dauer_min: '' };
  }
  function draftRows(d, mins) {
    const rows = [];
    for (const blk of d.blocks) {
      if (blk.kind === 'superset') blk.rounds.forEach((rd, ri) => { if (rd.done) blk.slots.forEach((sl, si) => { const v = rd.vals[si]; rows.push(mkRow(d, blk, sl.ex, ri + 1, v.w, v.r, v.s)); }); });
      else { const n = blk.result.n; if (!n) continue;
        blk.slots.forEach((sl, si) => { const cnt = blk.kind === 'emom' ? emomCount(n, si, blk.slots.length) : n; if (cnt <= 0) return;
          if (EX[sl.ex].type === 'hold') rows.push(mkRow(d, blk, sl.ex, 1, blk.result.w[sl.ex], '', sl.per * cnt, n));
          else rows.push(mkRow(d, blk, sl.ex, 1, blk.result.w[sl.ex], sl.per * cnt, '', n)); }); }
    }
    rows.forEach(r => r.dauer_min = mins);
    return rows;
  }
  function toCSV(rows, cols) { const q = v => { if (v == null) return ''; v = String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '\ufeff' + [cols.join(',')].concat(rows.map(r => cols.map(c => q(r[c])).join(','))).join('\n') + '\n'; }
  const allRows = () => MY().slice().sort((a, b) => (a.start || 0) - (b.start || 0)).flatMap(s => s.rows.map(r => Object.assign({}, r, { rpe: s.rpe ?? '', last_au: loadOf(s) ?? '' })));
  const exportSets = () => download('hantelbank_saetze.csv', toCSV(allRows(), COLS), 'text/csv');
  function exportLib() { download('hantelbank_uebungen.csv', toCSV(exAll().map(e => ({ uebung_id: e.id, uebung: e.name, muskelgruppe: GRP[e.g], bewegungsmuster: PATL[e.pat], geraet: e.equip, typ: e.type, pro_seite: e.side ? 1 : 0, eigene: e.own ? 1 : 0 })), ['uebung_id', 'uebung', 'muskelgruppe', 'bewegungsmuster', 'geraet', 'typ', 'pro_seite', 'eigene']), 'text/csv'); }
  function importSessions(j) {
    const have = new Map(SES().map(s => [s.id, s])); let n = 0;
    (j.sessions || []).forEach(s => { if (!s || !s.id || !Array.isArray(s.rows)) return; const o = have.get(s.id); if (!o) { SES().push(Object.assign(s, { u: CU() })); n++; } else if (o.rpe == null && s.rpe != null) { o.rpe = s.rpe; o.dur = s.dur; } });
    Object.entries(j.swaps || {}).forEach(([k, v]) => { if (!SW()[k] && known(v)) SW()[k] = v; });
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
        const sl = blk.slots[(m - 1) % blk.slots.length];
        if (tEl) tEl.textContent = mmss((60000 - el % 60000) / 1000);
        if (kEl) kEl.innerHTML = 'Minute ' + m + ' / ' + blk.minutes + ' · <b>' + esc(sl.per + (EX[sl.ex].type === 'hold' ? ' Sek. ' : ' × ') + EX[sl.ex].name) + '</b>';
      } else { if (tEl) tEl.textContent = mmss((total - el) / 1000); if (LASTMIN[bi] !== m) { if (LASTMIN[bi] !== undefined && m <= blk.minutes) kbeep(1); LASTMIN[bi] = m; } }
    });
  }
  setInterval(() => { restTick(); blockTick(); const t = document.getElementById('krEl'); if (t && D) t.textContent = mmss((Date.now() - D.start) / 1000); }, 250);

  /* ================= Diagramme (helles Kurbelzeit-Design) ================= */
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
  let VIEW = 'train', STAT = { ex: null, metric: 'w' }, LIBQ = '', HISTOPEN = null, ED = null;
  function render() {
    const el = document.getElementById('krBody'); if (!el) return;
    const v = document.getElementById('v-kraft'); if (v && !v.classList.contains('on')) return;
    const y = window.scrollY;
    const tabs = [['train', D ? '● Training läuft' : 'Training'], ['hist', 'Verlauf'], ['stat', 'Auswertung'], ['more', 'Übungen & Daten']];
    const cur = VIEW === 'edit' || VIEW === 'gen' ? 'train' : VIEW;
    const cu = CU();
    el.innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><span class="mut" style="font-size:13.5px">Person:</span>${KU().map(u => `<button class="chip${u.id === cu ? ' on' : ''}" data-kr="kuSet" data-id="${u.id}">${esc(u.name)}${u.id !== cu && draftOf(u.id) ? ' ●' : ''}</button>`).join('')}<button class="chip" data-kr="kuNew">+ Person</button></div>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">${tabs.map(([k, l]) => `<button class="chip${cur === k ? ' on' : ''}" data-kr="nav" data-v="${k}">${l}</button>`).join('')}</div>`
      + (VIEW === 'gen' ? genView() : VIEW === 'edit' && ED ? editView() : VIEW === 'train' || VIEW === 'edit' ? (D ? sessionView() : homeView()) : VIEW === 'hist' ? histView() : VIEW === 'stat' ? statView() : moreView());
    window.scrollTo(0, y); restTick(); anims(el);
  }

  const exNames = (k, p) => p.blocks.map(b => b.slots.map((s, i) => EX[SW()[k + ':' + b.id + ':' + i] || s.ex].name).join(' + ')).join(' · ');
  function homeView() {
    const last = sessionsDesc()[0], next = last && last.plan === 'A' ? 'B' : 'A', wk = weekStart(today()), tw = MY().filter(s => weekStart(s.date) === wk);
    const au = tw.reduce((a, s) => a + (loadOf(s) || 0), 0);
    let h = `<div class="mut" style="margin-bottom:10px">${tw.length} Einheit${tw.length === 1 ? '' : 'en'} diese Woche${au ? ` · Belastung ${fmt(au, 0)} AU` : ''} · ${MY().length} insgesamt</div><div class="kr-grid">`;
    for (const k of ['A', 'B']) {
      const p = PLANS[k];
      h += `<div class="panel" style="margin:0${k === next ? ';border-color:var(--acc)' : ''}"><div class="row" style="justify-content:space-between;gap:8px"><div><h3 style="margin:0">${p.name}</h3><div class="mut" style="font-size:13.5px">${p.sub}</div></div>${k === next ? '<span class="kr-pill up">als Nächstes</span>' : ''}</div>
        <div class="mut" style="font-size:13px;margin:8px 0">${esc(exNames(k, p))}</div>
        <button class="btn pri kr-wide" data-kr="start" data-p="${k}">${p.name} starten</button><button class="btn sm ghost" style="margin-top:6px" data-kr="copyPlan" data-p="${k}">Als Vorlage für eigenes Training</button></div>`;
    }
    h += `<div class="panel" style="margin:0;border-color:var(--acc2)"><h3 style="margin:0">Workout nach Bedingungen</h3><div class="mut" style="font-size:13.5px;margin:4px 0 8px">Nur bestimmte Gewichte zur Hand? Auswählen, was da ist – das Workout passt sich mit Übungen, Gewichten und Wiederholungen an.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${presetList().slice(0, 4).map(([l], i) => `<button class="btn sm" data-kr="genOpen" data-i="${i}">${esc(l)}</button>`).join('')}</div>
      <button class="btn pri kr-wide" data-kr="genOpen">Workout zusammenstellen</button></div>`;
    for (const p of MYPL()) {
      const n = p.blocks.reduce((a, b) => a + b.slots.length, 0);
      h += `<div class="panel" style="margin:0"><div class="row" style="justify-content:space-between;gap:8px"><div><h3 style="margin:0">${esc(p.name)}</h3><div class="mut" style="font-size:13.5px">${esc(p.sub || `${p.blocks.length} Block${p.blocks.length === 1 ? '' : 'e'} · ${n} Übungen`)}</div></div><span class="kr-pill">eigenes</span></div>
        <div class="mut" style="font-size:13px;margin:8px 0">${esc(exNames(p.id, p))}</div>
        <button class="btn pri kr-wide" data-kr="start" data-p="${p.id}">Starten</button><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-kr="editPlan" data-p="${p.id}">Bearbeiten</button><button class="btn sm ghost" data-kr="copyPlan" data-p="${p.id}">Kopieren</button></div></div>`;
    }
    h += `<div class="panel" style="margin:0"><h3 style="margin:0">Freies Training</h3><div class="mut" style="font-size:13.5px;margin:4px 0 8px">Übungen aus der Bibliothek frei wählen</div><button class="btn kr-wide" data-kr="startFree">Freies Training starten</button></div>
      <div class="panel" style="margin:0;border-style:dashed"><h3 style="margin:0">Eigenes Training anlegen</h3><div class="mut" style="font-size:13.5px;margin:4px 0 8px">Blöcke mit Sätzen, Supersätzen, EMOM oder AMRAP selbst zusammenstellen</div><button class="btn kr-wide" data-kr="newPlan">+ Neues Training</button></div></div>`;
    if (last) h += `<div class="mut" style="margin-top:14px;font-size:13.5px">Zuletzt: ${dateDE(last.date)} · ${esc(sesName(last))} · ${last.rows.length} Sätze${last.rpe != null ? ` · Anstrengung ${last.rpe}/10` : ''}</div>`;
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
    const d = D, p = planOf(d.plan);
    let h = `<div class="row" style="justify-content:space-between;gap:8px;margin-bottom:6px"><div><h3 style="margin:0;font-size:20px">${esc(d.plan === 'Frei' ? 'Freies Training' : (p ? p.name : d.pname || 'Training'))}</h3><div class="mut">Dauer <span id="krEl">0:00</span></div></div><button class="btn pri" data-kr="finish">Beenden</button></div>`;
    const warm = p ? p.warm : d.warm;
    if (warm) h += `<details class="panel"><summary><b>Aufwärmen (5 Min.)</b></summary><div class="mut" style="margin-top:6px">${esc(warm)}</div></details>`;
    h += '<div class="kr-grid">';
    d.blocks.forEach((blk, bi) => {
      if (blk.kind !== 'superset') { h += timerBlock(blk, bi); return; }
      h += `<div class="panel" style="margin:0"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(blk.title)}</h3><span class="kr-pill">${blk.rest ? blk.rest + ' Sek. Pause' : ''}</span></div>`;
      blk.rounds.forEach((rd, ri) => {
        h += `<div class="kr-round${rd.done ? ' done' : ''}"><div class="row" style="justify-content:space-between"><b>${blk.extra || blk.slots.length === 1 ? 'Satz' : 'Runde'} ${ri + 1}</b>${rd.done ? '<span class="kr-pill up">erledigt</span>' : ''}</div>`;
        blk.slots.forEach((sl, si) => {
          const ex = EX[sl.ex], sg = suggest(sl);
          h += `<div class="kr-slot"><div class="kr-sh">${ri === 0 ? thumb(ex) : ''}<div style="flex:1;min-width:0"><div class="kr-nm" data-kr="swap" data-b="${bi}" data-s="${si}">${esc(ex.name)}<u>tauschen</u></div>
            <div class="mut" style="font-size:13px">${esc(sl.target || '')}${ri === 0 && sg.lastTxt ? (sl.target ? ' · ' : '') + esc(sg.lastTxt) : ''} ${ri === 0 && sg.up && !sl.fixW ? '<span class="kr-pill up">↑ Gewicht steigern</span>' : ''}</div>
            ${ri === 0 && ex.cue ? `<div class="mut" style="font-size:12.5px">${esc(ex.cue)}</div>` : ''}</div></div>${slotInputs(bi, ri, si, sl, rd.vals[si])}</div>`;
        });
        h += `<button class="btn${rd.done ? '' : ' pri'} kr-wide" data-kr="round" data-b="${bi}" data-r="${ri}">${rd.done ? 'Zurücknehmen' : '✓ ' + (blk.extra || blk.slots.length === 1 ? 'Satz' : 'Runde') + ' fertig'}</button></div>`;
      });
      h += `<div class="row" style="gap:8px"><button class="btn sm" data-kr="addSet" data-b="${bi}">+ ${blk.extra || blk.slots.length === 1 ? 'Satz' : 'Runde'}</button>${blk.extra ? `<button class="btn sm" style="color:var(--bad)" data-kr="delBlock" data-b="${bi}">Übung entfernen</button>` : ''}</div>`;
      h += '</div>';
    });
    return h + `</div><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn" data-kr="extra">+ Zusatzübung aus der Bibliothek</button><button class="btn" style="color:var(--bad)" data-kr="discard">Training verwerfen</button></div>`;
  }
  function timerBlock(blk, bi) {
    const t = blk.timer, run = t && t.running, isE = blk.kind === 'emom', len = blk.slots.length;
    const what = s => s.per + (EX[s.ex].type === 'hold' ? ' Sek. ' : ' × ') + EX[s.ex].name + (EX[s.ex].side ? ' / Seite' : '');
    const desc = isE ? 'Jede Minute neu starten, Restzeit der Minute = Pause. ' + (len === 1 ? 'Jede Minute: ' + what(blk.slots[0]) : blk.slots.map((s, i) => `Minute ${i + 1}, ${i + 1 + len}, …: ${what(s)}`).join(' · '))
      : 'So viele Runden wie möglich: ' + blk.slots.map(what).join(' + ');
    let h = `<div class="panel" style="margin:0"><h3 style="margin:0 0 4px">${esc(blk.title)}</h3><div class="mut" style="font-size:13.5px">${esc(desc)}</div>
      <div class="kr-thumbs">${blk.slots.map(s => thumb(EX[s.ex])).join('')}</div>
      <div class="kr-inp" style="margin:8px 0">${blk.slots.filter(s => EX[s.ex].type === 'wr' || EX[s.ex].loaded).map(s => `<div><div class="kr-lbl">kg ${esc(EX[s.ex].name)}</div><input class="f" inputmode="decimal" value="${esc(blk.result.w[s.ex])}" data-kin="bw" data-b="${bi}" data-x="${s.ex}"></div>`).join('')}</div>
      <div class="kr-big" id="krBt${bi}">${run ? '' : mmss(blk.minutes * 60)}</div><div class="kr-task" id="krBk${bi}">${t && t.done ? 'Fertig!' : ''}</div>`;
    if (!run && !(t && t.done)) h += `<button class="btn pri kr-wide" data-kr="tstart" data-b="${bi}">Timer starten (${blk.minutes} Min.)</button>`;
    if (run) h += `<div class="row" style="gap:8px">${!isE ? `<button class="btn pri kr-wide" style="font-size:20px;min-height:60px;margin:0" data-kr="plus" data-b="${bi}">+ Runde (${blk.result.n})</button>` : ''}<button class="btn" style="color:var(--bad)" data-kr="tstop" data-b="${bi}">Stopp</button></div>`;
    if (!run) {
      h += `<div class="kr-lbl" style="text-align:center;margin-top:8px">${isE ? 'Minuten geschafft' : 'Runden geschafft'}</div><div class="kr-step"><button class="btn" data-kr="minus" data-b="${bi}">−</button><b>${blk.result.n}</b><button class="btn" data-kr="plus" data-b="${bi}">+</button></div>`;
      if (t && t.done) h += `<button class="btn kr-wide" data-kr="treset" data-b="${bi}">Timer zurücksetzen</button>`;
    }
    return h + '</div>';
  }

  /* ---------- Workout nach Bedingungen ---------- */
  function genView() {
    const p = GEN.plan || (GEN.plan = generate()), sel = genSel(), pre = presetList();
    const same = v => v.length === sel.size && v.every(id => sel.has(id));
    let h = `<div class="panel"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Workout nach Bedingungen</h3><button class="btn sm" data-kr="genBack">Zurück</button></div>
      <div class="mut" style="font-size:13.5px;margin:4px 0 4px">Wähle, was heute verfügbar ist. Kurbelzeit stellt ein Workout aus passenden Übungen zusammen und setzt die Gewichte ein. Sind die Gewichte leicht, gibt es mehr Wiederholungen, langsames Absenken und eher einbeinige Übungen.</div>
      <div class="kr-gh">Schnellauswahl</div><div class="row" style="gap:6px;flex-wrap:wrap">${pre.map(([l, v], i) => `<button class="chip${same(v) ? ' on' : ''}" data-kr="genPre" data-i="${i}">${esc(l)}</button>`).join('')}</div>
      <div class="kr-gh">Heute verfügbar</div><div class="row" style="gap:6px;flex-wrap:wrap">${INV().map(i => `<button class="chip${sel.has(i.id) ? ' on' : ''}" data-kr="genItem" data-id="${i.id}">${esc(invLabel(i))}</button>`).join('')}</div>
      <div class="kr-gh">Dauer und Schwerpunkt</div><div class="row" style="gap:6px;flex-wrap:wrap">${[20, 30, 45].map(m => `<button class="chip${GEN.dur === m ? ' on' : ''}" data-kr="genDur" data-m="${m}">${m} Min</button>`).join('')}<span style="width:8px"></span>${Object.entries(FOC).map(([k, v]) => `<button class="chip${GEN.foc === k ? ' on' : ''}" data-kr="genFoc" data-f="${k}">${v[0]}</button>`).join('')}</div>
      <div class="kr-gh">Intensität</div><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(LVL).map(([k, v]) => `<button class="chip${GEN.lvl === k ? ' on' : ''}" data-kr="genLvl" data-l="${k}">${v[0]}</button>`).join('')}</div>
      <label class="row mut" style="gap:8px;margin-top:10px;font-size:13.5px"><input type="checkbox" data-kin="genOver" ${GEN.over ? 'checked' : ''}> Drücken über Kopf erlauben (Schulterdrücken, Thruster, Snatch, Get-up)</label></div>`;
    h += `<div class="panel"><h3 style="margin:0">${esc(p.name)}</h3><div class="mut" style="font-size:13px">${esc(p.sub)}</div>`;
    if (!p.blocks.length) h += '<div class="mut" style="margin-top:8px">Mit dieser Auswahl finde ich keine passenden Übungen.</div>';
    p.blocks.forEach((b, bi) => {
      h += `<div class="kr-round"><b>${esc(b.title)}</b><span class="mut" style="font-size:13px"> · ${b.kind === 'superset' ? `${b.rounds} Runden, ${b.rest} Sek. Pause` : b.kind === 'emom' ? (b.slots.length > 1 ? 'jede Minute im Wechsel' : 'jede Minute') : 'so viele Runden wie möglich'}</span>`
        + b.slots.map((s, si) => { const e = EX[s.ex];
          return `<div class="kr-slot"><div class="kr-sh">${thumb(e)}<div style="flex:1;min-width:0"><div class="kr-nm" data-kr="libinfo" data-id="${e.id}">${esc(e.name)}</div><div class="mut" style="font-size:13px">${esc(genSlotInfo(s, b.kind))}</div></div><button class="btn sm" data-kr="genSwap" data-b="${bi}" data-s="${si}">Ersetzen</button></div></div>`; }).join('') + '</div>';
    });
    const ng = (S.kNoGen || []).filter(id => EX[id]);
    if (ng.length) h += `<div class="kr-gh">Nicht mehr vorschlagen</div><div class="row" style="gap:6px;flex-wrap:wrap">${ng.map(id => `<button class="chip" data-kr="genUnban" data-id="${id}" title="wieder zulassen">${esc(EX[id].name)} ✕</button>`).join('')}</div>`;
    h += `<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" data-kr="genStart" ${p.blocks.length ? '' : 'disabled'}>Starten</button><button class="btn" data-kr="genRoll">Andere Übungen</button><button class="btn" data-kr="genSave" ${p.blocks.length ? '' : 'disabled'}>Als eigenes Training speichern</button></div></div>`;
    return h;
  }

  /* ---------- Planeditor ---------- */
  function newPlanFrom(srcKey) {
    const src = srcKey ? planOf(srcKey) : null;
    const p = { id: 'p_' + uid(), name: src ? src.name + ' (Kopie)' : '', sub: src ? src.sub || '' : '', warm: src ? src.warm || '' : '', blocks: [] };
    if (src) p.blocks = src.blocks.map((b, i) => ({ id: 'b' + uid(), title: b.title || '', kind: b.kind, rounds: b.rounds || 3, rest: b.rest ?? 60, minutes: b.minutes || 10,
      slots: makeSlots(srcKey, b).map(s => { const o = { ex: s.ex }; for (const k of ['lo', 'hi', 'secs', 'per', 'w', 'target']) if (s[k] != null) o[k] = s[k]; return o; }) }));
    return p;
  }
  const newBlock = kind => ({ id: 'b' + uid(), title: '', kind, rounds: 3, rest: kind === 'superset' ? 60 : 0, minutes: 10, slots: [] });
  function editView() {
    const p = ED.p, nf = (lab, key, val, bi, si, w) => `<label class="kr-n">${lab}<input class="f" inputmode="numeric" data-ed="${key}"${bi != null ? ` data-b="${bi}"` : ''}${si != null ? ` data-s="${si}"` : ''} value="${val ?? ''}" style="width:${w || 70}px"></label>`;
    let h = `<div class="panel"><h3 style="margin:0 0 8px">${ED.isNew ? 'Neues Training' : 'Training bearbeiten'}</h3><div class="kr-form">
      <label>Name<input class="f" data-ed="name" value="${esc(p.name)}" placeholder="z. B. Oberkörper kurz" style="text-align:left"></label>
      <label>Kurzbeschreibung<input class="f" data-ed="sub" value="${esc(p.sub || '')}" placeholder="z. B. Brust · Rücken · Arme" style="text-align:left"></label>
      <label>Aufwärmen<input class="f" data-ed="warm" value="${esc(p.warm || '')}" placeholder="optional" style="text-align:left"></label></div></div>`;
    if (!p.blocks.length) h += '<div class="panel mut">Noch kein Block. Füge unten einen Block hinzu und wähle Übungen aus.</div>';
    p.blocks.forEach((b, bi) => {
      const hint = b.kind === 'emom' ? 'Jede Minute startet eine Übung; bei mehreren im Wechsel. Der Rest der Minute ist Pause.' : b.kind === 'amrap' ? 'So viele Runden wie möglich in der vorgegebenen Zeit.' : 'Alle Übungen des Blocks nacheinander, dann Pause – das ist eine Runde. Mit einer Übung sind es normale Sätze.';
      h += `<div class="panel"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <select class="f" data-ed="kind" data-b="${bi}" style="width:auto">${KINDS.map(([k, l]) => `<option value="${k}"${b.kind === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <input class="f" data-ed="title" data-b="${bi}" value="${esc(b.title || '')}" placeholder="${esc(autoTitle(b, bi))}" style="flex:1;min-width:140px;text-align:left">
        <button class="btn sm" data-kr="bUp" data-b="${bi}" ${bi ? '' : 'disabled'} aria-label="nach oben">↑</button><button class="btn sm" data-kr="bDn" data-b="${bi}" ${bi < p.blocks.length - 1 ? '' : 'disabled'} aria-label="nach unten">↓</button><button class="btn sm" style="color:var(--bad)" data-kr="bDel" data-b="${bi}" aria-label="Block entfernen">✕</button></div>
        <div class="row" style="gap:12px;flex-wrap:wrap;margin:8px 0 4px">${b.kind === 'superset' ? nf('Runden', 'rounds', b.rounds, bi) + nf('Pause (Sek.)', 'rest', b.rest, bi, null, 80) : nf('Minuten', 'minutes', b.minutes, bi)}</div>
        <div class="mut" style="font-size:12.5px;margin-bottom:6px">${hint}</div>`;
      b.slots.forEach((s, si) => {
        const ex = EX[s.ex], hold = ex.type === 'hold';
        let f;
        if (b.kind === 'superset') f = hold ? nf('Sekunden', 'secs', s.secs, bi, si) : nf('Wdh von', 'lo', s.lo, bi, si) + nf('bis', 'hi', s.hi, bi, si);
        else f = nf(hold ? 'Sek. ' + (b.kind === 'emom' ? 'pro Minute' : 'pro Runde') : 'Wdh ' + (b.kind === 'emom' ? 'pro Minute' : 'pro Runde'), 'per', s.per, bi, si) + (ex.type === 'wr' ? nf('Start-kg', 'w', s.w, bi, si) : '');
        h += `<div class="kr-eslot"><div class="kr-sh">${thumb(ex)}<div style="flex:1;min-width:0"><div class="kr-nm" data-kr="edswap" data-b="${bi}" data-s="${si}">${si + 1}. ${esc(ex.name)}<u>ändern</u></div>
          <div class="mut" style="font-size:12.5px">${esc(ex.equip)}${ex.side ? ' · pro Seite' : ''}</div></div>
          <div class="row" style="gap:4px"><button class="btn sm" data-kr="sUp" data-b="${bi}" data-s="${si}" ${si ? '' : 'disabled'} aria-label="nach oben">↑</button><button class="btn sm" data-kr="sDn" data-b="${bi}" data-s="${si}" ${si < b.slots.length - 1 ? '' : 'disabled'} aria-label="nach unten">↓</button><button class="btn sm" style="color:var(--bad)" data-kr="sDel" data-b="${bi}" data-s="${si}" aria-label="Übung entfernen">✕</button></div></div>
          <div class="row" style="gap:12px;flex-wrap:wrap;margin-top:6px">${f}</div></div>`;
      });
      h += `<button class="btn sm" style="margin-top:8px" data-kr="edadd" data-b="${bi}">+ Übung</button></div>`;
    });
    h += `<div class="row" style="gap:8px;flex-wrap:wrap;margin:4px 0 14px"><span class="mut">Block hinzufügen:</span><button class="btn sm" data-kr="bAdd" data-k="superset">Sätze / Supersatz</button><button class="btn sm" data-kr="bAdd" data-k="emom">EMOM</button><button class="btn sm" data-kr="bAdd" data-k="amrap">AMRAP</button></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" data-kr="edSave">Speichern</button><button class="btn" data-kr="edCancel">Abbrechen</button>${ED.isNew ? '' : '<button class="btn" style="color:var(--bad);margin-left:auto" data-kr="edDel">Training löschen</button>'}</div>`;
    return h;
  }
  function edSet(t) {
    const p = ED.p, k = t.dataset.ed, b = p.blocks[+t.dataset.b], s = b && t.dataset.s != null ? b.slots[+t.dataset.s] : null;
    if (k === 'name' || k === 'sub' || k === 'warm') p[k] = t.value;
    else if (k === 'title') b.title = t.value;
    else if (k === 'rounds') b.rounds = int(t.value, 1, 12, 3);
    else if (k === 'rest') b.rest = int(t.value, 0, 600, 60);
    else if (k === 'minutes') b.minutes = int(t.value, 1, 60, 10);
    else if (s && k === 'w') s.w = num(t.value) ?? '';
    else if (s) { s[k] = int(t.value, 1, 600, null); delete s.target; }
  }
  function edSave() {
    const p = ED.p;
    p.blocks = p.blocks.filter(b => b.slots.length);
    if (!p.blocks.length) { toast('Bitte mindestens eine Übung hinzufügen'); render(); return; }
    p.name = (p.name || '').trim() || 'Eigenes Training';
    p.blocks.forEach(b => b.slots.forEach(s => { normSlot(s, b.kind); if (s.hi && s.lo && s.hi < s.lo) s.hi = s.lo; }));
    p.t = Date.now();
    const L = MYPL(), i = L.findIndex(x => x.id === p.id);
    if (i >= 0) L[i] = p; else L.push(p);
    commit(); ED = null; VIEW = 'train'; render(); window.scrollTo(0, 0); toast('Training gespeichert');
  }

  function histView() {
    const L = sessionsDesc();
    if (!L.length) return '<div class="panel mut">Noch keine Krafteinheit gespeichert. Hast du Einheiten in der Hantelbank-App? Unter „Übungen &amp; Daten“ kannst du sie übernehmen.</div>';
    let h = '';
    for (const s of L) {
      const vol = s.rows.reduce((a, r) => a + (+r.volumen_kg || 0), 0), open = HISTOPEN === s.id, au = loadOf(s);
      h += `<div class="panel"><div class="row" data-kr="histopen" data-id="${s.id}" style="justify-content:space-between;cursor:pointer"><div><h3 style="margin:0">${dateDE(s.date)} · ${esc(sesName(s))}</h3>
        <div class="mut" style="font-size:13.5px">${s.rows.length} Zeilen · ${fmt(vol, 0)} kg Volumen · ${s.dur || (s.rows[0] && s.rows[0].dauer_min) || '–'} Min.${s.rpe != null ? ` · Anstrengung ${s.rpe}/10 · <b>${fmt(au, 0)} AU</b>` : ' · Anstrengung fehlt'}</div></div><span class="mut">${open ? '▲' : '▼'}</span></div>`;
      if (open) {
        const by = {}; s.rows.forEach(r => (by[r.uebung_id] = by[r.uebung_id] || []).push(r));
        h += '<table style="margin-top:8px">';
        for (const id in by) { const rs = by[id], ex = EX[id];
          h += `<tr><td><b>${esc(rs[0].uebung)}</b><br><span class="mut">${rs.map(r => ex.type === 'hold' ? (r.sek || '–') + ' s' + (r.gewicht_kg != null ? ' (' + fmt(r.gewicht_kg) + ' kg)' : '') : (r.gewicht_kg != null ? fmt(r.gewicht_kg) + '×' : '') + (r.wdh ?? '–')).join(' · ')}${rs[0].runden !== '' && rs[0].runden != null ? ' · ' + rs[0].runden + (rs[0].block_typ === 'emom' ? ' Min.' : ' Runden') : ''}</span></td></tr>`; }
        h += `</table><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-kr="rpeEdit" data-id="${s.id}">${s.rpe != null ? 'Anstrengung ändern' : 'Anstrengung eintragen'}</button><button class="btn sm" data-kr="kfit" data-id="${s.id}" title=".fit herunterladen">.fit</button><button class="btn sm" data-kr="kgar" data-id="${s.id}">Garmin ↗</button><button class="btn sm" style="color:var(--bad)" data-kr="histdel" data-id="${s.id}">Einheit löschen</button></div>`;
      }
      h += '</div>';
    }
    return h;
  }

  // Belastung nach Foster: Tageswerte der letzten n Tage (0 an Tagen ohne Kraft)
  function dayLoads(n) { const out = []; for (let i = n - 1; i >= 0; i--) { const ds = isoDate(Date.now() - i * 864e5); out.push(MY().filter(s => s.date === ds).reduce((a, s) => a + (loadOf(s) || 0), 0)); } return out; }
  function fosterPanel() {
    const wk0 = weekStart(today()), weeks = []; for (let i = 7; i >= 0; i--) { const d = new Date(wk0 + 'T12:00:00'); d.setDate(d.getDate() - 7 * i); weeks.push(isoDate(d.getTime())); }
    const wl = weeks.map(w => MY().filter(s => weekStart(s.date) === w).reduce((a, s) => a + (loadOf(s) || 0), 0));
    const L7 = dayLoads(7), sum7 = L7.reduce((a, x) => a + x, 0), mean = sum7 / 7, sd = Math.sqrt(L7.reduce((a, x) => a + (x - mean) ** 2, 0) / 7), mono = sd > 0 ? mean / sd : null;
    const rated = MY().filter(s => s.rpe != null), miss = MY().length - rated.length, avgR = rated.length ? rated.slice(-10).reduce((a, s) => a + s.rpe, 0) / Math.min(10, rated.length) : null;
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
    if (!MY().length) return '<div class="panel mut">Sobald du Einheiten gespeichert hast, erscheinen hier Verläufe. Die ausführliche Auswertung läuft weiter in der Shiny-App (CSV unter „Übungen &amp; Daten“).</div>';
    const wk0 = weekStart(today()), weeks = []; for (let i = 7; i >= 0; i--) { const d = new Date(wk0 + 'T12:00:00'); d.setDate(d.getDate() - 7 * i); weeks.push(isoDate(d.getTime())); }
    const inW = w => MY().filter(s => weekStart(s.date) === w), vol = s => s.rows.reduce((b, r) => b + (+r.volumen_kg || 0), 0);
    const cnt = weeks.map(w => inW(w).length), vw = weeks.map(w => inW(w).reduce((a, s) => a + vol(s), 0)), tot = MY().reduce((a, s) => a + vol(s), 0);
    let h = `<div class="kr-kpis"><div class="stat"><div class="l">Einheiten</div><div class="v">${MY().length}</div></div><div class="stat"><div class="l">diese Woche</div><div class="v">${cnt[7]}</div></div><div class="stat"><div class="l">Gesamtvolumen</div><div class="v">${fmt(tot / 1000, 1)} t</div></div></div>`;
    h += fosterPanel();
    h += `<div class="kr-grid"><div class="panel" style="margin:0"><h3 style="margin:0">Einheiten pro Woche</h3>${barChart(weeks.map((w, i) => ({ l: 'KW' + isoWeek(w), v: cnt[i], cur: i === 7 })))}</div>
      <div class="panel" style="margin:0"><h3 style="margin:0">Volumen pro Woche (Tonnen)</h3><div class="mut" style="font-size:12.5px">Gewicht × Wiederholungen aller Sätze mit Zusatzgewicht</div>${barChart(weeks.map((w, i) => ({ l: 'KW' + isoWeek(w), v: vw[i] / 1000, cur: i === 7 })), 1)}</div></div>`;
    const ids = [...new Set(allRows().map(r => r.uebung_id))];
    if (ids.length) {
      if (!STAT.ex || !ids.includes(STAT.ex)) STAT.ex = ids[0];
      const bys = MY().slice().sort((a, b) => (a.start || 0) - (b.start || 0)).map(s => ({ s, rs: s.rows.filter(r => r.uebung_id === STAT.ex) })).filter(x => x.rs.length);
      const pts = bys.map(x => { let y; if (STAT.metric === 'w') y = Math.max(...x.rs.map(r => r.gewicht_kg || 0)); else if (STAT.metric === 'e') y = Math.max(...x.rs.map(r => e1rm(r.gewicht_kg, r.wdh) || 0)); else if (STAT.metric === 'v') y = x.rs.reduce((a, r) => a + (+r.volumen_kg || 0), 0); else y = x.rs.reduce((a, r) => a + (r.wdh || 0), 0); return { y, l: x.s.date.slice(5).replace('-', '.') }; }).filter(p => p.y > 0);
      const mets = [['w', 'Top-Gewicht'], ['e', 'gesch. 1RM'], ['v', 'Volumen'], ['r', 'Wdh gesamt']];
      h += `<div class="panel" style="margin-top:14px"><h3 style="margin:0 0 6px">Übungsverlauf</h3><select class="f" data-kin="statex">${ids.map(id => `<option value="${id}" ${id === STAT.ex ? 'selected' : ''}>${esc(EX[id].name)}</option>`).join('')}</select>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0">${mets.map(([k, l]) => `<button class="chip${STAT.metric === k ? ' on' : ''}" data-kr="metric" data-m="${k}">${l}</button>`).join('')}</div>
        ${pts.length ? lineChart(pts) : '<div class="mut">Für diese Auswahl gibt es noch keine Werte.</div>'}</div>`;
      const prs = ids.map(id => { const rs = allRows().filter(r => r.uebung_id === id); return { id, w: Math.max(0, ...rs.map(r => r.gewicht_kg || 0)), e: Math.max(0, ...rs.map(r => e1rm(r.gewicht_kg, r.wdh) || 0)) }; }).filter(p => p.w > 0);
      if (prs.length) h += `<div class="panel"><h3 style="margin:0 0 6px">Bestleistungen</h3><table><tr><th>Übung</th><th style="text-align:right">Top-Gewicht</th><th style="text-align:right">gesch. 1RM</th></tr>${prs.map(p => `<tr><td>${esc(EX[p.id].name)}</td><td style="text-align:right">${fmt(p.w)} kg</td><td style="text-align:right">${p.e > 0 ? fmt(p.e) + ' kg' : '–'}</td></tr>`).join('')}</table><div class="mut" style="font-size:12.5px;margin-top:6px">Geschätzter 1RM = Gewicht × (1 + Wdh/30), nur für Sätze bis 12 Wdh.</div></div>`;
    }
    const cs = isoDate(Date.now() - 28 * 864e5), grp = {};
    MY().filter(s => s.date >= cs).forEach(s => s.rows.forEach(r => { if (r.typ === 'hold' && !r.sek) return; if (!r.muskelgruppe) return; grp[r.muskelgruppe] = (grp[r.muskelgruppe] || 0) + 1; }));
    const gl = Object.entries(grp).sort((a, b) => b[1] - a[1]);
    if (gl.length) { const mx = gl[0][1]; h += `<div class="panel"><h3 style="margin:0 0 6px">Sätze nach Muskelgruppe (28 Tage)</h3>${gl.map(([g, n]) => `<div style="margin:6px 0"><div class="row" style="justify-content:space-between"><span>${esc(g)}</span><span class="mut">${n}</span></div><div style="height:8px;background:var(--panel2);border-radius:4px"><div style="height:8px;width:${n / mx * 100}%;background:var(--acc);border-radius:4px"></div></div></div>`).join('')}<div class="mut" style="font-size:12.5px">EMOM/AMRAP zählen je Übung als eine Zeile.</div></div>`; }
    return h;
  }

  function hbLocal() { try { const j = JSON.parse(localStorage.getItem('hantelbank-v1') || 'null'); if (j && Array.isArray(j.sessions)) { const have = new Set(SES().map(s => s.id)); const n = j.sessions.filter(s => s && !have.has(s.id)).length; return n ? { j, n } : null; } } catch (e) { } return null; }
  function libList(L) {
    let h = '';
    for (const g of Object.keys(GRP)) {
      const items = L.filter(e => e.g === g); if (!items.length) continue;
      h += `<div class="kr-gh">${GRP[g]}</div>` + items.map(e => { const l = lastRows(e.id); return `<div class="kr-opt" data-kr="libinfo" data-id="${e.id}"><div><b>${esc(e.name)}</b>${e.own ? ' <span class="kr-pill">eigene</span>' : ''}<div class="mut" style="font-size:13px">${esc(e.equip)}${e.side ? ' · pro Seite' : ''}${animOf(e) ? ' · ▶ Animation' : ''}</div></div><span class="mut">${l ? dateDE(l.ses.date) : ''}</span></div>`; }).join('');
    }
    return h || '<div class="mut" style="padding:8px 0">Keine passende Übung.</div>';
  }
  function libFiltered() { const q = LIBQ.trim().toLowerCase(); return exAll().filter(e => canDo(e) && (!q || (e.name + ' ' + e.equip + ' ' + (GRP[e.g] || '')).toLowerCase().includes(q))); }
  function moreView() {
    const hb = hbLocal(), G = myGear(), own = OWN(), nAnim = exAll().filter(e => animOf(e)).length;
    let h = `<div class="panel"><h3 style="margin:0 0 4px">Personen</h3><div class="mut" style="font-size:13.5px;margin-bottom:6px">Jede Person hat eigenen Verlauf, eigene Gewichtsvorschläge und eigene Belastung (Foster). Pläne, Übungen und Gewichte teilen sich alle. Die Laufvorschläge nutzen die Einheiten von ${esc(KU()[0].name)}.</div>
      ${KU().map((u, i) => `<div class="kr-opt" style="cursor:default"><span><b>${esc(u.name)}</b> <span class="mut" style="font-size:13px">${SES().filter(s => (s.u || 'u1') === u.id).length} Einheiten</span></span><span class="row" style="gap:6px"><button class="btn sm" data-kr="kuRen" data-id="${u.id}">Umbenennen</button>${i ? `<button class="btn sm" style="color:var(--bad)" data-kr="kuDel" data-id="${u.id}">Löschen</button>` : ''}</span></div>`).join('')}
      <button class="btn sm" style="margin-top:8px" data-kr="kuNew">+ Person anlegen</button></div>
      <div class="panel"><h3 style="margin:0 0 4px">Meine Gewichte</h3><div class="mut" style="font-size:13.5px;margin-bottom:6px">Grundlage für „Workout nach Bedingungen“.</div>
      ${INV().map(i => `<div class="kr-opt" style="cursor:default"><span>${esc(invLabel(i))}</span><button class="btn sm" style="color:var(--bad)" data-kr="invDel" data-id="${i.id}" aria-label="entfernen">✕</button></div>`).join('')}
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:8px"><label class="kr-n">Art<select class="f" id="ivK" style="width:auto"><option value="KH">Kurzhantel</option><option value="KHV">Kurzhantel verstellbar</option><option value="KB">Kettlebell</option><option value="LH">Langhantel</option></select></label>
      <label class="kr-n">kg (verstellbar: von–bis)<input class="f" id="ivW" placeholder="z. B. 10 oder 2-18" style="width:130px"></label><label class="kr-n">Anzahl<input class="f" id="ivN" inputmode="numeric" value="1" style="width:60px"></label>
      <button class="btn sm" data-kr="invAdd">Hinzufügen</button>${S.kInv ? '<button class="btn sm ghost" data-kr="invReset">Standard wiederherstellen</button>' : ''}</div></div>
      <div class="panel"><h3 style="margin:0 0 4px">Meine Geräte</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Angehakt = vorhanden. Bibliothek und Übungsauswahl zeigen dann nur Übungen, die du damit machen kannst. Nichts angehakt = alle Übungen.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${GEAR.map(([k, l]) => `<label class="chip${G.includes(k) ? ' on' : ''}" style="cursor:pointer"><input type="checkbox" data-kin="gear" value="${k}" ${G.includes(k) ? 'checked' : ''} style="margin:0 6px 0 0">${l}</label>`).join('')}</div></div>
      <div class="panel"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Eigene Übungen (${own.length})</h3><button class="btn sm pri" data-kr="newEx">+ Eigene Übung</button></div>
      ${own.length ? own.map(e => `<div class="kr-opt" data-kr="libinfo" data-id="${e.id}"><div><b>${esc(e.name)}</b><div class="mut" style="font-size:13px">${esc(GRP[e.g] || '')} · ${esc(e.equip)}</div></div><span class="mut">›</span></div>`).join('') : '<div class="mut" style="font-size:13.5px;margin-top:6px">Fehlt dir eine Übung? Lege sie hier an – mit Muskelgruppe, Erfassung (Gewicht, Wiederholungen oder Zeit) und auf Wunsch einer passenden Animation.</div>'}</div>
      <div class="panel"><h3 style="margin:0 0 6px">Übungsbibliothek (${exAll().length}, davon ${nAnim} mit Animation)</h3><input class="f" type="search" placeholder="Suchen …" value="${esc(LIBQ)}" data-kin="libq" style="margin-bottom:6px;text-align:left">${G.length ? `<div class="mut" style="font-size:12.5px">Gefiltert nach deinen Geräten.</div>` : ''}
      <div id="krLib">${libList(libFiltered())}</div></div>
      <div class="panel"><h3 style="margin:0 0 4px">Daten</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Krafteinheiten, eigene Übungen und Trainings gehören zu deinen Kurbelzeit-Daten: Sie sind im Backup und werden über Dropbox mit dem iPad abgeglichen.
      Für die Shiny-App gibt es die Sätze als CSV im gewohnten Format, mit zwei neuen Spalten (rpe, last_au)${window.PW_WRITE_QUIET ? '. Die Mac-App aktualisiert sie nach jeder Einheit still im Export-Ordner von Dokumente/Pedalwerk' : ''}.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" data-kr="exSets">Sätze als CSV (für Shiny)</button><button class="btn" data-kr="exLib">Übungsliste als CSV</button></div>
      <div class="mut" style="font-size:13px;margin-top:8px">${MY().length} Einheiten · ${allRows().length} Zeilen gespeichert</div></div>
      <div class="panel"><h3 style="margin:0 0 4px">Aus der Hantelbank-App übernehmen</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Auf dem iPhone in der Hantelbank unter „Mehr“ → „In iCloud sichern“ oder „Backup (JSON) speichern“. Dann hier die Datei <b>hantelbank_backup.json</b> wählen. Schon vorhandene Einheiten werden übersprungen.</div>
      ${hb ? `<button class="btn pri" data-kr="hbLocal">${hb.n} Einheit${hb.n === 1 ? '' : 'en'} aus der Hantelbank in diesem Browser übernehmen</button> ` : ''}<button class="btn" data-kr="imp">Hantelbank-Backup einlesen</button><input type="file" id="krImpF" accept=".json,application/json" style="display:none"></div>
      <div class="panel"><h3 style="margin:0 0 4px">Pläne A und B zurücksetzen</h3><div class="mut" style="font-size:13.5px;margin-bottom:8px">Entfernt dauerhaft getauschte Übungen in den Plänen.</div><button class="btn" data-kr="resetSwaps" ${Object.keys(SW()).length ? '' : 'disabled'}>${Object.keys(SW()).length} Tausch${Object.keys(SW()).length === 1 ? '' : 'e'} zurücksetzen</button></div>`;
    return h;
  }

  /* ================= Dialoge (Kurbelzeit-Dialog #mGen) ================= */
  function gen(html) { openGen(html); anims(document.getElementById('genBody')); }
  // Übungsauswahl für: Zusatzübung (extra), Tausch im Training (swap), Planeditor hinzufügen (edadd) / ändern (edswap)
  let PICK = null, PICKALL = false, PICKQ = '';
  const opt = e => `<div class="kr-opt" data-kr="pick" data-id="${e.id}"><div><b>${esc(e.name)}</b>${e.own ? ' <span class="kr-pill">eigene</span>' : ''}<div class="mut" style="font-size:13px">${esc(e.equip)} · ${GRP[e.g] || ''}${e.side ? ' · pro Seite' : ''}${animOf(e) ? ' · ▶' : ''}</div></div></div>`;
  function pickCur() { if (!PICK) return null; if (PICK.mode === 'swap') return EX[D.blocks[PICK.b].slots[PICK.s].ex]; if (PICK.mode === 'genswap') return EX[GEN.plan.blocks[PICK.b].slots[PICK.s].ex]; if (PICK.mode === 'edswap') return EX[ED.p.blocks[PICK.b].slots[PICK.s].ex]; return null; }
  function pickListHtml() {
    const cur = pickCur(), q = PICKQ.trim().toLowerCase();
    let L = exAll().filter(e => (PICKALL || canDo(e)) && (!cur || e.id !== cur.id));
    if (q) L = L.filter(e => (e.name + ' ' + e.equip + ' ' + (GRP[e.g] || '')).toLowerCase().includes(q));
    let h = '';
    if (cur && !q) { const same = L.filter(e => e.pat === cur.pat && e.type === cur.type); if (same.length) h += `<div class="kr-gh">Ähnlich (${PATL[cur.pat] || ''})</div>` + same.map(opt).join(''); }
    for (const g of Object.keys(GRP)) { const items = L.filter(e => e.g === g); if (items.length) h += `<div class="kr-gh">${GRP[g]}</div>` + items.map(opt).join(''); }
    return h || '<div class="mut" style="padding:8px 0">Keine passende Übung.</div>';
  }
  function pickSheet(mode, b, s) {
    PICK = { mode, b, s }; PICKQ = '';
    const cur = pickCur(), persist = mode === 'swap' && PLANS[D.plan] && !D.blocks[b].extra;
    gen(`<h3>${cur ? esc(cur.name) + ' ersetzen' : 'Übung wählen'}</h3>
      ${persist ? '<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" id="krPersist"> Dauerhaft im Plan übernehmen</label>' : ''}
      <input class="f" type="search" placeholder="Suchen …" data-kin="pickq" style="margin:6px 0;text-align:left">
      ${myGear().length ? `<label class="row mut" style="gap:8px;margin:2px 0 6px;font-size:13px"><input type="checkbox" data-kin="pickall" ${PICKALL ? 'checked' : ''}> auch Übungen für Geräte zeigen, die du nicht angehakt hast</label>` : ''}
      <div id="krPickList" class="kr-scroll">${pickListHtml()}</div>
      <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" data-kr="newEx">+ Eigene Übung anlegen</button><button class="btn" data-kr="close">Abbrechen</button></div>`);
  }
  function doPick(id) {
    const P = PICK; PICK = null; if (!P) return;
    if (P.mode === 'extra') { if (!D) return; addExtra(D, id); saveDraft(); closeGen(); render(); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50); return; }
    if (P.mode === 'genswap') { if (GEN.plan) genReplace(P.b, P.s, id); return; }
    if (P.mode === 'swap') {
      if (!D) return; const blk = D.blocks[P.b], ps = document.getElementById('krPersist');
      blk.slots[P.s] = normSlot(Object.assign({}, blk.slots[P.s], { ex: id }), blk.kind); delete blk.slots[P.s].target;
      if (blk.kind === 'superset') blk.slots[P.s].target = tgt(blk.slots[P.s]);
      if (ps && ps.checked) { SW()[D.plan + ':' + blk.id + ':' + P.s] = id; commit(); }
      const sg = suggest(blk.slots[P.s]);
      if (blk.kind === 'superset') blk.rounds.forEach((rd, ri) => { if (!rd.done) rd.vals[P.s] = prefill(blk.slots[P.s], ri, sg); }); else blk.result.w[id] = sg.w === '' ? '' : String(sg.w).replace('.', ',');
      saveDraft(); closeGen(); render(); return;
    }
    if (!ED) return;
    const b = ED.p.blocks[P.b];
    if (P.mode === 'edadd') b.slots.push(normSlot({ ex: id }, b.kind));
    else if (P.mode === 'edswap') { const old = b.slots[P.s], n = { ex: id }; if (EX[old.ex].type === EX[id].type) for (const k of ['lo', 'hi', 'secs', 'per']) if (old[k] != null) n[k] = old[k]; b.slots[P.s] = normSlot(n, b.kind); }
    closeGen(); render();
  }
  // Eigene Übung anlegen / bearbeiten
  const EQUIPS = ['Körpergewicht', 'KH', 'KH + Bank', 'Langhantel', 'Langhantel + Bank', 'Kettlebell', 'KH / Kettlebell', 'Band', 'Bank', 'Klimmzugstange', 'Springseil'];
  function exForm(id) {
    const e = id ? OWN().find(x => x.id === id) : { name: '', g: 'BR', pat: 'push', equip: 'Körpergewicht', type: 'reps', side: false, step: 2, cue: '', anim: '' };
    if (!e) return;
    const sel = (sid, obj, v) => `<select class="f" id="${sid}" style="text-align:left">${Object.entries(obj).map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const AL = window.KRANIM ? KRANIM.list : [];
    gen(`<h3>${id ? 'Übung bearbeiten' : 'Eigene Übung'}</h3><div class="kr-form">
      <label>Name<input class="f" id="kxN" value="${esc(e.name)}" placeholder="z. B. Hip Hinge mit Band" style="text-align:left"></label>
      <label>Muskelgruppe${sel('kxG', GRP, e.g)}</label>
      <label>Bewegungsmuster<span class="mut" style="font-size:12px"> (für „ähnliche Übungen“ beim Tauschen)</span>${sel('kxP', PATL, e.pat)}</label>
      <label>Gerät<input class="f" id="kxE" list="krEquipL" value="${esc(e.equip)}" style="text-align:left"><datalist id="krEquipL">${EQUIPS.map(x => `<option value="${x}">`).join('')}</datalist></label>
      <label>Erfassung${sel('kxT', { wr: 'Gewicht × Wiederholungen', reps: 'Nur Wiederholungen', hold: 'Zeit halten (Sekunden)' }, e.type)}</label>
      <div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-end"><label class="kr-n">Gewichtsschritt (kg)<input class="f" id="kxS" inputmode="decimal" value="${String(e.step).replace('.', ',')}" style="width:80px"></label>
        <label class="row" style="gap:8px"><input type="checkbox" id="kxSd" ${e.side ? 'checked' : ''}> pro Seite (einseitig)</label></div>
      <label>Ausführungshinweis<input class="f" id="kxC" value="${esc(e.cue)}" placeholder="optional, kurz" style="text-align:left"></label>
      <label>Animation<select class="f" id="kxA" style="text-align:left"><option value="">keine</option>${AL.map(([k, l]) => `<option value="${k}"${k === e.anim ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="kr-anim big" id="kxPrev" ${e.anim ? `data-anim="${e.anim}" data-tool="${toolOf(e)}"` : 'style="display:none"'}></div></div>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn pri" data-kr="exSave" data-id="${id || ''}">Speichern</button><button class="btn" data-kr="close">Abbrechen</button></div>`);
  }
  function exPreview() {
    const a = $('#kxA'), p = $('#kxPrev'); if (!a || !p) return;
    if (!a.value) { p.style.display = 'none'; p.removeAttribute('data-anim'); p.innerHTML = ''; return; }
    p.style.display = ''; p.dataset.anim = a.value; p.dataset.tool = toolOf({ equip: $('#kxE').value }); anims(p.parentNode);
  }
  function exSave(id) {
    const name = $('#kxN').value.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
    const o = { id: id || 'c_' + uid(), own: 1, name, g: $('#kxG').value, pat: $('#kxP').value, equip: $('#kxE').value.trim() || 'Körpergewicht', type: $('#kxT').value,
      side: $('#kxSd').checked, step: num($('#kxS').value) || 2, cue: $('#kxC').value.trim(), anim: $('#kxA').value, loaded: false, w0: '', t: Date.now() };
    const L = OWN(), i = L.findIndex(x => x.id === o.id);
    if (i >= 0) L[i] = o; else L.push(o);
    commit(); toast('Übung gespeichert');
    if (PICK) doPick(o.id); else { closeGen(); render(); }
  }
  function libSheet(id) {
    const e = EX[id], l = lastRows(id), b = bestE1(id);
    gen(`<h3>${esc(e.name)}</h3>${thumb(e, true)}<div class="mut">${GRP[e.g] || ''} · ${esc(e.equip)}${e.side ? ' · pro Seite' : ''}</div>${e.cue ? `<p style="margin:8px 0">${esc(e.cue)}</p>` : ''}
      ${animOf(e) ? '<div class="mut" style="font-size:12px">Schematische Darstellung des Bewegungsablaufs – Technikhinweis beachten.</div>' : ''}
      <div class="mut" style="margin-top:6px">${l ? 'Zuletzt ' + dateDE(l.ses.date) + ': ' + esc(suggest({ ex: id }).lastTxt.replace(/^[^:]*: /, '')) : 'Noch nicht trainiert.'}</div>${b ? `<div class="mut">Bester geschätzter 1RM: ${fmt(b)} kg</div>` : ''}
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">${e.own ? `<button class="btn" data-kr="exEdit" data-id="${e.id}">Bearbeiten</button><button class="btn" style="color:var(--bad)" data-kr="exDel" data-id="${e.id}">Löschen</button>` : ''}<button class="btn pri" data-kr="close" style="margin-left:auto">Schließen</button></div>`);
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
  function auTxt() { const r = $('#genBody').dataset.rpe, m = num($('#krDur') && $('#krDur').value), el = $('#krAu'); if (el) el.textContent = r !== '' && r != null && m ? `Belastung ${fmt(+r * m, 0)} AU` : ''; }
  function finishDraft() {
    const mins = Math.max(1, Math.round((Date.now() - D.start) / 60000));
    if (!draftRows(D, mins).length) { toast('Noch nichts eingetragen'); return; }
    RPEFOR = { draft: true }; rpeSheet(mins, null, 'Einheit beenden', 'Speichern');
  }
  function saveSession(rpe, mins) {
    const d = D; d.end = Date.now();
    const rows = draftRows(d, mins), prs = [];
    [...new Set(rows.map(r => r.uebung_id))].forEach(id => { const best = Math.max(0, ...rows.filter(r => r.uebung_id === id).map(r => e1rm(r.gewicht_kg, r.wdh) || 0)), old = bestE1(id, d.id); if (best > 0 && old > 0 && best > old + .05) prs.push(EX[id].name); });
    SES().push({ id: d.id, u: CU(), date: d.date, plan: d.plan, pname: d.pname, start: d.start, end: d.end, dur: mins, rpe, rows });
    D = null; saveDraft(); commit(); wake(false); REST = null; restTick();
    VIEW = 'train'; render();
    const vol = rows.reduce((a, r) => a + (+r.volumen_kg || 0), 0);
    openGen(`<h3>Einheit gespeichert</h3><div class="kr-kpis" style="margin:10px 0"><div class="stat"><div class="l">Minuten</div><div class="v">${mins}</div></div><div class="stat"><div class="l">Volumen</div><div class="v">${fmt(vol, 0)} kg</div></div><div class="stat"><div class="l">Belastung</div><div class="v">${fmt(rpe * mins, 0)} AU</div><div class="s">Anstrengung ${rpe}/10</div></div></div>
      ${prs.length ? `<div class="panel" style="border-color:var(--acc)"><b>Neue Bestleistung (gesch. 1RM)</b><div class="mut">${prs.map(esc).join(', ')}</div></div>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-kr="kgar" data-id="${d.id}">Zu Garmin ↗ (.fit)</button><button class="btn" data-kr="exSets">Sätze als CSV (für Shiny)</button><button class="btn pri" data-kr="close">Fertig</button></div>`);
    if (window.PW_WRITE_QUIET && CU() === 'u1') PW_WRITE_QUIET('hantelbank_saetze.csv', toCSV(allRows(), COLS));   // Mac-App: CSV für Shiny still aktualisieren
  }

  /* ================= FIT-Export (Krafttraining für Garmin Connect) =================
     Nach dem FIT-SDK von Garmin (Profil 21.223, profile.js im fit-javascript-sdk):
     Sportart training (10), Unterart strength_training (20); je Satz eine Nachricht „set“ (225) mit
     254 timestamp, 0 duration (s × 1000), 3 repetitions, 4 weight (kg × 16), 5 set_type (0 Pause, 1 aktiv),
     6 start_time, 7 category (exercise_category), 8 category_subtype, 10 message_index.
     Gespeichert sind nur Beginn und Ende der Einheit, nicht die Zeit jedes Satzes: die Sätze werden gleichmäßig
     über die Dauer verteilt (aktive Zeit geschätzt aus Wiederholungen bzw. Haltezeit, Rest = Pausen). */
  const FIT_CAT = [
    [/nordic|leg_curl|ham_walkout/, 15], [/swing/, 12], [/deadlift|rdl|good_morning|sumo_dl|_dl$/, 8],
    [/hip_thrust|bridge|frog_pump|pull_through/, 10], [/clamshell|band_walk|quad_kick|fire_hydrant/, 11],
    [/calf|tibialis/, 1], [/lunge|split|step_up|curtsy/, 17], [/getup|burpee|thruster/, 29],
    [/clean|snatch/, 18], [/squat|wall_sit|pistol|cossack/, 28],
    [/pushup|push_up/, 22], [/dips|tri|skull|kickback/, 30], [/bench|press_db|floor_press|incline|chest|fly|flye/, 0],
    [/pullup|chinup|pulldown/, 21], [/superman|back_ext|hyper/, 13], [/row/, 23],
    [/ohp|arnold|shoulder_press|press_ohp|pike/, 24], [/lateral_raise|front_raise|rear_delt|raise_lat/, 14],
    [/ext_rot|face_pull|pull_apart|ytw|halo/, 25], [/shrug/, 26], [/curl/, 7],
    [/leg_raise|reverse_crunch|flutter/, 16], [/crunch|bicycle|v_up|sit_up|situp/, 6],
    [/plank|side|copenhagen|renegade|shoulder_tap|hollow/, 19], [/woodchop|chop/, 4],
    [/farmer|suitcase|carry/, 3], [/mountain_climber|jump|skater|jack|rope|seil/, 20],
    [/dead_bug|bird_dog|pallof|rollout|russian|twist/, 5]];
  const FIT_PAT = { knie: 28, huefte: 10, push: 22, pull: 23, schulter: 25, arme: 7, core: 5, waden: 1, kondi: 29, mobil: 31 };
  function fitCat(id) {
    const ex = EX[id] || {};
    if (!ex.own) for (const [re, c] of FIT_CAT) if (re.test(id)) return c;
    return FIT_PAT[ex.pat] != null ? FIT_PAT[ex.pat] : 65534;
  }
  function fitStart(se) { return se.start || new Date(se.date + 'T18:00:00').getTime(); }
  function buildKraftFit(se) {
    const out = []; const u = (v, n) => { v = Number(v); for (let k = 0; k < n; k++) out.push(Math.floor(v / 2 ** (8 * k)) & 255); };
    const defs = {}; let localN = 0;
    const msg = (gnum, fields, vals) => {
      if (defs[gnum] == null) { defs[gnum] = localN++; out.push(0x40 | defs[gnum], 0, 0); u(gnum, 2); out.push(fields.length); for (const [num, t] of fields) out.push(num, FT[t][1], FT[t][0]); }
      out.push(defs[gnum]); fields.forEach(([num, t], i) => { let v = vals[i]; if (v == null || !isFinite(v)) v = FT[t][2]; else { v = Math.round(v); v = Math.max(0, Math.min(v, t === 'u32z' ? 2 ** 32 - 1 : FT[t][2] - 1)); } u(v, FT[t][1]); }); };
    const off = 631065600, start = fitStart(se), t0 = Math.round(start / 1000) - off;
    const total = Math.max(60, Math.round(se.end && se.start ? (se.end - se.start) / 1000 : (se.dur || 1) * 60)), tEnd = t0 + total;
    const tz = -new Date(start).getTimezoneOffset() * 60;
    // aktive Zeit je Satz schätzen
    const sets = se.rows.map(r => { const ex = EX[r.uebung_id] || {}, reps = num(r.wdh), sek = num(r.sek);
      const act = sek != null && (ex.type === 'hold' || reps == null) ? sek : Math.max(15, Math.min(240, (reps || 8) * 3 * (r.pro_seite ? 2 : 1)));
      return { reps: sek != null && reps == null ? null : reps, w: num(r.gewicht_kg), act, cat: fitCat(r.uebung_id) }; });
    let actSum = sets.reduce((a, x) => a + x.act, 0);
    if (actSum > total) { const f = total / actSum; sets.forEach(x => x.act = Math.max(1, Math.floor(x.act * f))); actSum = sets.reduce((a, x) => a + x.act, 0); }
    const gaps = Math.max(0, sets.length - 1), rest = gaps ? Math.floor((total - actSum) / gaps) : 0;
    msg(0, [[0, 'enum'], [1, 'u16'], [2, 'u16'], [3, 'u32z'], [4, 'u32']], [4, 255, 1, (start / 1000) % 4e9 | 0, t0]);
    msg(21, [[253, 'u32'], [0, 'enum'], [1, 'enum']], [t0, 0, 0]);
    msg(20, [[253, 'u32']], [t0]);
    const SF = [[254, 'u32'], [0, 'u32'], [3, 'u16'], [4, 'u16'], [5, 'u8'], [6, 'u32'], [7, 'u16'], [8, 'u16'], [10, 'u16']];
    let t = t0, mi = 0;
    sets.forEach((x, i) => {
      msg(225, SF, [t + x.act, x.act * 1000, x.reps, x.w != null ? x.w * 16 : null, 1, t, x.cat, null, mi++]); t += x.act;
      if (i < gaps && rest > 0) { msg(225, SF, [t + rest, rest * 1000, null, null, 0, t, null, null, mi++]); t += rest; }
    });
    msg(20, [[253, 'u32']], [tEnd]);
    msg(21, [[253, 'u32'], [0, 'enum'], [1, 'enum']], [tEnd, 0, 4]);
    msg(19, [[253, 'u32'], [0, 'enum'], [1, 'enum'], [2, 'u32'], [7, 'u32'], [8, 'u32'], [25, 'enum'], [39, 'enum']], [tEnd, 9, 1, t0, total * 1000, total * 1000, 10, 20]);
    msg(18, [[253, 'u32'], [0, 'enum'], [1, 'enum'], [2, 'u32'], [5, 'enum'], [6, 'enum'], [7, 'u32'], [8, 'u32'], [25, 'u16'], [26, 'u16']], [tEnd, 8, 1, t0, 10, 20, total * 1000, total * 1000, 0, 1]);
    msg(34, [[253, 'u32'], [0, 'u32'], [1, 'u16'], [2, 'enum'], [3, 'enum'], [4, 'enum'], [5, 'u32']], [tEnd, total * 1000, 1, 0, 26, 1, tEnd + tz]);
    const hdr = [14, 0x10]; const pv = 2132; hdr.push(pv & 255, pv >> 8); const ds = out.length; hdr.push(ds & 255, (ds >> 8) & 255, (ds >> 16) & 255, (ds >>> 24) & 255); hdr.push(46, 70, 73, 84);
    const hc = fitCrc(hdr); hdr.push(hc & 255, hc >> 8); const all = hdr.concat(out); const c = fitCrc(all); all.push(c & 255, c >> 8);
    return new Uint8Array(all);
  }
  function kFitName(se) { const d = new Date(fitStart(se)); return `Kurbelzeit_Kraft_${isoDate(d)}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}_${safeName(sesName(se))}.fit`; }
  function kExportFit(id) { const se = SES().find(x => x.id === id); if (!se || !se.rows || !se.rows.length) { toast('Diese Einheit enthält keine Sätze'); return null; } download(kFitName(se), new Blob([buildKraftFit(se)])); return se; }
  function kToGarmin(id) {
    const se = kExportFit(id); if (!se) return;
    openGen(`<h3>Zu Garmin Connect hochladen</h3><div class="howto">Die Datei <b>${esc(kFitName(se))}</b> ist ${window.PW_NATIVE ? 'im Ordner <b>Dokumente/Pedalwerk/Exporte</b> (wurde im Finder geöffnet)' : 'in deinen Downloads'}.<br><br>
      1. Auf der Garmin-Seite oben rechts <b>Daten importieren</b> (bzw. Wolke ⬆).<br>2. Die .fit-Datei hineinziehen → <b>Importieren</b>.<br><br>
      Die Einheit erscheint als <b>Krafttraining</b> mit allen Sätzen, Wiederholungen und Gewichten. Garmin zeigt die Übungen mit seinen eigenen, allgemeinen Namen (z. B. „Kniebeuge“). Die Uhrzeit der einzelnen Sätze ist geschätzt, weil nur Beginn und Ende der Einheit gespeichert sind. Puls ist nicht enthalten.</div>
      <div class="row" style="margin-top:14px"><a class="btn pri" href="https://connect.garmin.com/modern/import-data" target="_blank" rel="noopener" style="text-decoration:none">Garmin Connect öffnen ↗</a>${canShareFiles() ? '<button class="btn" id="gShare">📤 Teilen (AirDrop …)</button>' : ''}</div>`);
    if ($('#gShare')) $('#gShare').onclick = async () => { const f = new File([buildKraftFit(se)], kFitName(se), { type: 'application/octet-stream' }); try { await navigator.share({ files: [f], title: f.name }); } catch (err) { if (err && err.name !== 'AbortError') toast('Teilen nicht möglich – nutze den Download'); } };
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
  const mv = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-kr]'); if (!t || !t.closest('#krBody,#genBody')) return;
    const a = t.dataset.kr, d = D, B = () => d.blocks[+t.dataset.b], EB = () => ED.p.blocks[+t.dataset.b];
    switch (a) {
      case 'nav': if (VIEW === 'edit' && t.dataset.v === 'train') break; VIEW = t.dataset.v; render(); window.scrollTo(0, 0); break;
      case 'start': if (!planOf(t.dataset.p)) break; D = newDraft(t.dataset.p); saveDraft(); wake(true); kbeep(0); VIEW = 'train'; render(); window.scrollTo(0, 0); break;
      case 'startFree': D = newFree(); saveDraft(); wake(true); VIEW = 'train'; render(); pickSheet('extra'); break;
      case 'newPlan': ED = { p: newPlanFrom(null), isNew: true }; ED.p.blocks.push(newBlock('superset')); VIEW = 'edit'; render(); window.scrollTo(0, 0); break;
      case 'copyPlan': ED = { p: newPlanFrom(t.dataset.p), isNew: true }; VIEW = 'edit'; render(); window.scrollTo(0, 0); break;
      case 'editPlan': { const p = planOf(t.dataset.p); if (!p) break; ED = { p: JSON.parse(JSON.stringify(p)), isNew: false }; VIEW = 'edit'; render(); window.scrollTo(0, 0); break; }
      case 'bAdd': ED.p.blocks.push(newBlock(t.dataset.k)); render(); break;
      case 'bUp': mv(ED.p.blocks, +t.dataset.b, -1); render(); break;
      case 'bDn': mv(ED.p.blocks, +t.dataset.b, 1); render(); break;
      case 'bDel': armBtn(t, 'Block entfernen?', () => { ED.p.blocks.splice(+t.dataset.b, 1); render(); }); break;
      case 'sUp': mv(EB().slots, +t.dataset.s, -1); render(); break;
      case 'sDn': mv(EB().slots, +t.dataset.s, 1); render(); break;
      case 'sDel': EB().slots.splice(+t.dataset.s, 1); render(); break;
      case 'edadd': pickSheet('edadd', +t.dataset.b); break;
      case 'edswap': pickSheet('edswap', +t.dataset.b, +t.dataset.s); break;
      case 'edSave': edSave(); break;
      case 'edCancel': ED = null; VIEW = 'train'; render(); window.scrollTo(0, 0); break;
      case 'edDel': armBtn(t, 'Wirklich löschen?', () => { S.kPlans = MYPL().filter(p => p.id !== ED.p.id); Object.keys(SW()).forEach(k => { if (k.startsWith(ED.p.id + ':')) delete SW()[k]; }); commit(); ED = null; VIEW = 'train'; render(); toast('Training gelöscht'); }); break;
      case 'genOpen': if (t.dataset.i != null) applyPreset(+t.dataset.i); GEN.plan = null; VIEW = 'gen'; render(); window.scrollTo(0, 0); break;
      case 'genBack': VIEW = 'train'; render(); window.scrollTo(0, 0); break;
      case 'genPre': applyPreset(+t.dataset.i); render(); break;
      case 'genItem': { const s = genSel(); if (s.has(t.dataset.id)) s.delete(t.dataset.id); else s.add(t.dataset.id); GEN.plan = null; render(); break; }
      case 'genDur': GEN.dur = +t.dataset.m; GEN.plan = null; render(); break;
      case 'genFoc': GEN.foc = t.dataset.f; GEN.plan = null; render(); break;
      case 'genSwap': genSwapSheet(+t.dataset.b, +t.dataset.s); break;
      case 'genPick': genReplace(+t.dataset.b, +t.dataset.s, t.dataset.id); break;
      case 'genDrop': genReplace(+t.dataset.b, +t.dataset.s, null); break;
      case 'genAll': { const ng = document.getElementById('krNoGen'); if (ng && ng.checked) { S.kNoGen = [...new Set((S.kNoGen || []).concat(GEN.plan.blocks[+t.dataset.b].slots[+t.dataset.s].ex))]; commit(); } pickSheet('genswap', +t.dataset.b, +t.dataset.s); break; }
      case 'genUnban': S.kNoGen = (S.kNoGen || []).filter(id => id !== t.dataset.id); commit(); render(); break;
      case 'genLvl': GEN.lvl = t.dataset.l; GEN.plan = null; render(); break;
      case 'genRoll': GEN.seed++; GEN.plan = null; render(); break;
      case 'genStart': if (!GEN.plan || !GEN.plan.blocks.length) break; D = newDraft('gen', GEN.plan); saveDraft(); wake(true); kbeep(0); VIEW = 'train'; render(); window.scrollTo(0, 0); break;
      case 'genSave': { if (!GEN.plan) break; const p = JSON.parse(JSON.stringify(GEN.plan)); p.id = 'p_' + uid(); p.t = Date.now(); p.blocks.forEach(b => b.id = 'b' + uid()); MYPL().push(p); commit(); toast('Als eigenes Training gespeichert'); break; }
      case 'invAdd': {
        const k = $('#ivK').value, raw = ($('#ivW').value || '').replace(/\s/g, ''), n = int($('#ivN').value, 1, 10, 1), m = raw.split(/[-–]/).map(num);
        let it;
        if (k === 'KHV') { if (m.length !== 2 || !(m[0] > 0) || !(m[1] > m[0])) { toast('Bitte von–bis eingeben, z. B. 2-18'); break; } it = { id: 'i' + uid(), k, min: m[0], max: m[1], step: 2, n }; }
        else { if (!(m[0] > 0)) { toast('Bitte ein Gewicht eingeben'); break; } it = { id: 'i' + uid(), k, kg: m[0], n }; }
        S.kInv = INV().concat(it); commit(); GEN.sel = null; GEN.plan = null; render(); break; }
      case 'invDel': S.kInv = INV().filter(i => i.id !== t.dataset.id); commit(); GEN.sel = null; GEN.plan = null; render(); break;
      case 'invReset': delete S.kInv; commit(); GEN.sel = null; GEN.plan = null; render(); break;
      case 'finish': finishDraft(); break;
      case 'discard': armBtn(t, 'Wirklich verwerfen?', () => { D = null; saveDraft(); wake(false); REST = null; restTick(); render(); }); break;
      case 'round': { const blk = B(), rd = blk.rounds[+t.dataset.r]; rd.done = !rd.done; saveDraft(); if (rd.done) restStart(blk.rest); else { REST = null; restTick(); } render(); break; }
      case 'addSet': { const blk = B(), last = blk.rounds[blk.rounds.length - 1]; blk.rounds.push({ done: false, vals: last.vals.map(v => Object.assign({}, v)) }); saveDraft(); render(); break; }
      case 'delBlock': armBtn(t, 'Wirklich entfernen?', () => { d.blocks.splice(+t.dataset.b, 1); saveDraft(); render(); }); break;
      case 'swap': pickSheet('swap', +t.dataset.b, +t.dataset.s); break;
      case 'extra': pickSheet('extra'); break;
      case 'pick': doPick(t.dataset.id); break;
      case 'newEx': if (!t.closest('#genBody')) PICK = null; exForm(null); break;
      case 'exEdit': exForm(t.dataset.id); break;
      case 'exSave': exSave(t.dataset.id); break;
      case 'exDel': armBtn(t, 'Wirklich löschen?', () => { S.kEx = OWN().filter(x => x.id !== t.dataset.id); commit(); closeGen(); render(); toast('Übung gelöscht'); }); break;
      case 'tstart': { const blk = B(); blk.timer = { running: true, start: Date.now() }; LASTMIN[+t.dataset.b] = undefined; kbeep(1, true); saveDraft(); render(); break; }
      case 'tstop': { const blk = B(), el = Date.now() - blk.timer.start; blk.timer.running = false; if (blk.kind === 'emom') blk.result.n = Math.min(blk.minutes, Math.floor(el / 60000)); blk.timer.done = true; saveDraft(); render(); break; }
      case 'treset': B().timer = null; saveDraft(); render(); break;
      case 'plus': { const blk = B(); blk.result.n++; if (blk.kind === 'emom') blk.result.n = Math.min(blk.minutes, blk.result.n); saveDraft(); render(); break; }
      case 'minus': { const blk = B(); blk.result.n = Math.max(0, blk.result.n - 1); saveDraft(); render(); break; }
      case 'histopen': HISTOPEN = HISTOPEN === t.dataset.id ? null : t.dataset.id; render(); break;
      case 'kuSet': if (t.dataset.id !== CU()) { setUser(t.dataset.id); VIEW = 'train'; render(); window.scrollTo(0, 0); toast('Person: ' + uName(CU())); } break;
      case 'kuNew': case 'kuRen': { const u = t.dataset.kr === 'kuRen' ? KU().find(x => x.id === t.dataset.id) : null;
        gen(`<h3>${u ? 'Umbenennen' : 'Person anlegen'}</h3><input class="f" id="kuN" maxlength="30" placeholder="Name" value="${u ? esc(u.name) : ''}" style="text-align:left;margin:8px 0">
          <div class="row" style="gap:8px"><button class="btn pri" data-kr="kuSave" data-id="${u ? u.id : ''}">Speichern</button><button class="btn" data-kr="close">Abbrechen</button></div>`);
        setTimeout(() => { const i = document.getElementById('kuN'); if (i && i.focus) i.focus(); }, 50); break; }
      case 'kuSave': { const n = (($('#kuN') || {}).value || '').trim(); if (!n) { toast('Bitte einen Namen eingeben'); break; }
        if (t.dataset.id) { S.kUsers = KU().map(x => x.id === t.dataset.id ? Object.assign({}, x, { name: n }) : x); commit(); }
        else { const id = 'u' + uid(); S.kUsers = KU().concat({ id, name: n }); commit(); setUser(id); VIEW = 'train'; }
        closeGen(); render(); break; }
      case 'kuDel': { const id = t.dataset.id, n = SES().filter(s => (s.u || 'u1') === id).length;
        armBtn(t, n ? `Mit ${n} Einheiten löschen?` : 'Wirklich löschen?', () => { S.kraft = SES().filter(s => (s.u || 'u1') !== id); S.kUsers = KU().filter(x => x.id !== id); try { localStorage.removeItem(DKEY0 + '_' + id); } catch (e) { } if (CU() === id || !KU().some(x => x.id === CU())) setUser(KU()[0].id); commit(); render(); }); break; }
      case 'kfit': kExportFit(t.dataset.id); break;
      case 'kgar': kToGarmin(t.dataset.id); break;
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
      case 'libinfo': if (!t.closest('#genBody')) PICK = null; libSheet(t.dataset.id); break;
      case 'close': PICK = null; closeGen(); break;
    }
  });
  document.addEventListener('input', ev => {
    const t = ev.target; if (!t.dataset) return;
    if (t.id === 'krDur') { auTxt(); return; }
    if (t.dataset.ed && ED && t.closest('#krBody')) { if (t.tagName !== 'SELECT') edSet(t); return; }
    const k = t.dataset.kin; if (!k || !t.closest('#krBody,#genBody')) return;
    if (k === 'w' || k === 'r' || k === 's' || k === 'bw') setVal(t);
    else if (k === 'pickq') { PICKQ = t.value; $('#krPickList').innerHTML = pickListHtml(); }
    else if (k === 'libq') { LIBQ = t.value; const l = $('#krLib'); if (l) l.innerHTML = libList(libFiltered()); }
  });
  document.addEventListener('change', ev => {
    const t = ev.target; if (!t.dataset) return;
    if (t.dataset.ed === 'kind' && ED) { const b = ED.p.blocks[+t.dataset.b]; b.kind = t.value; b.slots.forEach(s => normSlot(s, b.kind)); render(); return; }
    if (t.dataset.ed && ED) { edSet(t); if (['rounds', 'rest', 'minutes', 'lo', 'hi', 'secs', 'per'].includes(t.dataset.ed)) t.value = (t.dataset.s != null ? ED.p.blocks[+t.dataset.b].slots[+t.dataset.s] : ED.p.blocks[+t.dataset.b])[t.dataset.ed] ?? ''; return; }
    if (t.dataset.kin === 'statex') { STAT.ex = t.value; render(); }
    if (t.dataset.kin === 'genOver') { GEN.over = t.checked; GEN.plan = null; render(); }
    if (t.dataset.kin === 'pickall') { PICKALL = t.checked; $('#krPickList').innerHTML = pickListHtml(); }
    if (t.dataset.kin === 'gear') { const G = new Set(myGear()); if (t.checked) G.add(t.value); else G.delete(t.value); S.kGear = GEAR.map(g => g[0]).filter(k => G.has(k)); commit(); render(); }
    if (t.id === 'kxA' || t.id === 'kxE') exPreview();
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
.kr-sh{display:flex;gap:10px;align-items:flex-start}
.kr-nm{font-weight:700;cursor:pointer}.kr-nm u{text-decoration:none;color:var(--acc2);font-size:12px;margin-left:6px}
.kr-inp{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:6px}.kr-inp.one{grid-template-columns:1fr}
.kr-inp input.f{text-align:center;min-height:42px;font-size:17px}
.kr-lbl{font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px}
.kr-big{font-size:54px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0}
.kr-task{text-align:center;font-size:18px;font-weight:700;color:var(--acc2);min-height:26px}
.kr-step{display:flex;align-items:center;gap:12px;justify-content:center}.kr-step b{font-size:28px;min-width:56px;text-align:center}.kr-step .btn{width:54px;justify-content:center;font-size:22px}
.kr-wide{width:100%;justify-content:center;padding:11px;font-size:15.5px;margin-top:8px}
.kr-pill{display:inline-block;font-size:12px;padding:2px 8px;border-radius:99px;background:var(--panel2);border:1px solid var(--line);color:var(--mut)}
.kr-pill.up{color:var(--ok);border-color:#9ad3b3;background:#eaf7ef}
.kr-opt{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 4px;border-bottom:1px solid var(--line);cursor:pointer}.kr-opt:hover{background:var(--panel2)}
.kr-gh{margin:12px 0 2px;text-transform:uppercase;letter-spacing:.5px;font-size:12px;color:var(--mut)}
.kr-scroll{max-height:55vh;overflow:auto;-webkit-overflow-scrolling:touch}
.kr-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px}
.kr-rpe{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:6px;margin:12px 0}
.kr-rpe .btn{flex-direction:column;justify-content:center;gap:0;min-height:58px;padding:6px}.kr-rpe .btn small{font-weight:400;font-size:11px;line-height:1.2;text-align:center}
.kr-rpe .btn.on{background:var(--acc);border-color:var(--acc);color:#fff}
.kr-anim{width:84px;height:76px;flex:none;background:var(--panel2);border:1px solid var(--line);border-radius:10px;cursor:pointer;overflow:hidden}
.kr-anim.big{width:100%;max-width:380px;height:auto;aspect-ratio:140/126;cursor:default;margin:8px auto;display:block}
.kr-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.kr-form{display:grid;gap:10px}.kr-form label{display:grid;gap:4px;font-size:13.5px;color:var(--mut)}.kr-form label.row{display:flex}
.kr-n{display:grid;gap:3px;font-size:12.5px;color:var(--mut)}.kr-n input.f{text-align:center}
.kr-eslot{border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:8px 0;background:var(--panel2)}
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

  // Schnittstelle für Kurbelzeit
  window.KR = {
    render,
    // Krafteinheiten der letzten n Tage (für die Laufvorschläge)
    count: (days = 28) => { const cs = isoDate(Date.now() - days * 864e5); return SES().filter(s => (s.u || 'u1') === 'u1' && s.date >= cs).length; },
    has: () => SES().some(s => (s.u || 'u1') === 'u1'),
    running: () => !!D
  };
})();
