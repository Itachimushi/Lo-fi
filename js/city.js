/* 夜景アニメーション（Canvas 2D）
   new NightCity(canvas) → start() / stop() / setRain(bool)
   new RainFx(canvas) → set(bool)：写真の背景に重ねる雨 */
(function () {
  'use strict';

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const WARM = ['#ffe2a8', '#ffd896', '#fff0c9', '#ffd2a1'];
  const COOL = ['#e6f1ff', '#cfe4ff', '#f2f7ff'];
  // 奥 → 手前。奥ほど空の色に近く、窓は小さい
  const LAYERS = [
    { body: '#2b3a78', side: '#25336c', rim: 'rgba(205,225,255,.16)', t0: .40, t1: .66, w0: 22, w1: 50, win: 2.2, gx: 3.4, gy: 4.4, lit: .2 },
    { body: '#18245a', side: '#131d4c', rim: 'rgba(205,225,255,.22)', t0: .52, t1: .77, w0: 30, w1: 70, win: 3.2, gx: 4.6, gy: 6.2, lit: .26 },
    { body: '#0b1236', side: '#080d29', rim: 'rgba(215,230,255,.28)', t0: .66, t1: .88, w0: 44, w1: 104, win: 4.6, gx: 6.2, gy: 8.6, lit: .3 }
  ];

  class NightCity {
    constructor(canvas, seed, opts) {
      opts = opts || {};
      this.cv = canvas;
      this.moonY = opts.moonY || .15;
      this.frame = 1000 / (opts.fps || 30);
      this.meteors = opts.meteors !== false;
      this.g = canvas.getContext('2d');
      this.seed = seed || 20261214;
      this.on = false;
      this.rain = false;
      this.last = 0;
      this.tw = 0;
      this.meteor = null;
      this.nextMeteor = 12 + Math.random() * 30;
      this.reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.loop = this.loop.bind(this);
      this.ro = new ResizeObserver(() => {
        cancelAnimationFrame(this.rz);
        this.rz = requestAnimationFrame(() => this.resize());
      });
      this.ro.observe(canvas);
    }

    resize() {
      const r = this.cv.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      if (this.W === Math.round(r.width) && this.H === Math.round(r.height)) return;
      this.W = Math.round(r.width);
      this.H = Math.round(r.height);
      const budget = Math.sqrt(3.2e6 / (this.W * this.H));
      this.d = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, budget));
      this.cv.width = Math.round(this.W * this.d);
      this.cv.height = Math.round(this.H * this.d);
      this.build();
      this.draw(performance.now());
    }

    mk() {
      const c = document.createElement('canvas');
      c.width = this.cv.width;
      c.height = this.cv.height;
      const g = c.getContext('2d');
      g.scale(this.d, this.d);
      return [c, g];
    }

    build() {
      const W = this.W, H = this.H, r = rng(this.seed);
      const u = Math.max(.75, Math.min(1.7, Math.min(H, W * 1.3) / 700));
      this.u = u;

      // 空 + 月 + 奥のビル（瞬きしない層）をまとめた背景
      const [bg, b] = this.mk();
      const sky = b.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#050b22');
      sky.addColorStop(.42, '#0f1c4c');
      sky.addColorStop(.76, '#2a3a7a');
      sky.addColorStop(1, '#4b4f92');
      b.fillStyle = sky;
      b.fillRect(0, 0, W, H);
      const glow = b.createRadialGradient(W * .5, H * 1.08, 0, W * .5, H * 1.08, Math.max(W, H) * .75);
      glow.addColorStop(0, 'rgba(255,196,222,.26)');
      glow.addColorStop(1, 'rgba(255,196,222,0)');
      b.fillStyle = glow;
      b.fillRect(0, 0, W, H);

      // 月（右上から照らす）
      const mr = Math.max(11, Math.min(42, Math.min(W, H) * .05));
      const mx = W * .8, my = Math.max(mr * 2.2, H * this.moonY);
      const mg = b.createRadialGradient(mx, my, mr * .6, mx, my, mr * 6);
      mg.addColorStop(0, 'rgba(214,232,255,.24)');
      mg.addColorStop(1, 'rgba(214,232,255,0)');
      b.fillStyle = mg;
      b.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
      const moon = document.createElement('canvas');
      moon.width = moon.height = Math.ceil(mr * 2 * this.d) + 4;
      const m = moon.getContext('2d');
      m.scale(this.d, this.d);
      const c0 = mr + 1;
      const mf = m.createLinearGradient(0, 0, mr * 2, mr * 2);
      mf.addColorStop(0, '#ffffff');
      mf.addColorStop(1, '#dfe7fb');
      m.fillStyle = mf;
      m.beginPath(); m.arc(c0, c0, mr, 0, 7); m.fill();
      m.globalCompositeOperation = 'destination-out';
      m.beginPath(); m.arc(c0 - mr * .55, c0 - mr * .2, mr * .92, 0, 7); m.fill();
      b.drawImage(moon, 0, 0, moon.width, moon.height, mx - c0, my - c0, moon.width / this.d, moon.height / this.d);

      // 星
      const n = Math.min(240, Math.round(W * H / 4200));
      this.stars = [];
      for (let i = 0; i < n; i++) {
        this.stars.push({ x: r() * W, y: Math.pow(r(), 1.5) * H * .6, s: r() < .08 ? 1.7 : .7 + r() * .8, a: .25 + r() * .6, p: r() * 6.28, f: .4 + r() * 1.4 });
      }

      this.lights = [];
      this.wins = [];
      this.layers = [];
      LAYERS.forEach((L, li) => {
        let c, g;
        if (li === 0) { c = bg; g = b; } else { [c, g] = this.mk(); }
        let x = -r() * 30 * u;
        const tall = [];
        while (x < W) {
          const bw = (L.w0 + r() * (L.w1 - L.w0)) * u;
          const top = H * (L.t0 + r() * (L.t1 - L.t0));
          this.building(g, L, li, x, top, bw, r, u, tall);
          x += bw + (r() < .5 ? 0 : r() * 5 * u);
        }
        if (li > 0) {
          tall.sort((a, z) => a.y - z.y).slice(0, 2).forEach(t => this.lights.push({ x: t.x, y: t.y - 1.5 * u, p: r() * 2 }));
        }
        if (li === 0) {
          // 奥のビルにかかる霞
          const hz = b.createLinearGradient(0, H * .4, 0, H);
          hz.addColorStop(0, 'rgba(92,104,170,0)');
          hz.addColorStop(1, 'rgba(92,104,170,.5)');
          b.fillStyle = hz;
          b.fillRect(0, H * .4, W, H * .6);
        }
        this.layers.push({ c, g, L });
      });

      const hz2 = this.g.createLinearGradient(0, H * .55 * this.d, 0, H * this.d);
      hz2.addColorStop(0, 'rgba(60,72,140,0)');
      hz2.addColorStop(1, 'rgba(60,72,140,.4)');
      this.haze = hz2;

      // 雨
      const dn = Math.min(280, Math.round(W * H / 5200));
      this.drops = [];
      for (let i = 0; i < dn; i++) {
        this.drops.push({ x: Math.random() * W * 1.2, y: Math.random() * H, l: (9 + Math.random() * 14) * u, v: (520 + Math.random() * 420) * u });
      }
    }

    building(g, L, li, x, top, bw, r, u, tall) {
      const H = this.H;
      const side = Math.max(2, bw * (.12 + r() * .1));
      g.fillStyle = L.body; g.fillRect(x, top, bw, H - top);
      g.fillStyle = L.side; g.fillRect(x, top, side, H - top);
      let peak = top, px = x + bw / 2;
      const kind = r();
      if (kind < .22 && bw > 40 * u) {
        const sw = bw * (.42 + r() * .22), sh = (H - top) * (.07 + r() * .1), sx = x + (bw - sw) * (.25 + r() * .5);
        g.fillStyle = L.body; g.fillRect(sx, top - sh, sw, sh);
        g.fillStyle = L.side; g.fillRect(sx, top - sh, sw * .16, sh);
        g.fillStyle = L.rim; g.fillRect(sx + sw - u, top - sh, u, sh); g.fillRect(sx, top - sh, sw, .8 * u);
        peak = top - sh; px = sx + sw / 2;
        if (r() < .6) {
          const ah = (12 + r() * 24) * u;
          g.fillStyle = L.side; g.fillRect(px - .6 * u, peak - ah, 1.2 * u, ah);
          peak -= ah;
          if (li > 0) this.lights.push({ x: px, y: peak, p: r() * 2 });
        }
      } else if (kind < .36) {
        const ah = (9 + r() * 18) * u;
        px = x + bw * (.3 + r() * .4);
        g.fillStyle = L.side; g.fillRect(px - .6 * u, top - ah, 1.2 * u, ah);
        peak = top - ah;
        if (li > 0 && r() < .7) this.lights.push({ x: px, y: peak, p: r() * 2 });
      } else if (kind < .5) {
        const tw = Math.min(bw * .3, 15 * u), th = tw, tx = x + bw * (.2 + r() * .45);
        g.fillStyle = L.side;
        g.fillRect(tx + u, top - th * .4, u, th * .4); g.fillRect(tx + tw - 2 * u, top - th * .4, u, th * .4);
        g.fillRect(tx, top - th * 1.05, tw, th * .65);
        g.beginPath(); g.moveTo(tx - .5 * u, top - th * 1.05); g.lineTo(tx + tw / 2, top - th * 1.35); g.lineTo(tx + tw + .5 * u, top - th * 1.05); g.fill();
      } else if (kind < .6) {
        g.fillStyle = L.body;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x + bw / 2, top - bw * .32); g.lineTo(x + bw, top); g.closePath(); g.fill();
        g.fillStyle = L.side;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x + bw / 2, top - bw * .32); g.lineTo(x + bw * .42, top); g.closePath(); g.fill();
        peak = top - bw * .32;
      } else if (kind < .72) {
        g.fillStyle = L.side; g.fillRect(x + bw * .55, top - 6 * u, bw * .28, 6 * u);
      }
      tall.push({ x: px, y: peak });
      // 月明かりの縁
      g.fillStyle = L.rim;
      g.fillRect(x + bw - 1.2 * u, top, 1.2 * u, (H - top) * .7);
      g.fillRect(x + side, top, bw - side, .8 * u);

      // 窓
      const ww = L.win * u, wh = L.win * 1.35 * u, gx = L.gx * u, gy = L.gy * u;
      const left = x + side + gx * .7, right = x + bw - gx * .7;
      const cols = Math.floor((right - left + gx) / (ww + gx));
      if (cols < 1) return;
      const off = left + ((right - left) - (cols * (ww + gx) - gx)) / 2;
      const rows = Math.floor((H - top - gy * 1.4) / (wh + gy));
      const bright = r() < .22 ? L.lit * .25 : L.lit * (.6 + r() * 1.1);
      const cool = r() < .25;
      for (let j = 0; j < rows; j++) {
        const rowOn = r() < .08;
        const y = top + gy * 1.4 + j * (wh + gy);
        for (let i = 0; i < cols; i++) {
          const wx = off + i * (ww + gx);
          const on = rowOn || r() < bright;
          const c = (cool ? r() < .7 : r() < .15) ? COOL[(r() * COOL.length) | 0] : WARM[(r() * WARM.length) | 0];
          if (on) { g.globalAlpha = .55 + r() * .4; g.fillStyle = c; g.fillRect(wx, y, ww, wh); g.globalAlpha = 1; }
          if (li > 0 && wx > 0 && wx < this.W) this.wins.push({ li, x: wx, y, w: ww, h: wh, c, on, body: L.body });
        }
      }
    }

    twinkle() {
      if (!this.wins.length) return;
      const w = this.wins[(Math.random() * this.wins.length) | 0];
      const g = this.layers[w.li].g;
      w.on = !w.on;
      g.fillStyle = w.body;
      g.fillRect(w.x, w.y, w.w, w.h);
      if (w.on) { g.globalAlpha = .6 + Math.random() * .35; g.fillStyle = w.c; g.fillRect(w.x, w.y, w.w, w.h); g.globalAlpha = 1; }
    }

    setRain(on) {
      this.rain = !!on;
      if (!this.on) this.draw(performance.now());
    }

    start() {
      if (this.on) return;
      this.on = true;
      this.last = 0;
      this.resize();
      if (this.reduce) { this.draw(performance.now()); return; }
      this.raf = requestAnimationFrame(this.loop);
    }

    stop() {
      this.on = false;
      cancelAnimationFrame(this.raf);
    }

    loop(ts) {
      if (!this.on) return;
      this.raf = requestAnimationFrame(this.loop);
      if (this.last && ts - this.last < this.frame - 2) return;
      const dt = this.last ? Math.min(.2, (ts - this.last) / 1000) : 0;
      this.last = ts;
      if (!this.layers) return;
      this.tw += dt;
      while (this.tw > .3) { this.tw -= .3; this.twinkle(); }
      if (this.rain) {
        for (const p of this.drops) {
          p.y += p.v * dt; p.x -= p.v * dt * .16;
          if (p.y > this.H) { p.y = -p.l; p.x = Math.random() * this.W * 1.2; }
        }
      }
      this.nextMeteor -= dt;
      if (this.meteors && this.nextMeteor < 0 && !this.meteor) {
        this.meteor = { x: this.W * (.1 + Math.random() * .5), y: this.H * (.05 + Math.random() * .2), t: 0 };
        this.nextMeteor = 25 + Math.random() * 45;
      }
      if (this.meteor) { this.meteor.t += dt; if (this.meteor.t > .9) this.meteor = null; }
      this.draw(ts);
    }

    draw(ts) {
      if (!this.layers) return;
      const g = this.g, d = this.d, u = this.u, t = ts / 1000;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.drawImage(this.layers[0].c, 0, 0);
      g.setTransform(d, 0, 0, d, 0, 0);
      g.fillStyle = '#fff';
      for (const s of this.stars) {
        g.globalAlpha = this.reduce ? s.a : s.a * (.62 + .38 * Math.sin(t * s.f + s.p));
        g.fillRect(s.x, s.y, s.s, s.s);
      }
      g.globalAlpha = 1;
      if (this.meteor) {
        const m = this.meteor, k = m.t / .9, len = 90 * u;
        const x = m.x + k * 220 * u, y = m.y + k * 110 * u;
        const gr = g.createLinearGradient(x, y, x - len, y - len / 2);
        gr.addColorStop(0, `rgba(255,255,255,${.9 * (1 - k)})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.strokeStyle = gr; g.lineWidth = 1.4 * u;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - len, y - len / 2); g.stroke();
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(this.layers[1].c, 0, 0);
      g.fillStyle = this.haze;
      g.fillRect(0, this.H * .55 * d, this.cv.width, this.cv.height);
      g.drawImage(this.layers[2].c, 0, 0);
      g.setTransform(d, 0, 0, d, 0, 0);
      // 航空障害灯
      for (const l of this.lights) {
        const ph = (t + l.p) % 2.2;
        const a = this.reduce ? .8 : (ph < 1 ? 1 - ph : 0);
        if (a <= 0) continue;
        g.globalAlpha = a * .35; g.fillStyle = '#ff5a4a';
        g.beginPath(); g.arc(l.x, l.y, 5 * u, 0, 7); g.fill();
        g.globalAlpha = a; g.fillStyle = '#ff6a55';
        g.beginPath(); g.arc(l.x, l.y, 1.5 * u, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      if (this.rain) {
        g.fillStyle = 'rgba(20,30,70,.2)';
        g.fillRect(0, 0, this.W, this.H);
        g.strokeStyle = 'rgba(195,210,255,.32)';
        g.lineWidth = Math.max(1, .9 * u);
        g.beginPath();
        for (const p of this.drops) { g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * .16, p.y - p.l); }
        g.stroke();
      }
    }
  }

  // 写真の背景に重ねる雨（透明なキャンバスに雨粒だけを描く）
  class RainFx {
    constructor(canvas) {
      this.cv = canvas;
      this.g = canvas.getContext('2d');
      this.on = false;
      this.reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.loop = this.loop.bind(this);
    }
    size() {
      const r = this.cv.getBoundingClientRect();
      const W = Math.max(2, Math.round(r.width)), H = Math.max(2, Math.round(r.height));
      if (W === this.W && H === this.H) return;
      this.W = W; this.H = H;
      this.d = Math.min(window.devicePixelRatio || 1, 2);
      this.cv.width = Math.round(W * this.d);
      this.cv.height = Math.round(H * this.d);
      const u = this.u = Math.max(.75, Math.min(1.7, Math.min(H, W * 1.3) / 700));
      this.drops = [];
      const n = Math.min(320, Math.round(W * H / 4600));
      for (let i = 0; i < n; i++) {
        const z = Math.random();
        this.drops.push({ x: Math.random() * W * 1.2, y: Math.random() * H, l: (10 + z * 18) * u, v: (560 + z * 520) * u, a: .16 + z * .3 });
      }
    }
    set(on) {
      on = !!on;
      if (on === this.on) return;
      this.on = on;
      cancelAnimationFrame(this.raf);
      if (on) { this.last = 0; this.size(); this.raf = requestAnimationFrame(this.loop); }
      else this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    }
    loop(ts) {
      if (!this.on) return;
      this.raf = requestAnimationFrame(this.loop);
      if (this.last && ts - this.last < 30) return;
      const dt = this.last ? Math.min(.2, (ts - this.last) / 1000) : 0;
      this.last = ts;
      this.size();
      if (!this.reduce) {
        for (const p of this.drops) {
          p.y += p.v * dt; p.x -= p.v * dt * .16;
          if (p.y > this.H + p.l) { p.y = -p.l; p.x = Math.random() * this.W * 1.2; }
        }
      }
      const g = this.g;
      g.setTransform(this.d, 0, 0, this.d, 0, 0);
      g.clearRect(0, 0, this.W, this.H);
      g.lineWidth = Math.max(1, .9 * this.u);
      g.lineCap = 'round';
      for (const p of this.drops) {
        g.strokeStyle = `rgba(214,226,255,${p.a})`;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * .16, p.y - p.l); g.stroke();
      }
    }
  }

  window.NightCity = NightCity;
  window.RainFx = RainFx;
})();
