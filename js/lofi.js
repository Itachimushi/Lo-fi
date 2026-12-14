/* Lo-fi ビートと雨音
   - LofiEngine: Web Audio のシンセで Lo-fi を「オフライン」で作曲・録音する
   - LofiRadio:  録音した曲を <audio> で順番に流す（画面を消しても再生が続く）
   - RainSound:  雨音を <audio> でループ再生する */
(function () {
  'use strict';

  const SR = 22050; // Lo-fi は高音を削るので、このサンプリング周波数で十分
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const pick = a => a[(Math.random() * a.length) | 0];

  // [ベースの音, 和音のボイシング]（ハ長調で書いて、曲ごとに移調）
  const CH = {
    Dm9: [38, [53, 57, 60, 64]],
    G13: [43, [53, 57, 59, 64]],
    Cmaj9: [36, [52, 55, 59, 62]],
    Am9: [45, [55, 59, 60, 64]],
    Fmaj9: [41, [52, 55, 57, 60]],
    Em7: [40, [50, 55, 59, 62]]
  };
  const PROGS = [
    ['Dm9', 'G13', 'Cmaj9', 'Am9'],
    ['Fmaj9', 'Em7', 'Dm9', 'Cmaj9'],
    ['Fmaj9', 'G13', 'Em7', 'Am9'],
    ['Am9', 'Fmaj9', 'Cmaj9', 'G13']
  ];
  const KICKS = [
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, .8, 0, 0, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, .55, 0, 0, .8, 0, 0, 0, 0, 0],
    [1, 0, 0, .45, 0, 0, 0, 0, 0, .7, 0, 0, 0, 0, .4, 0]
  ];

  class LofiEngine {
    init(ctx) {
      const c = this.ctx = ctx;
      this.master = c.createGain();
      this.master.gain.value = .8;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
      const sh = c.createWaveShaper();
      sh.curve = this.curve(1.5);
      this.lp = c.createBiquadFilter();
      this.lp.type = 'lowpass'; this.lp.frequency.value = 4600; this.lp.Q.value = .5;
      // テープのよれ（全体の音程がゆっくり揺れる）
      const wow = c.createDelay(.1);
      wow.delayTime.value = .015;
      const wl = c.createOscillator(); wl.frequency.value = .5;
      const wg = c.createGain(); wg.gain.value = .0009;
      wl.connect(wg); wg.connect(wow.delayTime); wl.start();
      const fl = c.createOscillator(); fl.frequency.value = .06;
      const fg = c.createGain(); fg.gain.value = 650;
      fl.connect(fg); fg.connect(this.lp.frequency); fl.start();
      this.lp.connect(wow); wow.connect(sh); sh.connect(comp); comp.connect(this.master); this.master.connect(c.destination);

      this.verb = c.createConvolver();
      this.verb.buffer = this.impulse(2.4);
      const vg = c.createGain(); vg.gain.value = .45;
      this.verb.connect(vg); vg.connect(this.lp);
      this.dl = c.createDelay(2);
      const fb = c.createGain(); fb.gain.value = .3;
      const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1800;
      this.dl.connect(dlp); dlp.connect(fb); fb.connect(this.dl); dlp.connect(this.lp);
      this.noise = this.whiteBuf(1.5);
      this.crackBuf = this.crackleBuf(4);
    }

    curve(k) {
      const n = 1024, a = new Float32Array(n), d = Math.tanh(k);
      for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; a[i] = Math.tanh(k * x) / d; }
      return a;
    }
    impulse(sec) {
      const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
      }
      return b;
    }
    whiteBuf(sec) {
      const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    crackleBuf(sec) {
      const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .005;
      const clicks = Math.floor(sec * 7);
      for (let k = 0; k < clicks; k++) {
        const p = Math.floor(Math.random() * (n - 200));
        const a = (Math.random() * .35 + .1) * (Math.random() < .5 ? -1 : 1);
        const len = 6 + Math.floor(Math.random() * 30);
        for (let j = 0; j < len; j++) d[p + j] += a * Math.exp(-j / (len / 4)) * (Math.random() * .6 + .4);
      }
      return b;
    }

    begin(o) {
      const c = this.ctx, t = c.currentTime;
      const S = this.S = { dry: c.createGain(), verb: c.createGain(), dly: c.createGain() };
      S.dry.connect(this.lp); S.verb.connect(this.verb); S.dly.connect(this.dl);
      S.dry.gain.setValueAtTime(0, t); S.dry.gain.linearRampToValueAtTime(1, t + 1.5);
      const cs = c.createBufferSource(); cs.buffer = this.crackBuf; cs.loop = true;
      const cg = c.createGain(); cg.gain.value = .5;
      cs.connect(cg); cg.connect(S.dry); cs.start(t);
      this.bpm = o.bpm; this.key = o.key;
      this.dl.delayTime.value = 60 / this.bpm * .75;
      this.step = 0; this.bar = 0;
      this.prog = pick(PROGS); this.kp = KICKS[0]; this.lastMel = null;
      this.next = t + .15;
    }

    schedule(until) {
      const sd = 60 / this.bpm / 4;
      while (this.next < until) {
        this.play(this.step, this.next, sd);
        this.next += sd;
        if (++this.step === 16) {
          this.step = 0; this.bar++;
          if (this.bar % 8 === 0) this.prog = pick(PROGS);
          if (this.bar % 4 === 0) this.kp = pick(KICKS);
        }
      }
    }

    play(s, t0, sd) {
      const R = Math.random, k = this.key;
      const t = t0 + (s % 2 ? sd * .3 : 0); // 16分のスウィング
      const [root, voicing] = CH[this.prog[this.bar % 4]];
      const notes = voicing.map(n => n + k);
      if (s === 0) this.chord(t, notes, .8, sd * 14);
      else if (s === 10 && R() < .55) this.chord(t, notes, .45, sd * 5);
      else if (s === 6 && R() < .2) this.chord(t, notes, .35, sd * 3);
      if (this.bar >= 1) {
        if (s === 0) this.bass(t, root + k, sd * 7);
        else if (s === 8 && R() < .7) this.bass(t, root + k + (R() < .3 ? 7 : 0), sd * 5);
        else if (s === 14 && R() < .25) this.bass(t, root + k + (R() < .5 ? -2 : 2), sd * 2);
      }
      const drums = this.bar >= 2 && !(this.bar % 16 === 15 && s >= 12) && !this.noDrums;
      if (drums) {
        const kv = this.kp[s];
        if (kv) this.kick(t, kv);
        if (s === 4 || s === 12) this.snare(t, .85);
        else if (s === 15 && R() < .15) this.snare(t, .2);
        if (s % 2 === 0) this.hat(t, s % 4 === 0 ? .5 : .32, s === 14 && R() < .2);
        else if (R() < .12) this.hat(t, .16, false);
      }
      if (this.bar >= 4 && s % 2 === 0 && this.bar % 8 >= 4 && R() < .22) {
        this.mel(t, this.pickMel(voicing) + k, sd * (R() < .5 ? 2 : 4));
      }
    }

    pickMel(voicing) {
      const c = [];
      for (const n of voicing) for (const o of [12, 24]) { const m = n + o; if (m >= 64 && m <= 81) c.push(m); }
      let m;
      if (this.lastMel == null) m = pick(c);
      else {
        c.sort((a, b) => Math.abs(a - this.lastMel) - Math.abs(b - this.lastMel));
        m = c[(Math.random() * Math.min(3, c.length)) | 0];
      }
      this.lastMel = m;
      return m;
    }
    chord(t, ns, v, dur) {
      ns.forEach((n, i) => this.ep(t + i * .018 + Math.random() * .008, n, v * (.85 + Math.random() * .15), dur));
    }
    ep(t, n, v, dur) {
      const c = this.ctx, S = this.S, f = mtof(n);
      const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
      car.frequency.value = f; mod.frequency.value = f;
      mg.gain.setValueAtTime(f * 1.3 * v, t);
      mg.gain.exponentialRampToValueAtTime(f * .08 + 1, t + .5);
      mod.connect(mg); mg.connect(car.frequency);
      const a = .1 * v;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + .008);
      g.gain.exponentialRampToValueAtTime(a * .35, t + Math.min(.9, dur * .7));
      g.gain.setTargetAtTime(.0001, t + dur, .25);
      car.connect(g); g.connect(S.dry);
      const sv = c.createGain(); sv.gain.value = .35; g.connect(sv); sv.connect(S.verb);
      const end = t + dur + 1.6;
      car.start(t); mod.start(t); car.stop(end); mod.stop(end);
    }
    bass(t, n, dur) {
      const c = this.ctx, f = mtof(n);
      const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f;
      lp.type = 'lowpass'; lp.frequency.value = 420;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.3, t + .015);
      g.gain.exponentialRampToValueAtTime(.16, t + Math.min(.5, dur * .6));
      g.gain.setTargetAtTime(.0001, t + dur, .08);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.S.dry);
      o.start(t); o2.start(t); o.stop(t + dur + .7); o2.stop(t + dur + .7);
    }
    kick(t, v) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + .13);
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(.75 * v, t + .004);
      g.gain.exponentialRampToValueAtTime(.001, t + .42);
      o.connect(g); g.connect(this.S.dry);
      o.start(t); o.stop(t + .45);
    }
    snare(t, v) {
      const c = this.ctx, S = this.S;
      const n = c.createBufferSource(); n.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = .7;
      const g = c.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(.3 * v, t + .004);
      g.gain.exponentialRampToValueAtTime(.001, t + .24);
      n.connect(bp); bp.connect(g); g.connect(S.dry);
      const sv = c.createGain(); sv.gain.value = .5; g.connect(sv); sv.connect(S.verb);
      n.start(t, Math.random() * .5); n.stop(t + .3);
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + .08);
      og.gain.setValueAtTime(.16 * v, t); og.gain.exponentialRampToValueAtTime(.001, t + .1);
      o.connect(og); og.connect(S.dry);
      o.start(t); o.stop(t + .12);
    }
    hat(t, v, open) {
      const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
      const g = c.createGain(), d = open ? .28 : .045;
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(.12 * v, t + .002);
      g.gain.exponentialRampToValueAtTime(.0008, t + d);
      n.connect(hp); hp.connect(g); g.connect(this.S.dry);
      n.start(t, Math.random() * .8); n.stop(t + d + .02);
    }
    mel(t, n, dur) {
      const c = this.ctx, S = this.S, f = mtof(n);
      const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
      o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f; g2.gain.value = .25;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.07, t + .02);
      g.gain.exponentialRampToValueAtTime(.025, t + Math.min(.6, dur * .7));
      g.gain.setTargetAtTime(.0001, t + dur, .12);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(S.dry);
      const ds = c.createGain(); ds.gain.value = .45; g.connect(ds); ds.connect(S.dly);
      const vs = c.createGain(); vs.gain.value = .4; g.connect(vs); vs.connect(S.verb);
      o.start(t); o2.start(t); o.stop(t + dur + 1); o2.stop(t + dur + 1);
    }
  }

  /* ---- WAV にする ---- */
  function wavBlob(chs, sr) {
    const nc = chs.length, n = chs[0].length;
    const dv = new DataView(new ArrayBuffer(44 + n * nc * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * nc * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true);
    w(36, 'data'); dv.setUint32(40, n * nc * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < nc; c++) {
        const v = Math.max(-1, Math.min(1, chs[c][i]));
        dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        o += 2;
      }
    }
    return new Blob([dv], { type: 'audio/wav' });
  }

  /* ---- 1曲を録音する（数秒かかる） ---- */
  async function renderTrack(approxSec) {
    const bpm = 70 + Math.floor(Math.random() * 14);
    const key = pick([-3, -2, 0, 2, 3, 5]);
    const bar = 240 / bpm;
    const bars = Math.max(8, Math.round(approxSec / bar));
    const end = bars * bar + .15;            // ここで演奏を止める
    const len = end + 2.8;                    // 余韻
    const off = new OfflineAudioContext(2, Math.ceil(SR * len), SR);
    const e = new LofiEngine();
    e.init(off);
    e.begin({ bpm, key });
    e.master.gain.setValueAtTime(.8, Math.max(0, end - bar * 2));
    e.master.gain.linearRampToValueAtTime(0, len - .1);
    // 少しずつ音符を作る（全部を先に作ると、録音がとても遅くなる）
    e.schedule(Math.min(end, 3));
    for (let t = 2; t < end; t += 2) {
      off.suspend(t).then(() => { e.schedule(Math.min(end, t + 3)); off.resume(); });
    }
    const buf = await off.startRendering();
    return { blob: wavBlob([buf.getChannelData(0), buf.getChannelData(1)], SR), bpm, key, sec: len };
  }

  /* ---- 雨音（ループしてもつなぎ目が分からないように作る） ---- */
  function rainChannels(sec) {
    const n = Math.floor(SR * sec), fade = Math.floor(SR * 2.5), total = n + fade;
    const out = [];
    for (let ch = 0; ch < 2; ch++) {
      const a = new Float32Array(total);
      let b0 = 0, b1 = 0, b2 = 0, hp = 0, lpv = 0, last = 0, hi = 0, hl = 0;
      let drop = 0, dropK = 0, dl = 0;
      for (let i = 0; i < total; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913;
        let p = (b0 + b1 + b2 + w * .1848) * .11;
        hp = .985 * (hp + p - last); last = p;           // 低い音を削る
        lpv += .55 * (hp - lpv);                         // 高い音を少し丸める
        const wh = Math.random() * 2 - 1; hi = .7 * (hi + wh - hl); hl = wh; // さらさらした高音
        if (Math.random() < 38 / SR) { drop = (Math.random() * .22 + .04) * (Math.random() < .5 ? -1 : 1); dropK = .82 + Math.random() * .12; }
        drop *= dropK; dl += .3 * (drop - dl);
        const t = (i % n) / n;
        const gust = .82 + .1 * Math.sin(2 * Math.PI * 2 * t + ch) + .08 * Math.sin(2 * Math.PI * 5 * t + 1.3);
        a[i] = (lpv * 1.1 + hi * .035) * gust + dl * .9;
      }
      // 終わりを始まりに重ねて、ループのつなぎ目を消す
      const res = new Float32Array(n);
      for (let i = 0; i < n; i++) res[i] = a[i];
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        res[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k);
      }
      let peak = 0, sq = 0;
      for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(res[i])); sq += res[i] * res[i]; }
      const g = Math.min(.7 / (peak || 1), .13 / (Math.sqrt(sq / n) || 1));
      for (let i = 0; i < n; i++) res[i] *= g;
      out.push(res);
    }
    return out;
  }

  // iOS では <audio> の音量を変えられない（本体のボタンだけ）
  const VOL_OK = (() => { try { const a = new Audio(); a.volume = .5; return Math.abs(a.volume - .5) < .01; } catch (e) { return false; } })();
  const SILENT = URL.createObjectURL(wavBlob([new Float32Array(SR / 4)], SR));

  // <audio> をなめらかに鳴らす・止める（止めたときに音が残らないように）
  class Fader {
    constructor() {
      this.a = new Audio();
      this.a.preload = 'auto';
      this.a.setAttribute('playsinline', '');
      this.vol = .7;
      this.want = false;
    }
    fade(to, ms, cb) {
      clearInterval(this.ft);
      if (!VOL_OK || document.hidden) { if (VOL_OK) this.a.volume = to; if (cb) cb(); return; }
      const from = this.a.volume, t0 = performance.now();
      this.ft = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        this.a.volume = from + (to - from) * k;
        if (k >= 1) { clearInterval(this.ft); if (cb) cb(); }
      }, 16);
    }
    start() {
      if (VOL_OK) this.a.volume = 0;
      const p = this.a.play();
      const ok = () => this.fade(this.vol, 450);
      if (p && p.then) return p.then(ok, err => { if (this.onblocked) this.onblocked(err); });
      ok();
      return Promise.resolve();
    }
    stopSoft() {
      this.want = false;
      this.fade(0, 160, () => { if (!this.want) this.a.pause(); });
    }
    setVol(v) { this.vol = v; if (VOL_OK && this.want) { clearInterval(this.ft); this.a.volume = v; } }
  }

  class LofiRadio extends Fader {
    constructor() {
      super();
      this.tracks = [];
      this.idx = -1;
      this.count = 0;
      this.rendering = null;
      this.a.addEventListener('ended', () => { if (this.want) this.advance(); });
    }
    get playing() { return this.want; }
    get title() { const t = this.tracks[this.idx]; return t ? t.title : 'Lo-fi'; }
    render(sec) {
      if (this.rendering) return this.rendering;
      this.rendering = renderTrack(sec).then(t => {
        this.count++;
        const track = { url: URL.createObjectURL(t.blob), title: `夜の Lo-fi No.${this.count}`, bpm: t.bpm };
        this.tracks.push(track);
        while (this.tracks.length > 4) {
          const i = this.tracks.findIndex((x, k) => k !== this.idx);
          URL.revokeObjectURL(this.tracks[i].url);
          this.tracks.splice(i, 1);
          if (i < this.idx) this.idx--;
        }
        this.rendering = null;
        return track;
      }, err => { this.rendering = null; throw err; });
      return this.rendering;
    }
    // 最初の1曲を先に作っておく（再生ボタンを押したらすぐ鳴るように）
    warm() { if (!this.tracks.length && !this.rendering) this.render(50).catch(() => {}); }
    fillAhead() {
      if (this.idx >= this.tracks.length - 1 && !this.rendering) this.render(130).then(() => this.emit()).catch(() => {});
    }
    play() {
      this.want = true;
      if (this.idx >= 0 && this.a.src && this.a.src !== SILENT) { this.start(); this.emit(); return; }
      if (this.tracks.length) { this.load(0); return; }
      // まだ曲がない：無音で再生を始めておき（スマホの再生許可をもらう）、できたら差し替える
      this.a.src = SILENT; this.a.loop = true;
      const p = this.a.play(); if (p && p.catch) p.catch(() => {});
      this.loading = true; this.emit();
      this.render(50).then(() => {
        this.loading = false;
        if (this.want && this.idx < 0) this.load(0); else this.emit();
      }, () => { this.loading = false; this.want = false; this.a.pause(); this.emit(); });
    }
    load(i) {
      this.idx = i;
      this.a.loop = false;
      this.a.src = this.tracks[i].url;
      this.start();
      this.fillAhead();
      this.emit();
    }
    advance() {
      if (!this.tracks.length) return;
      this.want = true;
      // 次の曲を作っている途中なら、できあがるのを待つ（同じ曲に戻らないように）
      if (this.idx >= this.tracks.length - 1 && this.rendering) {
        const cur = this.tracks[this.idx];
        this.loading = true; this.emit();
        let done = false;
        const go = next => {
          if (done) return;
          done = true; clearTimeout(t); this.loading = false;
          if (this.want) this.load(next()); else this.emit();
        };
        // 画面を消しているときなどに作るのが遅れたら、できている曲を先に流す
        const t = setTimeout(() => go(() => (this.tracks.indexOf(cur) + 1) % this.tracks.length), 6000);
        this.rendering.then(() => go(() => (this.tracks.indexOf(cur) + 1) % this.tracks.length),
          () => go(() => (this.idx + 1) % this.tracks.length));
        return;
      }
      this.load((this.idx + 1) % this.tracks.length);
    }
    pause() { this.stopSoft(); this.emit(); }
    emit() { if (this.onchange) this.onchange(); }
  }

  class RainSound extends Fader {
    constructor() { super(); this.a.loop = true; this.url = null; }
    warm() { if (!this.url) this.url = URL.createObjectURL(wavBlob(rainChannels(36), SR)); }
    play() {
      this.want = true;
      this.warm();
      if (this.a.src !== this.url) this.a.src = this.url;
      this.start();
    }
    pause() { this.stopSoft(); }
  }

  window.LofiEngine = LofiEngine;
  window.LofiRadio = LofiRadio;
  window.RainSound = RainSound;
  window.LofiAudio = { VOL_OK, renderTrack, wavBlob, rainChannels };
})();
