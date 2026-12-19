'use strict';
// ===== Kurbelzeit · Kraft · Übungsanimationen =====
// Schematische Strichfiguren (Seitenansicht, Blick nach rechts; einige von vorn). Jede Vorlage besteht aus
// Schlüsselbildern mit Hüfte (h), Schulter (s), Füßen (f1 nah, f2 fern) und Händen (w1, w2). Knie und Ellbogen
// rechnet eine Zwei-Gelenk-Kinematik aus, dazwischen wird weich übergeblendet. Kein Internet, keine fremden Bilder.
// Punkte als [x,y] absolut oder [dx,dy,'s'|'h'] relativ zu Schulter bzw. Hüfte. Boden bei y=104, Füße bei y=101.
(function () {
  const F = 104, TH = 26, SH = 26, UA = 19, FA = 19, NK = 11.5, HR = 6.5;
  const C = { fig: '#10283a', far: '#9fb3c2', tool: '#ee5a1c', prop: '#c9d6df', floor: '#c9d6df', band: '#0f8a4b' };
  const ST = { h: [62, 52], s: [62, 22], f1: [63, 101], f2: [60, 101], w1: [3, 34, 's'], w2: [5, 34, 's'] };
  const FR = { h: [70, 50], s: [70, 20], f1: [66, 101], f2: [74, 101], w1: [60, 56], w2: [80, 56] };   // von vorn
  const st = o => Object.assign({}, ST, o), fr = o => Object.assign({}, FR, o);
  const BENCH = { h: [64, 76], s: [34, 76], f1: [98, 101], f2: [95, 101] };                          // auf der Bank liegend
  const BP = o => Object.assign({}, BENCH, o);
  const PU = { h: [60, 82], s: [87, 70], f1: [13, 101], f2: [16, 101], w1: [86, 101], w2: [89, 101] };   // Liegestütz oben
  const PUD = { h: [64, 95], s: [93, 91], f1: [13, 101], f2: [16, 101], w1: [86, 101], w2: [89, 101] };
  const BENT = { h: [50, 56], s: [78, 46], f1: [63, 101], f2: [60, 101] };                            // vorgebeugt
  const QD = { h: [56, 72], s: [86, 66], f1: [34, 100], f2: [36, 100], w1: [86, 101], w2: [88, 101] };   // Vierfüßlerstand
  const LY = { h: [62, 99], s: [32, 99] };                                                            // Rückenlage
  const SQB = { h: [47, 78], s: [60, 51], f1: [63, 101], f2: [60, 101] };                             // tiefe Kniebeuge
  const SWB = { h: [48, 58], s: [75, 46], f1: [63, 101], f2: [60, 101], w1: [60, 86], w2: [62, 86] };   // Swing hinten
  const o = (a, b) => Object.assign({}, a, b);

  // n: Bezeichnung, fr: Schlüsselbilder, d: Sekunden pro Durchlauf, v:'f' = Ansicht von vorn, p: Zubehör, t: Standard-Gerät
  const T = {
    squat: { n: 'Kniebeuge, Gewicht vor der Brust', d: 3, fr: [st({ w1: [10, 9, 's'], w2: [12, 9, 's'] }), o(SQB, { w1: [10, 9, 's'], w2: [12, 9, 's'] })] },
    squath: { n: 'Kniebeuge, Hanteln seitlich', d: 3, fr: [st(), o(SQB, { w1: [3, 30, 's'], w2: [5, 30, 's'] })] },
    squatbb: { n: 'Kniebeuge, Stange im Nacken', d: 3, t: 'bb', eb: [-1, -1], fr: [st({ w1: [-4, 2, 's'], w2: [-3, 2, 's'] }), o(SQB, { w1: [-4, 2, 's'], w2: [-3, 2, 's'] })] },
    jumpsquat: { n: 'Hocksprung', d: 1.8, fr: [st({ w1: [8, 30, 's'], w2: [10, 30, 's'] }), o(SQB, { w1: [12, 14, 's'], w2: [14, 14, 's'] }), { h: [62, 40], s: [62, 10], f1: [63, 89], f2: [60, 89], w1: [10, -28, 's'], w2: [12, -28, 's'] }] },
    lunge: { n: 'Ausfallschritt', d: 3.2, fr: [st({ f1: [65, 101], f2: [60, 101] }), { h: [55, 78], s: [57, 48], f1: [76, 101], f2: [33, 101], w1: [3, 34, 's'], w2: [5, 34, 's'] }] },
    split: { n: 'Split Squat (Füße bleiben stehen)', d: 3, fr: [{ h: [56, 56], s: [57, 26], f1: [76, 101], f2: [34, 101], w1: [3, 34, 's'], w2: [5, 34, 's'] }, { h: [55, 78], s: [57, 48], f1: [76, 101], f2: [34, 101], w1: [3, 34, 's'], w2: [5, 34, 's'] }] },
    bulgarian: { n: 'Bulgarian Split Squat', d: 3, p: [['bench', 10, 87, 32]], fr: [{ h: [62, 56], s: [63, 26], f1: [80, 101], f2: [30, 84], w1: [3, 34, 's'], w2: [5, 34, 's'] }, { h: [60, 80], s: [61, 50], f1: [80, 101], f2: [30, 84], w1: [3, 34, 's'], w2: [5, 34, 's'] }] },
    stepup: { n: 'Step-up', d: 3, p: [['bench', 70, 89, 44]], fr: [{ h: [62, 64], s: [64, 34], f1: [82, 86], f2: [57, 101], w1: [3, 34, 's'], w2: [5, 34, 's'] }, { h: [80, 40], s: [81, 10], f1: [82, 86], f2: [86, 86], w1: [3, 34, 's'], w2: [5, 34, 's'] }] },
    latlunge: { n: 'Seitlicher Ausfallschritt (von vorn)', d: 3.2, v: 'f', fr: [fr({ h: [71, 54], s: [71, 24], f1: [46, 101], f2: [96, 101], w1: [-12, 32, 's'], w2: [12, 32, 's'] }), fr({ h: [54, 78], s: [56, 48], f1: [46, 101], f2: [96, 101], w1: [-2, 32, 's'], w2: [14, 32, 's'] })] },
    hinge: { n: 'Hüftbeuge (Rumänisches Kreuzheben)', d: 3.4, t: 'bb', fr: [st({ f1: [63, 101], w1: [65, 56], w2: [67, 56] }), o(BENT, { w1: [79, 84], w2: [81, 84] })] },
    deadlift: { n: 'Kreuzheben vom Boden', d: 3.4, t: 'bb', fr: [{ h: [45, 70], s: [73, 58], f1: [63, 101], f2: [60, 101], w1: [72, 94], w2: [74, 94] }, st({ w1: [65, 57], w2: [67, 57] })] },
    goodmorning: { n: 'Good Morning (Stange im Nacken)', d: 3.4, t: 'bb', eb: [-1, -1], fr: [st({ w1: [-4, 2, 's'], w2: [-3, 2, 's'] }), o(BENT, { w1: [-4, 2, 's'], w2: [-3, 2, 's'] })] },
    thrust: { n: 'Hip Thrust (Schultern auf der Bank)', d: 3, t: 'bb', p: [['bench', 2, 73, 30]], fr: [{ h: [54, 92], s: [30, 72], f1: [82, 101], f2: [80, 101], w1: [0, -3, 'h'], w2: [2, -3, 'h'] }, { h: [59, 68], s: [30, 72], f1: [82, 101], f2: [80, 101], w1: [0, -3, 'h'], w2: [2, -3, 'h'] }] },
    bridge: { n: 'Glute Bridge (Rückenlage)', d: 3, eb: [-1, -1], fr: [{ h: [55, 99], s: [26, 99], f1: [78, 101], f2: [76, 101], w1: [60, 101], w2: [62, 101] }, { h: [53, 82], s: [26, 99], f1: [78, 101], f2: [76, 101], w1: [60, 101], w2: [62, 101] }] },
    bench: { n: 'Bankdrücken', d: 3, p: [['bench', 14, 81, 92]], fr: [BP({ w1: [35, 38], w2: [37, 38] }), BP({ w1: [37, 63], w2: [39, 63] })] },
    incline: { n: 'Schrägbankdrücken', d: 3, p: [['bench', 44, 81, 60], ['line', 46, 80, 20, 50]], fr: [{ h: [54, 76], s: [32, 56], f1: [94, 101], f2: [92, 101], w1: [36, 20], w2: [38, 20] }, { h: [54, 76], s: [32, 56], f1: [94, 101], f2: [92, 101], w1: [33, 46], w2: [35, 46] }] },
    floor: { n: 'Bodendrücken', d: 3, fr: [{ h: [64, 98], s: [34, 98], f1: [90, 101], f2: [88, 101], w1: [35, 62], w2: [37, 62] }, { h: [64, 98], s: [34, 98], f1: [90, 101], f2: [88, 101], w1: [38, 86], w2: [40, 86] }] },
    fly: { n: 'Fliegende (Arme öffnen)', d: 3.4, p: [['bench', 14, 81, 92]], fr: [BP({ w1: [35, 40], w2: [37, 40] }), BP({ w1: [16, 62], w2: [52, 62] })] },
    pullover: { n: 'Pullover', d: 3.4, p: [['bench', 14, 81, 92]], fr: [BP({ w1: [36, 40], w2: [38, 40] }), BP({ w1: [4, 74], w2: [6, 74] })] },
    triext: { n: 'Trizepsdrücken liegend', d: 3, p: [['bench', 14, 81, 92]], fr: [BP({ w1: [35, 38], w2: [37, 38] }), BP({ w1: [22, 52], w2: [24, 52] })] },
    pushup: { n: 'Liegestütz', d: 2.6, fr: [PU, PUD] },
    renegade: { n: 'Liegestützposition, eine Hand rudert', d: 2.6, fr: [PU, o(PU, { w1: [80, 80] })] },
    plank: { n: 'Unterarmstütz halten', d: 3, fr: [{ h: [62, 88], s: [90, 80], f1: [13, 101], f2: [16, 101], w1: [104, 101], w2: [107, 101] }, { h: [62, 86], s: [90, 80], f1: [13, 101], f2: [16, 101], w1: [104, 101], w2: [107, 101] }] },
    sideplank: { n: 'Seitstütz halten', d: 3, fr: [{ h: [56, 88], s: [84, 80], f1: [10, 101], f2: [12, 97], w1: [98, 101], w2: [86, 44] }, { h: [56, 84], s: [84, 79], f1: [10, 101], f2: [12, 97], w1: [98, 101], w2: [86, 42] }] },
    row: { n: 'Rudern vorgebeugt', d: 2.8, fr: [o(BENT, { w1: [79, 83], w2: [81, 83] }), o(BENT, { w1: [64, 60], w2: [66, 60] })] },
    row1: { n: 'Einarmiges Rudern (Hand auf der Bank)', d: 2.8, p: [['bench', 80, 75, 40]], fr: [{ h: [46, 58], s: [74, 48], f1: [62, 101], f2: [38, 101], w1: [75, 84], w2: [94, 75] }, { h: [46, 58], s: [74, 48], f1: [62, 101], f2: [38, 101], w1: [60, 62], w2: [94, 75] }] },
    kickback: { n: 'Kickback (Arm nach hinten strecken)', d: 2.6, fr: [o(BENT, { w1: [70, 64], w2: [72, 64] }), o(BENT, { w1: [44, 60], w2: [46, 60] })] },
    curl: { n: 'Curl', d: 2.6, fr: [st({ w1: [66, 56], w2: [68, 56] }), st({ w1: [70, 26], w2: [72, 26] })] },
    bandcurl: { n: 'Curl mit Band', d: 2.6, p: [['band', 64, 101]], fr: [st({ w1: [66, 56], w2: [68, 56] }), st({ w1: [70, 26], w2: [72, 26] })] },
    ohtri: { n: 'Trizepsdrücken über Kopf', d: 3, fr: [st({ w1: [56, 4], w2: [58, 4] }), st({ w1: [64, -14], w2: [66, -14] })] },
    press: { n: 'Drücken über Kopf', d: 2.8, fr: [st({ w1: [71, 22], w2: [73, 22] }), st({ w1: [64, -14], w2: [66, -14] })] },
    front: { n: 'Frontheben', d: 2.8, fr: [st({ w1: [65, 56], w2: [67, 56] }), st({ w1: [98, 22], w2: [100, 22] })] },
    lat: { n: 'Seitheben (von vorn)', d: 2.8, v: 'f', fr: [FR, fr({ w1: [27, 24], w2: [113, 24] })] },
    shrug: { n: 'Schulterzucken (von vorn)', d: 2, v: 'f', fr: [fr({ w1: [-10, 33, 's'], w2: [10, 33, 's'] }), fr({ s: [70, 18], w1: [-10, 33, 's'], w2: [10, 33, 's'] })] },
    rfly: { n: 'Reverse Fly vorgebeugt (von vorn)', d: 2.8, v: 'f', fr: [fr({ h: [70, 50], s: [70, 40], w1: [64, 82], w2: [76, 82] }), fr({ h: [70, 50], s: [70, 40], w1: [26, 46], w2: [114, 46] })] },
    pullapart: { n: 'Band auseinanderziehen (von vorn)', d: 2.6, v: 'f', p: [['bandH']], fr: [fr({ w1: [56, 32], w2: [84, 32] }), fr({ w1: [32, 28], w2: [108, 28] })] },
    swing: { n: 'Kettlebell-Swing', d: 1.8, t: 'kb', fr: [SWB, st({ w1: [97, 26], w2: [99, 26] })] },
    clean: { n: 'Clean (in die Rack-Position)', d: 2.2, t: 'kb', fr: [SWB, st({ w1: [72, 27], w2: [74, 27] })] },
    snatch: { n: 'Snatch (in einem Zug über Kopf)', d: 2.2, t: 'kb', fr: [SWB, st({ w1: [66, -14], w2: [68, -14] })] },
    thruster: { n: 'Thruster (Kniebeuge + Drücken)', d: 2.6, fr: [o(SQB, { w1: [8, 3, 's'], w2: [10, 3, 's'] }), st({ w1: [64, -14], w2: [66, -14] })] },
    calf: { n: 'Wadenheben', d: 2.2, fr: [st(), st({ h: [62, 45], s: [62, 15], f1: [63, 94], f2: [60, 94] })] },
    calfstretch: { n: 'Waden dehnen an der Wand', d: 4, p: [['wall', 118]], fr: [{ h: [64, 56], s: [82, 30], f1: [86, 101], f2: [44, 101], w1: [116, 30], w2: [116, 33] }, { h: [68, 58], s: [86, 32], f1: [86, 101], f2: [44, 101], w1: [116, 30], w2: [116, 33] }] },
    deadbug: { n: 'Dead Bug', d: 5, fr: [o(LY, { f1: [88, 74], f2: [90, 74], w1: [34, 62], w2: [36, 62] }), o(LY, { f1: [112, 94], f2: [90, 74], w1: [34, 62], w2: [0, 94] }), o(LY, { f1: [88, 74], f2: [90, 74], w1: [34, 62], w2: [36, 62] }), o(LY, { f1: [88, 74], f2: [114, 94], w1: [0, 92], w2: [36, 62] })] },
    birddog: { n: 'Bird Dog', d: 5, fr: [QD, o(QD, { f1: [6, 68], w2: [122, 66] }), QD, o(QD, { f2: [6, 68], w1: [122, 66] })] },
    quadkick: { n: 'Bein im Vierfüßlerstand nach hinten oben', d: 2.6, fr: [QD, o(QD, { f1: [16, 56] })] },
    bear: { n: 'Bärenstand (Knie knapp über dem Boden)', d: 3, fr: [o(QD, { h: [56, 70] }), o(QD, { h: [56, 67] })] },
    cat: { n: 'Katze-Kuh', d: 4, fr: [o(QD, { h: [56, 75], s: [86, 75] }), o(QD, { h: [56, 68], s: [86, 70] })] },
    climber: { n: 'Mountain Climber', d: 1.2, fr: [o(PU, { f1: [54, 94] }), o(PU, { f2: [56, 94] })] },
    burpee: { n: 'Burpee', d: 4.4, fr: [st({ w1: [3, 32, 's'], w2: [5, 32, 's'] }), { h: [50, 80], s: [70, 60], f1: [63, 101], f2: [60, 101], w1: [82, 98], w2: [84, 98] }, PU, { h: [50, 80], s: [70, 60], f1: [63, 101], f2: [60, 101], w1: [82, 98], w2: [84, 98] }] },
    jack: { n: 'Hampelmann (von vorn)', d: 1.2, v: 'f', fr: [FR, fr({ h: [70, 48], s: [70, 18], f1: [52, 98], f2: [88, 98], w1: [54, -12], w2: [86, -12] })] },
    skater: { n: 'Skater-Sprung (von vorn)', d: 1.6, v: 'f', fr: [fr({ h: [50, 58], s: [48, 28], f1: [44, 101], f2: [30, 88], w1: [70, 52], w2: [30, 40] }), fr({ h: [90, 58], s: [92, 28], f1: [110, 88], f2: [96, 101], w1: [110, 40], w2: [70, 52] })] },
    rope: { n: 'Seilspringen', d: .5, fr: [st({ w1: [72, 56], w2: [74, 56] }), { h: [62, 46], s: [62, 16], f1: [63, 95], f2: [60, 95], w1: [72, 50], w2: [74, 50] }] },
    bandwalk: { n: 'Seitschritte mit Band (von vorn)', d: 2, v: 'f', fr: [fr({ h: [64, 54], s: [64, 24], f1: [54, 101], f2: [74, 101], w1: [-8, 32, 's'], w2: [8, 32, 's'] }), fr({ h: [74, 55], s: [74, 25], f1: [58, 101], f2: [92, 101], w1: [-8, 32, 's'], w2: [8, 32, 's'] })] },
    woodchop: { n: 'Holzhacker diagonal (von vorn)', d: 2.6, v: 'f', fr: [fr({ f1: [60, 101], f2: [80, 101], w1: [88, -8], w2: [92, -6] }), fr({ h: [70, 56], s: [64, 28], f1: [60, 101], f2: [80, 101], w1: [50, 64], w2: [54, 64] })] },
    crunch: { n: 'Crunch', d: 2.4, fr: [o(LY, { f1: [86, 101], f2: [84, 101], w1: [-3, -6, 's'], w2: [-1, -6, 's'] }), o(LY, { s: [40, 82], f1: [86, 101], f2: [84, 101], w1: [-3, -6, 's'], w2: [-1, -6, 's'] })] },
    revcrunch: { n: 'Reverse Crunch', d: 2.6, eb: [-1, -1], fr: [o(LY, { f1: [88, 74], f2: [90, 74], w1: [66, 101], w2: [68, 101] }), o(LY, { h: [60, 94], f1: [66, 56], f2: [68, 56], w1: [66, 101], w2: [68, 101] })] },
    legraise: { n: 'Beinheben liegend', d: 3, eb: [-1, -1], fr: [o(LY, { f1: [113, 99], f2: [115, 99], w1: [66, 101], w2: [68, 101] }), o(LY, { f1: [66, 48], f2: [68, 48], w1: [66, 101], w2: [68, 101] })] },
    hollow: { n: 'Hollow Hold', d: 2.6, fr: [{ h: [64, 98], s: [36, 92], f1: [112, 86], f2: [114, 86], w1: [0, 84], w2: [2, 84] }, { h: [64, 98], s: [36, 95], f1: [112, 91], f2: [114, 91], w1: [0, 88], w2: [2, 88] }] },
    vup: { n: 'V-up', d: 2.6, fr: [o(LY, { f1: [112, 98], f2: [114, 98], w1: [0, 98], w2: [2, 98] }), o(LY, { s: [48, 73], f1: [92, 56], f2: [94, 56], w1: [84, 50], w2: [86, 50] })] },
    superman: { n: 'Superman (Bauchlage)', d: 3, fr: [{ h: [56, 99], s: [86, 99], f1: [6, 100], f2: [8, 100], w1: [122, 99], w2: [124, 99] }, { h: [56, 99], s: [85, 93], f1: [6, 93], f2: [8, 93], w1: [120, 86], w2: [122, 86] }] },
    twist: { n: 'Russian Twist (sitzend)', d: 2, fr: [{ h: [58, 97], s: [46, 71], f1: [90, 86], f2: [92, 86], w1: [72, 72], w2: [74, 72] }, { h: [58, 97], s: [46, 71], f1: [90, 86], f2: [92, 86], w1: [62, 88], w2: [64, 88] }] },
    rollout: { n: 'Ab-Rollout (kniend)', d: 3.4, t: 'bb', fr: [{ h: [48, 74], s: [76, 74], f1: [22, 100], f2: [24, 100], w1: [84, 101], w2: [86, 101] }, { h: [58, 84], s: [88, 88], f1: [22, 100], f2: [24, 100], w1: [118, 101], w2: [120, 101] }] },
    nordic: { n: 'Nordic Curl (kniend nach vorn absenken)', d: 3.6, fr: [{ h: [56, 72], s: [58, 42], f1: [22, 99], f2: [24, 99], w1: [8, 10, 's'], w2: [10, 10, 's'] }, { h: [66, 82], s: [94, 72], f1: [22, 99], f2: [24, 99], w1: [108, 92], w2: [110, 92] }] },
    pallof: { n: 'Pallof Press (Band seitlich)', d: 2.8, p: [['band', 136, 40]], fr: [st({ w1: [68, 40], w2: [70, 40] }), st({ w1: [97, 40], w2: [99, 40] })] },
    bandrow: { n: 'Rudern mit Band', d: 2.6, p: [['band', 136, 46]], fr: [st({ w1: [98, 46], w2: [100, 46] }), st({ w1: [70, 48], w2: [72, 48] })] },
    pulldown: { n: 'Latziehen mit Band', d: 2.6, p: [['band', 88, -17]], fr: [st({ w1: [80, -12], w2: [82, -12] }), st({ w1: [72, 26], w2: [74, 26] })] },
    facepull: { n: 'Face Pull mit Band', d: 2.6, p: [['band', 136, 14]], fr: [st({ w1: [98, 16], w2: [100, 16] }), st({ w1: [74, 10], w2: [76, 10] })] },
    bandpress: { n: 'Brustdrücken mit Band', d: 2.6, p: [['band', 4, 30]], fr: [st({ w1: [70, 32], w2: [72, 32] }), st({ w1: [98, 30], w2: [100, 30] })] },
    pullup: { n: 'Klimmzug', d: 3, p: [['bar', 36, 96, -12]], fr: [{ h: [62, 56], s: [64, 26], f1: [48, 96], f2: [50, 96], w1: [64, -10], w2: [66, -10] }, { h: [62, 36], s: [64, 6], f1: [48, 76], f2: [50, 76], w1: [64, -10], w2: [66, -10] }] },
    invrow: { n: 'Rudern unter Tisch oder Stange', d: 2.8, p: [['bar', 72, 112, 50]], fr: [{ h: [65, 92], s: [88, 88], f1: [14, 101], f2: [16, 101], w1: [88, 52], w2: [90, 52] }, { h: [60, 78], s: [84, 66], f1: [14, 101], f2: [16, 101], w1: [88, 52], w2: [90, 52] }] },
    dips: { n: 'Dips an der Bank', d: 2.8, p: [['bench', 4, 71, 32]], fr: [{ h: [46, 66], s: [42, 36], f1: [84, 101], f2: [82, 101], w1: [34, 70], w2: [36, 70] }, { h: [46, 86], s: [43, 56], f1: [84, 101], f2: [82, 101], w1: [34, 70], w2: [36, 70] }] },
    farmer: { n: 'Tragen (Farmer’s Walk)', d: 1.4, fr: [st({ f1: [72, 101], f2: [54, 101] }), st({ f1: [54, 101], f2: [72, 101] })] },
    getup: { n: 'Turkish Get-up', d: 9, t: 'kb1', fr: [
      { h: [62, 99], s: [32, 99], f1: [84, 101], f2: [106, 99], w1: [33, 62], w2: [44, 101] },
      { h: [58, 99], s: [46, 71], f1: [84, 101], f2: [106, 99], w1: [48, 34], w2: [30, 101] },
      { h: [56, 72], s: [58, 42], f1: [78, 101], f2: [34, 101], w1: [58, 4], w2: [3, 32, 's'] },
      st({ w1: [62, -10] }),
      { h: [56, 72], s: [58, 42], f1: [78, 101], f2: [34, 101], w1: [58, 4], w2: [3, 32, 's'] },
      { h: [58, 99], s: [46, 71], f1: [84, 101], f2: [106, 99], w1: [48, 34], w2: [30, 101] }] },
    wallsit: { n: 'Wandsitzen', d: 3, p: [['wall', 20]], fr: [{ h: [36, 74], s: [30, 44], f1: [64, 101], f2: [62, 101], w1: [52, 72], w2: [54, 72] }, { h: [36, 74], s: [30, 43], f1: [64, 101], f2: [62, 101], w1: [52, 72], w2: [54, 72] }] },
    hipflex: { n: 'Halbknien, Hüfte nach vorn schieben', d: 4, fr: [{ h: [52, 78], s: [52, 48], f1: [78, 101], f2: [24, 100], w1: [0, -1, 'h'], w2: [2, -1, 'h'] }, { h: [58, 80], s: [56, 50], f1: [78, 101], f2: [24, 100], w1: [0, -1, 'h'], w2: [2, -1, 'h'] }] },
    child: { n: 'Kindhaltung', d: 4, fr: [{ h: [36, 90], s: [66, 94], f1: [14, 98], f2: [16, 98], w1: [104, 101], w2: [106, 101] }, { h: [37, 88], s: [67, 93], f1: [14, 98], f2: [16, 98], w1: [104, 101], w2: [106, 101] }] },
    fold: { n: 'Vorbeuge im Sitzen (Beinrückseite)', d: 4, fr: [{ h: [40, 97], s: [58, 73], f1: [94, 99], f2: [92, 99], w1: [80, 92], w2: [82, 92] }, { h: [40, 97], s: [66, 84], f1: [94, 99], f2: [92, 99], w1: [92, 97], w2: [94, 97] }] }
  };

  // Zwei-Gelenk-Kinematik: Wurzel r, Ziel p, Längen a/b, Beugerichtung sg → [Gelenk, Endpunkt]
  function ik(r, p, a, b, sg) {
    const dx = p[0] - r[0], dy = p[1] - r[1], d0 = Math.hypot(dx, dy) || .001, ux = dx / d0, uy = dy / d0;
    const d = Math.min(Math.max(d0, Math.abs(a - b) + .5), a + b - .3);
    const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))), px = -uy, py = ux;
    return [[r[0] + a * (ux * Math.cos(al) + sg * px * Math.sin(al)), r[1] + a * (uy * Math.cos(al) + sg * py * Math.sin(al))], [r[0] + ux * d, r[1] + uy * d]];
  }
  const KEYS = ['h', 's', 'f1', 'f2', 'w1', 'w2'];
  function resolve(f) {   // relative Angaben auflösen
    const h = f.h, s = f.s, out = { h, s };
    for (const k of ['f1', 'f2', 'w1', 'w2']) { const v = f[k] || (k[0] === 'f' ? ST[k] : [3, 34, 's']); out[k] = v.length === 3 ? [(v[2] === 'h' ? h : s)[0] + v[0], (v[2] === 'h' ? h : s)[1] + v[1]] : v; }
    return out;
  }
  const CACHE = {};
  function frames(k) { return CACHE[k] || (CACHE[k] = T[k].fr.map(resolve)); }
  const ez = u => { u = Math.min(1, Math.max(0, (u - .08) / .84)); return u * u * (3 - 2 * u); };
  function poseAt(k, t) {
    const L = frames(k), d = T[k].d || 3; let a, b, u;
    if (L.length === 1) return L[0];
    if (L.length === 2) { const p = (t / d) % 1; u = ez(p < .5 ? p * 2 : (1 - p) * 2); a = L[0]; b = L[1]; }
    else { const q = ((t / d) % 1) * L.length, i = Math.floor(q); a = L[i]; b = L[(i + 1) % L.length]; u = ez(q - i); }
    const P = {}; for (const key of KEYS) P[key] = [a[key][0] + (b[key][0] - a[key][0]) * u, a[key][1] + (b[key][1] - a[key][1]) * u];
    return P;
  }
  const n1 = v => Math.round(v * 10) / 10, pt = p => n1(p[0]) + ',' + n1(p[1]);
  const pl = (pts, c, w) => `<polyline points="${pts.map(pt).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  function toolAt(kind, hand, elbow, front) {
    if (kind === 'db') return front ? `<rect x="${n1(hand[0] - 6)}" y="${n1(hand[1] - 2)}" width="12" height="4" rx="1.5" fill="${C.tool}"/>` : `<circle cx="${n1(hand[0])}" cy="${n1(hand[1])}" r="4.6" fill="${C.tool}"/><circle cx="${n1(hand[0])}" cy="${n1(hand[1])}" r="1.6" fill="#fff"/>`;
    if (kind === 'kb') { const dx = hand[0] - elbow[0], dy = hand[1] - elbow[1], l = Math.hypot(dx, dy) || 1, c = [hand[0] + dx / l * 6.5, hand[1] + dy / l * 6.5]; return `<circle cx="${n1(c[0])}" cy="${n1(c[1])}" r="5.4" fill="${C.tool}"/>`; }
    if (kind === 'bb') return `<circle cx="${n1(hand[0])}" cy="${n1(hand[1])}" r="9" fill="none" stroke="${C.tool}" stroke-width="3"/><circle cx="${n1(hand[0])}" cy="${n1(hand[1])}" r="1.8" fill="${C.tool}"/>`;
    return '';
  }
  function svg(k, t, tool) {
    if (!T[k]) return '';
    const tp = T[k], front = tp.v === 'f', P = poseAt(k, t || 0);
    tool = tool === undefined || tool === null ? (tp.t || '') : tool;
    const one = /1$/.test(tool), tk = tool.replace(/1$/, '');
    const kb = front ? [1, -1] : (tp.kb || [-1, -1]), eb = tp.eb || (front ? [1, -1] : [1, 1]);
    const dx = P.s[0] - P.h[0], dy = P.s[1] - P.h[1], dl = Math.hypot(dx, dy) || 1, head = [P.s[0] + dx / dl * NK, P.s[1] + dy / dl * NK];
    const sR = front ? [[P.s[0] - 8, P.s[1]], [P.s[0] + 8, P.s[1]]] : [P.s, P.s], hR = front ? [[P.h[0] - 5, P.h[1]], [P.h[0] + 5, P.h[1]]] : [P.h, P.h];
    const out = (r, p, a, b, i, sg, auto) => { if (!auto) return ik(r, p, a, b, sg); const A = ik(r, p, a, b, 1), B = ik(r, p, a, b, -1); return (i ? A[0][0] >= B[0][0] : A[0][0] <= B[0][0]) ? A : B; };
    const leg = i => { const [kn, an] = out(hR[i], P['f' + (i + 1)], TH, SH, i, kb[i], front && !tp.kb); let toe;
      if (front) toe = [an[0] + (i ? 4 : -4), an[1]];
      else if (an[1] >= F - 10) toe = [an[0] + 8, Math.max(an[1], F - 1)];
      else { const ux = (an[0] - kn[0]) / SH, uy = (an[1] - kn[1]) / SH; toe = [an[0] + 7 * uy, an[1] - 7 * ux]; }
      return [hR[i], kn, an, toe]; };
    const arm = i => { const [el, hd] = out(sR[i], P['w' + (i + 1)], UA, FA, i, eb[i], front && !tp.eb); return [sR[i], el, hd]; };
    const L1 = leg(0), L2 = leg(1), A1 = arm(0), A2 = arm(1), farC = front ? C.fig : C.far;
    let g = `<line x1="0" y1="${F}" x2="140" y2="${F}" stroke="${C.floor}" stroke-width="2"/>`;
    for (const pr of tp.p || []) {
      if (pr[0] === 'bench') g += `<rect x="${pr[1]}" y="${pr[2]}" width="${pr[3]}" height="6" rx="2" fill="${C.prop}"/><line x1="${pr[1] + 4}" y1="${pr[2] + 6}" x2="${pr[1] + 4}" y2="${F}" stroke="${C.prop}" stroke-width="3"/><line x1="${pr[1] + pr[3] - 4}" y1="${pr[2] + 6}" x2="${pr[1] + pr[3] - 4}" y2="${F}" stroke="${C.prop}" stroke-width="3"/>`;
      else if (pr[0] === 'line') g += `<line x1="${pr[1]}" y1="${pr[2]}" x2="${pr[3]}" y2="${pr[4]}" stroke="${C.prop}" stroke-width="6" stroke-linecap="round"/>`;
      else if (pr[0] === 'wall') g += `<rect x="${pr[1] - 2}" y="-16" width="6" height="${F + 16}" fill="${C.prop}"/>`;
      else if (pr[0] === 'bar') g += `<line x1="${pr[1]}" y1="${pr[3]}" x2="${pr[2]}" y2="${pr[3]}" stroke="${C.prop}" stroke-width="4" stroke-linecap="round"/>`;
      else if (pr[0] === 'band') g += `<circle cx="${pr[1]}" cy="${pr[2]}" r="2.5" fill="${C.band}"/>` + pl([[pr[1], pr[2]], A2[2]], C.band, 1.6) + pl([[pr[1], pr[2]], A1[2]], C.band, 1.6);
      else if (pr[0] === 'bandH') g += pl([A1[2], A2[2]], C.band, 2);
    }
    const bbFront = front && tk === 'bb' ? pl([[A1[2][0] - 12, A1[2][1]], [A2[2][0] + 12, A2[2][1]]], C.tool, 3) : '';
    g += pl(L2, farC, 5) + pl(A2, farC, 4.5) + (!one && tk && tk !== 'bb' ? toolAt(tk, A2[2], A2[1], front) : '');
    g += pl(front ? [hR[0], hR[1]] : [P.h, P.h], C.fig, 6) + pl([P.h, P.s], C.fig, 6.5) + (front ? pl(sR, C.fig, 6) : '') + `<circle cx="${n1(head[0])}" cy="${n1(head[1])}" r="${HR}" fill="${C.fig}"/>`;
    g += pl(L1, C.fig, 5) + pl(A1, C.fig, 4.5) + (tk ? (front && tk === 'bb' ? bbFront : toolAt(tk, A1[2], A1[1], front)) : '');
    return `<svg viewBox="0 -18 140 126" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${g}</svg>`;
  }

  // Alle sichtbaren Elemente mit data-anim bewegen (gemeinsamer Takt, ca. 30 Bilder/s, nur solange sie im Dokument sind)
  const live = new Set(); let raf = 0, last = 0;
  const slow = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? .4 : 1;
  function loop(ts) {
    raf = 0;
    if (ts - last >= 33) { last = ts; const t = ts / 1000 * slow;
      for (const el of live) { if (!el.isConnected) { live.delete(el); continue; } el.innerHTML = svg(el.dataset.anim, t, el.dataset.tool); } }
    if (live.size) raf = requestAnimationFrame(loop);
  }
  function scan(root) {
    (root || document).querySelectorAll('[data-anim]').forEach(el => { if (T[el.dataset.anim]) { if (!live.has(el)) el.innerHTML = svg(el.dataset.anim, performance.now() / 1000 * slow, el.dataset.tool); live.add(el); } });
    if (live.size && !raf) raf = requestAnimationFrame(loop);
  }
  window.KRANIM = { svg, scan, has: k => !!T[k], list: Object.keys(T).map(k => [k, T[k].n]).sort((a, b) => a[1].localeCompare(b[1], 'de')), keys: () => Object.keys(T), frames: k => T[k] ? T[k].fr.length : 0, dur: k => T[k] ? T[k].d || 3 : 0 };
})();
