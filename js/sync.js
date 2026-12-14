/* ログインと、ほかの端末との同期（Firebase Authentication + Cloud Firestore）
   データは users/{uid}/b/{バケット} に JSON 文字列で置く：
     main   … 同期する設定・目標・削除の記録
     mats   … 教材（アイコン写真を含む）
     s-2026 … その年の勉強記録
   どの端末でも「項目ごとに新しいほうを残す」合わせ方をするので、オフラインで記録しても失われない */
(function () {
  'use strict';

  /* ---------- データの合わせ方（Firebase なしでも使える部分） ---------- */
  // 端末ごとに違ってよい設定（音量・いま選んでいるもの）は同期しない
  const SYNC_SETTINGS = ['daily', 'weekly', 'ytSrc', 'recent', 'shuffle', 'bg'];
  const KINDS = ['goals', 'mats', 'sessions'];
  const DEL_KEEP = 400 * 864e5;

  // キーの順番をそろえた JSON（端末が違っても同じ内容なら同じ文字列になる）
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  const pickSettings = st => { const o = {}; for (const k of SYNC_SETTINGS) if (st && st[k] !== undefined) o[k] = st[k]; return o; };

  function merge(L, R) {
    const now = Date.now();
    const del = {};
    for (const src of [L.del, R.del]) {
      for (const id in src || {}) {
        const t = Number(src[id]) || 0;
        if (now - t < DEL_KEEP && (!(id in del) || t > del[id])) del[id] = t;
      }
    }
    const out = Object.assign({}, L, { del });
    for (const k of KINDS) {
      const map = new Map();
      for (const it of L[k] || []) if (it && it.id) map.set(it.id, it);
      for (const it of R[k] || []) {
        if (!it || !it.id) continue;
        const a = map.get(it.id);
        if (!a) { map.set(it.id, it); continue; }
        const ua = a.u || 0, ub = it.u || 0;
        // 同じ時刻なら、どの端末でも同じほうを選ぶ（行ったり来たりしないように）
        if (ub > ua || (ub === ua && canon(it) > canon(a))) map.set(it.id, it);
      }
      out[k] = [...map.values()].filter(it => !(it.id in del) || del[it.id] < (it.u || 0));
    }
    out.sessions.sort((a, b) => a.start - b.start);
    const ls = L.su || 0, rs = R.su || 0;
    out.settings = Object.assign({}, L.settings);
    if (rs > ls || (rs === ls && canon(pickSettings(R.settings)) > canon(pickSettings(L.settings)))) {
      Object.assign(out.settings, pickSettings(R.settings));
    }
    out.su = Math.max(ls, rs);
    return out;
  }

  function toBuckets(D) {
    const b = {
      main: { settings: pickSettings(D.settings), su: D.su || 0, goals: D.goals || [], del: D.del || {} },
      mats: { mats: D.mats || [] }
    };
    for (const s of D.sessions || []) {
      const id = 's-' + new Date(s.start).getFullYear();
      (b[id] = b[id] || { sessions: [] }).sessions.push(s);
    }
    return b;
  }
  function fromBuckets(map) {
    const m = map.main || {};
    const D = { settings: m.settings || {}, su: m.su || 0, goals: m.goals || [], del: m.del || {}, mats: (map.mats || {}).mats || [], sessions: [] };
    for (const id in map) if (/^s-\d{4}$/.test(id)) D.sessions.push(...(map[id].sessions || []));
    D.sessions.sort((a, b) => a.start - b.start);
    return D;
  }

  /* ---------- Firebase ---------- */
  const CFG_KEY = 'steady-firebase', HINT_KEY = 'steady-account';
  function readCfg() {
    const ok = c => c && typeof c === 'object' && c.apiKey && c.projectId && c.authDomain && c.appId;
    if (ok(window.SF_FIREBASE)) return { c: window.SF_FIREBASE, src: 'file' };
    try { const c = JSON.parse(localStorage.getItem(CFG_KEY)); if (ok(c)) return { c, src: 'local' }; } catch (e) { /* 無視 */ }
    return null;
  }
  // Firebase コンソールの「const firebaseConfig = {...}」をそのまま貼っても読めるようにする
  function parseCfg(text) {
    const get = k => { const m = String(text).match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`)); return m ? m[1].trim() : ''; };
    const c = { apiKey: get('apiKey'), authDomain: get('authDomain'), projectId: get('projectId'), appId: get('appId') };
    const sb = get('storageBucket'), ms = get('messagingSenderId');
    if (sb) c.storageBucket = sb;
    if (ms) c.messagingSenderId = ms;
    return c.apiKey && c.authDomain && c.projectId && c.appId ? c : null;
  }

  const ERR = {
    'auth/invalid-email': 'メールアドレスの形が正しくありません',
    'auth/missing-email': 'メールアドレスを入れてください',
    'auth/missing-password': 'パスワードを入れてください',
    'auth/invalid-credential': 'メールアドレスかパスワードが違います',
    'auth/invalid-login-credentials': 'メールアドレスかパスワードが違います',
    'auth/wrong-password': 'メールアドレスかパスワードが違います',
    'auth/user-not-found': 'このメールアドレスのアカウントはありません。「アカウントを作る」から登録してください',
    'auth/email-already-in-use': 'このメールアドレスはもう登録されています。ログインしてください',
    'auth/weak-password': 'パスワードは6文字以上にしてください',
    'auth/password-does-not-meet-requirements': 'パスワードの条件を満たしていません（長さ・文字の種類）',
    'auth/too-many-requests': '試した回数が多すぎます。しばらく待ってからもう一度お試しください',
    'auth/network-request-failed': '通信できませんでした。ネット接続を確かめてください',
    'auth/popup-blocked': 'ログイン用のウィンドウが開けませんでした。もう一度押すか、メールアドレスでログインしてください',
    'auth/unauthorized-domain': 'このアドレスが Firebase の「承認済みドメイン」に入っていません（設定方法は README）',
    'auth/operation-not-allowed': 'Firebase でこのログイン方法が有効になっていません（Authentication → ログイン方法）',
    'auth/configuration-not-found': 'Firebase で Authentication を「始める」が済んでいないようです',
    'auth/invalid-api-key': 'Firebase の設定（apiKey）が正しくありません',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Firebase の設定（apiKey）が正しくありません',
    'auth/web-storage-unsupported': 'このブラウザの設定（プライベートブラウズなど）ではログインできません',
    'auth/internal-error': 'ログインでエラーが起きました。もう一度お試しください',
    'auth/user-disabled': 'このアカウントは無効になっています',
    'permission-denied': '同期が拒否されました。Firestore のルールを確認してください（README）',
    'unavailable': 'いまは同期できません（オフライン）。つながったら自動で同期します',
    'resource-exhausted': 'Firebase の無料枠の上限に達しました。明日になると同期が再開します',
    'not-found': 'Firestore データベースが作られていないようです（README）',
    'failed-precondition': 'Firestore データベースが作られていないようです（README）'
  };
  const SILENT = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];
  function errMsg(e) {
    const code = (e && e.code) || '';
    return ERR[code] || ERR[code.replace(/^firestore\//, '')] || ((e && e.message) ? 'エラー：' + e.message.replace(/^Firebase:\s*/, '') : 'エラーが起きました');
  }

  const S = {
    phase: 'off',     // off（設定なし）/ loading / out / in
    user: null,       // { uid, email, name, photo, google }
    sync: 'idle',     // idle / saving / ok / err / offline
    at: 0,            // 最後に同期できた時刻
    err: ''
  };
  let F = null, app = null, auth = null, db = null, unsub = null;
  let hooks = { getLocal: () => null, applyRemote: () => {}, onchange: () => {}, onerror: () => {} };
  let known = {}, ready = false, remote = null, pushT = null, pending = false, busy = false, again = false, loadP = null;

  const emit = () => { try { hooks.onchange(S); } catch (e) { console.error(e); } };
  const hint = () => { try { return JSON.parse(localStorage.getItem(HINT_KEY)); } catch (e) { return null; } };
  const setHint = u => { try { u ? localStorage.setItem(HINT_KEY, JSON.stringify(u)) : localStorage.removeItem(HINT_KEY); } catch (e) { /* 無視 */ } };

  function load() {
    if (loadP) return loadP;
    const cfg = readCfg();
    if (!cfg) return Promise.reject(new Error('not configured'));
    const url = new URL('js/vendor/firebase.js', document.baseURI).href;
    loadP = import(url).then(mod => {
      F = mod;
      app = F.initializeApp(cfg.c);
      auth = F.getAuth(app);
      try { auth.languageCode = 'ja'; } catch (e) { /* 無視 */ }
      db = F.initializeFirestore(app, { ignoreUndefinedProperties: true });
      const emu = window.SF_FIREBASE_EMU;
      if (emu) {
        F.connectAuthEmulator(auth, emu.auth, { disableWarnings: true });
        F.connectFirestoreEmulator(db, emu.host, emu.port);
      }
      F.onAuthStateChanged(auth, onUser);
      return F;
    });
    loadP.catch(e => {
      loadP = null;
      if (hint()) { S.phase = 'loading'; S.sync = 'offline'; } else S.phase = 'out';
      S.err = 'ログインの準備ができませんでした（オフライン？）';
      emit(); console.error(e);
    });
    return loadP;
  }

  function onUser(u) {
    if (unsub) { unsub(); unsub = null; }
    known = {}; ready = false; remote = null;
    clearTimeout(pushT);
    if (!u) {
      S.phase = 'out'; S.user = null; S.sync = 'idle'; S.at = 0;
      setHint(null); emit(); return;
    }
    const google = (u.providerData || []).some(p => p.providerId === 'google.com');
    S.phase = 'in';
    S.user = { uid: u.uid, email: u.email || '', name: u.displayName || '', photo: u.photoURL || '', google };
    S.sync = navigator.onLine ? 'saving' : 'offline'; S.err = '';
    setHint({ email: S.user.email, name: S.user.name });
    emit();
    const col = F.collection(db, 'users', u.uid, 'b');
    unsub = F.onSnapshot(col, { includeMetadataChanges: true }, snap => {
      if (snap.metadata.fromCache && !ready) return; // サーバーの中身がわかるまで待つ
      if (!snap.metadata.hasPendingWrites) {
        const map = {};
        snap.forEach(d => {
          const j = d.get('j');
          if (typeof j !== 'string') return;
          known[d.id] = j;
          try { map[d.id] = JSON.parse(j); } catch (e) { /* 壊れたバケットは無視 */ }
        });
        remote = fromBuckets(map);
        const first = !ready;
        ready = true;
        remerge(first);
      }
      if (!busy && !pending && !snap.metadata.hasPendingWrites && !snap.metadata.fromCache && S.sync !== 'err') { S.sync = 'ok'; S.at = Date.now(); S.err = ''; emit(); }
    }, e => {
      S.sync = 'err'; S.err = errMsg(e); emit(); hooks.onerror(S.err);
    });
  }

  // 受け取ったデータと、この端末のデータを合わせる
  function remerge(first) {
    if (!remote) return;
    const L = hooks.getLocal();
    if (!L) return;
    const M = merge(L, remote);
    const changed = canon(stripLocal(M)) !== canon(stripLocal(L));
    if (changed) hooks.applyRemote(M, first);
    push(0);
  }
  const stripLocal = D => ({ settings: pickSettings(D.settings), su: D.su || 0, goals: D.goals, mats: D.mats, sessions: D.sessions, del: D.del });

  function push(delay) {
    if (S.phase !== 'in') return;
    clearTimeout(pushT);
    pending = true;
    const st = navigator.onLine ? 'saving' : 'offline';
    if (ready && S.sync !== st && S.sync !== 'err') { S.sync = st; emit(); }
    pushT = setTimeout(doPush, delay == null ? 1500 : delay);
  }
  async function doPush() {
    pending = false;
    if (!ready || !auth || !auth.currentUser) return;
    if (busy) { again = true; return; }
    const L = hooks.getLocal();
    if (!L) return;
    const b = toBuckets(L);
    for (const id in known) if (!b[id] && /^s-/.test(id)) b[id] = { sessions: [] };
    const out = [];
    for (const id in b) {
      const j = canon(b[id]);
      if (j !== known[id]) out.push([id, j]);
    }
    if (!out.length) { if (S.sync !== 'ok') { S.sync = 'ok'; S.at = Date.now(); S.err = ''; emit(); } return; }
    const big = out.find(x => x[1].length > 900000);
    if (big) { S.sync = 'err'; S.err = big[0] === 'mats' ? '教材の写真が多すぎて同期できません。写真のアイコンを減らしてください' : 'データが大きすぎて同期できません'; emit(); return; }
    busy = true; again = false;
    S.sync = navigator.onLine ? 'saving' : 'offline'; emit();
    const uid = auth.currentUser.uid;
    const batch = F.writeBatch(db);
    for (const [id, j] of out) batch.set(F.doc(db, 'users', uid, 'b', id), { j, at: F.serverTimestamp() });
    try {
      await batch.commit();
      for (const [id, j] of out) known[id] = j;
      S.sync = 'ok'; S.at = Date.now(); S.err = '';
    } catch (e) {
      S.sync = (e && e.code === 'unavailable') || !navigator.onLine ? 'offline' : 'err';
      S.err = errMsg(e);
      if (S.sync === 'err') hooks.onerror(S.err);
    }
    busy = false;
    emit();
    if (again) push(300);
  }
  window.addEventListener('offline', () => {
    if (S.phase === 'in' && S.sync !== 'err') { S.sync = 'offline'; emit(); }
  });
  window.addEventListener('online', () => {
    if (S.phase === 'in') push(200);
    else if (S.phase === 'loading' && !loadP) load().catch(() => {});
  });

  async function wrap(fn) {
    try { await load(); await fn(); return { ok: true }; } catch (e) {
      const code = (e && e.code) || '';
      if (SILENT.includes(code)) return { ok: false, silent: true };
      return { ok: false, msg: errMsg(e), code };
    }
  }

  window.SFSync = {
    S, merge, canon, toBuckets, fromBuckets, parseCfg, pickSettings, SYNC_SETTINGS,
    configured: () => !!readCfg(),
    cfgSource: () => (readCfg() || {}).src || '',
    hint,
    init(h) {
      hooks = Object.assign(hooks, h);
      if (!readCfg()) { S.phase = 'off'; emit(); return; }
      const hn = hint();
      // 前回ログインしていたなら、読み込みが終わるまで「ログイン中」と表示しておく
      S.phase = hn ? 'loading' : 'out';
      if (hn) S.user = { uid: '', email: hn.email || '', name: hn.name || '', photo: '', google: false };
      emit();
      const go = () => load().catch(() => {});
      if (hn) go(); else (window.requestIdleCallback || (f => setTimeout(f, 1500)))(go);
    },
    push,
    remerge: () => remerge(false),
    now: () => { if (S.phase === 'in' && ready) remerge(false); },
    loginEmail: (email, pw) => wrap(() => F.signInWithEmailAndPassword(auth, email, pw)),
    signupEmail: (email, pw) => wrap(() => F.createUserWithEmailAndPassword(auth, email, pw)),
    resetPw: email => wrap(() => F.sendPasswordResetEmail(auth, email)),
    loginGoogle: () => wrap(() => { const p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return F.signInWithPopup(auth, p); }),
    logout: () => wrap(() => F.signOut(auth)),
    saveCfg(c) { try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch (e) { /* 保存不可 */ } },
    clearCfg() { try { localStorage.removeItem(CFG_KEY); } catch (e) { /* 無視 */ } }
  };
})();
