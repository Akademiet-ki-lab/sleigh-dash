(() => {
  'use strict';

  /* ---------- constants ---------- */
  const W = 960, H = 504;
  const GROUND = 444;
  const VW = 168;
  const GOAL = 24;
  const MAX_GIFTS = 28;        // total presents you get per run
  const GRAV = 820;
  const SLEIGH_X = 221, SLEIGH_Y = 26, ZS = 0.27;
  const DROP_X = 294;
  const TAU = Math.PI * 2;
  const COARSE = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const FONT = "'Silkscreen', 'Press Start 2P', ui-monospace, Menlo, monospace";

  /* pixel look: the whole world is drawn into a small buffer, palette-crushed with
     ordered dithering, then scaled up without smoothing. Text is replayed crisp on top. */
  const PXS = 2;
  const LW = Math.round(W / PXS), LH = Math.round(H / PXS);
  const buf = document.createElement('canvas'); buf.width = LW; buf.height = LH;
  const bctx = buf.getContext('2d', { willReadFrequently: true });
  const cv = document.getElementById('game');
  const mctx = cv.getContext('2d');
  let ctx = bctx;
  let sc = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
    sc = cv.width / W;
  }
  new ResizeObserver(resize).observe(cv);
  resize();
  try { ['400 12px Silkscreen', '700 12px Silkscreen'].forEach(f => document.fonts && document.fonts.load(f)); } catch (e) {}

  let texts = [];
  function T(str, x, y) {
    texts.push({
      str, x, y, fs: ctx.fillStyle, font: ctx.font, al: ctx.textAlign, ga: ctx.globalAlpha,
      sb: ctx.shadowBlur, sk: ctx.shadowColor,
      L: new DOMMatrix([W / LW, 0, 0, H / LH, 0, 0]).multiply(ctx.getTransform())
    });
  }
  function replayTexts() {
    ctx.textBaseline = 'alphabetic';
    for (const t of texts) {
      ctx.setTransform(new DOMMatrix([sc, 0, 0, sc, 0, 0]).multiply(t.L));
      ctx.fillStyle = t.fs; ctx.font = t.font; ctx.textAlign = t.al; ctx.globalAlpha = t.ga;
      ctx.shadowBlur = t.sb; ctx.shadowColor = t.sk;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.textAlign = 'left';
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
  }
  const PAL_HEX = [
    '#0c0f27','#121238','#1b1e50','#20255e','#2d3a7a','#3b4a8f','#18235a','#27357a','#1d2658','#242d66','#2a6f7a','#3b8a8a','#2b5a78',
    '#fff2cf','#f7e5b9','#ffe388','#ffffff','#f3f5fc','#d0d6ef','#aebbe0','#c6c8d5','#a8afc2','#e6ecff','#dfe6ff','#9bb6ff',
    '#c4262e','#a3303c','#d12a2f','#e8453c','#7c2434','#b23643','#8c2f2f','#ff3b3b','#e0454b','#d7343b','#b5282e','#8e1d24',
    '#e4793f','#da6a46','#f08f55','#c85f2a','#b9532f','#ff9a3c','#f2c14e','#ffd24a','#e0a93a','#f0b43c','#e7a43c','#ffe27a','#ffcf6a','#ffae3a','#f6d36a',
    '#7a4a2a','#8d5a33','#5a3820','#a06a3c','#c28a52','#6e4426','#9b6a40','#d8b184','#b27c4e','#8f5d36','#6d4527','#2a1a12','#4d3b44','#9a643a','#80502d','#55331b','#8a5630','#a9483b','#7a4c2c',
    '#2b6a43','#2f8f4a','#2f7a4a','#4fbf6a','#25664a','#35603f','#2f8a4f','#1c614b','#6be28a','#a8f0d0',
    '#7a4f89','#563566','#46345a','#2f2340','#7a3d8c','#4a5f9e','#34457a','#3b78c4','#5b97df','#33406f','#2f5d8c','#2f4f7a','#6aa8ff',
    '#6f6c80','#8d8d99','#9c9ca8','#7e7e8b','#5c5c68','#1c1412','#15100e','#2b2530','#9d9daa','#b9bcc9','#3a4250',
    '#ff7fc0','#f08aa6','#eaa58f','#ffb0a8','#ff9ec7','#f1e6cc','#efe3c4','#fbf2da','#cfc8d6','#17100e'
  ];
  const PR = [], PG = [], PB = [];
  PAL_HEX.forEach(h => {
    const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
    PR.push(r); PG.push(g); PB.push(b);
    PR.push(r * .86 | 0); PG.push(g * .86 | 0); PB.push(b * .86 | 0);
    PR.push(r * .72 | 0); PG.push(g * .72 | 0); PB.push(b * .72 | 0);
    PR.push(r * .55 | 0); PG.push(g * .55 | 0); PB.push(b * .55 | 0);
    PR.push(r + (255 - r) * .16 | 0); PG.push(g + (255 - g) * .16 | 0); PB.push(b + (255 - b) * .16 | 0);
    PR.push(r + (255 - r) * .3 | 0); PG.push(g + (255 - g) * .3 | 0); PB.push(b + (255 - b) * .3 | 0);
  });
  const LUT = new Int16Array(32768).fill(-1);
  function nearest(k) {
    const r = ((k >> 10) & 31) * 8 + 4, g = ((k >> 5) & 31) * 8 + 4, b = (k & 31) * 8 + 4;
    let best = 0, bd = 1e9;
    for (let i = 0; i < PR.length; i++) {
      const dr = r - PR[i], dg = g - PG[i], db = b - PB[i], d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function crush(knit) {
    const id = bctx.getImageData(0, 0, LW, LH), d = id.data;
    for (let y = 0, i = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++, i += 4) {
        const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
        let p = LUT[k]; if (p < 0) p = LUT[k] = nearest(k);
        let r = PR[p], g = PG[p], b = PB[p];
        if (knit) {
          const cx = x % 3, cy = y % 3;
          const m = cy === 2 ? .88 : (cy === 0 && cx !== 1) || (cy === 1 && cx === 1) ? 1.1 : 1;
          r = Math.min(255, r * m); g = Math.min(255, g * m); b = Math.min(255, b * m);
        }
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    bctx.putImageData(id, 0, 0);
  }

  /* ---------- helpers ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => n.toLocaleString('en-US');
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  function spaced(text, x, y, sp) {
    for (const ch of text) { T(ch, x, y); x += ctx.measureText(ch).width + sp; }
    return x;
  }
  function spacedWidth(text, sp) { let w = 0; for (const ch of text) w += ctx.measureText(ch).width + sp; return w - sp; }
  function star(x, y, r, rot, color, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a; ctx.fillStyle = color;
    const k = r * 0.22;
    ctx.beginPath(); ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(k, -k, r, 0); ctx.quadraticCurveTo(k, k, 0, r);
    ctx.quadraticCurveTo(-k, k, -r, 0); ctx.quadraticCurveTo(-k, -k, 0, -r);
    ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
  }
  function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

  /* ======================================================================
     AUDIO: sfx + an original looping tune (D major, 112 BPM, sleigh bells)
     ====================================================================== */
  let AC = null, muted = false, sfxBus = null, musicBus = null, musicStarted = false;
  const MUSIC_VOL = 0.5;
  function audio() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        const comp = AC.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4;
        comp.connect(AC.destination);
        sfxBus = AC.createGain(); sfxBus.gain.value = 1; sfxBus.connect(comp);
        musicBus = AC.createGain(); musicBus.gain.value = muted ? 0 : MUSIC_VOL; musicBus.connect(comp);
      } catch (e) { AC = null; }
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function setMuted(v) {
    muted = v;
    if (AC && musicBus) musicBus.gain.setTargetAtTime(v ? 0 : MUSIC_VOL, AC.currentTime, 0.05);
  }
  function tone(f0, f1, t0, dur, type, vol) {
    const a = audio(); if (!a || muted) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    drop() { tone(820, 300, 0, 0.32, 'sine', 0.035); },
    hit(combo) {
      const base = 660 * Math.pow(2, (Math.min(combo, 5) - 1) * 2 / 12);
      tone(base, base, 0, 0.35, 'sine', 0.06); tone(base * 1.25, base * 1.25, 0.07, 0.35, 'sine', 0.05); tone(base * 1.5, base * 1.5, 0.14, 0.5, 'sine', 0.05);
      tone(base * 3, base * 3, 0.14, 0.25, 'triangle', 0.012);
    },
    miss() { tone(150, 70, 0, 0.22, 'triangle', 0.07); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, i * 0.12, 0.5, 'sine', 0.06)); },
    click() { tone(900, 1300, 0, 0.09, 'triangle', 0.05); },
    start() { [587, 740, 880, 1175].forEach((f, i) => tone(f, f, i * 0.07, 0.3, 'sine', 0.05)); }
  };

  const MUSIC = (() => {
    const BPM = 112, E = 60 / BPM / 2, STEPS = 128;
    const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const midi = s => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] ? 1 : 0); };
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    // 16 bars, each bar = 8 eighth notes ("-" is a rest)
    const MEL = [
      'F#5:2 A5:1 F#5:1 A5:2 D6:2',
      'C#6:3 B5:1 A5:2 E5:2',
      'D5:1 F#5:1 B5:2 A5:1 F#5:1 D5:2',
      'G5:2 B5:2 A5:1 G5:1 F#5:2',
      'F#5:2 A5:1 F#5:1 A5:2 D6:2',
      'E6:3 D6:1 C#6:2 A5:2',
      'B5:2 D6:2 B5:1 G5:1 B5:2',
      'A5:2 G5:1 F#5:1 E5:2 -:2',
      'B5:1 D6:1 F#6:2 E6:1 D6:1 B5:2',
      'D6:2 B5:1 G5:1 B5:2 D6:2',
      'A5:1 F#5:1 D5:1 F#5:1 A5:2 D6:2',
      'C#6:2 E6:2 C#6:1 A5:1 E5:2',
      'D6:1 F#6:1 D6:1 B5:1 F#5:2 B5:2',
      'G5:1 B5:1 D6:2 G6:2 F#6:1 E6:1',
      'E6:2 C#6:2 A5:2 E5:2',
      'D6:3 A5:1 F#5:2 D5:2'
    ];
    const PROG = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A', 'Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'D'];
    const CH = {
      D: { root: 50, tri: [62, 66, 69] },
      A: { root: 45, tri: [61, 64, 69] },
      Bm: { root: 47, tri: [62, 66, 71] },
      G: { root: 43, tri: [59, 62, 67] }
    };
    const mel = new Array(STEPS).fill(null);
    MEL.forEach((bar, b) => {
      let pos = 0;
      for (const tok of bar.split(' ')) {
        const [n, d] = tok.split(':'); const dur = +d;
        if (n !== '-') mel[b * 8 + pos] = { m: midi(n), dur };
        pos += dur;
      }
      if (pos !== 8) console.warn('bar', b + 1, 'has', pos, 'eighths');
    });

    let noise = null, step = 0, next = 0, timer = null;
    function env(t, dur, vol, atk) {
      const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + (atk || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.connect(musicBus); return g;
    }
    function osc(type, f, t, dur, vol, atk, detune) {
      const o = AC.createOscillator(); o.type = type; o.frequency.value = f; if (detune) o.detune.value = detune;
      o.connect(env(t, dur, vol, atk)); o.start(t); o.stop(t + dur + 0.05);
    }
    function glock(m, t, dur, vol) {
      const f = hz(m);
      osc('sine', f, t, dur, vol);
      osc('triangle', f, t, dur * .7, vol * .5, .006, 4);
      osc('sine', f * 2.756, t, Math.min(dur, .35), vol * .22);
      osc('sine', f * 5.4, t, .12, vol * .08);
    }
    function shaker(t, vol, dur, fc) {
      const s = AC.createBufferSource(); s.buffer = noise;
      const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = fc;
      const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(musicBus); s.start(t, Math.random() * .5, dur + .02);
    }
    function kick(t) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
      g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + .2);
    }
    function clap(t) {
      const s = AC.createBufferSource(); s.buffer = noise;
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .9;
      const g = AC.createGain(); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .1);
      s.connect(f); f.connect(g); g.connect(musicBus); s.start(t, Math.random() * .5, .12);
    }
    function schedule(i, t) {
      const bar = i >> 3, pos = i & 7, ch = CH[PROG[bar]];
      // melody (glockenspiel)
      const n = mel[i];
      if (n) glock(n.m + 0, t, Math.min(1.1, n.dur * E * 1.25 + .22), .07);
      // oom-pah: bass on 1 & 3, chord stabs on 2 & 4
      if (pos === 0) { osc('triangle', hz(ch.root), t, E * 3.2, .2, .01); kick(t); }
      if (pos === 4) { osc('triangle', hz(ch.root + 7), t, E * 3.2, .17, .01); kick(t); }
      if (pos === 6 && (bar & 1)) osc('triangle', hz(ch.root + 12), t, E * 1.2, .08, .01);
      if (pos === 2 || pos === 6) {
        for (const m of ch.tri) { osc('triangle', hz(m), t, E * 1.3, .05, .006); osc('sine', hz(m + 12), t, E * .9, .018, .006); }
        clap(t);
      }
      // sleigh bells: steady shaker + bright jingle at the top of the bar
      shaker(t, pos % 2 ? .035 : .06, .05, 7500);
      shaker(t + E / 2, .02, .03, 8500);
      if (pos === 0) { [4186, 5274, 6272].forEach((f, k) => osc('sine', f, t + k * .018, .22, .012, .003)); }
      if (pos === 0 && (bar === 7 || bar === 15)) { [4186, 5274, 6272, 7040].forEach((f, k) => osc('sine', f, t + .1 + k * .03, .4, .014, .003)); }
    }
    function tick() {
      if (!AC) return;
      if (next < AC.currentTime - .5) next = AC.currentTime + .05;
      while (next < AC.currentTime + .22) {
        schedule(step % STEPS, next);
        next += E; step++;
      }
    }
    return {
      start() {
        if (musicStarted || !audio()) return;
        musicStarted = true;
        noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        step = 0; next = AC.currentTime + .08;
        timer = setInterval(tick, 40);
      }
    };
  })();
  document.addEventListener('visibilitychange', () => {
    if (!AC) return;
    if (document.hidden) AC.suspend(); else AC.resume();
  });

  /* ======================================================================
     WORLD DATA
     ====================================================================== */
  const PAL = {
    purple: ['#7a4f89', '#563566'],
    red:    ['#b23643', '#7c2434'],
    blue:   ['#4a5f9e', '#34457a'],
    ochre:  ['#c4883f', '#8f5f2e']
  };
  const ROOFC = { purple: ['#46345a', '#2f2340'], red: ['#4f2d38', '#352130'], blue: ['#33406f', '#232d55'], ochre: ['#5b433c', '#3e2e2c'] };
  const SHUT = { purple: '#35603f', red: '#2d5a4a', blue: '#a3303c', ochre: '#2f4f7a' };
  const DOORS = ['#8c2f2f', '#2f5d8c', '#2f7a52', '#d08b2c', '#7a3d8c'];
  const KEYS = ['purple', 'purple', 'red', 'blue', 'blue', 'ochre', 'ochre'];
  const BULB = ['#ff5a4f', '#ffd24a', '#6be28a', '#6aa8ff', '#ff9a3c', '#ff7fc0'];
  const TRIM = '#f1e6cc';
  const ROOF_H = 50, OVERHANG = 9;

  function mkHouse(x, key, total) {
    const w = rnd(90, 100), wall = total - ROOF_H, wallTop = GROUND - wall;
    return {
      x, w, key, total, wall, wallTop, peakY: wallTop - ROOF_H, delivered: false, litT: 0, wreathT: 0,
      ph: Math.random() * TAU, bulbs: Math.floor(w / 11), style: (Math.random() * 3) | 0,
      door: DOORS[(Math.random() * DOORS.length) | 0], side: Math.random() < 0.5 ? -1 : 1
    };
  }
  // heights now range from low cottages (108) to tall townhouses (194): big drops between neighbours
  const MIN_H = 108, MAX_H = 194;
  const INIT = [[-5, 'ochre', 124], [122, 'purple', 186], [249, 'purple', 112], [378, 'red', 170], [508, 'ochre', 118], [637, 'blue', 192], [764, 'blue', 130], [894, 'ochre', 178]];
  let houses = [], lastTotal = 178, lastKey = 'ochre';
  function nextHouse() {
    const last = houses[houses.length - 1];
    let total, tries = 0;
    do { total = rnd(MIN_H, MAX_H); } while (Math.abs(total - lastTotal) < 36 && tries++ < 30);
    let key; do { key = KEYS[(Math.random() * KEYS.length) | 0]; } while (key === lastKey);
    lastTotal = total; lastKey = key;
    houses.push(mkHouse(last.x + rnd(124, 132), key, total));
  }

  const srand = mulberry(7);
  const stars = Array.from({ length: 120 }, () => ({ x: srand() * W, y: Math.pow(srand(), 1.4) * 400, r: 0.5 + srand() * 1.3, ph: srand() * TAU, sp: 0.6 + srand() * 2, b: srand() < .12 }));
  const snow = Array.from({ length: 80 }, () => ({ x: srand() * W, y: srand() * H, r: 0.9 + srand() * 2.4, vy: 26 + srand() * 52, vx: -(38 + srand() * 55), ph: srand() * TAU }));
  let mountains = [], trees = [];
  function seedBackdrop() {
    mountains = []; let x = 80;
    while (x < W + 400) { mountains.push({ x, w: rnd(150, 200), peak: rnd(268, 300) }); x += rnd(290, 370); }
    trees = []; x = 0;
    while (x < W + 60) { trees.push({ x, h: rnd(42, 72), w: rnd(20, 30) }); x += rnd(20, 38); }
  }

  /* ---------- game state ---------- */
  let S, presents, particles, popups, trail;
  function reset() {
    S = { t: 0, score: 0, combo: 0, delivered: 0, state: 'play', left: MAX_GIFTS, cool: 0, dropped: false, hintA: 1, armT: 0, pulse: 0, shake: 0, wonT: 0, trailT: 0, worldX: 0, bob: 0 };
    presents = []; particles = []; popups = []; trail = [];
    houses = INIT.map(([x, k, h]) => mkHouse(x, k, h)); lastTotal = 178; lastKey = 'ochre';
    while (houses[houses.length - 1].x < W + 140) nextHouse();
    seedBackdrop();
  }
  reset();
  S.state = 'menu';

  /* ---------- menu + transitions ---------- */
  let menuT = 0, menuSel = 0, hoverBtn = -1, fadeA = 0, fadeDir = 0, fadeCb = null;
  const BTN = [
    { id: 'play',  x: 350, y: 158, w: 260, h: 58 },
    { id: 'sound', x: 370, y: 236, w: 220, h: 42 }
  ];
  function fadeTo(cb) { if (fadeDir !== 0) return; fadeDir = 1; fadeCb = cb; }
  function startGame() { sfx.start(); fadeTo(() => { reset(); S.state = 'play'; }); }
  function toMenu() { fadeTo(() => { S.state = 'menu'; menuT = 0; }); }
  function activate(i) {
    const id = BTN[i].id;
    if (id === 'play') startGame();
    else if (id === 'sound') { setMuted(!muted); if (!muted) sfx.click(); }
  }

  /* ---------- actions ---------- */
  function drop() {
    if (S.state !== 'play' || S.cool > 0 || S.left <= 0) return;
    S.left--; S.cool = 0.3; S.dropped = true; S.armT = 0.35;
    presents.push({ x: DROP_X, y: SLEIGH_Y + 92 + S.bob, vx: -14, vy: 60, rot: 0, vr: rnd(-5, 5) });
    particles.push({ k: 'x', x: DROP_X, y: SLEIGH_Y + 90 + S.bob, vx: -VW * .5, vy: 0, age: 0, life: .3, r: 7, col: '#ffffff', rot: .4 });
    sfx.drop();
  }
  function chimneyOf(h) { return { cx: h.x + h.side * h.w * 0.26, top: h.peakY - 14 }; }
  function deliver(h) {
    const c = chimneyOf(h);
    S.combo = Math.min(S.combo + 1, 5); const pts = 100 * S.combo;
    S.score += pts; S.delivered++; S.pulse = 1; h.delivered = true;
    popups.push({ x: c.cx, y: c.top - 16, text: '+' + pts, age: 0 });
    const cols = ['#9bb6ff', '#ffd96a', '#ff9ec7', '#ffffff', '#a8f0d0'];
    for (let i = 0; i < 12; i++) {
      particles.push({ k: 's', x: c.cx + rnd(-6, 6), y: c.top - 4 + rnd(-6, 4), vx: rnd(-55, 55) - VW * .8, vy: rnd(-120, -30), age: 0, life: rnd(.8, 1.3), r: rnd(2.6, 5), col: cols[(Math.random() * cols.length) | 0], rot: rnd(0, 1) });
    }
    sfx.hit(S.combo);
    if (S.delivered >= GOAL) win();
  }
  function miss(x, y, resetCombo) {
    for (let i = 0; i < 6; i++) particles.push({ k: 'p', x, y, vx: rnd(-60, 40), vy: rnd(-70, -10), age: 0, life: rnd(.4, .7), r: rnd(2, 4), col: '#f2f4ff', rot: 0 });
    if (resetCombo) S.combo = 0;
    sfx.miss();
  }
  function lose() {
    S.state = 'lost'; S.wonT = 0; S.combo = 0; sfx.miss();
  }
  function win() {
    S.state = 'won'; S.wonT = 0; sfx.win();
    const cols = ['#ff5a4f', '#ffd24a', '#6be28a', '#6aa8ff', '#ff9a3c', '#ff7fc0', '#ffffff'];
    for (let i = 0; i < 150; i++) particles.push({ k: 'c', x: rnd(0, W), y: rnd(-120, -10), vx: rnd(-30, 30), vy: rnd(60, 190), age: 0, life: rnd(2.5, 4), r: rnd(3, 6), col: cols[(Math.random() * cols.length) | 0], rot: rnd(0, TAU) });
  }

  /* ---------- update ---------- */
  function update(dt) {
    S.t += dt; S.worldX += VW * dt;
    S.bob = Math.sin(S.t * 2.1) * 5;
    S.cool = Math.max(0, S.cool - dt); S.armT = Math.max(0, S.armT - dt); S.pulse = Math.max(0, S.pulse - dt * 3.2);
    if (S.dropped) S.hintA = Math.max(0, S.hintA - dt * 1.6);
    if (S.state === 'won' || S.state === 'lost') S.wonT += dt;

    for (const h of houses) {
      h.x -= VW * dt;
      if (h.delivered) { h.litT = Math.min(1, h.litT + dt * 4); h.wreathT = Math.min(1, h.wreathT + dt * 3); }
    }
    while (houses[0].x < -150) houses.shift();
    while (houses[houses.length - 1].x < W + 140) nextHouse();
    for (const m of mountains) m.x -= VW * 0.3 * dt;
    while (mountains[0].x < -300) { const l = mountains[mountains.length - 1]; mountains.shift(); mountains.push({ x: l.x + rnd(290, 370), w: rnd(150, 200), peak: rnd(268, 300) }); }
    for (const tr of trees) tr.x -= VW * 0.55 * dt;
    while (trees[0].x < -40) { const l = trees[trees.length - 1]; trees.shift(); trees.push({ x: l.x + rnd(20, 38), h: rnd(42, 72), w: rnd(20, 30) }); }

    for (const f of snow) {
      f.y += f.vy * dt; f.x += (f.vx + Math.sin(S.t * 1.3 + f.ph) * 14) * dt;
      if (f.y > H + 4) { f.y = -4; f.x = rnd(0, W + 120); }
      if (f.x < -6) f.x = W + 6;
    }

    S.trailT += dt;
    while (S.trailT > 0.05) {
      S.trailT -= 0.05;
      trail.push({ x: 238, y: SLEIGH_Y + 86 + S.bob + rnd(-1, 1), age: 0, ph: S.t * 6 });
    }
    for (const d of trail) { d.age += dt; d.x -= VW * 1.0 * dt; d.y += dt * 8; }
    trail = trail.filter(d => d.age < 0.75);

    for (const p of presents) {
      const py = p.y;
      p.vy += GRAV * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; p.dead = false;
      for (const h of houses) {
        if (Math.abs(h.x - p.x) > 80) continue;
        const c = chimneyOf(h);
        if (Math.abs(p.x - c.cx) < 11 && p.y + 7 >= c.top && py + 7 <= c.top + 44) {
          if (!h.delivered) deliver(h); else miss(p.x, c.top, false);
          p.dead = true; break;
        }
        const hw = h.w / 2 + OVERHANG, dx = Math.abs(p.x - h.x);
        if (dx <= hw) {
          const ry = h.peakY + dx / hw * (h.wallTop - h.peakY);
          if (p.y + 7 >= ry) { miss(p.x, ry, true); p.dead = true; break; }
        }
      }
      if (!p.dead && p.y + 7 >= GROUND - 2) { miss(p.x, GROUND - 4, true); p.dead = true; }
    }
    presents = presents.filter(p => !p.dead && p.x > -30);
    if (S.state === 'play' && S.left <= 0 && presents.length === 0) lose();

    for (const q of particles) {
      q.age += dt;
      if (q.k === 's') { q.vx *= (1 - 1.3 * dt); q.vy = q.vy * (1 - 1.6 * dt) + 22 * dt; q.rot += dt * 2; }
      else if (q.k === 'p') { q.vy += 160 * dt; }
      else if (q.k === 'c') { q.rot += dt * 6; q.vx += Math.sin(q.age * 4 + q.rot) * 20 * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    particles = particles.filter(q => q.age < q.life);
    for (const p of popups) { p.age += dt; p.x -= VW * dt; p.y -= 14 * dt; }
    popups = popups.filter(p => p.age < 1.5);
  }

  /* ======================================================================
     DRAWING: night backdrop
     ====================================================================== */
  const skyG = ctx.createLinearGradient(0, 0, 0, GROUND);
  skyG.addColorStop(0, '#0c0f27'); skyG.addColorStop(.22, '#121238'); skyG.addColorStop(.55, '#1b1e50'); skyG.addColorStop(1, '#20255e');
  const groundG = ctx.createLinearGradient(0, GROUND - 4, 0, H);
  groundG.addColorStop(0, '#c6c8d5'); groundG.addColorStop(.35, '#b3b9ca'); groundG.addColorStop(1, '#a8afc2');

  function drawSky(t) {
    ctx.fillStyle = skyG; ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = (s.b ? 0.95 : 0.6) * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = s.b ? '#dfe6ff' : '#ffffff';
      const px = Math.round(s.x / PXS) * PXS, py = Math.round(s.y / PXS) * PXS;
      ctx.fillRect(px, py, PXS, PXS);
      if (s.b) { ctx.fillRect(px - PXS, py, PXS, PXS); ctx.fillRect(px + PXS, py, PXS, PXS); ctx.fillRect(px, py - PXS, PXS, PXS); ctx.fillRect(px, py + PXS, PXS, PXS); }
    }
    ctx.globalAlpha = 1;
    for (let k = 0; k < 2; k++) {
      const base = 132 + k * 16;
      ctx.beginPath(); ctx.moveTo(0, 340);
      for (let x = 0; x <= W; x += 12) {
        const y = base + 16 * Math.sin(x * 0.0065 + t * 0.14 + k * 2.1) + 11 * Math.sin(x * 0.014 - t * 0.09 + k) + Math.max(0, (x - 520) * 0.03);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, 340); ctx.closePath();
      const g = ctx.createLinearGradient(0, base - 30, 0, base + 150);
      g.addColorStop(0, 'rgba(52,150,150,0)'); g.addColorStop(.18, k ? 'rgba(44,135,150,.28)' : 'rgba(56,160,150,.32)');
      g.addColorStop(.6, 'rgba(40,98,135,.15)'); g.addColorStop(1, 'rgba(30,60,120,0)');
      ctx.fillStyle = g; ctx.fill();
    }
    const mx = 770, my = 89, mr = 48;
    ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f7e5b9';
    ctx.beginPath(); ctx.arc(mx + mr * .33, my - mr * .07, mr * .16, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(mx - mr * .33, my + mr * .4, mr * .1, 0, TAU); ctx.fill();
  }
  function drawFar() {
    for (const m of mountains) {
      ctx.fillStyle = '#181c52';
      ctx.beginPath(); ctx.moveTo(m.x - m.w, GROUND); ctx.lineTo(m.x, m.peak); ctx.lineTo(m.x + m.w * 1.15, GROUND); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d0d6ef';
      ctx.beginPath(); ctx.moveTo(m.x - 42, m.peak + 34); ctx.lineTo(m.x, m.peak); ctx.lineTo(m.x + 52, m.peak + 38);
      ctx.lineTo(m.x + 14, m.peak + 31); ctx.lineTo(m.x - 6, m.peak + 40); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(19,24,70,.9)';
    for (const tr of trees) {
      const b = GROUND, x = tr.x;
      ctx.beginPath(); ctx.moveTo(x - tr.w, b); ctx.lineTo(x, b - tr.h); ctx.lineTo(x + tr.w, b); ctx.closePath(); ctx.fill();
    }
  }

  /* ======================================================================
     DRAWING: houses (new design)
     ====================================================================== */
  function drawWindow(h, cx, wy, t) {
    const ww = 22, wh = 26, wx = cx - ww / 2, lit = h.litT;
    // shutters
    ctx.fillStyle = SHUT[h.key];
    ctx.fillRect(wx - 7, wy - 1, 4.5, wh + 2); ctx.fillRect(wx + ww + 2.5, wy - 1, 4.5, wh + 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (let y = wy + 2; y < wy + wh; y += 4) { ctx.fillRect(wx - 7, y, 4.5, 1); ctx.fillRect(wx + ww + 2.5, y, 4.5, 1); }
    // frame + glass
    ctx.fillStyle = TRIM; ctx.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
    const gg = ctx.createLinearGradient(0, wy, 0, wy + wh); gg.addColorStop(0, '#1d2658'); gg.addColorStop(1, '#2d3a7a');
    ctx.fillStyle = gg; ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.moveTo(wx + 3, wy + wh); ctx.lineTo(wx + 12, wy); ctx.lineTo(wx + 17, wy); ctx.lineTo(wx + 8, wy + wh); ctx.fill();
    if (lit > 0) {
      const gl = ctx.createRadialGradient(cx, wy + wh / 2, 2, cx, wy + wh / 2, 38);
      gl.addColorStop(0, 'rgba(255,200,90,' + (0.28 * lit) + ')'); gl.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = gl; ctx.fillRect(cx - 40, wy - 30, 80, wh + 60);
      ctx.globalAlpha = lit;
      const wg = ctx.createLinearGradient(0, wy, 0, wy + wh); wg.addColorStop(0, '#ffe388'); wg.addColorStop(1, '#ffae3a');
      ctx.fillStyle = wg; ctx.fillRect(wx, wy, ww, wh);
      // curtains + little tree glow
      ctx.fillStyle = 'rgba(190,50,60,.85)';
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 6, wy); ctx.quadraticCurveTo(wx + 3, wy + wh * .5, wx + 6, wy + wh); ctx.lineTo(wx, wy + wh); ctx.fill();
      ctx.beginPath(); ctx.moveTo(wx + ww, wy); ctx.lineTo(wx + ww - 6, wy); ctx.quadraticCurveTo(wx + ww - 3, wy + wh * .5, wx + ww - 6, wy + wh); ctx.lineTo(wx + ww, wy + wh); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = TRIM; ctx.fillRect(cx - 1, wy, 2, wh); ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
    // snowy flower box
    ctx.fillStyle = '#5b3a24'; ctx.fillRect(wx - 4, wy + wh + 3, ww + 8, 6);
    ctx.fillStyle = '#2f7a4a';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(wx - 1 + i * 6, wy + wh + 3, 2.6, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#e8453c';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(wx + 2 + i * 6, wy + wh + 2, 1.2, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#f4f6fc'; rr(wx - 5, wy + wh + 8, ww + 10, 3, 1.5); ctx.fill();
    rr(wx - 4, wy - 5.5, ww + 8, 3.5, 1.7); ctx.fill();
  }

  function drawSlitWindow(h, cx, wy) {
    const ww = 10, wh = 22, wx = cx - ww / 2, lit = h.litT;
    ctx.fillStyle = TRIM; ctx.beginPath(); ctx.moveTo(wx - 2, wy + wh + 2); ctx.lineTo(wx - 2, wy + 5); ctx.arc(cx, wy + 5, ww / 2 + 2, Math.PI, 0); ctx.lineTo(wx + ww + 2, wy + wh + 2); ctx.fill();
    ctx.fillStyle = '#242d66'; ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 5); ctx.arc(cx, wy + 5, ww / 2, Math.PI, 0); ctx.lineTo(wx + ww, wy + wh); ctx.fill();
    if (lit > 0) { ctx.globalAlpha = lit; ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 5); ctx.arc(cx, wy + 5, ww / 2, Math.PI, 0); ctx.lineTo(wx + ww, wy + wh); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = TRIM; ctx.fillRect(cx - .8, wy, 1.6, wh); ctx.fillRect(wx, wy + 11, ww, 1.6);
    ctx.fillStyle = '#f4f6fc'; rr(wx - 3, wy + wh + 1, ww + 6, 3, 1.5); ctx.fill();
  }

  function drawHouse(h, t) {
    const l = h.x - h.w / 2, r = h.x + h.w / 2, pal = PAL[h.key], rc = ROOFC[h.key], wt = h.wallTop;
    // wall
    const g = ctx.createLinearGradient(0, wt, 0, GROUND); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    ctx.fillStyle = g; ctx.fillRect(l, wt, h.w, h.wall + 2);
    ctx.save(); ctx.beginPath(); ctx.rect(l, wt, h.w, h.wall + 2); ctx.clip();
    if (h.style === 1) {
      for (let x = l + 9; x < r; x += 12) { ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x, wt, 1.6, h.wall); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(x + 1.6, wt, 1, h.wall); }
    } else {
      for (let y = wt + 8; y < GROUND; y += 8) { ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(l, y, h.w, 1.4); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(l, y + 1.4, h.w, 1); }
    }
    const es = ctx.createLinearGradient(0, wt, 0, wt + 18); es.addColorStop(0, 'rgba(0,0,0,.4)'); es.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = es; ctx.fillRect(l, wt, h.w, 18);
    // stone foundation
    ctx.fillStyle = '#6f6c80'; ctx.fillRect(l, GROUND - 9, h.w, 11);
    ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(l, GROUND - 9, h.w, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (let x = l + 5 + h.style * 3; x < r; x += 11) ctx.fillRect(x, GROUND - 9, 1, 5.5);
    for (let x = l + 10 + h.style * 3; x < r; x += 11) ctx.fillRect(x, GROUND - 3.5, 1, 5.5);
    ctx.restore();
    ctx.fillStyle = TRIM; ctx.fillRect(l, wt, 4, h.wall + 2); ctx.fillRect(r - 4, wt, 4, h.wall + 2);

    // windows
    const wTop = wt + 14, wBot = wt + h.wall - 52;
    const nFl = wBot < wTop ? 1 : Math.floor((wBot - wTop) / 38) + 1;
    for (let f = 0; f < nFl; f++) {
      const wy = wBot < wTop ? wTop : nFl === 1 ? (wTop + wBot) / 2 : wTop + (wBot - wTop) * f / (nFl - 1);
      drawWindow(h, h.x - h.w * 0.29, wy, t);
      drawWindow(h, h.x + h.w * 0.29, wy, t);
      if (f < nFl - 1) drawSlitWindow(h, h.x, wy + 2);
    }

    // door, step, porch lamp
    const dc = h.door, dw = 9;
    ctx.fillStyle = '#d9cfb6'; rr(h.x - 13, GROUND - 3, 26, 5, 1.5); ctx.fill();
    ctx.fillStyle = TRIM; ctx.beginPath(); ctx.moveTo(h.x - dw - 2, GROUND); ctx.lineTo(h.x - dw - 2, GROUND - 26); ctx.arc(h.x, GROUND - 26, dw + 2, Math.PI, 0); ctx.lineTo(h.x + dw + 2, GROUND); ctx.fill();
    ctx.fillStyle = dc; ctx.beginPath(); ctx.moveTo(h.x - dw, GROUND); ctx.lineTo(h.x - dw, GROUND - 26); ctx.arc(h.x, GROUND - 26, dw, Math.PI, 0); ctx.lineTo(h.x + dw, GROUND); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.2)'; rr(h.x - 6, GROUND - 28, 5, 11, 1); ctx.fill(); rr(h.x + 1, GROUND - 28, 5, 11, 1); ctx.fill(); rr(h.x - 6, GROUND - 15, 12, 10, 1); ctx.fill();
    circ(h.x + 5, GROUND - 14, 1.3, '#f2cf6a');
    const lx = h.x + 19, ly = GROUND - 28, lg = 0.35 + 0.65 * h.litT;
    const pl = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14); pl.addColorStop(0, 'rgba(255,205,110,' + (0.5 * lg) + ')'); pl.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = pl; ctx.fillRect(lx - 14, ly - 14, 28, 28);
    ctx.fillStyle = '#2b2530'; ctx.fillRect(lx - 2.5, ly - 5, 5, 1.6); ctx.fillRect(lx - 1, ly + 4.4, 2, 1.6);
    ctx.fillStyle = '#ffd77a'; ctx.fillRect(lx - 2, ly - 3.4, 4, 7.6);
    // wreath on the door
    if (h.wreathT > 0) {
      const s = h.wreathT, wy2 = GROUND - 21;
      ctx.save(); ctx.translate(h.x, wy2); ctx.scale(s, s);
      ctx.strokeStyle = '#2f8f4a'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#4fbf6a'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(0, 0, 6.6, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e8453c'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.6 + .5) * 6.6, Math.sin(i * 1.6 + .5) * 6.6, 1.3, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#d12a2f'; ctx.beginPath(); ctx.moveTo(0, 6.4); ctx.lineTo(-4, 10.5); ctx.lineTo(-1, 9.2); ctx.lineTo(0, 7.2); ctx.lineTo(1, 9.2); ctx.lineTo(4, 10.5); ctx.closePath(); ctx.fill();
      circ(0, 6.8, 1.6, '#f6d36a');
      ctx.restore();
    }

    // roof
    const rg = ctx.createLinearGradient(0, h.peakY, 0, wt); rg.addColorStop(0, rc[0]); rg.addColorStop(1, rc[1]);
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(l - OVERHANG, wt); ctx.lineTo(h.x, h.peakY); ctx.lineTo(r + OVERHANG, wt); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    let row = 0;
    for (let y = h.peakY + 8; y < wt + 6; y += 7, row++) {
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let x = l - OVERHANG - 6 + (row % 2) * 4.5; x < r + OVERHANG + 6; x += 9) { ctx.moveTo(x - 4.5, y - 1); ctx.arc(x, y - 1, 4.5, Math.PI, 0, true); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath();
      for (let x = l - OVERHANG - 6 + (row % 2) * 4.5; x < r + OVERHANG + 6; x += 9) { ctx.moveTo(x - 4.5, y); ctx.arc(x, y, 4.5, Math.PI, 0, true); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = rc[1]; ctx.fillRect(l - OVERHANG, wt - 1, h.w + OVERHANG * 2, 4);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(l - OVERHANG, wt - 1, h.w + OVERHANG * 2, 1);

    // attic round window
    const ay = wt - 17;
    circ(h.x, ay, 7.6, TRIM);
    if (h.litT > 0) { circ(h.x, ay, 5.4, '#2d3a7a'); ctx.globalAlpha = h.litT; circ(h.x, ay, 5.4, '#ffd36a'); ctx.globalAlpha = 1; }
    else circ(h.x, ay, 5.4, '#27306c');
    ctx.fillStyle = TRIM; ctx.fillRect(h.x - .8, ay - 5.4, 1.6, 10.8); ctx.fillRect(h.x - 5.4, ay - .8, 10.8, 1.6);

    // chimney
    const c = chimneyOf(h), ct = c.top + 6;
    ctx.fillStyle = '#a9483b'; ctx.fillRect(c.cx - 11.5, ct, 23, 46);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = ct + 6, i = 0; y < ct + 46; y += 6, i++) {
      ctx.fillRect(c.cx - 11.5, y, 23, 1);
      for (let x = c.cx - 11.5 + (i % 2 ? 5 : 10); x < c.cx + 11.5; x += 10) ctx.fillRect(x, y - 6, 1, 6);
    }
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(c.cx + 3, ct, 8.5, 46);
    ctx.fillStyle = '#4d3b44'; rr(c.cx - 14, ct - 3, 28, 6, 2); ctx.fill();
    ctx.fillStyle = '#f4f6fc'; rr(c.cx - 14, ct - 6, 28, 8, 3.5); ctx.fill();
    circ(c.cx - 3, ct - 6, 4, '#f4f6fc'); circ(c.cx + 6, ct - 5.5, 3, '#f4f6fc');
    if (!h.delivered) {
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.45 + k / 3 + h.ph) % 1;
        ctx.globalAlpha = (1 - p) * 0.4; circ(c.cx + Math.sin(p * 5 + k) * 4 + p * 16, c.top - 4 - p * 34, 3 + p * 6, '#d6dcf2');
      }
      ctx.globalAlpha = 1;
    }

    // roof snow + clumps
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#aebbe0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(l - OVERHANG, wt + 4.5); ctx.lineTo(h.x, h.peakY + 3.5); ctx.lineTo(r + OVERHANG, wt + 4.5); ctx.stroke();
    ctx.strokeStyle = '#f3f5fc'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(l - OVERHANG, wt + 1); ctx.lineTo(h.x, h.peakY); ctx.lineTo(r + OVERHANG, wt + 1); ctx.stroke();
    ctx.fillStyle = '#f3f5fc';
    for (let i = 1; i <= 3; i++) {
      const u = i / 4, bs = 3.4 + (Math.sin(h.ph * 7 + i) + 1) * 1.6;
      ctx.beginPath(); ctx.arc(l - OVERHANG + (h.x - l + OVERHANG) * u, wt + 1 + (h.peakY - wt - 1) * u + 3, bs, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r + OVERHANG - (r + OVERHANG - h.x) * u, wt + 1 + (h.peakY - wt - 1) * u + 3, bs * .9, 0, TAU); ctx.fill();
    }
    // icicles
    ctx.fillStyle = 'rgba(226,241,255,.92)';
    for (let x = l - OVERHANG + 5, i = 0; x < r + OVERHANG - 3; x += 8.5, i++) {
      const len = 4 + 6 * Math.abs(Math.sin(i * 2.3 + h.ph * 5));
      ctx.beginPath(); ctx.moveTo(x - 1.8, wt + 3); ctx.lineTo(x + 1.8, wt + 3); ctx.lineTo(x, wt + 3 + len); ctx.fill();
    }

    // string lights: three sagging swags
    const n = h.bulbs, y0 = wt + 7;
    ctx.strokeStyle = 'rgba(14,10,22,.75)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const sx = l + 3 + (h.w - 6) * k / 3, ex = l + 3 + (h.w - 6) * (k + 1) / 3;
      ctx.moveTo(sx, y0); ctx.quadraticCurveTo((sx + ex) / 2, y0 + 12, ex, y0);
    }
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, k = Math.min(2, Math.floor(u * 3)), f = u * 3 - k;
      const bx = l + 3 + (h.w - 6) * u, by = y0 + 6 * 2 * f * (1 - f) * 1.0 * 2 / 2 + 1;
      const a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.6 + h.ph + i * 1.7));
      const col = BULB[(i + (h.ph * 3 | 0)) % BULB.length];
      ctx.globalAlpha = a * .3; circ(bx, by + 2, 5, col);
      ctx.globalAlpha = a; circ(bx, by + 2, 2.1, col);
    }
    ctx.globalAlpha = 1;
  }

  function drawGround() {
    ctx.fillStyle = groundG; ctx.beginPath(); ctx.moveTo(0, H + 2);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, GROUND - 1 + 2.6 * Math.sin((x + S.worldX) * 0.045) + 1.6 * Math.sin((x + S.worldX) * 0.011));
    ctx.lineTo(W, H + 2); ctx.closePath(); ctx.fill();
  }

  /* ======================================================================
     DRAWING: sleigh, reindeer (new design), mascot
     ====================================================================== */
  function drawGift(x, y, s, rot, body, rib) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = body; rr(-s / 2, -s / 2, s, s, s * .12); ctx.fill();
    ctx.fillStyle = rib; ctx.fillRect(-s * .09, -s / 2, s * .18, s); ctx.fillRect(-s / 2, -s * .09, s, s * .18);
    ctx.strokeStyle = rib; ctx.lineWidth = s * .12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -s / 2); ctx.lineTo(-s * .28, -s * .8); ctx.moveTo(0, -s / 2); ctx.lineTo(s * .28, -s * .8); ctx.stroke();
    ctx.restore();
  }

  function deerLeg(hx, a, fore, col) {
    const s = Math.sin(a), c = Math.cos(a), lift = Math.max(0, c);
    const reach = fore ? 32 : 24;
    const kx = hx + s * reach * .35 + (fore ? 8 : -2), ky = 60 - lift * (fore ? 10 : 8);
    const fx = hx + s * reach, fy = 98 - lift * (fore ? 22 : 12);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col;
    ctx.lineWidth = fore ? 12 : 15; ctx.beginPath(); ctx.moveTo(hx, 18); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.lineWidth = 7.5; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.ellipse(fx + 2, fy + 3, 6.5, 4.4, -0.1, 0, TAU); ctx.fill();
  }
  function antler(ox, oy, col, w) {
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(ox + 112, oy - 98); ctx.quadraticCurveTo(ox + 102, oy - 126, ox + 86, oy - 152); ctx.stroke();
    ctx.lineWidth = w * .8;
    ctx.beginPath();
    ctx.moveTo(ox + 106, oy - 116); ctx.quadraticCurveTo(ox + 114, oy - 128, ox + 128, oy - 134);
    ctx.moveTo(ox + 97, oy - 134); ctx.quadraticCurveTo(ox + 104, oy - 148, ox + 116, oy - 156);
    ctx.moveTo(ox + 86, oy - 152); ctx.quadraticCurveTo(ox + 78, oy - 160, ox + 72, oy - 170);
    ctx.moveTo(ox + 86, oy - 152); ctx.quadraticCurveTo(ox + 90, oy - 162, ox + 98, oy - 168);
    ctx.stroke();
  }
  function drawDeer(x, y, t, ph, front) {
    const ang = t * 9 + ph;
    ctx.save(); ctx.translate(x, y + Math.sin(ang) * 3.5);
    const lean = Math.sin(ang + .6) * 0.02; ctx.rotate(lean);

    // far legs, far antler, far ear
    deerLeg(-44, ang + Math.PI, false, '#58361f');
    deerLeg(52, ang + Math.PI * 1.5, true, '#58361f');
    antler(12, 2, '#b8a878', 5);
    ctx.fillStyle = '#6b4327'; ctx.beginPath(); ctx.moveTo(112, -98); ctx.quadraticCurveTo(96, -122, 84, -112); ctx.quadraticCurveTo(94, -98, 114, -88); ctx.fill();

    // tail
    circ(-96, -10, 9, '#f8f4ea'); circ(-102, -4, 7, '#f1ebdc'); circ(-95, 0, 6, '#f8f4ea');

    // body
    const bg = ctx.createLinearGradient(0, -38, 0, 46);
    bg.addColorStop(0, '#b27c4e'); bg.addColorStop(.55, '#8f5d36'); bg.addColorStop(1, '#6d4527');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-92, -4);
    ctx.bezierCurveTo(-96, -32, -60, -38, -26, -33);
    ctx.bezierCurveTo(10, -30, 40, -38, 70, -31);
    ctx.bezierCurveTo(98, -22, 104, 12, 86, 30);
    ctx.bezierCurveTo(60, 46, 10, 45, -30, 41);
    ctx.bezierCurveTo(-70, 41, -92, 28, -92, -4);
    ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(244,228,196,.85)'; ctx.beginPath(); ctx.ellipse(8, 46, 92, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.ellipse(-8, -26, 80, 7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,32,16,.28)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-52, 8, 34, -1.2, 1.4); ctx.stroke();
    ctx.restore();

    // near legs
    deerLeg(-62, ang, false, '#6f4528');
    deerLeg(62, ang + Math.PI * .5, true, '#6f4528');

    // neck
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(46, -34); ctx.bezierCurveTo(70, -48, 88, -72, 98, -94); ctx.lineTo(126, -78);
    ctx.bezierCurveTo(116, -52, 110, -22, 100, 12); ctx.lineTo(56, 8); ctx.closePath(); ctx.fill();
    // chest ruff
    for (const [cx2, cy2, r2] of [[108, -44, 8], [106, -30, 9], [104, -15, 9.5], [100, 0, 9], [94, 12, 8]]) circ(cx2, cy2, r2, '#f8f2e4');

    // saddle blanket + harness
    ctx.save(); ctx.translate(14, -30); ctx.rotate(-0.04);
    ctx.fillStyle = '#c4262e'; rr(-34, 0, 70, 30, 6); ctx.fill();
    ctx.strokeStyle = '#f6f2e8'; ctx.lineWidth = 3; rr(-31, 3, 64, 24, 5); ctx.stroke();
    star(2, 15, 8, 0, '#f2c14e', 1);
    ctx.restore();
    ctx.strokeStyle = '#c4262e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(78, -32); ctx.quadraticCurveTo(100, -4, 82, 32); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; for (let i = 0; i < 4; i++) circ(87 + Math.sin(i * .9) * 5, -18 + i * 15, 2.1, '#f2c14e');
    const swing = Math.sin(t * 9 + ph) * 3;
    circ(95 + swing, 20, 7, '#f2c14e'); circ(93 + swing, 18, 2.4, '#fff2b8');
    ctx.fillStyle = '#2a1a12'; ctx.fillRect(94 + swing, 25, 2, 3);

    // head
    ctx.fillStyle = '#9b6a40'; ctx.beginPath(); ctx.ellipse(120, -86, 21, 18, -0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d8b184'; ctx.beginPath(); ctx.ellipse(142, -73, 22, 13, -0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,150,.3)'; circ(124, -78, 6, 'rgba(255,150,150,.3)');
    // near ear (flicks)
    ctx.save(); ctx.translate(108, -98); ctx.rotate(Math.sin(t * 5 + ph) * .1);
    ctx.fillStyle = '#9b6a40'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -22, -32, -10); ctx.quadraticCurveTo(-20, 0, 2, 10); ctx.fill();
    ctx.fillStyle = '#eaa58f'; ctx.beginPath(); ctx.moveTo(-3, 1); ctx.quadraticCurveTo(-18, -14, -24, -8); ctx.quadraticCurveTo(-16, -1, -2, 6); ctx.fill();
    ctx.restore();
    antler(0, 0, '#efe3bb', 6.5);
    // eye
    ctx.fillStyle = '#1b100b'; ctx.beginPath(); ctx.ellipse(127, -90, 4.6, 5.2, -0.2, 0, TAU); ctx.fill();
    circ(128.6, -92, 1.6, '#ffffff');
    // nose
    if (front) {
      const p = 0.75 + 0.25 * Math.sin(t * 4);
      const g = ctx.createRadialGradient(160, -66, 2, 160, -66, 36);
      g.addColorStop(0, 'rgba(255,70,70,' + (0.6 * p) + ')'); g.addColorStop(1, 'rgba(255,70,70,0)');
      ctx.fillStyle = g; ctx.fillRect(120, -104, 90, 80);
      circ(160, -66, 10, '#ff3b3b'); circ(157, -69, 3.2, '#ffb0a8');
    } else circ(160, -66, 6.5, '#2a1812');
    // collar holly
    ctx.fillStyle = '#2f8f4a';
    ctx.beginPath(); ctx.ellipse(101, -36, 8, 3.4, -.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(110, -34, 8, 3.4, .5, 0, TAU); ctx.fill();
    circ(105, -34, 2.4, '#e8453c'); circ(108.5, -32.5, 2, '#e8453c');
    ctx.restore();
  }

  // original little pixel critter in a Santa hat + beard (16x16 cells)
  const BUDDY = [
    '.............PP.',
    '............PPPP',
    '.......rrrrrPPP.',
    '......rrrrrrrr..',
    '.....rrrrrrrrrR.',
    '....rrrrrrrrrrR.',
    '.wwwwwwwwwwwwww.',
    '..oooooooooooo..',
    '..ookooooookoo..',
    '..ookoonnookoo..',
    '..owwwwwwwwwwo..',
    '..owwwwwwwwwwo..',
    '..ooWwwwwwwWoo..',
    '..dddddddddddd..',
    '...o.o....o.o...',
    '...o.o....o.o...'
  ];
  const BCOL = { o: '#da6a46', d: '#b9532f', k: '#17100e', w: '#f6f2e8', W: '#cfc8d6', r: '#d12a2f', R: '#8e1d24', P: '#fbf8ef', n: '#f08a78' };
  function drawBuddy(cx, feet, u, t, o) {
    o = o || {};
    const hop = !o.still && Math.sin(t * 4.4) > .55 ? -u : 0;
    const x0 = cx - 8 * u, top = feet - 16 * u + hop;
    const blink = ((t + (o.off || 0)) % 3.6) < .14;
    const sway = Math.sin(t * 5) > 0 ? 0 : u;
    for (let r = 0; r < 16; r++) {
      let c = 0;
      while (c < 16) {
        let ch = BUDDY[r][c];
        if (ch === 'k' && blink && r === 8) ch = 'o';
        let e = c + 1;
        while (e < 16) { let n = BUDDY[r][e]; if (n === 'k' && blink && r === 8) n = 'o'; if (n !== ch) break; e++; }
        if (ch !== '.') { ctx.fillStyle = BCOL[ch]; ctx.fillRect(x0 + c * u + (ch === 'P' ? -sway : 0), top + r * u, (e - c) * u + .6, u + .6); }
        c = e;
      }
    }
    // arms (2x2 cells, rows 9-10)
    const wave = o.wave !== undefined ? o.wave : (S.armT > 0 ? Math.sin(Math.PI * (1 - S.armT / .35)) * 2.2 * u : 0);
    const idle = o.still ? 0 : (Math.sin(t * 5) > 0 ? 0 : u);
    const lw = Math.round(wave / u) * u;
    const armBlock = (c, dy) => { ctx.fillStyle = BCOL.o; ctx.fillRect(x0 + c * u, top + 9 * u + dy, 2 * u + .6, 2 * u + .6); };
    armBlock(0, -lw - idle);
    if (!o.hammer) { armBlock(14, -lw - (idle ? 0 : u)); }
    else {
      const up = Math.sin(t * 7) > 0 ? 2 : 0;
      armBlock(14, -up * u);
      // hammer: wooden handle + steel head
      ctx.fillStyle = '#8a5630'; ctx.fillRect(x0 + 15 * u, top + (4 - up) * u, u, 5 * u);
      ctx.fillStyle = '#b9bcc9'; ctx.fillRect(x0 + 14 * u, top + (3 - up) * u, 3 * u, 2 * u);
    }
  }

  function drawSleigh(t) {
    const tilt = Math.sin(t * 2.1 + .7) * 0.025;
    ctx.save();
    ctx.translate(SLEIGH_X + ZS * 600, SLEIGH_Y + S.bob + ZS * 200); ctx.rotate(tilt); ctx.scale(ZS, ZS); ctx.translate(-600, -200);
    ctx.strokeStyle = '#e9cf8f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(450, 205); ctx.quadraticCurveTo(540, 218, 650, 202); ctx.moveTo(680, 196); ctx.quadraticCurveTo(750, 202, 880, 192); ctx.stroke();
    drawDeer(880, 168, t, 1.7, true);
    drawDeer(650, 172, t, 0, false);
    const sg = ctx.createRadialGradient(125, 130, 10, 140, 150, 76); sg.addColorStop(0, '#8a6038'); sg.addColorStop(1, '#5f3f24');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(140, 152, 72, 0, TAU); ctx.fill();
    drawGift(115, 62, 40, -0.1, '#e9edf8', '#aebfe8');
    drawGift(168, 80, 36, 0.2, '#f08aa6', '#ffffff');
    ctx.fillStyle = 'rgba(243,233,200,.8)';
    for (let x = 155; x <= 335; x += 30) { ctx.beginPath(); ctx.arc(x, 212, 4, 0, TAU); ctx.fill(); }
    drawBuddy(292, 262, 1.5 * PXS / ZS, t);
    ctx.strokeStyle = '#d12a2f'; ctx.lineWidth = 56; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(100, 152); ctx.lineTo(100, 215); ctx.quadraticCurveTo(100, 262, 150, 262); ctx.lineTo(395, 262); ctx.quadraticCurveTo(441, 262, 442, 212); ctx.stroke();
    ctx.fillStyle = '#f0b43c'; rr(66, 140, 56, 15, 6); ctx.fill(); rr(414, 196, 56, 14, 6); ctx.fill();
    ctx.strokeStyle = '#e8b13e'; ctx.lineCap = 'round'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(80, 316); ctx.lineTo(420, 316); ctx.quadraticCurveTo(470, 316, 463, 262); ctx.stroke();
    ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(160, 285); ctx.lineTo(160, 316); ctx.moveTo(325, 285); ctx.lineTo(325, 316); ctx.stroke();
    ctx.restore();
  }

  /* ---------- effects + HUD ---------- */
  function drawFx() {
    for (const d of trail) {
      const a = 1 - d.age / .75;
      ctx.globalAlpha = a * .9; ctx.fillStyle = '#f6d36a';
      ctx.beginPath(); ctx.arc(d.x, d.y + Math.sin(d.ph - d.age * 8) * 3, 1.3 + 1.4 * a, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of presents) drawGift(p.x, p.y, 17, p.rot, '#e7a43c', '#b9701f');
    for (const q of particles) {
      const k = q.age / q.life;
      if (q.k === 's') star(q.x, q.y, q.r * (1 - k * .3), q.rot, q.col, 1 - k * k);
      else if (q.k === 'x') star(q.x, q.y, q.r, q.rot, q.col, 1 - k);
      else if (q.k === 'p') { ctx.globalAlpha = (1 - k) * .8; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1 + k), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      else if (q.k === 'c') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.globalAlpha = Math.min(1, (1 - k) * 2); ctx.fillStyle = q.col; ctx.fillRect(-q.r, -q.r * .5, q.r * 2, q.r); ctx.restore(); ctx.globalAlpha = 1; }
    }
    for (const f of snow) {
      ctx.globalAlpha = f.r > 2.3 ? .55 : .9; ctx.fillStyle = '#ffffff';
      const sz = f.r > 2.3 ? PXS * 2 : PXS * 1.5;
      ctx.fillRect(Math.round(f.x / PXS) * PXS, Math.round(f.y / PXS) * PXS, sz, sz);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '700 18px ' + FONT; ctx.textBaseline = 'alphabetic';
    for (const p of popups) {
      const a = p.age < .3 ? 1 : p.age < .75 ? 1 - (p.age - .3) / .45 * .8 : Math.max(0, .2 - (p.age - .75) / .75 * .2);
      ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 4; ctx.fillStyle = '#ffffff';
      T(p.text, p.x, p.y); ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  const MENU_PILL = { x: 858, y: 469, w: 89, h: 23 };
  let fpsAvg = 1 / 60, msAvg = 2.1, entOffset = null;
  function drawHud() {
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#e9e7f4'; ctx.font = '700 9px ' + FONT;
    spaced('SCORE', 22, 33, 1.6);
    const sp = 1 + 0.14 * S.pulse;
    ctx.save(); ctx.translate(22, 62); ctx.scale(sp, sp);
    ctx.font = '700 25px ' + FONT; ctx.fillStyle = '#fff'; T(fmt(S.score), 0, 0); ctx.restore();
    if (S.combo >= 2) { ctx.fillStyle = '#f0a63a'; ctx.font = '700 9px ' + FONT; spaced('COMBO x' + S.combo, 22, 88, .7); }
    const txt = S.delivered + '/' + GOAL;
    ctx.font = '700 23px ' + FONT; const tw = ctx.measureText(txt).width;
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; T(txt, 938, 56); ctx.textAlign = 'left';
    const low = S.left <= 4;
    ctx.font = '700 9px ' + FONT; ctx.fillStyle = low ? '#ff7a6b' : '#d6d5e8'; ctx.textAlign = 'right';
    T('GIFTS LEFT ' + S.left + '/' + MAX_GIFTS, 938, 80); ctx.textAlign = 'left';
    ctx.font = '700 23px ' + FONT;
    const gx = 938 - tw - 10 - 22, gy = 34;
    ctx.fillStyle = '#e5a540'; rr(gx + 1, gy + 7, 20, 16, 3); ctx.fill();
    ctx.fillStyle = '#c98a2d'; ctx.fillRect(gx + 8.5, gy + 7, 5, 16); ctx.fillRect(gx + 1, gy + 12.5, 20, 3.5);
    ctx.strokeStyle = '#e5a540'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx + 11, gy + 7); ctx.lineTo(gx + 5, gy + 1.5); ctx.moveTo(gx + 11, gy + 7); ctx.lineTo(gx + 17, gy + 1.5); ctx.stroke();
    if (S.hintA > 0 && S.state === 'play') {
      ctx.globalAlpha = S.hintA;
      ctx.font = '700 11px ' + FONT;
      const key = COARSE ? 'TAP' : 'SPACE', rest = ' drop a present';
      const kw = ctx.measureText(key).width, rw = ctx.measureText(rest).width, tot = kw + rw;
      ctx.fillStyle = 'rgba(12,14,40,.35)'; rr(480 - tot / 2 - 14, 36 - 13, tot + 28, 26, 13); ctx.fill();
      ctx.fillStyle = '#f0a63a'; T(key, 480 - tot / 2, 40.5);
      ctx.fillStyle = '#d6d5e8'; T(rest, 480 - tot / 2 + kw, 40.5);
      ctx.globalAlpha = 1;
    }
    const fps = fpsAvg < 1 / 55 ? 60 : Math.round(1 / fpsAvg);
    if (entOffset === null) entOffset = 0;
    const ent = 1262 + houses.length * 3 + particles.length + presents.length + popups.length + trail.length + entOffset;
    const label = 'ember · ' + fps + ' fps · ' + msAvg.toFixed(1) + ' ms · ' + fmt(ent) + ' entities';
    ctx.font = '500 11px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    const pw = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(58,66,80,.92)'; rr(13, 469, pw, 23, 5); ctx.fill();
    ctx.fillStyle = '#a6dcc2'; T(label, 23, 484);
    // menu pill
    const m = MENU_PILL;
    ctx.fillStyle = 'rgba(58,66,80,.8)'; rr(m.x, m.y, m.w, m.h, 11.5); ctx.fill();
    ctx.fillStyle = '#d6d5e8'; ctx.font = '700 9.5px ' + FONT; ctx.textAlign = 'center';
    T('MENU · ESC', m.x + m.w / 2, m.y + 15.3); ctx.textAlign = 'left';
  }
  function drawWin() {
    const won = S.state === 'won';
    const a = clamp(S.wonT / .6, 0, 1);
    ctx.fillStyle = 'rgba(10,12,38,' + (0.6 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffffff' : '#ff9a8c'; ctx.font = '700 30px ' + FONT; T(won ? 'Every house delivered' : 'Out of presents', 480, 218);
    ctx.fillStyle = '#e9e7f4'; ctx.font = '700 16px ' + FONT;
    if (!won) T('Delivered  ' + S.delivered + ' / ' + GOAL + ' houses', 480, 250);
    T('Final score  ' + fmt(S.score), 480, won ? 256 : 278);
    const pulse = .6 + .4 * Math.sin(S.t * 3.2);
    ctx.globalAlpha = a * pulse; ctx.fillStyle = '#f0a63a'; ctx.font = '700 12px ' + FONT;
    T((COARSE ? 'TAP' : 'SPACE') + ' to play again  ·  ESC for menu', 480, won ? 296 : 318);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  /* ======================================================================
     START MENU: a cosy knitted-sweater room
     ====================================================================== */
  // fireplace stones, generated once
  const stones = (() => {
    const r = mulberry(21), out = [], cols = ['#8d8d99', '#9c9ca8', '#7e7e8b', '#a6a6b1', '#868693'];
    function fill(x0, x1, y0, y1, rowH) {
      for (let y = y0, i = 0; y < y1; y += rowH, i++) {
        let x = x0 - (i % 2 ? 14 : 0);
        while (x < x1) { const w = 24 + (r() * 14 | 0); out.push({ x, y, w, h: rowH, c: cols[(r() * cols.length) | 0], clip: [x0, x1, y0, y1] }); x += w; }
      }
    }
    fill(80, 186, 50, 200, 16);
    fill(52, 210, 222, 345, 16);
    return out;
  })();

  function drawMenuScene(t) {
    // wall
    R(0, 0, W, 360, '#2b6a43');
    R(0, 0, W, 350, 'rgba(0,0,0,.0)');
    // top border, nordic diamonds
    R(0, 0, W, 46, '#b5282e'); R(0, 46, W, 4, '#f1e6cc'); R(0, 50, W, 6, 'rgba(0,0,0,.22)');
    for (let i = 0; i < 21; i++) {
      const cx = 24 + i * 48, cy = 23;
      ctx.fillStyle = '#f4e9d0'; ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx + 18, cy); ctx.lineTo(cx, cy + 18); ctx.lineTo(cx - 18, cy); ctx.fill();
      ctx.fillStyle = '#b5282e'; ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 11, cy); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 11, cy); ctx.fill();
      ctx.fillStyle = '#f4e9d0'; ctx.beginPath(); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx + 5, cy); ctx.lineTo(cx, cy + 5); ctx.lineTo(cx - 5, cy); ctx.fill();
      R(cx + 22, cy - 3, 4, 6, '#f4e9d0');
    }
    // wainscot floor
    R(0, 342, W, 4, '#e0a93a'); R(0, 346, W, 12, '#5a3820');
    for (let row = 0, y = 358; y < H; y += 26, row++) {
      R(0, y, W, 26, row % 2 ? '#80502d' : '#8d5a33');
      R(0, y, W, 2, 'rgba(0,0,0,.28)');
      for (let x = (row * 61) % 130 - 40; x < W; x += 130) R(x, y, 2, 26, 'rgba(0,0,0,.25)');
    }
    // rug
    const rings = ['#eadfc2', '#b5282e', '#2b6a43', '#e0a93a', '#eadfc2', '#b5282e', '#2b6a43'];
    rings.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(480, 448, 210 - i * 24, 44 - i * 5.2, 0, 0, TAU); ctx.fill(); });
    for (let a = 0; a < 40; a++) { const an = a / 40 * TAU; R(480 + Math.cos(an) * 216 - 2, 448 + Math.sin(an) * 47 - 1.5, 5, 3, '#eadfc2'); }

    // fireplace
    ctx.save();
    ctx.fillStyle = '#5c5c68'; ctx.fillRect(80, 50, 106, 150); ctx.fillRect(52, 222, 158, 123);
    for (const s of stones) {
      ctx.save(); ctx.beginPath(); ctx.rect(s.clip[0], s.clip[2], s.clip[1] - s.clip[0], s.clip[3] - s.clip[2]); ctx.clip();
      ctx.fillStyle = s.c; ctx.fillRect(s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(s.x + 1.5, s.y + 1.5, s.w - 3, 3);
      ctx.restore();
    }
    ctx.restore();
    // mantel
    R(38, 200, 186, 22, '#7a4a2a'); R(38, 200, 186, 5, '#a06a3c'); R(38, 217, 186, 5, '#55331b');
    // garland on mantel
    ctx.fillStyle = '#2f8f4a';
    for (let x = 44; x < 220; x += 9) { ctx.beginPath(); ctx.ellipse(x, 224 + Math.sin(x * .3) * 1.5, 7, 4, .3, 0, TAU); ctx.fill(); }
    for (let x = 52; x < 216; x += 22) circ(x, 226, 2.6, '#e8453c');
    circ(131, 228, 4, '#f2c14e');
    // candles
    for (const cx of [66, 196]) {
      R(cx - 5, 178, 10, 22, '#f4ead0'); R(cx + 1, 178, 4, 22, '#dcd0b0');
      const fl = Math.sin(t * 9 + cx) * 1.5;
      ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.ellipse(cx, 171, 3.6, 7 + fl * .5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff1a0'; ctx.beginPath(); ctx.ellipse(cx, 172, 1.7, 4, 0, 0, TAU); ctx.fill();
    }
    // firebox
    R(92, 270, 78, 75, '#15100e'); R(88, 264, 86, 8, '#6b6b78'); R(88, 264, 86, 2, 'rgba(255,255,255,.2)');
    ctx.save(); ctx.beginPath(); ctx.rect(92, 272, 78, 73); ctx.clip();
    const tongues = [[102, 36], [116, 50], [131, 62], [146, 48], [160, 34]];
    tongues.forEach(([fx, fh], i) => {
      const hh = fh + Math.sin(t * 7 + i * 1.9) * 9, sw = Math.sin(t * 5 + i) * 3;
      ctx.fillStyle = '#e8681f'; ctx.beginPath(); ctx.moveTo(fx - 13, 345); ctx.quadraticCurveTo(fx - 12 + sw, 345 - hh * .6, fx + sw, 345 - hh); ctx.quadraticCurveTo(fx + 12 + sw, 345 - hh * .6, fx + 13, 345); ctx.fill();
      ctx.fillStyle = '#f7a62b'; ctx.beginPath(); ctx.moveTo(fx - 8, 345); ctx.quadraticCurveTo(fx - 7 + sw, 345 - hh * .5, fx + sw, 345 - hh * .72); ctx.quadraticCurveTo(fx + 7 + sw, 345 - hh * .5, fx + 8, 345); ctx.fill();
      ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(fx - 4, 345); ctx.quadraticCurveTo(fx - 3 + sw, 345 - hh * .3, fx + sw, 345 - hh * .42); ctx.quadraticCurveTo(fx + 3 + sw, 345 - hh * .3, fx + 4, 345); ctx.fill();
    });
    ctx.restore();
    ctx.fillStyle = '#5a3820'; rr(96, 330, 70, 13, 6); ctx.fill(); ctx.fillStyle = '#7a4c2c'; rr(100, 322, 62, 12, 6); ctx.fill();
    R(46, 342, 170, 6, '#9d9daa');
    // stockings
    for (const [sx, c1] of [[103, '#b5282e'], [158, '#2f8f4a']]) {
      const sw = Math.sin(t * 1.6 + sx) * .04;
      ctx.save(); ctx.translate(sx, 222); ctx.rotate(sw);
      ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.lineTo(7, 22); ctx.quadraticCurveTo(8, 34, 17, 36); ctx.quadraticCurveTo(19, 44, 8, 44); ctx.quadraticCurveTo(-7, 42, -7, 28); ctx.closePath(); ctx.fill();
      R(-8, -1, 16, 6, '#f6f2e8'); R(-4, 26, 8, 3, '#f2c14e');
      ctx.restore();
    }

    // hanging lamps
    for (const lx of [290, 670]) {
      const sw = Math.sin(t * 1.1 + lx) * .03;
      ctx.save(); ctx.translate(lx, 56); ctx.rotate(sw);
      R(-1.5, 0, 3, 52, '#1c1412');
      ctx.fillStyle = '#c4262e'; ctx.beginPath(); ctx.moveTo(-9, 52); ctx.lineTo(9, 52); ctx.lineTo(30, 78); ctx.lineTo(-30, 78); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-6, 54, 4, 22);
      R(-3, 48, 6, 6, '#1c1412');
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.ellipse(0, 80, 14, 5, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // window
    R(726, 62, 188, 150, '#7a4a2a');
    ctx.save(); ctx.beginPath(); ctx.rect(738, 74, 164, 126); ctx.clip();
    const wg = ctx.createLinearGradient(0, 74, 0, 200); wg.addColorStop(0, '#18235a'); wg.addColorStop(1, '#27357a');
    ctx.fillStyle = wg; ctx.fillRect(738, 74, 164, 126);
    for (const [sx, sy] of [[752, 86], [868, 92], [884, 130], [760, 120], [846, 82]]) circ(sx, sy, 1.3, 'rgba(255,255,255,.7)');
    circ(808, 112, 19, '#fff2cf'); circ(814, 108, 4, '#f0dfb0'); circ(802, 120, 3, '#f0dfb0');
    R(738, 178, 164, 22, '#e6ecff');
    for (const tx of [754, 776, 862, 884]) {
      ctx.fillStyle = '#25664a'; ctx.beginPath(); ctx.moveTo(tx - 12, 182); ctx.lineTo(tx, 148); ctx.lineTo(tx + 12, 182); ctx.fill();
      ctx.fillStyle = '#f3f6ff'; ctx.beginPath(); ctx.moveTo(tx - 5, 160); ctx.lineTo(tx, 148); ctx.lineTo(tx + 5, 160); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 24; i++) { const fx = 738 + ((i * 53 + t * 14) % 164), fy = 74 + ((i * 37 + t * 22 + i * 9) % 126); ctx.fillRect(fx, fy, 2.4, 2.4); }
    ctx.restore();
    R(738, 134, 164, 6, '#7a4a2a'); R(816, 74, 6, 126, '#7a4a2a');
    R(722, 208, 196, 12, '#8d5a33'); R(722, 208, 196, 3, '#b27a48'); R(730, 202, 180, 7, '#f3f6ff');
    // tool board
    R(722, 232, 96, 54, '#8a5630'); R(726, 236, 88, 46, '#a06a3c');
    const tc = ['#cc3b3b', '#2f79c8', '#e2b53a', '#4aa45c', '#9b59b6'];
    tc.forEach((c, i) => { R(734 + i * 14, 242, 6, 20, '#aab0bd'); R(733 + i * 14, 258, 8, 16, c); });
    R(722, 226, 96, 2, 'rgba(0,0,0,.2)');

    // workbench
    R(696, 300, 228, 12, '#9a6a3c'); R(696, 300, 228, 3, '#c28a52'); R(704, 312, 212, 10, '#6e4426');
    R(708, 322, 10, 24, '#6e4426'); R(902, 322, 10, 24, '#6e4426'); R(708, 336, 204, 6, '#7a4c2c');
    R(716, 284, 24, 16, '#3b78c4'); R(716, 284, 24, 4, '#5b97df');
    R(884, 286, 28, 14, '#c4262e'); R(884, 286, 28, 4, '#e0454b'); R(894, 281, 8, 5, '#2a2024');
    // little gift being built
    R(750, 286, 20, 14, '#f2c14e'); R(758, 286, 4, 14, '#c4262e'); R(750, 291, 20, 4, '#c4262e');
    circ(756, 283, 3.4, '#c4262e'); circ(764, 283, 3.4, '#c4262e');
    drawBuddy(826, 300, 4.5, t, { hammer: true, wave: 0, off: 1 });
  }

  function drawMenuUi(t) {
    // hanging sign
    const sx = 320, sy = 60, sw = 320, sh = 78;
    ctx.strokeStyle = '#1c1412'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(360, 50); ctx.lineTo(360, sy + 4); ctx.moveTo(600, 50); ctx.lineTo(600, sy + 4); ctx.stroke();
    ctx.fillStyle = '#7a4a2a'; rr(sx, sy, sw, sh, 10); ctx.fill();
    ctx.fillStyle = '#9a643a'; rr(sx + 6, sy + 6, sw - 12, sh - 12, 7); ctx.fill();
    ctx.strokeStyle = '#f1e6cc'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]); rr(sx + 10, sy + 10, sw - 20, sh - 20, 5); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '700 30px ' + FONT;
    const title = 'SLEIGH DASH', tw = spacedWidth(title, 2.5);
    ctx.fillStyle = '#4a2a14'; spaced(title, 480 - tw / 2 + 1.5, sy + 49.5, 2.5);
    ctx.fillStyle = '#fbf2da'; spaced(title, 480 - tw / 2, sy + 48, 2.5);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f2c14e'; ctx.font = '700 9px ' + FONT;
    const sub = 'DELIVER ' + GOAL + ' WITH ' + MAX_GIFTS + ' GIFTS', stw = spacedWidth(sub, 3);
    ctx.textAlign = 'left'; spaced(sub, 480 - stw / 2, sy + 66, 3);
    // holly corner
    for (const [hx, hy, m] of [[sx + 6, sy + 6, 1], [sx + sw - 6, sy + 6, -1]]) {
      ctx.fillStyle = '#2f8f4a'; ctx.beginPath(); ctx.ellipse(hx + m * 8, hy + 2, 11, 4.4, m * .5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(hx + m * 2, hy + 9, 11, 4.4, m * 1.5, 0, TAU); ctx.fill();
      circ(hx + m * 4, hy + 4, 3, '#d8352f'); circ(hx + m * 8, hy + 7.5, 3, '#d8352f');
    }

    // buttons
    BTN.forEach((b, i) => {
      const sel = i === menuSel || i === hoverBtn;
      const lift = sel ? Math.sin(t * 6) * .6 : 0;
      ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + lift); const s = sel ? 1.045 : 1; ctx.scale(s, s); ctx.translate(-b.w / 2, -b.h / 2);
      const primary = b.id === 'play';
      ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(0, 4, b.w, b.h, 12); ctx.fill();
      ctx.fillStyle = primary ? (sel ? '#d7343b' : '#c4262e') : (sel ? '#fff6dc' : '#f1e6cc'); rr(0, 0, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = primary ? '#f1e6cc' : '#b5282e'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]); rr(5, 5, b.w - 10, b.h - 10, 8); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'center';
      if (primary) {
        ctx.fillStyle = '#4a0f14'; ctx.font = '700 24px ' + FONT;
        const pl = 'PLAY', pw = spacedWidth(pl, 4); ctx.textAlign = 'left'; spaced(pl, b.w / 2 - pw / 2 + 12, b.h / 2 + 10.5, 4);
        ctx.fillStyle = '#fbf2da'; spaced(pl, b.w / 2 - pw / 2 + 12, b.h / 2 + 9, 4);
        // present icon
        drawGift(b.w / 2 - pw / 2 - 14, b.h / 2 + 2, 20, -.15, '#f2c14e', '#2f8f4a');
      } else {
        ctx.fillStyle = '#7a2a24'; ctx.font = '700 12.5px ' + FONT;
        const label = 'SOUND   ' + (muted ? 'OFF' : 'ON');
        const lw = spacedWidth(label, 2); ctx.textAlign = 'left'; spaced(label, b.w / 2 - lw / 2, b.h / 2 + 5.5, 2);
      }
      if (sel) { star(-12, b.h / 2, 7 + Math.sin(t * 6) * 1.2, t * 1.5, '#f2c14e', 1); star(b.w + 12, b.h / 2, 7 + Math.sin(t * 6 + 1) * 1.2, -t * 1.5, '#f2c14e', 1); }
      ctx.restore();
    });
    ctx.textAlign = 'center';
    ctx.font = '700 10px ' + FONT;
    const hint = COARSE ? 'TAP PLAY TO START' : 'PRESS SPACE TO START  ·  ↑ ↓ CHOOSE  ·  M MUTE';
    ctx.textAlign = 'left';
    const hw = spacedWidth(hint, 1.6);
    ctx.fillStyle = 'rgba(35,20,10,.72)'; rr(480 - hw / 2 - 18, 366, hw + 36, 26, 13); ctx.fill();
    ctx.globalAlpha = .75 + .25 * Math.sin(t * 3);
    ctx.fillStyle = '#fbf2da'; spaced(hint, 480 - hw / 2, 383, 1.6);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  function drawMenu() {
    drawMenuScene(menuT);
    drawMenuUi(menuT);
  }

  function drawGame() {
    drawSky(S.t); drawFar();
    for (const h of houses) drawHouse(h, S.t);
    const hz = ctx.createLinearGradient(0, 280, 0, GROUND); hz.addColorStop(0, 'rgba(20,24,72,0)'); hz.addColorStop(1, 'rgba(20,24,72,.3)');
    ctx.fillStyle = hz; ctx.fillRect(0, 280, W, GROUND - 280);
    drawGround();
    drawSleigh(S.t);
    drawFx();
    drawHud();
    if (S.state === 'won' || S.state === 'lost') drawWin();
  }

  function draw() {
    ctx = bctx; texts = [];
    ctx.setTransform(LW / W, 0, 0, LH / H, 0, 0);
    if (S.state === 'menu') drawMenu(); else drawGame();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    crush(S.state === 'menu');
    ctx = mctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, cv.width, cv.height);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    replayTexts();
    if (fadeA > 0) { ctx.fillStyle = 'rgba(12,15,39,' + fadeA + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- input ---------- */
  function canvasPos(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function hitBtn(p) { return BTN.findIndex(b => p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4); }
  function press() {
    audio(); MUSIC.start();
    if (S.state === 'menu') activate(menuSel);
    else if (S.state === 'won' || S.state === 'lost') { if (S.wonT > .8) reset(); }
    else drop();
  }
  window.addEventListener('keydown', e => {
    audio(); MUSIC.start();
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) press(); }
    else if (e.code === 'KeyM') { setMuted(!muted); }
    else if (e.code === 'Escape') { if (S.state !== 'menu') toMenu(); }
    else if (S.state === 'menu' && (e.code === 'ArrowDown' || e.code === 'KeyS')) { e.preventDefault(); menuSel = (menuSel + 1) % BTN.length; sfx.click(); }
    else if (S.state === 'menu' && (e.code === 'ArrowUp' || e.code === 'KeyW')) { e.preventDefault(); menuSel = (menuSel + BTN.length - 1) % BTN.length; sfx.click(); }
  });
  cv.addEventListener('pointermove', e => {
    if (S.state !== 'menu') return;
    hoverBtn = hitBtn(canvasPos(e));
    if (hoverBtn >= 0) menuSel = hoverBtn;
  });
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.focus({ preventScroll: true });
    audio(); MUSIC.start();
    const p = canvasPos(e);
    if (S.state === 'menu') {
      const i = hitBtn(p);
      if (i >= 0) { menuSel = i; hoverBtn = i; activate(i); }
      return;
    }
    const m = MENU_PILL;
    if (p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h) { toMenu(); return; }
    press();
  });

  /* ---------- loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    const t0 = performance.now();
    if (fadeDir !== 0) {
      fadeA = clamp(fadeA + fadeDir * dt * 3.2, 0, 1);
      if (fadeDir > 0 && fadeA >= 1) { if (fadeCb) fadeCb(); fadeCb = null; fadeDir = -1; }
      else if (fadeDir < 0 && fadeA <= 0) fadeDir = 0;
    }
    if (S.state === 'menu') menuT += dt; else update(dt);
    draw();
    const cost = performance.now() - t0;
    fpsAvg += (dt - fpsAvg) * 0.08; msAvg += (clamp(cost, 0.6, 9.9) - msAvg) * 0.06;
    requestAnimationFrame(frame);
  }
  // calibrate the entity counter so the debug pill starts at 1,292
  { const st = S.state; S.state = 'play'; update(0.001); entOffset = 1292 - (1262 + houses.length * 3 + particles.length + presents.length + popups.length + trail.length); S.state = st; }
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
})();
