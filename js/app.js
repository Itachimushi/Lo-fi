/* Steady formula — メイン */
(function () {
  'use strict';

  /* ---------- 小さな道具 ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
  const WD = ['日', '月', '火', '水', '木', '金', '土'];
  const dkey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const weekStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const daysLeft = k => k ? Math.round((fromKey(k) - today0()) / 864e5) : null;
  const hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const UA = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(UA);
  const jdate = (t, y) => { const d = new Date(t); return `${y ? d.getFullYear() + '年' : ''}${d.getMonth() + 1}月${d.getDate()}日(${WD[d.getDay()]})`; };
  function fmtHM(sec) {
    const m = Math.round(sec / 60), h = Math.floor(m / 60), mm = m % 60;
    return h ? `${h}時間${mm ? pad(mm) + '分' : ''}` : `${mm}分`;
  }
  const fmtShort = sec => { const m = Math.round(sec / 60); return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
  const fmtClock = sec => { sec = Math.floor(sec); return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`; };
  const fmtMS = sec => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
  const COLORS = ['#9cc8ff', '#ffb3c8', '#f4d58d', '#8fe0cf', '#d4b5ff', '#b9e08f', '#86d2ff'];

  const YK = window.YTKit, P = YK.P, A = YK.A;
  const VOL_OK = window.LofiAudio.VOL_OK;
  const SY = window.SFSync;
  const okColor = c => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : '';

  /* ---------- 教材のアイコン ---------- */
  const ICONS = {
    book: '本', note: 'ノート', pen: '国語・作文', calc: '計算', math: '数学', flask: '理科・化学', atom: '物理', globe: '地理',
    lang: '語学', temple: '歴史・社会', pc: 'パソコン', code: 'プログラミング', music: '音楽', palette: '美術', chart: '経済・統計', cap: '資格・受験'
  };
  const GUESS = [
    [/英|単語|TOEIC|TOEFL|IELTS|English|語学|韓国語|中国語|フランス語|ドイツ語|スペイン語|リスニング|会話/i, 'lang'],
    [/数学|数[ⅠⅡⅢIABC]|算数|微分|積分|math/i, 'math'],
    [/統計|経済|簿記|会計|FP|株|グラフ/i, 'chart'],
    [/物理|力学|電磁/, 'atom'],
    [/化学|生物|理科|実験|science/i, 'flask'],
    [/歴史|日本史|世界史|公民|政治|倫理|社会|法律|憲法/, 'temple'],
    [/地理|地図|地学/, 'globe'],
    [/プログラ|コード|情報|Python|Java|基本情報|応用情報|エンジニア/i, 'code'],
    [/パソコン|PC|Excel|Word|オフィス|タイピング/i, 'pc'],
    [/音楽|ピアノ|ギター|楽典/, 'music'],
    [/美術|デッサン|絵|デザイン/, 'palette'],
    [/漢字|国語|現代文|古文|漢文|作文|小論文|書道/, 'pen'],
    [/資格|試験|検定|受験|大学|過去問/, 'cap'],
    [/計算|電卓|そろばん/, 'calc'],
    [/ノート|まとめ/, 'note']
  ];
  const guessIcon = t => { for (const [re, id] of GUESS) if (re.test(t || '')) return id; return 'book'; };
  function cleanIcon(ic) {
    if (!ic || typeof ic !== 'object') return null;
    if (ic.t === 'p' && Object.prototype.hasOwnProperty.call(ICONS, ic.v)) return { t: 'p', v: ic.v };
    if (ic.t === 'img' && typeof ic.v === 'string' && ic.v.length < 300000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(ic.v)) return { t: 'img', v: ic.v };
    return null;
  }
  const iconOf = m => (m && m.icon) || { t: 'p', v: guessIcon(m && m.title) };
  function iconHtml(ic, c, cls) {
    return `<span class="mic${cls ? ' ' + cls : ''}" style="--c:${okColor(c) || COLORS[0]}">${ic.t === 'img' ? `<img src="${esc(ic.v)}" alt="">` : `<svg class="i"><use href="#m-${esc(ic.v)}"/></svg>`}</span>`;
  }
  const matIcon = (m, cls) => iconHtml(iconOf(m), m && m.color, cls);

  /* ---------- 達成度のリング ---------- */
  function setRing(el, p) {
    const v = clamp(p || 0, 0, 1) * 100, c = $('.rv', el);
    c.setAttribute('stroke-dasharray', `${v.toFixed(1)} 100`);
    c.style.opacity = v > 0 ? '' : '0';
    el.classList.toggle('hit', p >= 1);
  }
  function ring(p, cls, inner, label) {
    const v = clamp(p || 0, 0, 1) * 100;
    return `<span class="ring${cls ? ' ' + cls : ''}"${label ? ` role="img" aria-label="${esc(label)}"` : ''}><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="rt" cx="20" cy="20" r="16"/><circle class="rv" cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${v.toFixed(1)} 100"${v <= 0 ? ' style="opacity:0"' : ''}/></svg>${inner != null ? `<span class="rin">${inner}</span>` : ''}</span>`;
  }

  /* ---------- データ ---------- */
  // 名前が変わっても前のデータを読めるように、保存先の名前はそのまま
  const KEY = 'lofi-study-v1', RKEY = 'lofi-study-run', IKEY = 'lofi-study-install';
  const BGS = ['city', 'night', 'sea'];
  const KINDS = ['goals', 'mats', 'sessions'];
  const defaults = () => ({
    v: 3,
    settings: { daily: 120, weekly: 600, mode: 'lofi', ytSrc: null, recent: [], lofiVol: 70, rainVol: 60, ytVol: 80, shuffle: false, mat: '', bg: 'city', ytWhere: 'here' },
    su: 0, del: {},
    goals: [], mats: [], sessions: []
  });
  // 取り込んだデータの YouTube 情報は形を確かめてから使う
  function cleanSrc(s) {
    if (!s || typeof s !== 'object') return null;
    const o = { title: typeof s.title === 'string' ? s.title.slice(0, 200) : '', sub: typeof s.sub === 'string' ? s.sub.slice(0, 200) : '', thumb: YK.okThumb(s.thumb) };
    if (s.kind === 'pl' && /^[\w-]{2,80}$/.test(s.list || '')) {
      return Object.assign(o, { kind: 'pl', list: s.list, v: /^[\w-]{11}$/.test(s.v || '') ? s.v : '', start: Math.max(0, Math.floor(s.start) || 0) });
    }
    if (s.kind === 'ids' && Array.isArray(s.ids)) {
      const ids = s.ids.filter(x => /^[\w-]{11}$/.test(x)).slice(0, 200);
      if (ids.length) return Object.assign(o, { kind: 'ids', ids, start: clamp(Math.floor(s.start) || 0, 0, ids.length - 1) });
    }
    return null;
  }
  function normalize(d) {
    const def = defaults();
    if (!d || typeof d !== 'object') return def;
    const st = Object.assign(def.settings, d.settings || {});
    // 前のバージョン（リンクを貼る方式）からの引き継ぎ
    if (st.ytUrl && !st.ytSrc) st.ytSrc = YK.parse(st.ytUrl);
    if (Array.isArray(st.links) && !(st.recent || []).length) {
      st.recent = st.links.map(l => { const p = l && YK.parse(l.url); return p ? Object.assign(p, { title: l.name || '' }) : null; });
    }
    delete st.ytUrl; delete st.links; delete st.rain; delete st.ytPlay;
    st.ytSrc = cleanSrc(st.ytSrc);
    st.recent = (Array.isArray(st.recent) ? st.recent : []).map(cleanSrc).filter(Boolean).slice(0, 15);
    if (!['lofi', 'yt', 'none'].includes(st.mode)) st.mode = 'lofi';
    if (!BGS.includes(st.bg)) st.bg = 'city';
    if (!['app', 'here'].includes(st.ytWhere)) st.ytWhere = 'here';
    const del = {};
    if (d.del && typeof d.del === 'object') for (const k in d.del) { const t = Number(d.del[k]); if (Number.isFinite(t)) del[k] = t; }
    const items = a => (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object' && typeof x.id === 'string');
    const mats = items(d.mats).map(m => {
      const ic = cleanIcon(m.icon);
      if (ic) m.icon = ic; else delete m.icon;
      if (!okColor(m.color)) m.color = COLORS[0];
      return m;
    });
    return {
      v: 3,
      settings: st,
      su: Number(d.su) || 0,
      del,
      goals: items(d.goals),
      mats,
      sessions: items(d.sessions).filter(s => Number.isFinite(s.start) && Number.isFinite(s.dur))
    };
  }
  let D;
  try { D = normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { D = defaults(); }
  let warned = false, T = null;

  // 同期のために、項目ごとに「いつ変えたか（u）」と「いつ消したか（del）」を記録する
  const sigOf = it => { const o = Object.assign({}, it); delete o.u; return SY.canon(o); };
  let snapM = null, snapS = '';
  function takeSnap() {
    snapM = new Map();
    for (const k of KINDS) for (const it of D[k]) snapM.set(k + ':' + it.id, sigOf(it));
    snapS = SY.canon(SY.pickSettings(D.settings));
  }
  takeSnap();
  function stamp() {
    const now = Date.now(), seen = new Set();
    for (const k of KINDS) {
      for (const it of D[k]) {
        const key = k + ':' + it.id;
        seen.add(key);
        if (snapM.get(key) !== sigOf(it)) it.u = now;
      }
    }
    for (const key of snapM.keys()) if (!seen.has(key)) D.del[key.slice(key.indexOf(':') + 1)] = now;
    const ss = SY.canon(SY.pickSettings(D.settings));
    if (ss !== snapS) D.su = now;
    takeSnap();
  }
  function writeLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {
      if (!warned) toast('この端末に保存できませんでした（プライベートブラウズなど）');
      warned = true;
    }
  }
  function save() {
    T = null;
    stamp();
    writeLocal();
    SY.push();
  }
  // 計測中のセッション：{ start, acc(ms), seg(区間の開始ms|null), mat, mode, snd('music'|'rain'|'off'), hold(音を止めている) }
  let R = null;
  try { R = JSON.parse(localStorage.getItem(RKEY)); if (R && !Number.isFinite(R.start)) R = null; } catch (e) { R = null; }
  if (R) {
    if (!['lofi', 'yt', 'none'].includes(R.mode)) R.mode = 'lofi';
    if (!['music', 'rain', 'off'].includes(R.snd)) R.snd = R.mode === 'none' ? 'off' : 'music';
  }
  function saveRun() { try { R ? localStorage.setItem(RKEY, JSON.stringify(R)) : localStorage.removeItem(RKEY); } catch (e) { /* 保存不可 */ } }
  const elapsed = () => R ? (R.acc + (R.seg ? Date.now() - R.seg : 0)) / 1000 : 0;

  // 日ごとの合計（秒）
  function totals() {
    if (T) return T;
    T = {};
    for (const s of D.sessions) { const k = dkey(s.start); T[k] = (T[k] || 0) + s.dur; }
    return T;
  }
  const dayTotal = k => (totals()[k] || 0) + (R && dkey(R.start) === k ? elapsed() : 0);
  function rangeTotal(from, days) { let s = 0; for (let i = 0; i < days; i++) s += dayTotal(dkey(addDays(from, i))); return s; }
  function streak() {
    let d = today0(), n = 0;
    if (dayTotal(dkey(d)) < 60) d = addDays(d, -1);
    while (dayTotal(dkey(d)) >= 60) { n++; d = addDays(d, -1); }
    return n;
  }
  const matById = id => D.mats.find(m => m.id === id);
  const goalById = id => D.goals.find(g => g.id === id);
  const matDue = m => m.due || (goalById(m.goal) || {}).due || '';
  const matPct = m => m.total > 0 ? clamp(m.cur / m.total, 0, 1) : 0;
  const unitOf = m => (m && m.unit) || 'ページ';

  /* ---------- トースト・ダイアログ ---------- */
  const toastEl = $('#toast');
  const POP = typeof toastEl.showPopover === 'function';
  if (POP) toastEl.popover = 'manual'; // ダイアログを開いていても上に出す
  let toastT;
  function toast(msg, label, fn) {
    const el = toastEl;
    el.innerHTML = `<span>${esc(msg)}</span>${label ? `<button type="button">${esc(label)}</button>` : ''}`;
    if (label) el.querySelector('button').onclick = () => hideToast(fn);
    if (POP) {
      try { el.hidePopover(); } catch (e) { /* 無視 */ }
      try { el.showPopover(); } catch (e) { /* 無視 */ }
    }
    el.classList.remove('on');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    clearTimeout(toastT);
    toastT = setTimeout(() => hideToast(), label ? 6000 : 2800);
  }
  function hideToast(fn) {
    clearTimeout(toastT);
    toastEl.classList.remove('on');
    if (POP) toastT = setTimeout(() => { try { toastEl.hidePopover(); } catch (e) { /* 無視 */ } }, 300);
    if (fn) fn();
  }
  const dlg = $('#dlg');
  let dlgCancel = null;
  function openDlg(html, onCancel) {
    $('#dlgBody').innerHTML = html;
    const h = $('#dlgBody h2');
    if (h) { h.tabIndex = -1; h.autofocus = true; }
    dlgCancel = onCancel || null;
    if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } }
    const f = $('#dlgBody [data-focus]');
    if (f && !f.closest('[hidden]') && matchMedia('(pointer:fine)').matches) f.focus(); else dlg.scrollTop = 0;
  }
  function closeDlg() { dlgCancel = null; if (dlg.open) dlg.close(); }
  dlg.addEventListener('cancel', e => { if (dlgCancel) { e.preventDefault(); dlgCancel(); } });
  dlg.addEventListener('click', e => { if (e.target === dlg && !dlgCancel) closeDlg(); });
  // 2回押しで確定するボタン
  function armed(btn, label, fn) {
    if (btn.dataset.armed) { fn(); return; }
    const old = btn.textContent;
    btn.dataset.armed = '1'; btn.textContent = label; btn.classList.add('armed');
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = old; btn.classList.remove('armed'); } }, 3500);
  }
  function undoable(msg, snap) {
    toast(msg, '元に戻す', () => { D = normalize(JSON.parse(snap)); save(); render(); });
  }

  /* ---------- 背景（イラストの夜景・夜の街・昼の海） ---------- */
  const bgCity = new window.NightCity($('#bgCity'), 0, { moonY: .09, fps: 8, meteors: false });
  const focusCity = new window.NightCity($('#focusCity'), 7, { fps: 30 });
  const rainFx = new window.RainFx($('#focusRain'));
  const BG = {
    city: { name: 'イラストの夜景', sub: '星と窓の灯り・流れ星が動きます', theme: '#0b1638' },
    night: { name: '夜の街', sub: '写真', theme: '#0b1430' },
    sea: { name: '昼の海', sub: '写真', theme: '#2d6f9a' }
  };
  // 写真の出典（Wikimedia Commons・CC BY-SA 4.0。縮小・トリミングして使っています）
  const CREDITS = {
    night: { title: 'Hong Kong Harbour Night 2019', author: 'Benh LIEU SONG', url: 'https://commons.wikimedia.org/wiki/File:Hong_Kong_Harbour_Night_2019-06-11.jpg' },
    sea: { title: 'Nosy Iranja, Madagascar', author: 'Diego Delso', url: 'https://commons.wikimedia.org/wiki/File:Nosy_Iranja,_Madagascar,_2025-09-17,_DD_21.jpg' }
  };
  const bgNow = () => BGS.includes(D.settings.bg) ? D.settings.bg : 'city';
  function applyBg() {
    const bg = bgNow();
    document.body.dataset.bg = bg;
    focus.dataset.bg = bg;
    const tm = document.querySelector('meta[name=theme-color]');
    if (tm) tm.content = BG[bg].theme;
    if (bg === 'city' && !focusOpen) bgCity.start(); else bgCity.stop();
    applyLayout();
  }
  function setBg(bg) {
    if (!BGS.includes(bg) || bg === D.settings.bg) return;
    D.settings.bg = bg; save();
    applyBg();
    if (view === 'settings') renderBgPick();
  }

  /* ---------- 音 ---------- */
  const radio = new window.LofiRadio();
  const rain = new window.RainSound();
  radio.setVol(D.settings.lofiVol / 100);
  rain.setVol(D.settings.rainVol / 100);
  P.setShuffle(D.settings.shuffle);

  const focus = $('#focus');
  let focusOpen = false, apT, idleT, wake = null, pollT, ytFT, ytOwnT = 0;

  const audible = () => !!(R && focusOpen && !R.hold && R.snd !== 'off');
  const wantLofi = () => audible() && R.snd === 'music' && R.mode === 'lofi';
  const wantRain = () => audible() && R.snd === 'rain';
  const wantYT = () => audible() && R.snd === 'music' && R.mode === 'yt';
  const raining = () => !!(R && R.snd === 'rain' && !R.hold);

  // いまの状態に合わせて、Lo-fi・雨音・YouTube を鳴らしたり止めたりする
  function applySound() {
    if (wantRain()) { if (!rain.want) rain.play(); } else if (rain.want) rain.pause();
    if (wantLofi()) { if (!radio.want) radio.play(); } else if (radio.want) radio.pause();
    if (wantYT()) ytOn(); else ytOff();
    applyLayout();
    updSoundUI();
    updMedia();
  }
  function setSnd(v) {
    if (!R) return;
    if (v === 'music' && R.mode === 'none') v = 'off';
    if (v === 'rain' && R.snd !== 'rain') R.before = R.snd;
    R.snd = v; R.hold = false;
    saveRun();
    applySound();
  }
  // 雨ボタン：音楽を止めて雨音だけにする／もう一度押すと元の音楽に戻る
  function toggleRain() {
    if (!R) return;
    if (R.snd === 'rain' && !R.hold) setSnd(R.before === 'music' ? 'music' : 'off');
    else setSnd('rain');
  }
  // 音楽ボタン：雨音のときは雨を止めて音楽に戻す
  function toggleMusic() {
    if (!R || R.mode === 'none') return;
    const on = !(R.snd === 'music' && !R.hold), ext = R.mode === 'yt' && extPlay() && !!D.settings.ytSrc, before = R.ext;
    setSnd(on ? 'music' : 'off');
    // YouTube Music アプリの再生は、このアプリからは止めたり再開したりできない
    if (ext && on && R.ext === before) toast('YouTube Music アプリで再生を続けてください（「YouTube Music で再生」を押しても開けます）');
    else if (ext && !on) toast('YouTube Music の再生は、YouTube Music アプリかロック画面で止めてください');
  }
  function stopAllSound() {
    if (rain.want) rain.pause();
    if (radio.want) radio.pause();
    ytOff();
  }

  // YouTube Music
  // 再生のしかた：here = このアプリの中のプレーヤー（はじめはこちら）／ app = YouTube Music アプリを開いて流す（自分のアカウント。Premium なら広告なし）
  // （アプリの中のプレーヤーには、iPhone の Safari などでは YouTube のログインが届かないので、Premium でも広告が出ることがある）
  const extPlay = () => D.settings.ytWhere === 'app';
  const gesture = () => !navigator.userActivation || navigator.userActivation.isActive;
  function ytmUrl(s) {
    const q = new URLSearchParams();
    const v = firstId(s);
    if (v) q.set('v', v);
    if (s.kind === 'pl') q.set('list', s.list);
    return 'https://music.youtube.com/watch?' + q.toString();
  }
  // Android は YouTube Music アプリを直接開く（入っていなければブラウザで開く）。iPhone・パソコンはリンクで開く
  function ytmHref(s) {
    const u = ytmUrl(s);
    return isAndroid ? `intent://${u.slice(8)}#Intent;scheme=https;package=com.google.android.apps.youtube.music;S.browser_fallback_url=${encodeURIComponent(u)};end` : u;
  }
  const ytmTarget = () => isAndroid ? '' : ' target="_blank" rel="noopener"';
  function openYTM(s) {
    const href = ytmHref(s);
    if (isAndroid) { location.href = href; return; }
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  // YouTube Music アプリで流す：選んだものが変わったときだけ（押したときに）アプリを開く。アプリの中のプレーヤーは使わない
  function extOn(src) {
    if (P.ready && P.playing()) P.pause();
    const k = YK.key(src);
    if (focus.dataset.ytm !== k) { focus.dataset.ytm = k; setTrack(srcTitle(src), srcSub(src)); setArt(firstId(src)); }
    const o = $('#fOpen');
    o.href = ytmHref(src);
    if (isAndroid) o.removeAttribute('target'); else o.target = '_blank';
    if (R && R.ext !== k && gesture()) { R.ext = k; saveRun(); openYTM(src); return true; }
    return false;
  }
  function ytOn() {
    const src = D.settings.ytSrc;
    if (!src) { setTrack('流す曲が選ばれていません', '「曲を選ぶ」から選んでください'); setArt(''); focus.removeAttribute('data-ytm'); return; }
    if (extPlay()) { extOn(src); return; }
    focus.removeAttribute('data-ytm');
    clearInterval(ytFT);
    ytOwnT = Date.now();
    const fresh = P.key !== YK.key(src);
    if (fresh) { setTrack(src.title || '読み込み中…', src.title ? srcSub(src) : ''); setArt(firstId(src)); }
    P.vol(D.settings.ytVol);
    P.set(src, true).then(() => {
      if (!wantYT()) { P.pause(); return; }
      P.vol(D.settings.ytVol); P.play(); watchAutoplay();
    }, () => {
      if (wantYT()) setTrack('YouTube Music を読み込めませんでした', 'ネット接続を確かめるか、Lo-fi に切り替えてください');
    });
  }
  function ytOff() {
    clearTimeout(apT);
    tapHint(false);
    peek(false);
    P.hold = false;
    if (P.pending) P.pending.autoplay = false;
    if (!P.ready) return;
    const st = P.stateNow();
    if (st !== 1 && st !== 3) { if (st === -1 || st === 5 || st === 2) return; P.pause(); return; }
    ytOwnT = Date.now();
    // 少しずつ音を小さくしてから止める
    clearInterval(ytFT);
    let v = D.settings.ytVol;
    const step = Math.max(4, v / 6);
    ytFT = setInterval(() => {
      v -= step;
      if (v <= 0) { clearInterval(ytFT); P.pause(); setTimeout(() => P.call('setVolume', D.settings.ytVol), 120); }
      else P.call('setVolume', v);
    }, 28);
  }
  function watchAutoplay() {
    clearTimeout(apT);
    apT = setTimeout(() => { if (wantYT() && !P.playing()) tapHint(true); }, 3500);
  }
  // 音が出ないとき（ブラウザが自動再生を止めたとき）だけ、隠しているプレーヤーを前に出して ▶ を押してもらう
  function tapHint(on) {
    $('#ytTap').hidden = !on;
    focus.classList.toggle('tapme', !!on);
  }
  // このアプリの中で流すとき：ジャケット写真をタップするとプレーヤーを出す（広告の「スキップ」を押せるように）
  let peekT = 0;
  function peek(on) {
    clearTimeout(peekT);
    focus.classList.toggle('peek', !!on);
    $('#fPeekBar').hidden = !on;
    if (on) peekT = setTimeout(() => peek(false), 30000);
  }
  const firstId = s => !s ? '' : s.kind === 'ids' ? s.ids[s.start || 0] : s.v || '';
  function srcThumb(s) { return s ? (YK.okThumb(s.thumb) || YK.thumb(firstId(s))) : ''; }
  function srcTitle(s) { return s.title || (s.kind === 'pl' ? (s.list.startsWith('RD') ? 'ミックス' : 'プレイリスト') : '1曲'); }
  function srcSub(s) { return s.sub || (s.kind === 'pl' ? 'プレイリスト' : s.ids.length > 1 ? `${s.ids.length}曲` : '曲'); }

  P.on.track = t => {
    setTrack(t.title || '再生中の曲', t.artist);
    setArt(t.id);
    const s = D.settings.ytSrc;
    if (s && !s.title && t.title && YK.key(s) === P.key) {
      const multi = s.kind === 'pl' || s.ids.length > 1;
      s.title = t.title + (multi ? ' ほか' : '');
      if (!s.thumb) s.thumb = YK.thumb(t.id);
      const r = D.settings.recent.find(x => YK.key(x) === YK.key(s));
      if (r) { r.title = s.title; r.thumb = s.thumb; }
      save(); renderPick();
    }
    updMedia();
    if (ytDlg.open && ytTab === 'now') renderYt();
  };
  P.on.state = s => {
    if (s === 1) tapHint(false);
    // プレーヤーを直接タップして再生・停止したとき
    if (R && R.mode === 'yt' && focusOpen && Date.now() - ytOwnT > 1500) {
      if (s === 1 && !wantYT() && R.seg) setSnd('music');
      else if (s === 2 && wantYT()) { R.snd = 'off'; saveRun(); applySound(); }
    }
    updSoundUI();
  };
  P.on.error = (msg, skip) => {
    if (skip) toast(msg + '。次の曲へ進みます');
    else { setTrack(msg, '別の曲を選ぶか、Lo-fi に切り替えてください'); setArt(''); }
  };

  // Lo-fi・雨音の <audio> が、電話などで外から止められたとき
  function outsidePause(f) {
    return () => {
      if (!f.want || f.a.ended || document.hidden || !R || R.hold) return;
      setTimeout(() => { if (f.want && f.a.paused && !f.a.ended && R) { R.snd = 'off'; saveRun(); applySound(); } }, 400);
    };
  }
  radio.a.addEventListener('pause', outsidePause(radio));
  rain.a.addEventListener('pause', outsidePause(rain));
  const blocked = err => {
    if (err && err.name === 'AbortError') return;
    if (R) { R.snd = 'off'; saveRun(); applySound(); }
    toast('音を出せませんでした。もう一度、音楽か雨音のボタンを押してください');
  };
  radio.onblocked = blocked; rain.onblocked = blocked;
  radio.onchange = () => {
    if (wantLofi() && !radio.want) { R.snd = 'off'; saveRun(); toast('この端末では Lo-fi を作れませんでした'); applySound(); return; }
    updSoundUI(); updMedia();
  };

  /* ---------- ロック画面・通知の操作（Media Session） ---------- */
  const MS = 'mediaSession' in navigator ? navigator.mediaSession : null;
  function msHandler(a, fn) { try { MS.setActionHandler(a, fn); } catch (e) { /* 対応していない */ } }
  if (MS) {
    msHandler('play', () => { if (!R) return; if (!R.seg) togglePause(); else { R.hold = false; if (R.snd === 'off') R.snd = R.mode === 'none' ? 'rain' : 'music'; saveRun(); applySound(); } });
    msHandler('pause', () => { if (!R) return; if (R.seg) togglePause(); else { R.hold = true; saveRun(); applySound(); } });
    msHandler('stop', () => { if (R && R.seg) togglePause(); });
  }
  function updMedia() {
    if (!MS) return;
    let kind = !R || R.snd === 'off' ? '' : R.snd === 'rain' ? 'rain' : R.mode;
    if (kind === 'yt' && extPlay()) kind = '';
    if (!kind || kind === 'none') { MS.playbackState = 'none'; return; }
    const art = [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }];
    let title = 'Lo-fi', artist = 'Steady formula';
    if (kind === 'rain') title = '雨音';
    else if (kind === 'lofi') title = radio.loading ? 'Lo-fi を準備中…' : radio.title;
    else {
      title = $('#fTitle').textContent || 'YouTube Music';
      artist = $('#fArtist').textContent || 'YouTube Music';
      if (P.vid) art.unshift({ src: `https://i.ytimg.com/vi/${P.vid}/hqdefault.jpg`, sizes: '480x360', type: 'image/jpeg' });
    }
    const key = [kind, title, artist, art[0].src].join('|');
    if (key !== updMedia.k) {
      updMedia.k = key;
      try { MS.metadata = new window.MediaMetadata({ title, artist, album: 'Steady formula', artwork: art }); } catch (e) { /* 無視 */ }
      msHandler('nexttrack', kind === 'lofi' ? () => radio.advance() : kind === 'yt' ? () => P.next() : null);
      msHandler('previoustrack', kind === 'yt' ? () => P.prev() : null);
    }
    MS.playbackState = audible() ? 'playing' : 'paused';
  }

  /* ---------- 勉強中の画面 ---------- */
  const MODE_NAME = { lofi: 'Lo-fi', yt: 'YouTube Music', none: '音楽なし' };
  const curMode = () => R ? R.mode : D.settings.mode;
  function nextMode(m) { const o = ['lofi', 'yt', 'none']; return o[(o.indexOf(m) + 1) % o.length]; }

  function applyLayout() {
    const mode = curMode(), rn = raining(), bg = bgNow();
    focus.classList.remove('m-lofi', 'm-yt', 'm-none');
    focus.classList.add('m-' + mode);
    focus.classList.toggle('raining', rn);
    focus.classList.toggle('ext', extPlay());
    focusCity.setRain(rn);
    const scene = focusOpen && (mode !== 'yt' || rn);
    if (scene && bg === 'city') focusCity.start(); else focusCity.stop();
    rainFx.set(scene && rn && bg !== 'city');
    const nx = nextMode(mode);
    $('#cSwapLbl').textContent = `${MODE_NAME[nx]}に切替`;
    $('#cSwap').setAttribute('aria-label', $('#cSwapLbl').textContent);
    const nb = BGS[(BGS.indexOf(bg) + 1) % BGS.length];
    $('#cBg').setAttribute('aria-label', `背景：${BG[bg].name}（押すと${BG[nb].name}）`);
    $('#cBg').title = $('#cBg').getAttribute('aria-label');
  }

  function updSoundUI() {
    if (!R) return;
    const musicOn = R.snd === 'music' && !R.hold && R.mode !== 'none';
    const cm = $('#cMusic');
    cm.disabled = R.mode === 'none';
    cm.setAttribute('aria-pressed', String(musicOn));
    $('use', cm).setAttribute('href', musicOn ? '#i-music' : '#i-music-off');
    $('span', cm).textContent = musicOn ? '音楽：オン' : '音楽：オフ';
    const rn = raining();
    $('#cRain').setAttribute('aria-pressed', String(rn));
    $('#cRain span').textContent = rn ? '雨音：オン' : '雨音';
    $('#cShuf').setAttribute('aria-pressed', String(D.settings.shuffle));
    $('#cNext').disabled = !musicOn || (R.mode === 'lofi' && (radio.loading || radio.tracks.length < 1));
    $('#cPrev').disabled = !musicOn;
    // 音量のつまみは、いま鳴っている音のもの
    const cv = $('#cVol');
    cv.value = rn ? D.settings.rainVol : R.mode === 'yt' ? D.settings.ytVol : D.settings.lofiVol;
    cv.disabled = !rn && R.mode === 'none';
    // 上のチップ：いま流れている音
    const chip = $('#fSound');
    let label = '';
    if (rn) label = '雨音';
    else if (musicOn && R.mode === 'lofi') label = radio.loading ? 'Lo-fi を準備中…' : radio.title;
    chip.hidden = !label;
    chip.textContent = label;
  }

  function setTrack(title, artist) {
    $('#fTitle').textContent = title || '';
    $('#fArtist').textContent = artist || '';
  }
  let artReq = 0;
  function setArt(id) {
    const n = ++artReq;
    if (!id) { focus.style.removeProperty('--art'); focus.classList.remove('has-art', 'lb'); return; }
    const q = [['maxresdefault', 0], ['hq720', 0], ['sddefault', 1], ['hqdefault', 1]];
    const tryAt = i => {
      if (i >= q.length) { if (n === artReq) focus.classList.remove('has-art'); return; }
      const url = `https://i.ytimg.com/vi/${id}/${q[i][0]}.jpg`;
      const img = new Image();
      img.onload = () => {
        if (n !== artReq) return;
        if (img.naturalWidth <= 120) { tryAt(i + 1); return; }
        focus.style.setProperty('--art', `url("${url}")`);
        focus.classList.add('has-art');
        focus.classList.toggle('lb', !!q[i][1]);
      };
      img.onerror = () => { if (n === artReq) tryAt(i + 1); };
      img.src = url;
    };
    tryAt(0);
  }

  function openFocus() {
    focusOpen = true;
    focus.classList.add('on');
    focus.setAttribute('aria-hidden', 'false');
    document.body.classList.add('focusing');
    bgCity.stop();
    tapHint(false);
    if (R.mode === 'yt' && !P.key) {
      const s = D.settings.ytSrc;
      if (s) { setTrack(srcTitle(s), srcSub(s)); setArt(firstId(s)); } else setTrack('流す曲が選ばれていません', '「曲を選ぶ」から選んでください');
    }
    applySound();
    updFocus(true);
    poke();
    requestWake();
    clearInterval(pollT);
    pollT = setInterval(pollYT, 500);
  }
  function closeFocus() {
    focusOpen = false;
    peek(false);
    focus.classList.remove('on', 'idle', 'raining');
    focus.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('focusing');
    focusCity.stop();
    rainFx.set(false);
    clearInterval(pollT);
    releaseWake();
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* 無視 */ }
    route();
  }

  // 再生位置のバー
  let seeking = false, pollN = 0;
  function pollYT() {
    if (!focusOpen || curMode() !== 'yt' || !P.ready || extPlay()) return;
    if (++pollN % 4 === 0) P.track();
    const cur = P.time(), dur = P.dur();
    $('#ytDur').textContent = fmtMS(dur);
    if (!seeking) {
      $('#ytCur').textContent = fmtMS(cur);
      $('#ytSeek').value = dur ? Math.round(cur / dur * 1000) : 0;
    }
  }
  $('#ytSeek').addEventListener('input', e => { seeking = true; $('#ytCur').textContent = fmtMS(e.target.value / 1000 * P.dur()); });
  $('#ytSeek').addEventListener('change', e => { seeking = false; const d = P.dur(); if (d) P.seek(e.target.value / 1000 * d); });

  async function requestWake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; }
  }
  function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* 無視 */ } wake = null; }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (focusOpen) { requestWake(); updSoundUI(); updFocus(true); }
    else if (view === 'home') tickHome(true);
  });

  function poke() {
    focus.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (focusOpen && !dlg.open && !ytDlg.open && R && R.seg) focus.classList.add('idle'); }, 6000);
  }
  ['pointermove', 'pointerdown', 'keydown'].forEach(ev => focus.addEventListener(ev, poke, { passive: true }));

  function updFocus(force) {
    if (!focusOpen) return;
    const now = new Date();
    const sec = now.getSeconds();
    if (force || sec !== updFocus.s) {
      updFocus.s = sec;
      $('#fTime').innerHTML = `${pad(now.getHours())}:${pad(now.getMinutes())}<small>:${pad(sec)}</small>`;
      $('#fDate').textContent = jdate(now, true);
      $('#fEl').textContent = fmtClock(elapsed());
      const tk = dkey(now), tot = dayTotal(tk), goal = D.settings.daily * 60;
      $('#fToday').textContent = goal ? `${fmtHM(tot)} / ${fmtHM(goal)}` : fmtHM(tot);
      const p = goal ? tot / goal : 0;
      setRing($('#fRing'), p);
      $('#fPct').textContent = goal ? Math.floor(p * 100) + '%' : '—';
      // 計測中に今日の目標に届いたら、ひとこと知らせる
      if (goal && tot >= goal && updFocus.hitDay !== tk) {
        if (updFocus.hitDay !== undefined && updFocus.prevTot < goal) toast('今日の目標を達成しました！');
        updFocus.hitDay = tk;
      }
      if (updFocus.hitDay === undefined) updFocus.hitDay = '';
      updFocus.prevTot = tot;
    }
    const m = R && matById(R.mat);
    const fm = $('#fMat');
    const fk = m ? m.id + '|' + m.title + '|' + (m.icon ? m.icon.v.length + m.icon.v.slice(-12) : '') + m.color : '';
    if (fm.dataset.k !== fk) { fm.dataset.k = fk; fm.innerHTML = m ? `${matIcon(m, 'sm')}<span>${esc(m.title)}</span>` : ''; }
    const paused = R && !R.seg;
    $('#fState').hidden = !paused;
    focus.classList.toggle('paused', !!paused);
    $('#cPause use').setAttribute('href', paused ? '#i-play' : '#i-pause');
    $('#cPause span').textContent = paused ? '再開' : '一時停止';
  }

  function togglePause() {
    if (!R) return;
    if (R.seg) { R.acc += Date.now() - R.seg; R.seg = null; R.hold = true; }
    else { R.seg = Date.now(); R.hold = false; }
    saveRun(); applySound(); updFocus(true); poke();
  }

  let startAfterPick = false;
  function startStudy() {
    if (!R) {
      const mode = D.settings.mode;
      if (mode === 'yt' && !D.settings.ytSrc) {
        toast('流す曲を選んでください');
        openYt();
        startAfterPick = true;
        return;
      }
      const mat = $('#sMat').value;
      D.settings.mat = mat;
      save();
      R = { start: Date.now(), acc: 0, seg: Date.now(), mat, mode, snd: mode === 'none' ? 'off' : 'music', hold: false };
      saveRun();
    } else if (R.seg) R.hold = false;
    openFocus();
  }

  function endStudy() {
    if (!R) return;
    const was = { seg: !!R.seg, hold: !!R.hold };
    if (R.seg) { R.acc += Date.now() - R.seg; R.seg = null; }
    R.hold = true;
    saveRun(); applySound();
    updFocus(true);
    sessionDlg({ run: true, was });
  }
  function finishRun() {
    R = null; saveRun();
    stopAllSound();
    if (MS) MS.playbackState = 'none';
    closeFocus();
  }

  /* ---------- 記録ダイアログ ---------- */
  function matOptions(sel, includeDone) {
    const list = D.mats.filter(m => includeDone || !m.done || m.id === sel);
    return `<option value="">教材なし</option>` + list.map(m => `<option value="${esc(m.id)}"${m.id === sel ? ' selected' : ''}>${esc(m.title)}</option>`).join('');
  }
  function sessionDlg(o) {
    const s = o.id ? D.sessions.find(x => x.id === o.id) : null;
    const start = o.run ? R.start : s ? s.start : Date.now() - 3600e3;
    const dur = o.run ? Math.max(1, Math.round(elapsed() / 60)) : s ? Math.max(1, Math.round(s.dur / 60)) : 60;
    const mat = o.run ? R.mat : s ? s.mat : D.settings.mat;
    const m = matById(mat);
    const p0 = s ? s.p0 : m ? m.cur : '';
    const p1 = s ? s.p1 : '';
    const title = o.run ? 'おつかれさまでした' : s ? '記録を編集' : '記録を追加';
    openDlg(`
      <form id="sf" class="df">
        <h2>${title}</h2>
        ${o.run ? `<p class="dl-big">${fmtClock(elapsed())}</p>` : ''}
        <div class="row2">
          <label class="fld"><span>日付</span><input type="date" id="dDate" value="${dkey(start)}" required></label>
          <label class="fld"><span>開始時刻</span><input type="time" id="dStart" value="${hm(start)}" required></label>
        </div>
        <label class="fld"><span>勉強時間</span><span class="unit"><input type="number" id="dDur" min="1" max="1440" inputmode="numeric" value="${dur}" required><em>分</em></span></label>
        <label class="fld"><span>教材</span><select id="dMat">${matOptions(mat)}</select></label>
        <div class="fld" id="dPages">
          <span>進んだところ <em id="dUnit"></em></span>
          <div class="pp">
            <input type="number" id="dP0" min="0" inputmode="numeric" placeholder="はじめ" value="${esc(p0 ?? '')}" aria-label="はじめのページ">
            <span>→</span>
            <input type="number" id="dP1" min="0" inputmode="numeric" placeholder="おわり" value="${esc(p1 ?? '')}" aria-label="おわりのページ"${o.run ? ' data-focus' : ''}>
          </div>
          <div class="chips">${[1, 5, 10, 20].map(n => `<button type="button" data-add="${n}">+${n}</button>`).join('')}</div>
          <small class="hint" id="dInfo"></small>
        </div>
        <label class="fld"><span>メモ</span><textarea id="dMemo" rows="2" placeholder="できたこと・次にやること">${esc(s ? s.memo : '')}</textarea></label>
        <div class="acts">
          ${o.run ? '<button type="button" class="btn ghost" data-act="back">勉強に戻る</button><button type="button" class="btn ghost danger" data-act="discard">記録しない</button>'
            : s ? '<button type="button" class="btn ghost danger" data-act="del">削除</button><button type="button" class="btn ghost" data-act="cancel">キャンセル</button>'
              : '<button type="button" class="btn ghost" data-act="cancel">キャンセル</button>'}
          <button type="submit" class="btn primary">保存</button>
        </div>
      </form>`, o.run ? back : null);

    const f = $('#sf');
    const refresh = () => {
      const mm = matById($('#dMat').value);
      $('#dPages').hidden = !mm;
      $('#dUnit').textContent = mm ? `（${unitOf(mm)}・全${mm.total}）` : '';
      const a = num($('#dP0').value), b = num($('#dP1').value);
      let info = '';
      if (mm && a != null && b != null) {
        info = b >= a ? `+${b - a}${unitOf(mm)}` : 'おわりがはじめより小さくなっています';
        if (b > mm.total) info += `（全${mm.total}${unitOf(mm)}を超えています）`;
      } else if (mm) info = `いまの位置：${mm.cur} / ${mm.total}${unitOf(mm)}`;
      $('#dInfo').textContent = info;
    };
    $('#dMat').onchange = () => {
      const mm = matById($('#dMat').value);
      if (!s) { $('#dP0').value = mm ? mm.cur : ''; $('#dP1').value = ''; }
      refresh();
    };
    f.oninput = refresh;
    $$('[data-add]', f).forEach(b => b.onclick = () => {
      const a = num($('#dP0').value) || 0, c = num($('#dP1').value);
      $('#dP1').value = (c != null ? c : a) + Number(b.dataset.add);
      refresh();
    });
    refresh();
    function back() {
      closeDlg();
      if (R) {
        if (o.was.seg) R.seg = Date.now();
        R.hold = o.was.hold;
        saveRun(); applySound();
      }
      updFocus(true); poke();
    }
    f.onclick = e => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'back') back();
      else if (a === 'cancel') closeDlg();
      else if (a === 'discard') armed(act, 'もう一度押すと破棄', () => { closeDlg(); finishRun(); toast('今回の記録は保存しませんでした'); });
      else if (a === 'del') armed(act, 'もう一度押すと削除', () => {
        const snap = JSON.stringify(D);
        D.sessions = D.sessions.filter(x => x.id !== s.id);
        save(); closeDlg(); render(); undoable('記録を削除しました', snap);
      });
    };
    f.onsubmit = e => {
      e.preventDefault();
      const st = new Date(`${$('#dDate').value}T${$('#dStart').value}`).getTime();
      const mins = num($('#dDur').value);
      if (!Number.isFinite(st) || !mins || mins <= 0) { toast('日付・時刻・時間を確認してください'); return; }
      const matId = $('#dMat').value, mm = matById(matId);
      let a = mm ? num($('#dP0').value) : null, b = mm ? num($('#dP1').value) : null;
      if (a != null && b != null && b < a) { toast('おわりのページを確認してください'); return; }
      if (a == null && b != null && mm) a = mm.cur;
      const rec = s || { id: uid() };
      Object.assign(rec, { start: st, end: st + mins * 60e3, dur: Math.round(mins * 60), mat: matId, p0: a, p1: b, memo: $('#dMemo').value.trim() });
      if (o.run) rec.music = R.mode;
      if (!s) D.sessions.push(rec);
      D.sessions.sort((x, y) => x.start - y.start);
      let msg = o.run ? `${fmtHM(rec.dur)} を記録しました` : '保存しました';
      if (mm && b != null && b > mm.cur) {
        const was = mm.cur;
        mm.cur = b;
        if (was < mm.total && b >= mm.total) msg += `。「${mm.title}」を最後まで終えました！`;
      }
      save(); closeDlg();
      if (o.run) finishRun(); else render();
      toast(msg);
    };
  }

  /* ---------- 目標・教材ダイアログ ---------- */
  function goalDlg(id) {
    const g = id ? goalById(id) : null;
    openDlg(`
      <form id="gf" class="df">
        <h2>${g ? '目標を編集' : '目標を追加'}</h2>
        <label class="fld"><span>目標</span><input id="gTitle" data-focus required maxlength="60" placeholder="例：英検2級に合格する" value="${esc(g ? g.title : '')}"></label>
        <label class="fld"><span>期限</span><input type="date" id="gDue" value="${esc(g ? g.due : '')}"></label>
        <label class="fld"><span>メモ</span><textarea id="gNote" rows="2" placeholder="試験日・目標点など">${esc(g ? g.note : '')}</textarea></label>
        <div class="acts">
          ${g ? '<button type="button" class="btn ghost danger" data-act="del">削除</button>' : ''}
          <button type="button" class="btn ghost" data-act="cancel">キャンセル</button>
          <button type="submit" class="btn primary">保存</button>
        </div>
      </form>`);
    const f = $('#gf');
    f.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'cancel') closeDlg();
      if (b.dataset.act === 'del') armed(b, 'もう一度押すと削除', () => {
        const snap = JSON.stringify(D);
        D.goals = D.goals.filter(x => x.id !== id);
        D.mats.forEach(m => { if (m.goal === id) m.goal = ''; });
        save(); closeDlg(); render(); undoable('目標を削除しました（教材は残っています）', snap);
      });
    };
    f.onsubmit = e => {
      e.preventDefault();
      const t = $('#gTitle').value.trim();
      if (!t) return;
      const rec = g || { id: uid() };
      Object.assign(rec, { title: t, due: $('#gDue').value, note: $('#gNote').value.trim() });
      if (!g) D.goals.push(rec);
      save(); closeDlg(); render(); toast('保存しました');
    };
  }

  // 写真ライブラリの画像を、正方形の小さなアイコンにする（同期しやすい大きさ）
  async function iconFromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = url; });
      const w = img.naturalWidth, h = img.naturalHeight, sz = Math.min(w, h);
      if (!sz) throw new Error('empty');
      const OUT = 160;
      let src = img, sx = (w - sz) / 2, sy = (h - sz) / 2, ss = sz;
      // 大きな写真は半分ずつ縮めて、ギザギザを防ぐ
      while (ss > OUT * 2) {
        const n = Math.round(ss / 2), c = document.createElement('canvas');
        c.width = c.height = n;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(src, sx, sy, ss, ss, 0, 0, n, n);
        src = c; sx = 0; sy = 0; ss = n;
      }
      const c = document.createElement('canvas');
      c.width = c.height = OUT;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, sx, sy, ss, ss, 0, 0, OUT, OUT);
      return c.toDataURL('image/jpeg', .84);
    } finally { URL.revokeObjectURL(url); }
  }

  function matDlg(id, goalId) {
    const m = id ? matById(id) : null;
    const units = ['ページ', '問', '章', '課', '語', '講'];
    let icon = m && m.icon ? m.icon : null;
    let color = m ? okColor(m.color) || COLORS[0] : COLORS[D.mats.length % COLORS.length];
    openDlg(`
      <form id="mf" class="df">
        <h2>${m ? '教材を編集' : '教材を追加'}</h2>
        <div class="mtop">
          <span id="icPrev" class="icprev"></span>
          <label class="fld"><span>教材の名前</span><input id="mTitle" data-focus required maxlength="60" placeholder="例：英単語帳" value="${esc(m ? m.title : '')}"></label>
        </div>
        <div class="fld icp">
          <span>アイコン</span>
          <div class="icgrid" id="icGrid" role="radiogroup" aria-label="アイコン">
            ${Object.keys(ICONS).map(k => `<button type="button" role="radio" data-ic="${k}" aria-label="${esc(ICONS[k])}" title="${esc(ICONS[k])}"><svg class="i"><use href="#m-${k}"/></svg></button>`).join('')}
          </div>
          <div class="icrow">
            <label class="btn sm"><svg class="i"><use href="#i-image"/></svg>写真から選ぶ<input type="file" id="icFile" accept="image/*" hidden></label>
            <div class="swatches" id="icCol" role="radiogroup" aria-label="色">
              ${COLORS.map(c => `<button type="button" role="radio" data-col="${c}" style="--c:${c}" aria-label="色 ${c}"></button>`).join('')}
            </div>
          </div>
        </div>
        <div class="row2">
          <label class="fld"><span>全体の量</span><input id="mTotal" type="number" min="1" inputmode="numeric" required value="${m ? m.total : ''}" placeholder="例：320"></label>
          <label class="fld"><span>単位</span><input id="mUnit" list="unitList" maxlength="8" value="${esc(m ? unitOf(m) : 'ページ')}"></label>
        </div>
        <datalist id="unitList">${units.map(u => `<option value="${u}">`).join('')}</datalist>
        <label class="fld"><span>いまどこまで終わっているか</span><input id="mCur" type="number" min="0" inputmode="numeric" value="${m ? m.cur : 0}"></label>
        <div class="row2">
          <label class="fld"><span>目標</span><select id="mGoal"><option value="">なし</option>${D.goals.map(g => `<option value="${esc(g.id)}"${(m ? m.goal : goalId) === g.id ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>
          <label class="fld"><span>終える期限</span><input type="date" id="mDue" value="${esc(m ? m.due : '')}"></label>
        </div>
        <small class="hint">期限を空にすると、目標の期限を使います。期限があると、予定どおり進んでいるかがわかります。</small>
        ${m ? `<label class="sw"><input type="checkbox" id="mDone"${m.done ? ' checked' : ''}><span>完了した教材にする（選択肢に出なくなります）</span></label>` : ''}
        <div class="acts">
          ${m ? '<button type="button" class="btn ghost danger" data-act="del">削除</button>' : ''}
          <button type="button" class="btn ghost" data-act="cancel">キャンセル</button>
          <button type="submit" class="btn primary">保存</button>
        </div>
      </form>`);
    const f = $('#mf');
    const shown = () => icon || { t: 'p', v: guessIcon($('#mTitle').value) };
    function paint() {
      const ic = shown();
      $('#icPrev').innerHTML = iconHtml(ic, color, 'lg');
      $$('#icGrid [data-ic]').forEach(b => b.setAttribute('aria-checked', String(ic.t === 'p' && b.dataset.ic === ic.v)));
      $$('#icGrid [data-ic]').forEach(b => b.classList.toggle('auto', !icon && ic.t === 'p' && b.dataset.ic === ic.v));
      $$('#icCol [data-col]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.col === color)));
      $('#icGrid').style.setProperty('--c', color);
    }
    paint();
    $('#mTitle').addEventListener('input', () => { if (!icon) paint(); });
    $('#icGrid').onclick = e => { const b = e.target.closest('[data-ic]'); if (b) { icon = { t: 'p', v: b.dataset.ic }; paint(); } };
    $('#icCol').onclick = e => { const b = e.target.closest('[data-col]'); if (b) { color = b.dataset.col; paint(); } };
    $('#icFile').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try { icon = { t: 'img', v: await iconFromFile(file) }; paint(); }
      catch (x) { toast('この画像は読み込めませんでした。別の写真を選んでください'); }
    });
    f.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'cancel') closeDlg();
      if (b.dataset.act === 'del') armed(b, 'もう一度押すと削除', () => {
        const snap = JSON.stringify(D);
        D.mats = D.mats.filter(x => x.id !== id);
        D.sessions.forEach(s => { if (s.mat === id) s.mat = ''; });
        if (D.settings.mat === id) D.settings.mat = '';
        save(); closeDlg(); render(); undoable('教材を削除しました', snap);
      });
    };
    f.onsubmit = e => {
      e.preventDefault();
      const total = num($('#mTotal').value);
      if (!$('#mTitle').value.trim() || !total || total <= 0) return;
      const cur = clamp(Math.round(num($('#mCur').value) || 0), 0, 1e6);
      const rec = m || { id: uid(), created: Date.now(), base: cur };
      Object.assign(rec, {
        title: $('#mTitle').value.trim(), total: Math.round(total), unit: $('#mUnit').value.trim() || 'ページ',
        cur, goal: $('#mGoal').value, due: $('#mDue').value, color,
        done: m ? $('#mDone').checked : false
      });
      if (icon) rec.icon = icon; else delete rec.icon;
      if (!m) D.mats.push(rec);
      if (!m && !D.settings.mat) D.settings.mat = rec.id;
      save(); closeDlg(); render(); toast('保存しました');
    };
  }

  /* ---------- YouTube Music を選ぶシート ---------- */
  const ytDlg = $('#ytDlg');
  let ytTab = 'search';
  const yS = { q: '', type: 'video', res: null, err: '', busy: false, pls: null, lib: null, libErr: '', libBusy: false, titled: new Set() };

  function defaultTab() {
    if (focusOpen && (P.key || (extPlay() && D.settings.ytSrc)) && curMode() === 'yt') return 'now';
    if (A.canSearch()) return 'search';
    return D.settings.recent.length ? 'recent' : 'search';
  }
  function openYt(tab) {
    ytTab = tab || defaultTab();
    renderYt();
    if (!ytDlg.open) { try { ytDlg.showModal(); } catch (e) { ytDlg.setAttribute('open', ''); } }
    poke();
  }
  function closeYt() { startAfterPick = false; if (ytDlg.open) ytDlg.close(); }
  ytDlg.addEventListener('click', e => { if (e.target === ytDlg) closeYt(); });
  ytDlg.addEventListener('close', () => { startAfterPick = false; });
  $('#ytClose').onclick = closeYt;
  $('#ytTabs').addEventListener('click', e => { const b = e.target.closest('[data-yt]'); if (b) { ytTab = b.dataset.yt; renderYt(); } });

  const thumbImg = u => u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="ph"><svg class="i"><use href="#i-music"/></svg></span>`;
  function yrow(attr, it, badge, cur) {
    return `<button type="button" class="yrow${cur ? ' cur' : ''}" ${attr}>${thumbImg(it.thumb)}<span><b>${esc(it.title || '（タイトル不明）')}</b><small>${esc(it.sub || '')}</small></span>${badge ? `<em>${esc(badge)}</em>` : '<span></span>'}</button>`;
  }
  const loadingHtml = t => `<p class="yempty">${esc(t || '読み込み中…')}</p>`;
  function guideHtml() {
    const g = $('#ytCard .guide');
    return g ? g.outerHTML.replace(/ id="g(Origin|Redirect)"/g, '') : '';
  }

  function renderYt() {
    $$('#ytTabs [data-yt]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.yt === ytTab)));
    const pane = $('#ytPane');
    let h = '';
    if (ytTab === 'now') h = paneNow();
    else if (ytTab === 'search') h = paneSearch();
    else if (ytTab === 'lib') h = paneLib();
    else if (ytTab === 'recent') h = paneRecent();
    else h = paneLink();
    const keepScroll = pane.dataset.tab === ytTab ? pane.scrollTop : 0;
    pane.innerHTML = h;
    pane.dataset.tab = ytTab;
    pane.scrollTop = keepScroll;
    if (ytTab === 'link') linkHint();
  }

  function paneNow() {
    const s = D.settings.ytSrc;
    if (extPlay() && s) {
      return `<p class="ysec">選んでいるもの</p>${yrow('data-yt-go="search"', { title: srcTitle(s), sub: srcSub(s), thumb: srcThumb(s) }, '変更')}
        <div class="btns"><a class="btn sm primary" href="${esc(ytmHref(s))}"${ytmTarget()}>${ic('i-play')}YouTube Music で再生</a></div>
        <p class="hint">YouTube Music アプリで、自分のアカウントで再生します。次の曲・シャッフルなどは YouTube Music アプリやロック画面で操作してください。</p>`;
    }
    if (!P.key || !s) {
      return `<div class="yempty"><p>${s ? `「${esc(srcTitle(s))}」を選んでいます。勉強をはじめると再生します。` : 'まだ何も選んでいません。'}</p>
        <div class="btns"><button type="button" class="btn sm primary" data-yt-go="search"><svg class="i"><use href="#i-search"/></svg>検索する</button>
        <button type="button" class="btn sm" data-yt-go="link">リンクで選ぶ</button></div></div>`;
    }
    const q = P.queue();
    let h = `<p class="ysec">いま流しているもの</p>${yrow('data-yt-go="search"', { title: srcTitle(s), sub: srcSub(s), thumb: srcThumb(s) }, '変更')}`;
    if (q.ids.length) {
      h += `<p class="ysec">再生リスト（${q.ids.length}曲${D.settings.shuffle ? '・シャッフル' : ''}）</p><div class="ylist">`;
      h += q.ids.map((id, i) => {
        const m = P.meta.get(id) || {};
        return yrow(`data-q="${i}"`, { title: m.title || (id === P.vid ? $('#fTitle').textContent : `${i + 1}曲目`), sub: m.sub || '', thumb: YK.thumb(id) }, i === q.index ? '再生中' : '', i === q.index);
      }).join('');
      h += '</div>';
      // プレイリストの曲名を取ってくる（API キーがあるとき）
      if (s.kind === 'pl' && A.canSearch() && !yS.titled.has(s.list)) {
        yS.titled.add(s.list);
        A.items(s.list).then(items => { items.forEach(it => { if (!P.meta.has(it.id)) P.meta.set(it.id, { title: it.title, sub: it.sub }); }); if (ytDlg.open && ytTab === 'now') renderYt(); }).catch(() => {});
      }
    }
    return h;
  }

  function setupBox(kind) {
    const isKey = kind === 'key';
    return `<div class="yempty">
      <p>${isKey ? 'アプリの中で YouTube Music の曲を検索するには、<b>API キー</b>（YouTube Data API）が必要です（無料・最初に一度だけ）。'
        : 'YouTube Music の自分のプレイリストと高く評価した曲を開くには、YouTube Music（Google アカウント）に接続するための <b>OAuth クライアント ID</b> が必要です（無料・最初に一度だけ）。'}</p>
      <form class="sform" data-setup="${isKey ? 'key' : 'client'}"><input name="v" autocomplete="off" spellcheck="false" placeholder="${isKey ? 'API キーを貼り付け（AIza…）' : 'クライアント ID を貼り付け'}" aria-label="${isKey ? 'API キー' : 'OAuth クライアント ID'}"><button class="btn primary">保存</button></form>
      ${guideHtml()}
      <p class="hint">設定しなくても、「リンク」から YouTube Music の共有リンクを貼り付けて再生できます。</p>
      <div class="btns"><button type="button" class="btn sm" data-yt-go="link">リンクで再生する</button></div>
    </div>`;
  }

  function paneSearch() {
    if (!A.canSearch()) return setupBox('key');
    let h = `<form class="sform" id="ySearch" role="search"><input type="search" id="yQ" value="${esc(yS.q)}" placeholder="曲名・アーティスト・アルバム" enterkeyhint="search" aria-label="検索することば"><button class="btn primary"><svg class="i"><use href="#i-search"/></svg>検索</button></form>
      <div class="seg2"><button type="button" data-st="video" aria-pressed="${yS.type === 'video'}">曲</button><button type="button" data-st="playlist" aria-pressed="${yS.type === 'playlist'}">プレイリスト・アルバム</button></div>`;
    if (yS.busy) h += loadingHtml('検索中…');
    else if (yS.err) h += `<p class="yempty hint bad">${esc(yS.err)}</p>`;
    else if (yS.res && !yS.res.length) h += '<p class="yempty">見つかりませんでした。ことばを変えてみてください。</p>';
    else if (yS.res) {
      const vid = yS.type === 'video';
      const group = (ytm, label) => {
        const rows = yS.res.map((r, i) => r.ytm === ytm ? yrow(`data-pick="s:${i}"`, r, vid ? '' : ytm ? 'アルバム' : 'リスト') : '').join('');
        return rows ? `<p class="ysec">${label}</p><div class="ylist">${rows}</div>` : '';
      };
      h += group(true, vid ? '曲（YouTube Music）' : 'アルバム（YouTube Music）') + group(false, vid ? '動画' : 'プレイリスト');
      if (vid) h += extPlay() ? '<p class="hint">選んだ曲を YouTube Music アプリで再生します（続きは YouTube Music の自動再生で流れます）。</p>'
        : '<p class="hint">選んだ曲から流しはじめて、同じ欄の曲を順番に流します（シャッフルがオンのときは、2曲目から順番が変わります）。</p>';
    }
    else h += `<p class="yempty">「lofi」「勉強用 BGM」「作業用 ピアノ」や、好きなアーティスト名で探せます。</p>`;
    return h;
  }

  // 接続の期限が切れているときの帯（保存してある一覧は、そのまま開いて再生できる）
  function relinkBar() {
    if (!A.canLogin()) return '';
    const w = A.who(), playing = R && focusOpen && wantYT();
    return `<div class="relink"><p>接続の期限（約1時間）が切れています。保存してある一覧から、そのまま再生できます。</p>
      <button type="button" class="btn sm primary" data-login><svg class="i"><use href="#i-sync"/></svg>再接続</button></div>
      <p class="hint">${w ? 'Google にログインしたままなら、押すだけで自動で接続し直します。' : 'この端末では、あと一度だけ Google の画面で接続してください。次からは押すだけで接続し直せます。'}${playing ? '再接続のあいだ、音楽はいったん止まります。' : ''}</p>`;
  }
  function paneLib() {
    const tok = A.token();
    if (!tok && !A.known()) {
      if (!A.cfg().client) return setupBox('client');
      if (!A.canLogin()) return '<p class="yempty">YouTube Music への接続は、https のアドレスで開いたときに使えます。</p>';
      return `<div class="yempty"><p>YouTube Music に接続すると、自分のプレイリストと、高く評価した曲を開けます。</p>
        <div class="btns"><button type="button" class="btn primary" data-login>YouTube Music に接続</button></div>
        <p class="hint">いったん Google のページに移動して、このアプリに戻ってきます${R ? '（計測中の時間はそのまま続きます）' : ''}。次からは、期限が切れても「再接続」を押すだけで接続し直せます。Steady formula のログインとは別です。${isIOS && standalone() ? 'iPhone のホーム画面アプリでは接続がうまく戻らないことがあります。そのときは Safari で開いて接続してください。' : ''}</p></div>`;
    }
    if (!yS.plsLoaded && !yS.libBusy) loadPlaylists();
    let h = tok ? '' : relinkBar();
    if (yS.lib) {
      const L = yS.lib;
      h += `<div class="btns" style="margin-top:0"><button type="button" class="btn sm ghost" data-lib="back">← ライブラリ</button>${L.items.length ? '<button type="button" class="btn sm primary" data-pick="la"><svg class="i"><use href="#i-play"/></svg>すべて再生</button>' : ''}</div><p class="ysec">${esc(L.title)}</p>`;
      if (L.busy) h += loadingHtml();
      else if (L.err) h += `<p class="yempty hint bad">${esc(L.err)}</p>`;
      else if (!L.items.length) h += '<p class="yempty">曲がありません。</p>';
      else h += `<div class="ylist">${L.items.map((it, i) => yrow(`data-pick="l:${i}"`, it, '')).join('')}</div>`;
      return h;
    }
    h += `<div class="ylist">${yrow('data-lib="likes"', { title: '高く評価した曲', sub: 'YouTube Music で 👍 した曲', thumb: '' }, '')}</div><p class="ysec">プレイリスト</p>`;
    if (yS.libBusy && !yS.pls) h += loadingHtml();
    else if (yS.libErr) h += `<p class="yempty hint bad">${esc(yS.libErr)}</p>`;
    else if (!yS.pls) h += '<p class="yempty">この端末に保存してあるプレイリストはありません。「再接続」を押すと読み込めます。</p>';
    else if (!yS.pls.length) h += '<p class="yempty">プレイリストがありません。</p>';
    else h += `<div class="ylist">${yS.pls.map((p, i) => yrow(`data-lib="p:${i}"`, p, '')).join('')}</div>`;
    h += `<div class="btns"><button type="button" class="btn sm ghost" data-logout>YouTube Music との接続を解除</button></div>`;
    return h;
  }
  // プレイリストの一覧：接続中は読み込んで保存、期限切れのときは保存してある一覧を使う
  async function loadPlaylists() {
    if (yS.libBusy) return;
    const saved = A.lib().pls;
    yS.libErr = '';
    if (!A.token()) { yS.pls = saved; yS.plsLoaded = true; return; }
    if (!yS.pls && saved) yS.pls = saved;
    yS.libBusy = true;
    try { yS.pls = await A.playlists(); A.keepPls(yS.pls); } catch (e) { if (!saved) { yS.libErr = e.message; yS.pls = null; } }
    yS.libBusy = false; yS.plsLoaded = true;
    if (ytDlg.open && ytTab === 'lib') renderYt();
  }
  async function openLib(kind, i) {
    const pl = kind === 'likes' ? null : yS.pls[i];
    const key = pl ? pl.id : 'likes', saved = A.lib().items[key];
    yS.lib = { title: pl ? pl.title : '高く評価した曲', list: pl ? pl.id : '', thumb: pl ? pl.thumb : '', items: saved ? saved.items : [], busy: !saved, err: '' };
    const L = yS.lib;
    renderYt();
    if (A.token()) {
      try { L.items = pl ? await A.items(pl.id) : await A.likes(); A.keepItems(key, L.items); } catch (e) { if (!saved) L.err = e.message; }
    } else if (!saved) L.err = 'この一覧は、まだこの端末に保存されていません。「再接続」を押すと読み込めます。';
    L.busy = false;
    L.items.forEach(it => P.meta.set(it.id, { title: it.title, sub: it.sub }));
    if (ytDlg.open && ytTab === 'lib' && yS.lib === L) renderYt();
  }

  function paneRecent() {
    const L = D.settings.recent;
    if (!L.length) return '<p class="yempty">まだ履歴がありません。検索やリンクで流したものが、ここに並びます。</p>';
    const cur = D.settings.ytSrc ? YK.key(D.settings.ytSrc) : '';
    return `<div class="ylist">${L.map((s, i) => yrow(`data-pick="h:${i}"`, { title: srcTitle(s), sub: srcSub(s), thumb: srcThumb(s) }, s.kind === 'pl' ? 'リスト' : '', YK.key(s) === cur)).join('')}</div>`;
  }

  function paneLink() {
    return `<form class="sform" id="yLink"><input id="yUrl" type="url" inputmode="url" placeholder="https://music.youtube.com/…" aria-label="YouTube Music のリンク" autocomplete="off" spellcheck="false"><button class="btn primary"><svg class="i"><use href="#i-play"/></svg>再生</button></form>
      <p class="hint" id="yLinkHint"></p>
      ${navigator.clipboard && navigator.clipboard.readText ? '<div class="btns"><button type="button" class="btn sm" data-paste>コピーしたリンクを貼り付け</button></div>' : ''}
      <p class="hint">YouTube Music アプリで、曲・アルバム・プレイリストの「︙」→「共有」→「リンクをコピー」で取得できます。</p>`;
  }
  function linkHint() {
    const inp = $('#yUrl'), el = $('#yLinkHint');
    if (!inp || !el) return;
    const v = inp.value.trim(), p = YK.parse(v);
    el.classList.remove('bad');
    if (!v) el.textContent = '';
    else if (!p) { el.textContent = 'YouTube / YouTube Music のリンクではないようです'; el.classList.add('bad'); }
    else el.textContent = p.kind === 'pl' ? (p.list.startsWith('RD') ? 'ミックス（ラジオ）を再生します' : 'プレイリスト・アルバムを再生します') : '1曲をくり返し再生します';
  }

  // 選んだものを流す
  function selectSource(src) {
    src = cleanSrc(src);
    if (!src) return;
    D.settings.ytSrc = src;
    D.settings.mode = 'yt';
    const k = YK.key(src);
    D.settings.recent = [src, ...D.settings.recent.filter(x => YK.key(x) !== k)].slice(0, 15);
    save();
    const after = startAfterPick;
    closeYt();
    if (R && focusOpen) {
      R.mode = 'yt'; saveRun();
      setSnd('music');
    } else if (after && !R) {
      startStudy();
    } else {
      render();
      applyLayout();
      preloadYT();
      toast(`「${srcTitle(src)}」を選びました${extPlay() ? '。勉強をはじめると YouTube Music アプリで流れます' : ''}`);
    }
  }
  function pickFrom(code) {
    const [t, n] = code.split(':'), i = Number(n);
    if (t === 's') {
      const r = yS.res[i];
      if (r.type === 'pl') return selectSource({ kind: 'pl', list: r.id, start: 0, title: r.title, sub: r.sub, thumb: r.thumb });
      const vids = yS.res.filter(x => x.type === 'v' && !!x.ytm === !!r.ytm), j = vids.indexOf(r);
      return selectSource({ kind: 'ids', ids: vids.map(x => x.id), start: j, title: r.title, sub: r.sub + (vids.length > 1 ? ` ほか${vids.length - 1}曲` : ''), thumb: r.thumb });
    }
    if (t === 'h') return selectSource(D.settings.recent[i]);
    if (t === 'la' || t === 'l') {
      const L = yS.lib, it = t === 'l' ? L.items[i] : null;
      if (!L.items.length) return;
      if (L.list) return selectSource({ kind: 'pl', list: L.list, start: it ? i : 0, v: it ? it.id : '', title: it ? it.title : L.title, sub: it ? `${L.title} から` : 'プレイリスト', thumb: it ? it.thumb : L.thumb });
      return selectSource({ kind: 'ids', ids: L.items.map(x => x.id), start: it ? i : 0, title: it ? it.title : L.title, sub: it ? '高く評価した曲から' : `${L.items.length}曲`, thumb: it ? it.thumb : L.items[0].thumb });
    }
  }

  $('#ytPane').addEventListener('click', e => {
    const t = e.target.closest('[data-pick],[data-q],[data-lib],[data-yt-go],[data-st],[data-login],[data-logout],[data-paste]');
    if (!t) return;
    if (t.dataset.pick) pickFrom(t.dataset.pick);
    else if (t.dataset.q != null) { P.at(Number(t.dataset.q)); closeYt(); if (R && focusOpen && (R.snd !== 'music' || R.hold)) setSnd('music'); }
    else if (t.dataset.lib === 'back') { yS.lib = null; renderYt(); }
    else if (t.dataset.lib === 'likes') openLib('likes');
    else if (t.dataset.lib) openLib('pl', Number(t.dataset.lib.split(':')[1]));
    else if (t.dataset.ytGo) { ytTab = t.dataset.ytGo; renderYt(); }
    else if (t.dataset.st) { yS.type = t.dataset.st; yS.res = null; yS.err = ''; renderYt(); if (yS.q) runSearch(); }
    else if (t.hasAttribute('data-login')) A.login('lib');
    else if (t.hasAttribute('data-logout')) { A.logout(); yS.pls = null; yS.lib = null; yS.plsLoaded = false; renderYt(); renderSettings(); toast('YouTube Music との接続を解除しました'); }
    else if (t.hasAttribute('data-paste')) {
      navigator.clipboard.readText().then(v => { $('#yUrl').value = v.trim(); linkHint(); }, () => toast('貼り付けできませんでした。入力欄を長押しして貼り付けてください'));
    }
  });
  $('#ytPane').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'ySearch') { yS.q = $('#yQ').value.trim(); if (yS.q) { $('#yQ').blur(); runSearch(); } }
    else if (f.id === 'yLink') {
      const p = YK.parse($('#yUrl').value);
      if (!p) { linkHint(); $('#yUrl').focus(); return; }
      selectSource(Object.assign(p, { title: '', sub: '' }));
    } else if (f.dataset.setup) {
      const v = f.elements.v.value.trim();
      if (!v) return;
      const c = A.cfg();
      c[f.dataset.setup] = v;
      A.saveCfg(c); renderSettings(); renderYt();
      toast('保存しました');
    }
  });
  $('#ytPane').addEventListener('input', e => { if (e.target.id === 'yUrl') linkHint(); });
  async function runSearch() {
    yS.busy = true; yS.err = ''; renderYt();
    const q = yS.q, type = yS.type;
    try {
      const res = await A.search(q, type);
      if (q !== yS.q || type !== yS.type) return;
      yS.res = res;
      res.forEach(r => { if (r.type === 'v') P.meta.set(r.id, { title: r.title, sub: r.sub }); });
    } catch (err) { yS.err = err.message; yS.res = null; }
    yS.busy = false;
    if (ytDlg.open && ytTab === 'search') renderYt();
  }

  let preT;
  function preloadYT() {
    clearTimeout(preT);
    if (extPlay()) return;
    if (D.settings.mode !== 'yt' || !D.settings.ytSrc || (R && focusOpen)) return;
    const src = D.settings.ytSrc;
    preT = setTimeout(() => { P.set(src, false).catch(() => { /* 再生するときにもう一度試す */ }); }, 700);
  }

  /* ---------- ホーム画面に追加 ---------- */
  const isLine = /\bLine\//i.test(UA);
  const inApp = isLine || /FBAN|FBAV|FB_IAB|Instagram|Twitter|MicroMessenger|KAKAOTALK|YJApp|GSA\//.test(UA) || (isAndroid && /; wv\)/.test(UA));
  const iosOther = isIOS && /CriOS|FxiOS|EdgiOS/.test(UA);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  let bip = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; renderInstall(); });
  window.addEventListener('appinstalled', () => { bip = null; renderInstall(); toast('ホーム画面に追加しました'); });

  const ic = id => `<svg class="i"><use href="#${id}"/></svg>`;
  function installGuide() {
    if (inApp) {
      return `<p>いまはアプリの中のブラウザで開いているため、ホーム画面に追加できません。${isIOS ? 'Safari' : 'Chrome などのブラウザ'}で開き直してください。</p>
        ${isLine ? '<div class="btns"><button type="button" class="btn primary sm" data-ext>ブラウザで開く</button></div>'
          : `<ol class="inst-steps"><li><span>画面の右上（または右下）の「…」や ${ic('i-dots')} をタップ</span></li><li><span>「ブラウザで開く」「${isIOS ? 'Safari' : 'Chrome'}で開く」を選ぶ</span></li></ol>`}
        <div class="btns"><button type="button" class="btn sm" data-copyurl>このページのアドレスをコピー</button></div>`;
    }
    if (isIOS && !iosOther) {
      return `<ol class="inst-steps">
        <li><span>画面下の共有ボタン ${ic('i-share')} をタップ<br><small class="muted">iOS 26 では、右下の「…」をタップしてから「共有」</small></span></li>
        <li><span>メニューを下へスクロールして「ホーム画面に追加」${ic('i-addsq')} を選ぶ</span></li>
        <li><span>「Webアプリとして開く」がオンなのを確かめて、右上の「追加」をタップ</span></li></ol>`;
    }
    if (isIOS) {
      return `<ol class="inst-steps"><li><span>アドレスバーの右にある共有ボタン ${ic('i-share')} をタップ</span></li><li><span>「ホーム画面に追加」${ic('i-addsq')} を選び、「追加」をタップ</span></li></ol>
        <p class="hint">うまくいかないときは、Safari で開いて追加してください。</p>`;
    }
    if (bip) return `<p>ボタンを押して「インストール」を選ぶと、ホーム画面にアイコンができます。</p><div class="btns"><button type="button" class="btn primary sm" data-install>${ic('i-addsq')}ホーム画面に追加</button></div>`;
    if (isAndroid) {
      return `<ol class="inst-steps"><li><span>ブラウザの右上のメニュー ${ic('i-dots')} をタップ</span></li><li><span>「ホーム画面に追加」または「アプリをインストール」を選ぶ</span></li><li><span>「インストール」（または「追加」）をタップ</span></li></ol>`;
    }
    return `<p>スマホのブラウザ（iPhone は Safari、Android は Chrome）でこのページを開き、ホーム画面に追加して使うのがおすすめです。</p>
      <div class="btns"><button type="button" class="btn sm" data-copyurl>このページのアドレスをコピー</button></div>`;
  }
  function installNote() {
    return `<p class="hint">ホーム画面から開くと、アドレスバーのない全画面で使えます。${isIOS ? 'iPhone では、Safari とホーム画面のアプリでデータの保存場所が別になります。Safari で記録したデータは、設定の「データをコピー」→ アプリ側の「コピーしたデータを読み込む」で移せます。' : ''}</p>`;
  }
  function renderInstall() {
    const sa = standalone();
    let dismissed = 0;
    try { dismissed = Number(localStorage.getItem(IKEY)) || 0; } catch (e) { /* 無視 */ }
    $('#installBar').hidden = sa || Date.now() - dismissed < 21 * 864e5 || !(bip || isIOS || isAndroid);
    $('#installBtn').textContent = inApp ? '開き方' : bip ? '追加する' : '追加のしかた';
    $('#installInfo').innerHTML = sa
      ? `<p class="ok-badge">${ic('i-phone')}ホーム画面のアプリとして開いています</p><p class="hint">画面を消しても Lo-fi と雨音は流れ続けます。</p>`
      : installGuide() + installNote();
  }
  async function doInstall() {
    if (bip) {
      const e = bip;
      try { await e.prompt(); const c = await e.userChoice; if (c && c.outcome === 'accepted') bip = null; } catch (x) { /* 無視 */ }
      renderInstall();
      return;
    }
    openDlg(`<div class="df"><h2>ホーム画面に追加</h2>${installGuide()}${installNote()}<div class="acts"><button type="button" class="btn primary" id="instOk">わかりました</button></div></div>`);
    $('#instOk').onclick = closeDlg;
  }
  $('#installBtn').onclick = doInstall;
  $('#installX').onclick = () => { try { localStorage.setItem(IKEY, String(Date.now())); } catch (e) { /* 無視 */ } renderInstall(); };

  /* ---------- 画面の描画 ---------- */
  const VIEWS = ['home', 'log', 'goals', 'settings'];
  let view = '', shownSess = 20;

  function route() {
    let v = location.hash.slice(1);
    if (!VIEWS.includes(v)) v = 'home';
    const changed = v !== view;
    view = v;
    document.body.dataset.view = v;
    $$('.view').forEach(el => { el.hidden = el.id !== 'v-' + v; });
    $$('[data-tab]').forEach(a => a.setAttribute('aria-current', a.dataset.tab === v ? 'page' : 'false'));
    render();
    if (!focusOpen && bgNow() === 'city') bgCity.start();
    if (changed) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  function render() {
    T = null;
    if (view === 'home') renderHome();
    if (view === 'log') renderLog();
    if (view === 'goals') renderGoals();
    if (view === 'settings') renderSettings();
  }

  function bar(p, cls) { return `<div class="bar${cls ? ' ' + cls : ''}"><i style="width:${clamp(p, 0, 1) * 100}%"></i></div>`; }

  // 予定のペース：始めた日から期限の日の終わりまで、毎日同じだけ進むとしたときの「昨日までに終わっているはずの位置」
  function pace(m) {
    const due = matDue(m);
    if (!due || !(m.total > 0)) return null;
    const end = fromKey(due).getTime() + 864e5;
    let from = Number.isFinite(m.created) ? m.created : Infinity;
    let base = Number.isFinite(m.base) ? m.base : null;
    let first = null;
    for (const s of D.sessions) if (s.mat === m.id && (!first || s.start < first.start)) first = s;
    if (first && first.start < from) { from = first.start; if (base == null && first.p0 != null) base = first.p0; }
    if (!Number.isFinite(from)) from = Date.now();
    if (base == null) base = m.cur;
    base = clamp(base, 0, m.total);
    from = new Date(from).setHours(0, 0, 0, 0);
    if (end <= from) return null;
    const t = today0().getTime();
    const exp = base + (m.total - base) * clamp((t - from) / (end - from), 0, 1);
    const perDay = (m.total - base) / Math.max(1, (end - from) / 864e5);
    const diff = m.cur - exp, days = perDay > 0 ? diff / perDay : 0;
    const over = Date.now() >= end;
    const st = over ? 'bad' : days >= -0.5 ? 'ok' : days >= -3 ? 'warn' : 'bad';
    return { exp, diff, days, st, over };
  }

  function matRow(m) {
    const u = unitOf(m), due = matDue(m), dl = daysLeft(due), left = Math.max(0, m.total - m.cur);
    const pct = matPct(m), done = m.cur >= m.total;
    const todayAdd = D.sessions.filter(s => s.mat === m.id && dkey(s.start) === dkey(Date.now()) && s.p1 != null && s.p0 != null)
      .reduce((a, s) => a + Math.max(0, s.p1 - s.p0), 0);
    const pc = done ? null : pace(m);
    const bits = [];
    let chip = '';
    if (done) chip = '<span class="pchip done"><svg class="i"><use href="#i-check"/></svg>完走</span>';
    else if (pc) chip = `<span class="pchip ${pc.st}">${pc.over ? '期限切れ' : { ok: '順調', warn: 'やや遅れ', bad: '遅れ' }[pc.st]}</span>`;
    if (!done) {
      bits.push(`残り${left}${esc(u)}`);
      if (dl != null && dl >= 0) bits.push(`あと${dl}日 · <b>1日${Math.ceil(left / (dl + 1))}${esc(u)}</b>で間に合う`);
      if (pc && !pc.over) { const d = Math.round(pc.diff); bits.push(d > 0 ? `予定より${d}${esc(u)}先` : d < 0 ? `予定より${-d}${esc(u)}遅れ` : '予定どおり'); }
    }
    if (todayAdd) bits.push(`<b class="up">今日 +${todayAdd}${esc(u)}</b>`);
    const mark = pc && !pc.over ? `<s style="left:${(clamp(pc.exp / m.total, 0, 1) * 100).toFixed(1)}%" title="予定の位置"></s>` : '';
    return `<div class="mat${done ? ' done' : ''}">
      <span class="mring">${ring(pct, done ? 'hit' : '')}${matIcon(m)}</span>
      <div class="mi">
        <div class="m1"><b>${esc(m.title)}</b><span>${m.cur} / ${m.total}${esc(u)}<em>${Math.round(pct * 100)}%</em></span></div>
        <div class="pbar">${bar(pct, done ? 'hit' : '')}${mark}</div>
        <div class="ms">${chip}<span>${bits.join(' · ')}</span></div>
      </div>
      <button type="button" class="ib" data-emat="${esc(m.id)}" aria-label="${esc(m.title)}を編集"><svg class="i"><use href="#i-edit"/></svg></button>
    </div>`;
  }

  function emptyMats() {
    return `<div class="empty">
      <p>教材を登録すると、ここにページの進み具合と「1日あたり何ページ進めれば間に合うか」が出ます。</p>
      <div class="btns"><button type="button" class="btn primary sm" data-new="mat"><svg class="i"><use href="#i-plus"/></svg>教材を追加</button>
      <button type="button" class="btn sm" data-new="demo">サンプルで試す</button></div>
    </div>`;
  }

  function renderPick() {
    const s = D.settings.ytSrc;
    $('#ytPick').innerHTML = s
      ? `${thumbImg(srcThumb(s))}<span><b>${esc(srcTitle(s))}</b><small>${esc(srcSub(s))}</small></span><em>変更</em>`
      : `<span class="ph"><svg class="i"><use href="#i-search"/></svg></span><span><b>曲・プレイリストを選ぶ</b><small>検索・ライブラリ・リンクから</small></span><em>選ぶ</em>`;
  }

  function renderHome() {
    const sel = $('#sMat');
    if (document.activeElement !== sel) sel.innerHTML = matOptions(R ? R.mat : D.settings.mat);
    const mode = curMode();
    $$('#sMode [data-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === mode)));
    $('#startForm').classList.toggle('yt', mode === 'yt');
    renderPick();
    $('#startForm').classList.toggle('running', !!R);
    sel.disabled = !!R;
    $$('#sMode button').forEach(b => { b.disabled = !!R; });
    if (R) {
      const m = matById(R.mat);
      $('#runNote').hidden = false;
      $('#runNote').innerHTML = `<span>計測中${m ? `：${esc(m.title)}` : ''}</span><button type="button" class="link" id="runEnd">終了して記録</button>`;
      $('#runEnd').onclick = () => { R.hold = true; openFocus(); endStudy(); };
    } else $('#runNote').hidden = true;
    renderInstall();
    tickHome(true);

    // 今週
    const ws = weekStart(new Date()), tk = dkey(Date.now());
    const days = [...Array(7)].map((_, i) => addDays(ws, i));
    const vals = days.map(d => dayTotal(dkey(d)));
    const goal = D.settings.daily * 60, wg = D.settings.weekly * 60;
    const wt = vals.reduce((a, b) => a + b, 0);
    $('#wRange').textContent = `${ws.getMonth() + 1}/${ws.getDate()} – ${days[6].getMonth() + 1}/${days[6].getDate()}`;
    $('#wTot').textContent = fmtHM(wt);
    $('#wGoal').textContent = wg ? `/ ${fmtHM(wg)}` : '';
    $('#wRing').innerHTML = ring(wg ? wt / wg : 0, 'lg' + (wg && wt >= wg ? ' hit' : ''), wg ? `<b>${Math.floor(wt / wg * 100)}</b><small>%</small>` : '<b>–</b>', wg ? `今週の達成度 ${Math.floor(wt / wg * 100)}%` : '今週の目標は未設定');
    const hitN = goal ? vals.filter(v => v >= goal).length : 0;
    $('#wDots').innerHTML = goal ? `<span class="wd">${days.map((d, i) => {
      const k = dkey(d), c = k > tk ? 'f' : vals[i] >= goal ? 'hit' : vals[i] > 0 ? 'part' : 'none';
      return `<i class="${c}${k === tk ? ' now' : ''}" title="${WD[d.getDay()]} ${fmtHM(vals[i])}"></i>`;
    }).join('')}</span><span>1日の目標を達成 <b>${hitN}</b>日</span>` : '';
    const max = Math.max(goal, ...vals, 1);
    $('#wk').innerHTML = `<div class="plot">${goal ? `<div class="gl" style="bottom:${goal / max * 100}%"><span>目標 ${fmtShort(goal)}</span></div>` : ''}
      ${vals.map((v, i) => `<div class="bv${dkey(days[i]) === tk ? ' today' : ''}"><i class="${goal && v >= goal ? 'hit' : ''}" style="height:${v / max * 100}%"></i></div>`).join('')}</div>
      <div class="lbls">${days.map((d, i) => `<div class="${dkey(d) === tk ? 'today' : ''}"><b>${WD[d.getDay()]}</b><span>${vals[i] ? fmtShort(vals[i]) : '–'}</span></div>`).join('')}</div>`;

    // 教材
    const act = D.mats.filter(m => !m.done).sort((a, b) => (matDue(a) || '9') < (matDue(b) || '9') ? -1 : 1);
    $('#hMats').innerHTML = act.length ? act.slice(0, 5).map(matRow).join('') + (act.length > 5 ? `<a class="link more" href="#goals">ほか${act.length - 5}冊</a>` : '') : emptyMats();
  }

  function tickHome(force) {
    const now = new Date();
    if (!force && now.getSeconds() === tickHome.s) return;
    tickHome.s = now.getSeconds();
    $('#hDate').textContent = jdate(now);
    $('#hTime').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const tot = dayTotal(dkey(now)), goal = D.settings.daily * 60;
    $('#hToday').innerHTML = esc(fmtHM(tot)).replace(/[^\d]+/g, u => `<small>${u}</small>`);
    $('#hGoal').textContent = goal ? `/ 目標 ${fmtHM(goal)}` : '';
    const p = goal ? tot / goal : 0, hr = $('#hRing');
    setRing(hr, p);
    hr.classList.toggle('nogoal', !goal);
    $('#hPct').textContent = goal ? Math.floor(p * 100) : '–';
    hr.setAttribute('aria-label', goal ? `今日の達成度 ${Math.floor(p * 100)}%` : '今日の目標は未設定');
    const st = streak();
    $('#hSub').textContent = goal && tot >= goal ? `今日の目標達成！ · 連続${st}日` : goal ? `あと${fmtHM(goal - tot)} · 連続${st}日` : `連続${st}日`;
    $('#goLbl').textContent = R ? `計測中 ${fmtClock(elapsed())} — 画面に戻る` : '勉強をはじめる';
  }

  function renderLog() {
    const now = new Date(), tk = dkey(now), goal = D.settings.daily * 60;
    const ws = weekStart(now);
    const ms = new Date(now.getFullYear(), now.getMonth(), 1);
    const mDays = now.getDate();
    const mt = rangeTotal(ms, mDays), wt = rangeTotal(ws, 7), td = dayTotal(tk);
    let hit = 0;
    for (let i = 0; i < mDays; i++) if (goal && dayTotal(dkey(addDays(ms, i))) >= goal) hit++;
    const wg = D.settings.weekly * 60;
    const tiles = [
      ['今日', fmtHM(td), goal ? `目標の${Math.round(td / goal * 100)}%` : '', goal ? td / goal : null],
      ['今週', fmtHM(wt), wg ? `目標の${Math.round(wt / wg * 100)}%` : '', wg ? wt / wg : null],
      [`${now.getMonth() + 1}月`, fmtHM(mt), `1日平均 ${fmtHM(mt / mDays)}`, null],
      ['連続', `${streak()}日`, goal ? `今月の達成 ${hit}日` : '', goal ? hit / mDays : null]
    ];
    $('#lStats').innerHTML = tiles.map(t => `<div class="stat glass">${t[3] != null ? ring(t[3], t[3] >= 1 ? 'hit' : '') : ''}<span>${t[0]}</span><b>${t[1]}</b><small>${t[2]}</small></div>`).join('');

    // ヒートマップ（16週）
    const weeks = 16, start = addDays(weekStart(now), -(weeks - 1) * 7);
    let cells = '', months = '', lastM = -1;
    for (let w = 0; w < weeks; w++) {
      const d0 = addDays(start, w * 7);
      const mo = addDays(d0, 6).getMonth();
      months += `<span>${mo !== lastM ? (mo + 1) + '月' : ''}</span>`;
      lastM = mo;
      for (let i = 0; i < 7; i++) {
        const d = addDays(d0, i), k = dkey(d), v = dayTotal(k);
        const fut = d > now;
        const ratio = goal ? v / goal : v / 7200;
        const lv = fut ? 'f' : !v ? 0 : ratio >= 1 ? 4 : ratio >= .66 ? 3 : ratio >= .33 ? 2 : 1;
        cells += `<i class="l${lv}${k === tk ? ' now' : ''}" title="${jdate(d)} ${fmtHM(v)}"></i>`;
      }
    }
    $('#heat').innerHTML = `<div class="hm">${months}</div><div class="hd"><span>月</span><span></span><span>水</span><span></span><span>金</span><span></span><span>日</span></div><div class="hg">${cells}</div>`;

    // 一覧
    const list = D.sessions.slice().sort((a, b) => b.start - a.start);
    const shown = list.slice(0, shownSess);
    let html = '', cur = '';
    for (const s of shown) {
      const k = dkey(s.start);
      if (k !== cur) {
        if (cur) html += '</div>';
        cur = k;
        html += `<div class="day"><h3>${jdate(s.start)}<span>合計 ${fmtHM(totals()[k] || 0)}</span></h3>`;
      }
      const m = matById(s.mat);
      const pg = m && s.p1 != null ? `<span class="pg">${s.p0 != null ? s.p0 + '→' : ''}${s.p1}${esc(unitOf(m))}${s.p0 != null ? `（+${Math.max(0, s.p1 - s.p0)}）` : ''}</span>` : '';
      html += `<div class="srow">
        <div class="st">${hm(s.start)}<span>${hm(s.start + s.dur * 1000)}</span></div>
        <div class="sm"><div><b>${fmtHM(s.dur)}</b>${m ? `<span class="mt">${matIcon(m, 'xs')}${esc(m.title)}</span>` : ''}${pg}</div>${s.memo ? `<p class="memo">${esc(s.memo)}</p>` : ''}</div>
        <button type="button" class="ib" data-esess="${esc(s.id)}" aria-label="この記録を編集"><svg class="i"><use href="#i-edit"/></svg></button>
      </div>`;
    }
    if (cur) html += '</div>';
    $('#sessList').innerHTML = html || `<div class="empty"><p>まだ記録がありません。ホームの「勉強をはじめる」で計測すると、ここに並びます。</p></div>`;
    $('#moreSess').hidden = list.length <= shownSess;
  }

  function renderGoals() {
    const gd = $('#gDaily'), gw = $('#gWeekly');
    if (document.activeElement !== gd) gd.value = D.settings.daily;
    if (document.activeElement !== gw) gw.value = D.settings.weekly / 60;
    const now = new Date(), td = dayTotal(dkey(now)), wt = rangeTotal(weekStart(now), 7);
    const dg = D.settings.daily * 60, wg = D.settings.weekly * 60;
    $('#tgProg').innerHTML = `
      <div><span>今日</span><b>${fmtHM(td)}</b>${bar(dg ? td / dg : 0, dg && td >= dg ? 'hit' : '')}<small>${dg ? Math.round(td / dg * 100) + '%' : '目標なし'}</small></div>
      <div><span>今週</span><b>${fmtHM(wt)}</b>${bar(wg ? wt / wg : 0, wg && wt >= wg ? 'hit' : '')}<small>${wg ? Math.round(wt / wg * 100) + '%' : '目標なし'}</small></div>`;

    const timeOf = ids => D.sessions.filter(s => ids.includes(s.mat)).reduce((a, s) => a + s.dur, 0);
    // 目標の中の教材の状態をまとめたチップ
    const gstat = ms => {
      const c = { done: 0, ok: 0, warn: 0, bad: 0 };
      for (const m of ms) { if (m.cur >= m.total) c.done++; else { const p = pace(m); if (p) c[p.st]++; } }
      const out = [];
      if (c.done) out.push(`<span class="pchip done">完走 ${c.done}</span>`);
      if (c.ok) out.push(`<span class="pchip ok">順調 ${c.ok}</span>`);
      if (c.warn) out.push(`<span class="pchip warn">やや遅れ ${c.warn}</span>`);
      if (c.bad) out.push(`<span class="pchip bad">遅れ ${c.bad}</span>`);
      return out.length ? `<div class="gchips">${out.join('')}</div>` : '';
    };
    let html = '';
    for (const g of D.goals.slice().sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1)) {
      const ms = D.mats.filter(m => m.goal === g.id);
      const pct = ms.length ? ms.reduce((a, m) => a + matPct(m), 0) / ms.length : 0;
      const dl = daysLeft(g.due);
      html += `<article class="card glass goal">
        <div class="gh">
          <div><h3>${esc(g.title)}</h3>
          <p class="due">${g.due ? `${jdate(fromKey(g.due), true)}まで ${dl >= 0 ? `<b>あと${dl}日</b>` : '<b>期限を過ぎました</b>'}` : '期限なし'}</p>
          ${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}</div>
          <button type="button" class="ib" data-egoal="${esc(g.id)}" aria-label="目標を編集"><svg class="i"><use href="#i-edit"/></svg></button>
        </div>
        <div class="gp">${ring(pct, 'xl' + (pct >= 1 ? ' hit' : ''), `<b>${Math.round(pct * 100)}</b><small>%</small>`, `目標の達成度 ${Math.round(pct * 100)}%`)}<div><b class="gpl">教材の進み具合</b>${gstat(ms)}<span>勉強時間 ${fmtHM(timeOf(ms.map(m => m.id)))}${ms.length ? ` · 教材 ${ms.length}冊` : ''}</span></div></div>
        <div class="mlist">${ms.map(matRow).join('') || '<p class="muted">この目標で使う教材を追加しましょう。</p>'}</div>
        <button type="button" class="btn ghost sm" data-addmat="${esc(g.id)}"><svg class="i"><use href="#i-plus"/></svg>この目標に教材を追加</button>
      </article>`;
    }
    const loose = D.mats.filter(m => !goalById(m.goal) && !m.done);
    if (loose.length) html += `<section class="card glass"><h2>目標に入っていない教材</h2>${loose.map(matRow).join('')}</section>`;
    const done = D.mats.filter(m => m.done && !goalById(m.goal));
    if (done.length) html += `<details class="card glass"><summary>完了した教材（${done.length}）</summary>${done.map(matRow).join('')}</details>`;
    if (!D.goals.length && !D.mats.length) {
      html = `<div class="card glass empty">
        <p>「英検2級に合格」「定期テストで80点」のような目標を作り、使う参考書や問題集をひもづけます。勉強を記録するたびにページが進み、期限までに1日何ページ必要かがわかります。</p>
        <div class="btns"><button type="button" class="btn primary sm" data-new="goal"><svg class="i"><use href="#i-plus"/></svg>目標を追加</button>
        <button type="button" class="btn sm" data-new="mat"><svg class="i"><use href="#i-plus"/></svg>教材を追加</button>
        <button type="button" class="btn sm" data-new="demo">サンプルで試す</button></div>
      </div>`;
    }
    $('#goalList').innerHTML = html;
  }

  function renderSettings() {
    renderInstall();
    $('#stLofiVol').value = D.settings.lofiVol;
    $('#stRainVol').value = D.settings.rainVol;
    $('#stYtVol').value = D.settings.ytVol;
    $('#stShuffle').checked = D.settings.shuffle;
    renderPlayHow();
    const c = A.cfg();
    if (document.activeElement !== $('#stKey')) $('#stKey').value = c.key || '';
    if (document.activeElement !== $('#stClient')) $('#stClient').value = c.client || '';
    $('#gOrigin').textContent = location.origin;
    $('#gRedirect').textContent = A.redirectUri();
    let lr;
    if (A.token()) lr = `<span class="ok-badge"><svg class="i"><use href="#i-check"/></svg>YouTube Music に接続中</span><button type="button" class="btn sm ghost" id="stLogout">接続を解除</button>`;
    else if (!c.client) lr = '<span>クライアント ID を入れると、YouTube Music に接続できます。</span>';
    else if (!A.canLogin()) lr = '<span>接続は、https のアドレスで開いたときに使えます。</span>';
    else if (A.known()) lr = `<button type="button" class="btn sm primary" id="stLogin"><svg class="i"><use href="#i-sync"/></svg>再接続</button><button type="button" class="btn sm ghost" id="stLogout">接続を解除</button><span>接続の期限（約1時間）が切れました。${A.who() ? '押すだけで自動で接続し直します。' : ''}保存してあるライブラリは、そのまま使えます。</span>`;
    else lr = `<button type="button" class="btn sm primary" id="stLogin">YouTube Music に接続</button>`;
    $('#loginRow').innerHTML = lr;
    if ($('#stLogin')) $('#stLogin').onclick = () => A.login('settings');
    if ($('#stLogout')) $('#stLogout').onclick = () => { A.logout(); yS.pls = null; yS.lib = null; yS.plsLoaded = false; renderSettings(); toast('YouTube Music との接続を解除しました'); };
    renderAcctCard();
    renderBgPick();
    const L = D.settings.recent;
    $('#recentList').innerHTML = L.length ? L.map((s, i) => `<div class="lk">${thumbImg(srcThumb(s))}<span><b>${esc(srcTitle(s))}</b><small>${esc(srcSub(s))}</small></span>
        <button type="button" class="ib" data-rdel="${i}" aria-label="履歴から削除"><svg class="i"><use href="#i-close"/></svg></button></div>`).join('')
      : '<p class="muted">YouTube Music で流したものが、ここに並びます。</p>';
    const hasDemo = D.goals.some(x => x.demo) || D.mats.some(x => x.demo) || D.sessions.some(x => x.demo);
    $('#demoBtn').textContent = hasDemo ? 'サンプルデータを消す' : 'サンプルデータで試す';
  }

  // 再生のしかた（YouTube Music アプリ／このアプリの中）
  const YT_SIGNIN = 'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F';
  function renderPlayHow() {
    const ext = extPlay();
    $$('#stPlay [data-play]').forEach(b => b.setAttribute('aria-checked', String((b.dataset.play === 'app') === ext)));
    $('#stShuffleRow').hidden = ext;
    $('#stYtVol').closest('.fld').hidden = ext;
    let h;
    if (ext) {
      h = `勉強をはじめたとき（勉強中に曲を選び直したときも）に YouTube Music アプリ（入っていなければブラウザの YouTube Music）が開いて、自分のアカウントのまま再生します。YouTube Music Premium なら広告なしで、画面を消しても流れつづけます。再生を確かめたら、この画面に戻ってきてください。次の曲・シャッフル・音量は YouTube Music アプリやロック画面で操作します。${isIOS ? '開いたあと、左上の「◀ Steady formula」（またはアプリの切り替え）で戻れます。' : ''}`;
    } else if (isIOS) {
      h = `<b>広告なしで流すには（最初に一度だけ）</b>
        <ol class="adfree">
          <li>iPhone の「設定」→「アプリ」→「Safari」（iOS 17 までは「設定」→「Safari」）で、「サイト越えトラッキングを防ぐ」をオフにする</li>
          <li>下のボタンで YouTube を開いて、Premium のアカウントでログインし、この画面に戻る<br><button type="button" class="btn sm primary" id="stYtSignin">${ic('i-play')}YouTube にログイン</button></li>
          <li>曲を流して、広告が出なければ完了です</li>
        </ol>
        iPhone では、1 の設定がオンのあいだ、この画面の中のプレーヤーに YouTube のログインが届かないため、Premium でも広告が流れます。広告を出すかどうかは YouTube が決めるので、設定を変えても出ることがあります（1 の設定はほかのサイトにも効きます）。広告が流れたときは、勉強中の画面のジャケット写真をタップするとプレーヤーが出て「スキップ」を押せます。${standalone() ? '<br>ホーム画面のアプリは Safari とログインが別です。うまくいかないときは、Safari でこのアプリを開いて使ってください。' : ''}`;
    } else {
      h = `ほかのアプリに移らずに、この画面の中で流します。このブラウザで YouTube にログインしていると、Premium のアカウントとして広告なしで再生されることが多いです（ブラウザがサードパーティ Cookie を止めているときは広告が流れます）。<a href="${YT_SIGNIN}" target="_blank" rel="noopener">このブラウザで YouTube にログイン</a>。広告が流れたときは、勉強中の画面のジャケット写真をタップするとプレーヤーが出て「スキップ」を押せます。`;
    }
    $('#stPlayNote').innerHTML = h;
    const si = $('#stYtSignin');
    if (si) si.onclick = ytSignin;
  }
  // YouTube にログイン：戻ってきたらプレーヤーを作り直して、ログインを読み直す
  const RELOG = 'lofi-study-yt-relog';
  function ytSignin() {
    try { localStorage.setItem(RELOG, String(Date.now())); } catch (e) { /* 無視 */ }
    // ホーム画面のアプリは、同じ画面のまま開かないと、ログインがアプリに残らない
    if (standalone()) { location.href = YT_SIGNIN; return; }
    const a = document.createElement('a');
    a.href = YT_SIGNIN; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function afterSignin(fresh) {
    let t = 0;
    try { t = Number(localStorage.getItem(RELOG)) || 0; } catch (e) { /* 無視 */ }
    // ボタンを押してすぐ戻ってきたとき（まだログインしていない）は待つ
    if (!t || (!fresh && Date.now() - t < 8000)) return;
    try { localStorage.removeItem(RELOG); } catch (e) { /* 無視 */ }
    if (Date.now() - t > 3 * 3600e3) return;
    if (!fresh) {
      P.reset();
      if (focusOpen && curMode() === 'yt' && wantYT()) ytOn(); else preloadYT();
    }
    toast('YouTube のログインを読み込み直しました。曲を流して、広告が出ないか確かめてください');
  }

  /* ---------- 背景の選択 ---------- */
  function renderBgPick() {
    const cur = bgNow();
    $('#bgPick').innerHTML = BGS.map(k => `<button type="button" role="radio" aria-checked="${k === cur}" data-bg="${k}"><span class="th th-${k}"></span><b>${BG[k].name}</b><small>${BG[k].sub}</small></button>`).join('');
    const c = CREDITS[cur];
    $('#bgCredit').innerHTML = c
      ? `写真：<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.title)}</a>（${esc(c.author)} / Wikimedia Commons）· <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ja" target="_blank" rel="noopener">CC BY-SA 4.0</a> · 縮小とトリミングをしています`
      : 'アプリの中で描いている夜景です。雨音のときは雨が降ります。';
  }

  /* ---------- アカウントと同期 ---------- */
  const SS = SY.S;
  const signedIn = () => SS.phase === 'in' || (SS.phase === 'loading' && !!SS.user);
  function syncText() {
    if (SS.phase === 'loading') return SS.sync === 'offline' ? 'オフライン' : '確認中…';
    return { saving: '同期中…', ok: SS.at ? `同期済み ${hm(SS.at)}` : '同期済み', offline: 'オフライン（つながったら同期します）', err: '同期できません', idle: '' }[SS.sync] || '';
  }
  const userName = () => SS.user ? (SS.user.name || SS.user.email || 'アカウント') : '';
  function avatar() {
    const u = SS.user;
    if (u && u.photo && /^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(u.photo)) return `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer">`;
    return esc((userName().trim()[0] || '?').toUpperCase());
  }
  let acctOpen = false, acctMode = 'login', acctKey = '';
  // ダイアログを作り直すのは、ログイン状態そのものが変わったときだけ（同期の表示はその場で書き換える）
  const acctPhaseKey = () => signedIn() ? `in|${SS.user ? SS.user.uid : ''}` : SS.phase;
  function renderAcct() {
    const b = $('#acctBtn'), inn = signedIn();
    b.classList.toggle('in', inn);
    b.dataset.sync = inn ? (SS.phase === 'loading' ? 'loading' : SS.sync) : '';
    $('#acctLbl').textContent = inn ? 'ログイン中' : '未ログイン';
    $('#acctAv').innerHTML = inn ? avatar() : ic('i-user');
    const t = inn ? `ログイン中：${userName()}（${syncText()}）` : '未ログイン：押すとログインできます';
    b.setAttribute('aria-label', t);
    b.title = t;
    $('#foot').textContent = inn ? `Steady formula · ${userName()} で同期` : 'Steady formula · ログインしていません（データはこの端末だけ）';
    if (view === 'settings') renderAcctCard();
    if (!acctOpen || !dlg.open) return;
    if (acctKey === acctPhaseKey()) {
      const s = $('#aSync');
      if (s && acctMode === 'me') s.innerHTML = syncLine();
      return;
    }
    // ログインできたら、ダイアログを閉じて知らせる
    if (SS.phase === 'in' && ['login', 'signup'].includes(acctMode)) {
      closeDlg();
      toast(acctMode === 'signup' ? 'アカウントを作りました。データを同期します' : 'ログインしました。データを同期します');
    } else if (acctMode === 'logout' && !signedIn()) {
      acctKey = acctPhaseKey(); // ログアウトの処理が閉じる
    } else acctDlg(acctMode);
  }
  const syncLine = () => `<div class="acct-st in" data-sync="${esc(SS.phase === 'loading' ? 'loading' : SS.sync)}"><span class="st-dot"></span><b>ログイン中</b><span>${esc(syncText())}</span></div>${SS.sync === 'err' && SS.err ? `<p class="hint bad">${esc(SS.err)}</p>` : ''}`;
  const meLine = () => `<div class="acct-me"><span class="av lg">${avatar()}</span><div><b title="${esc(userName())}">${esc(userName())}</b>${SS.user && SS.user.name && SS.user.email ? `<small>${esc(SS.user.email)}</small>` : ''}</div></div>`;
  function renderAcctCard() {
    let h;
    if (SS.phase === 'off') {
      h = `<p class="muted">ログインすると、記録・目標・教材をスマホとパソコンなど、いくつもの端末で共有できます。使い始めるには、最初に一度だけ無料の Firebase の準備が必要です。</p>
        <div class="acct-st"><span class="st-dot"></span><b>未ログイン</b><span>ログインの準備がまだです</span></div>
        <div class="btns"><button type="button" class="btn primary sm" data-acct="setup">準備のしかた</button></div>`;
    } else if (!signedIn()) {
      h = `<p class="muted">ログインすると、記録・目標・教材がほかの端末と自動で同期されます。ログインしなくても、この端末だけで使えます。</p>
        <div class="acct-st"><span class="st-dot"></span><b>未ログイン</b><span>データはこの端末だけに保存</span></div>
        <div class="btns"><button type="button" class="btn primary sm" data-acct="login">ログイン</button><button type="button" class="btn sm" data-acct="signup">アカウントを作る</button></div>`;
    } else {
      h = `${meLine()}${syncLine()}
        <p class="hint">記録・目標・教材・1日の目標・背景などが同期されます（音量はそれぞれの端末で決めます）。</p>
        <div class="btns"><button type="button" class="btn sm" data-acct="sync"><svg class="i"><use href="#i-sync"/></svg>今すぐ同期</button><button type="button" class="btn sm ghost" data-acct="logout">ログアウト</button></div>`;
    }
    if (SY.cfgSource() === 'local') h += `<p class="hint">Firebase の設定はこの端末だけに保存されています。<button type="button" class="link" data-acct="cfgdel">設定を消す</button></p>`;
    $('#acctInfo').innerHTML = h;
    $('#dataNote').textContent = signedIn()
      ? 'ログイン中なので、記録はこの端末とアカウントの両方に保存され、ほかの端末と同期されます。念のため、ときどき書き出しておくと安心です。'
      : '記録はこの端末のブラウザの中に保存されます。ログインすると、ほかの端末とも自動で同期されます。';
  }

  const G_LOGO = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  const RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{doc=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}`;
  function acctDlg(mode) {
    if (SS.phase === 'off') mode = 'setup';
    else if (signedIn() && mode !== 'logout') mode = 'me';
    else if (!signedIn() && (mode === 'me' || mode === 'logout' || mode === 'setup')) mode = 'login';
    acctMode = mode; acctKey = acctPhaseKey();
    let h;
    if (mode === 'setup') {
      h = `<form class="df" id="af"><h2>ログインの準備</h2>
        <p class="muted">ログインと同期には、Google の無料サービス「Firebase」を使います。最初に一度だけ、次の準備をしてください（10分ほど）。</p>
        <ol class="steps">
          <li><a href="https://console.firebase.google.com/" target="_blank" rel="noopener">Firebase コンソール</a>で「プロジェクトを作成」（名前は自由。Google アナリティクスはオフで大丈夫）</li>
          <li>「構築」→「Authentication」→「始める」。ログイン方法で「メール / パスワード」と「Google」を有効にする</li>
          <li>Authentication の「設定」→「承認済みドメイン」に <code>${esc(location.hostname)}</code> を追加</li>
          <li>「構築」→「Firestore Database」→「データベースを作成」（本番環境モード）。「ルール」に下のルールを貼り付けて「公開」</li>
          <li>プロジェクトの概要で「&lt;/&gt;」（ウェブ）を押してアプリを登録し、表示される <code>firebaseConfig</code> をコピーして、下に貼り付ける</li>
        </ol>
        <div class="copyrow"><span>Firestore のルール</span><code class="pre">${esc(RULES)}</code><button type="button" class="btn sm" data-copy>コピー</button></div>
        <label class="fld"><span>firebaseConfig を貼り付け</span><textarea id="cfTxt" rows="5" spellcheck="false" placeholder="const firebaseConfig = { apiKey: &quot;…&quot;, authDomain: &quot;…&quot;, … };"></textarea></label>
        <p class="hint">ここに貼り付けた設定は、この端末だけに保存されます。すべての端末で使えるようにするには、GitHub の <code>js/firebase-config.js</code> に書きます（README を参照）。</p>
        <div class="acts"><button type="button" class="btn ghost" data-act="cancel">閉じる</button><button class="btn primary">保存してログインへ</button></div></form>`;
    } else if (mode === 'me') {
      h = `<div class="df" id="af"><h2>アカウント</h2>${meLine()}<div id="aSync">${syncLine()}</div>
        <p class="hint">この端末の記録・目標・教材は、同じアカウントでログインしているほかの端末と自動で同期されます。</p>
        <div class="acts"><button type="button" class="btn ghost" data-act="cancel">閉じる</button><button type="button" class="btn" data-acct="logout">ログアウト</button><button type="button" class="btn primary" data-acct="sync"><svg class="i"><use href="#i-sync"/></svg>今すぐ同期</button></div></div>`;
    } else if (mode === 'logout') {
      h = `<form class="df" id="af"><h2>ログアウト</h2>
        <p>ログアウトすると、この端末はほかの端末と同期しなくなります。記録はこの端末に残ります。</p>
        <label class="sw"><input type="checkbox" id="aWipe"><span>この端末のデータも消す（アカウントとほかの端末のデータは消えません）</span></label>
        <div class="acts"><button type="button" class="btn ghost" data-act="cancel">キャンセル</button><button class="btn primary">ログアウト</button></div></form>`;
    } else {
      const up = mode === 'signup', rs = mode === 'reset';
      const hn = SY.hint();
      h = `<form class="df acct-f" id="af" novalidate><h2>${up ? 'アカウントを作る' : rs ? 'パスワードの再設定' : 'ログイン'}</h2>
        <p class="muted">${rs ? '登録したメールアドレスに、パスワードを決め直すためのメールを送ります。' : 'ログインすると、記録・目標・教材がスマホやパソコンなど、ほかの端末と自動で同期されます。いまこの端末にある記録も、そのまま引き継がれます。'}</p>
        ${rs ? '' : `<button type="button" class="btn gbtn" data-acct="google">${G_LOGO}Google で${up ? '登録' : 'ログイン'}</button><div class="or"><span>またはメールアドレスで</span></div>`}
        <label class="fld"><span>メールアドレス</span><input type="email" id="aEmail" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required value="${esc(hn && hn.email || '')}"></label>
        ${rs ? '' : `<label class="fld"><span>パスワード${up ? '（6文字以上）' : ''}</span><input type="password" id="aPw" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required></label>`}
        <p class="hint bad" id="aErr" role="alert" hidden></p>
        <div class="acts"><button type="button" class="btn ghost" data-act="cancel">閉じる</button><button class="btn primary" id="aGo">${up ? '登録してログイン' : rs ? 'メールを送る' : 'ログイン'}</button></div>
        <div class="alinks">${mode === 'login' ? '<button type="button" class="link" data-acct="signup">はじめての方：アカウントを作る</button><button type="button" class="link" data-acct="reset">パスワードを忘れた</button>' : '<button type="button" class="link" data-acct="login">ログインに戻る</button>'}</div>
        ${isIOS && standalone() && !rs ? '<p class="hint">ホーム画面のアプリで Google ログインがうまくいかないときは、メールアドレスでログインしてください。</p>' : ''}
      </form>`;
    }
    openDlg(h);
    acctOpen = true;
    const f = $('#af');
    const err = m => { const e = $('#aErr'); if (e) { e.textContent = m || ''; e.hidden = !m; } else if (m) toast(m); };
    const busy = on => { $$('button', f).forEach(b => { b.disabled = on; }); f.classList.toggle('busy', on); };
    f.addEventListener('click', e => { if (e.target.closest('[data-act=cancel]')) closeDlg(); });
    f.onsubmit = async e => {
      e.preventDefault();
      if (mode === 'setup') {
        const c = SY.parseCfg($('#cfTxt').value);
        if (!c) { toast('firebaseConfig を読み取れませんでした。apiKey・authDomain・projectId・appId が入っているか確かめてください'); return; }
        SY.saveCfg(c);
        initSync();
        toast('Firebase の設定を保存しました');
        acctDlg('login');
        return;
      }
      if (mode === 'logout') {
        const wipe = $('#aWipe').checked;
        busy(true);
        const res = await SY.logout();
        busy(false);
        if (!res.ok) { toast(res.msg || 'ログアウトできませんでした'); return; }
        if (wipe) { D = defaults(); takeSnap(); writeLocal(); render(); applyBg(); }
        closeDlg();
        toast(wipe ? 'ログアウトして、この端末のデータを消しました' : 'ログアウトしました');
        return;
      }
      const email = $('#aEmail').value.trim(), pw = $('#aPw') ? $('#aPw').value : '';
      if (!email) { err('メールアドレスを入れてください'); return; }
      if (mode !== 'reset' && pw.length < 6) { err(mode === 'signup' ? 'パスワードは6文字以上にしてください' : 'パスワードを入れてください'); return; }
      err(''); busy(true);
      const res = mode === 'signup' ? await SY.signupEmail(email, pw) : mode === 'reset' ? await SY.resetPw(email) : await SY.loginEmail(email, pw);
      if (!f.isConnected) return;
      busy(false);
      if (res.ok) {
        if (mode === 'reset') { toast('メールを送りました。届いたメールからパスワードを決め直してください'); acctDlg('login'); }
        // ログインできたときは renderAcct がダイアログを閉じる
      } else if (!res.silent) err(res.msg);
    };
    f.addEventListener('click', async e => {
      const b = e.target.closest('[data-acct=google]');
      if (!b) return;
      err(''); busy(true);
      const res = await SY.loginGoogle();
      if (!f.isConnected) return;
      busy(false);
      if (!res.ok && !res.silent) err(res.msg);
    });
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-acct]');
    if (!t || t.dataset.acct === 'google') return;
    const a = t.dataset.acct;
    if (a === 'sync') { SY.now(); toast('同期しています'); }
    else if (a === 'cfgdel') armed(t, 'もう一度押すと消します', () => { SY.clearCfg(); location.reload(); });
    else acctDlg(a);
  });

  let pendingRemote = false;
  dlg.addEventListener('close', () => {
    acctOpen = false;
    if (pendingRemote) { pendingRemote = false; SY.remerge(); }
  });
  function initSync() {
    SY.init({
      getLocal: () => D,
      // ほかの端末で変わった内容を受け取ったとき（編集中のダイアログがあれば、閉じてから反映する）
      applyRemote(M, first) {
        if (dlg.open && !acctOpen) { pendingRemote = true; return; }
        D = normalize(M);
        takeSnap(); writeLocal(); T = null;
        render(); applyBg();
        if (focusOpen) updFocus(true);
        if (first) toast('ほかの端末のデータと同期しました');
      },
      onchange: renderAcct,
      onerror: msg => toast(msg)
    });
  }

  /* ---------- サンプルデータ ---------- */
  function loadDemo() {
    const t0 = today0();
    const key = n => dkey(addDays(t0, n));
    const g1 = { id: uid(), title: '英検2級に合格する', due: key(46), note: '一次試験の日。単語と過去問を中心に', demo: true };
    const g2 = { id: uid(), title: '数学の定期テストで80点', due: key(17), note: '', demo: true };
    const mats = [
      { id: uid(), title: '英単語帳', total: 360, unit: 'ページ', cur: 0, goal: g1.id, due: '', color: COLORS[0], demo: true },
      { id: uid(), title: '英検2級 過去問題集', total: 180, unit: 'ページ', cur: 0, goal: g1.id, due: '', color: COLORS[1], demo: true },
      { id: uid(), title: '数学II 問題集', total: 240, unit: 'ページ', cur: 0, goal: g2.id, due: '', color: COLORS[3], demo: true },
      { id: uid(), title: '現代文 読解ドリル', total: 30, unit: '課', cur: 0, goal: '', due: key(60), color: COLORS[4], demo: true }
    ];
    const start = { [mats[0].id]: 84, [mats[1].id]: 20, [mats[2].id]: 62, [mats[3].id]: 6 };
    mats.forEach(m => { m.cur = start[m.id]; });
    const sess = [];
    for (let i = 38; i >= 1; i--) {
      if (Math.random() < .22) continue;
      const day = addDays(t0, -i);
      let h = 19 + Math.floor(Math.random() * 3), mi = Math.floor(Math.random() * 4) * 15;
      const n = 1 + (Math.random() < .55 ? 1 : 0) + (Math.random() < .15 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const m = mats[(Math.random() * (i > 20 ? 3 : 4)) | 0];
        const mins = 25 + Math.floor(Math.random() * 6) * 10;
        const st = new Date(day); st.setHours(h, mi, 0, 0);
        const step = m.unit === '課' ? 1 : Math.max(2, Math.round(mins / (m === mats[0] ? 6 : 10)));
        const p0 = m.cur, p1 = Math.min(m.total, p0 + step);
        m.cur = p1;
        sess.push({ id: uid(), start: st.getTime(), end: st.getTime() + mins * 60e3, dur: mins * 60, mat: m.id, p0, p1, memo: j === 0 && Math.random() < .25 ? ['長文の時間配分がつかめた', '間違えた問題に印をつけた', 'ここから応用問題', 'リスニングも少し'][(Math.random() * 4) | 0] : '', music: Math.random() < .7 ? 'lofi' : 'yt', demo: true });
        const end = new Date(st.getTime() + (mins + 10) * 60e3);
        h = end.getHours(); mi = end.getMinutes();
      }
    }
    D.goals.push(g1, g2);
    D.mats.push(...mats);
    D.sessions.push(...sess);
    D.sessions.sort((a, b) => a.start - b.start);
    if (!D.settings.mat) D.settings.mat = mats[0].id;
    save(); render();
    toast('サンプルを入れました。設定からいつでも消せます');
  }
  function removeDemo() {
    const snap = JSON.stringify(D);
    const ids = new Set(D.mats.filter(m => m.demo).map(m => m.id));
    D.goals = D.goals.filter(x => !x.demo);
    D.mats = D.mats.filter(x => !x.demo);
    D.sessions = D.sessions.filter(x => !x.demo);
    D.sessions.forEach(s => { if (ids.has(s.mat)) s.mat = ''; });
    if (ids.has(D.settings.mat)) D.settings.mat = '';
    save(); render(); undoable('サンプルを消しました', snap);
  }

  /* ---------- イベント ---------- */
  $('#startForm').addEventListener('submit', e => { e.preventDefault(); startStudy(); });
  $('#sMat').addEventListener('change', e => { D.settings.mat = e.target.value; save(); });
  $('#sMode').addEventListener('click', e => {
    const b = e.target.closest('[data-mode]');
    if (!b || R) return;
    D.settings.mode = b.dataset.mode; save(); renderHome();
    applyLayout();
    if (D.settings.mode === 'lofi') radio.warm();
    preloadYT();
  });
  $('#ytPick').onclick = () => openYt();

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-emat],[data-egoal],[data-esess],[data-addmat],[data-new],[data-rdel],[data-copy],[data-copyurl],[data-ext],[data-install]');
    if (!t) return;
    if (t.dataset.emat) matDlg(t.dataset.emat);
    else if (t.dataset.egoal) goalDlg(t.dataset.egoal);
    else if (t.dataset.esess) sessionDlg({ id: t.dataset.esess });
    else if (t.hasAttribute('data-addmat')) matDlg(null, t.dataset.addmat);
    else if (t.dataset.new === 'mat') matDlg(null, '');
    else if (t.dataset.new === 'goal') goalDlg();
    else if (t.dataset.new === 'demo') loadDemo();
    else if (t.dataset.rdel != null) {
      const snap = JSON.stringify(D);
      D.settings.recent.splice(Number(t.dataset.rdel), 1);
      save(); render(); undoable('履歴から削除しました', snap);
    } else if (t.hasAttribute('data-copy')) copyText(t.previousElementSibling.textContent);
    else if (t.hasAttribute('data-copyurl')) copyText(location.origin + location.pathname);
    else if (t.hasAttribute('data-ext')) { const u = new URL(location.href); u.hash = ''; u.searchParams.set('openExternalBrowser', '1'); location.href = u.toString(); }
    else if (t.hasAttribute('data-install')) { closeDlg(); doInstall(); }
  });
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast('コピーしました'); } catch (e) { toast('コピーできませんでした。長押しで選択してコピーしてください'); }
  }

  $('#addSess').onclick = () => sessionDlg({});
  $('#moreSess').onclick = () => { shownSess += 30; renderLog(); };
  $('#addGoal').onclick = () => goalDlg();
  $('#addMat').onclick = () => matDlg(null, '');
  $('#gDaily').addEventListener('change', e => { D.settings.daily = clamp(Math.round(num(e.target.value) || 0), 0, 1440); save(); renderGoals(); });
  $('#gWeekly').addEventListener('change', e => { D.settings.weekly = clamp(Math.round((num(e.target.value) || 0) * 60), 0, 10080); save(); renderGoals(); });

  // 設定：音
  if (!VOL_OK) { document.body.classList.add('no-vol'); $('#volNote').hidden = false; $$('#stLofiVol,#stRainVol').forEach(x => { x.disabled = true; }); }
  $('#stLofiVol').addEventListener('input', e => { D.settings.lofiVol = Number(e.target.value); radio.setVol(D.settings.lofiVol / 100); save(); });
  $('#stRainVol').addEventListener('input', e => { D.settings.rainVol = Number(e.target.value); rain.setVol(D.settings.rainVol / 100); save(); });
  $('#stYtVol').addEventListener('input', e => { D.settings.ytVol = Number(e.target.value); P.vol(D.settings.ytVol); save(); });
  $('#stPlay').addEventListener('click', e => {
    const b = e.target.closest('[data-play]');
    if (!b || b.dataset.play === D.settings.ytWhere) return;
    D.settings.ytWhere = b.dataset.play;
    save();
    renderPlayHow();
    applyLayout();
    focus.removeAttribute('data-ytm');
    peek(false);
    if (extPlay()) { ytOff(); tapHint(false); } else preloadYT();
    toast(extPlay() ? '勉強をはじめると YouTube Music アプリが開きます' : '曲はこのアプリの中で流します');
  });
  $('#stShuffle').addEventListener('change', e => { D.settings.shuffle = e.target.checked; P.setShuffle(D.settings.shuffle); save(); });
  // 設定：YouTube の API キーなど（この端末だけに保存。書き出しには入らない）
  ['stKey', 'stClient'].forEach(id => $('#' + id).addEventListener('change', () => {
    A.saveCfg({ key: $('#stKey').value.trim(), client: $('#stClient').value.trim() });
    yS.res = null; yS.err = '';
    renderSettings(); toast('保存しました');
  }));

  // 設定：データ
  $('#exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `study-log-${dkey(Date.now())}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $('#copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(D)); toast('データをコピーしました。メモアプリなどに貼って保管できます'); }
    catch (e) { toast('コピーできませんでした。「ファイルに書き出す」を使ってください'); }
  };
  function confirmImport(data) {
    if (!data || !Array.isArray(data.sessions)) { toast('このアプリのデータではないようです'); return; }
    const n = normalize(data);
    openDlg(`<div class="df"><h2>データを読み込む</h2>
      <p>記録 ${n.sessions.length}件・教材 ${n.mats.length}冊・目標 ${n.goals.length}件 のデータです。いまのデータは置き換わります。</p>
      <div class="acts"><button type="button" class="btn ghost" id="impNo">キャンセル</button><button type="button" class="btn primary" id="impYes">置き換える</button></div></div>`);
    $('#impNo').onclick = closeDlg;
    $('#impYes').onclick = () => { const snap = JSON.stringify(D); D = n; save(); closeDlg(); render(); undoable('データを読み込みました', snap); };
  }
  $('#importFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (x) { toast('読み込めないファイルです'); return; }
    confirmImport(data);
  });
  $('#pasteBtn').onclick = () => {
    openDlg(`<form class="df" id="pf"><h2>コピーしたデータを読み込む</h2>
      <p class="muted">別のブラウザで「データをコピー」したものを、ここに貼り付けます。</p>
      <textarea id="pText" rows="5" placeholder="ここに貼り付け" aria-label="データ" data-focus></textarea>
      <div class="acts"><button type="button" class="btn ghost" id="pNo">キャンセル</button><button class="btn primary">読み込む</button></div></form>`);
    $('#pNo').onclick = closeDlg;
    $('#pf').onsubmit = ev => {
      ev.preventDefault();
      let data;
      try { data = JSON.parse($('#pText').value.trim()); } catch (x) { toast('データの形が正しくありません。全部コピーできているか確かめてください'); return; }
      confirmImport(data);
    };
  };
  $('#demoBtn').onclick = () => {
    const hasDemo = D.goals.some(x => x.demo) || D.mats.some(x => x.demo) || D.sessions.some(x => x.demo);
    if (hasDemo) removeDemo(); else loadDemo();
  };
  // ログイン中は、すべての端末とアカウントから消す。ログインしていなければ、この端末だけ
  $('#wipeBtn').onclick = e => armed(e.currentTarget, signedIn() ? 'もう一度押すと全端末から消えます' : 'もう一度押すと全部消えます', () => {
    const snap = JSON.stringify(D);
    D = defaults();
    if (signedIn()) save(); else { takeSnap(); writeLocal(); }
    render(); applyBg(); undoable('すべてのデータを削除しました', snap);
  });
  $('#acctBtn').onclick = () => acctDlg(signedIn() ? 'me' : 'login');
  $('#bgPick').addEventListener('click', e => { const b = e.target.closest('[data-bg]'); if (b) setBg(b.dataset.bg); });

  // 勉強中の操作
  $('#cPause').onclick = togglePause;
  $('#cMusic').onclick = toggleMusic;
  $('#cRain').onclick = toggleRain;
  $('#cPrev').onclick = () => { if (R && R.mode === 'yt') P.prev(); };
  $('#cNext').onclick = () => { if (!R) return; if (R.mode === 'yt') P.next(); else if (R.mode === 'lofi') radio.advance(); };
  $('#cShuf').onclick = () => { D.settings.shuffle = !D.settings.shuffle; P.setShuffle(D.settings.shuffle); save(); updSoundUI(); toast(D.settings.shuffle ? 'シャッフル再生：オン' : 'シャッフル再生：オフ'); };
  $('#cPick').onclick = () => openYt();
  $('#cVol').addEventListener('input', e => {
    const v = Number(e.target.value);
    if (raining()) { D.settings.rainVol = v; rain.setVol(v / 100); }
    else if (R && R.mode === 'yt') { D.settings.ytVol = v; P.vol(v); }
    else { D.settings.lofiVol = v; radio.setVol(v / 100); }
    save();
  });
  $('#cSwap').onclick = () => {
    if (!R) return;
    const nx = nextMode(R.mode);
    R.mode = nx; D.settings.mode = nx; save();
    tapHint(false);
    if (nx === 'yt') {
      const s = D.settings.ytSrc;
      if (s && P.key !== YK.key(s)) { setTrack(srcTitle(s), srcSub(s)); setArt(firstId(s)); }
    }
    setSnd(nx === 'none' ? 'off' : 'music');
    if (nx === 'yt' && !D.settings.ytSrc) openYt();
  };
  const fsOK = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  $('#cFull').hidden = !fsOK;
  $('#cFull').onclick = () => {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (focus.requestFullscreen || focus.webkitRequestFullscreen).call(focus);
    } catch (e) { /* 対応していない */ }
  };
  $('#cEnd').onclick = endStudy;
  // このアプリの中で流しているとき、ジャケット写真をタップするとプレーヤーを出す／隠す（広告の「スキップ」用）
  $('#fCover').addEventListener('click', () => {
    if (!R || curMode() !== 'yt' || extPlay() || !P.ready) return;
    peek(!focus.classList.contains('peek'));
  });
  $('#fPeekOff').onclick = () => peek(false);
  // YouTube Music で再生：開いたことを覚えて、同じものでもう一度開かないようにする
  $('#fOpen').addEventListener('click', () => { const s = D.settings.ytSrc; if (R && s) { R.ext = YK.key(s); saveRun(); } });
  $('#cBg').onclick = () => { const nb = BGS[(BGS.indexOf(bgNow()) + 1) % BGS.length]; setBg(nb); toast(`背景：${BG[nb].name}`); poke(); };
  document.addEventListener('keydown', e => {
    if (!focusOpen || dlg.open || ytDlg.open || e.target.closest('input,select,textarea,button')) return;
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') afterSignin(false); });

  /* ---------- 起動 ---------- */
  const red = A.catchRedirect();
  let openLibAfter = false;
  // 画面なしでは接続し直せなかったとき（Google からログアウトしていた など）は、ふつうの接続画面へ
  if (red && red.retry) A.login(red.back, true);
  else if (red) {
    if (location.hash === '#lib') { history.replaceState(null, '', location.pathname + location.search + '#home'); openLibAfter = red.ok; }
    setTimeout(() => toast(red.ok ? (red.silent ? 'YouTube Music に再接続しました' : 'YouTube Music に接続しました') : red.msg), 300);
  }
  setInterval(() => {
    if (focusOpen) updFocus(false);
    else if (view === 'home') tickHome(false);
  }, 250);
  initSync();
  applyBg();
  route();
  preloadYT();
  afterSignin(true);
  if (R) setTimeout(() => toast('計測中の勉強があります。「画面に戻る」で続きから再開できます'), red ? 3200 : 0);
  if (openLibAfter) setTimeout(() => openYt('lib'), 400);
  // 最初の曲と雨音を先に用意しておく（再生ボタンを押したらすぐ鳴るように）
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 1200));
  idle(() => { if (curMode() === 'lofi') radio.warm(); });
  setTimeout(() => idle(() => rain.warm()), 4000);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* オフライン対応なしで動く */ });
  }
  window.__app = { get D() { return D; }, get R() { return R; }, radio, rain, P, A, YK, SY, openYt, selectSource, pace };
})();
