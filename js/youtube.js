/* YouTube Music：リンクの読み取り・プレーヤーの操作・検索とライブラリ（YouTube Data API v3） */
(function () {
  'use strict';

  const ID = /^[\w-]{11}$/;
  const decode = s => { const t = document.createElement('textarea'); t.innerHTML = String(s || ''); return t.value; };
  const noTopic = s => decode(s).replace(/\s*-\s*Topic$/, '');
  const okThumb = u => typeof u === 'string' && /^https:\/\/i\d?\.ytimg\.com\//.test(u) ? u : '';
  const thumb = id => ID.test(id || '') ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '';

  // 再生するもの： { kind:'pl', list } プレイリスト・アルバム・ミックス ／ { kind:'ids', ids:[…], start } 曲の並び
  function parse(input) {
    input = (input || '').trim();
    if (!input) return null;
    if (ID.test(input)) return { kind: 'ids', ids: [input], start: 0 };
    let u;
    try { u = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input); } catch (e) { return null; }
    const host = u.hostname.replace(/^(www|m)\./, '');
    if (!/(^|\.)youtube\.com$|^youtu\.be$|^youtube-nocookie\.com$/.test(host)) return null;
    let v = u.searchParams.get('v') || '';
    const list = (u.searchParams.get('list') || '').replace(/[^\w-]/g, '');
    if (host === 'youtu.be') v = u.pathname.slice(1).split('/')[0];
    const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/);
    if (m) v = m[1];
    if (!ID.test(v)) v = '';
    if (list) return { kind: 'pl', list, v };
    if (v) return { kind: 'ids', ids: [v], start: 0 };
    return null;
  }
  const key = s => !s ? '' : (s.kind === 'pl' ? 'pl:' + s.list : 'ids:' + (s.ids || []).join(',')) + '@' + (s.start || 0);

  /* ---------- 埋め込みプレーヤー ---------- */
  const P = {
    p: null, ready: false, readyP: null, apiP: null, key: '', src: null, pending: null,
    vid: '', title: '', errs: 0, shuffle: false, meta: new Map(),
    // want: 最初に流したい曲 ／ begun: その曲が流れ始めたか（シャッフルはそのあとで効かせる）
    want: '', aimed: false, begun: false, hold: false, gen: 0,
    on: { track() {}, state() {}, error() {} },
    loadApi() {
      if (window.YT && window.YT.Player) return Promise.resolve();
      if (this.apiP) return this.apiP;
      this.apiP = new Promise((res, rej) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { try { if (prev) prev(); } catch (e) { /* 無視 */ } res(); };
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        s.onerror = () => rej(new Error('load'));
        document.head.appendChild(s);
        setTimeout(() => rej(new Error('timeout')), 15000);
      });
      this.apiP.catch(() => { this.apiP = null; });
      return this.apiP;
    },
    ensure() {
      if (this.readyP) return this.readyP;
      const gen = ++this.gen;
      this.readyP = this.loadApi().then(() => new Promise((res, rej) => {
        if (gen !== this.gen) { rej(new Error('reset')); return; }
        document.getElementById('ytSlot').innerHTML = '<div id="ytPlayer"></div>';
        const pv = { playsinline: 1, rel: 0 };
        if (/^https?:$/.test(location.protocol)) pv.origin = location.origin;
        this.p = new window.YT.Player('ytPlayer', {
          width: '100%', height: '100%', playerVars: pv,
          events: {
            onReady: () => {
              this.ready = true;
              if (this.pending) { const q = this.pending; this.pending = null; this.apply(q.src, q.autoplay); }
              res();
            },
            onStateChange: e => this.state(e.data),
            onError: e => this.err(e.data)
          }
        });
        setTimeout(() => { if (!this.ready) rej(new Error('timeout')); }, 20000);
      }));
      this.readyP.catch(() => {
        if (gen !== this.gen) return;
        this.readyP = null;
        try { if (this.p) this.p.destroy(); } catch (e) { /* 無視 */ }
        this.p = null; this.ready = false;
      });
      return this.readyP;
    },
    // プレーヤーを作り直す（YouTube にログインしたあと、ログインを読み直すため）。次の set() で新しく作る
    reset() {
      this.gen++;
      try { if (this.p) this.p.destroy(); } catch (e) { /* 無視 */ }
      this.p = null; this.ready = false; this.readyP = null; this.pending = null;
      this.key = ''; this.src = null; this.vid = ''; this.title = '';
      this.aimed = false; this.begun = false; this.hold = false;
    },
    // autoplay=true で再生、false で読み込みだけ
    set(src, autoplay) {
      if (this.ready) { this.apply(src, autoplay); return Promise.resolve(); }
      this.pending = { src, autoplay };
      return this.ensure();
    },
    apply(src, autoplay) {
      const k = key(src);
      if (k === this.key) { if (autoplay) this.play(); return; }
      this.key = k; this.src = src; this.vid = ''; this.title = ''; this.errs = 0;
      this.want = src.kind === 'ids' ? src.ids[src.start || 0] : (src.v || '');
      this.aimed = false; this.begun = false;
      // シャッフルが残っていると、選んだ曲ではなくランダムな曲から始まるので、いったん切る
      this.call('setShuffle', false);
      // プレイリストの途中の曲は、いったん読み込むだけにして、その曲の位置に合わせてから流す（最初の曲が一瞬流れないように）
      this.hold = !!(autoplay && src.kind === 'pl' && this.want);
      this.load(src.start || 0, autoplay && !this.hold);
    },
    load(index, autoplay) {
      const src = this.src;
      try {
        if (src.kind === 'pl') {
          const o = { list: src.list, listType: 'playlist', index };
          if (autoplay) this.p.loadPlaylist(o); else this.p.cuePlaylist(o);
        } else if (autoplay) this.p.loadPlaylist(src.ids, index);
        else this.p.cuePlaylist(src.ids, index);
      } catch (e) { /* 無視 */ }
    },
    // 再生リストが読み込まれたら、選んだ曲の位置にいるか確かめる（違えば、その曲に合わせ直す）
    aim(playing) {
      if (this.aimed || !this.want) return false;
      const q = this.queue();
      if (!q.ids.length) return false;
      this.aimed = true;
      if (q.ids[q.index] === this.want) return false;
      const s0 = this.src.start || 0;
      const i = q.ids[s0] === this.want ? s0 : q.ids.indexOf(this.want);
      if (i < 0) return false;
      if (playing) this.call('playVideoAt', i); else this.load(i, false);
      return true;
    },
    // 選んだ曲が流れ始めてから、くり返しとシャッフルを効かせる（流れている曲はそのまま、次の曲から順番が変わる）
    begin() {
      if (this.begun) return;
      if (this.aim(true)) return;
      this.begun = true;
      this.call('setLoop', true);
      if (this.shuffle) this.call('setShuffle', true);
    },
    setShuffle(b) {
      this.shuffle = !!b;
      if (this.ready && (this.begun || !this.shuffle)) this.call('setShuffle', this.shuffle);
    },
    call(fn, ...a) { if (!this.ready) return undefined; try { return this.p[fn](...a); } catch (e) { return undefined; } },
    play() { if (!this.hold) this.call('playVideo'); },
    pause() { this.hold = false; this.call('pauseVideo'); },
    // 自分で曲を動かしたら、最初の曲に合わせ直すのはやめる
    next() { this.aimed = true; this.call('nextVideo'); },
    prev() {
      this.aimed = true;
      if ((this.call('getCurrentTime') || 0) > 4) this.call('seekTo', 0, true);
      else this.call('previousVideo');
    },
    at(i) { this.aimed = true; this.call('playVideoAt', i); },
    seek(s) { this.call('seekTo', s, true); },
    time() { return this.call('getCurrentTime') || 0; },
    dur() { return this.call('getDuration') || 0; },
    vol(v) { this.call('setVolume', v); if (v > 0) this.call('unMute'); },
    stateNow() { const s = this.call('getPlayerState'); return s == null ? -1 : s; },
    playing() { const s = this.stateNow(); return s === 1 || s === 3; },
    queue() { return { ids: this.call('getPlaylist') || [], index: this.call('getPlaylistIndex') ?? -1 }; },
    track() {
      if (!this.ready) return;
      const d = this.call('getVideoData') || {};
      let id = d.video_id;
      if (!id) { try { id = new URL(this.call('getVideoUrl')).searchParams.get('v'); } catch (e) { /* 無視 */ } }
      if (!ID.test(id || '')) return;
      const m = this.meta.get(id) || {};
      const t = d.title || m.title || '';
      if (id !== this.vid || t !== this.title) {
        this.vid = id; this.title = t;
        if (d.title) this.meta.set(id, { title: d.title, sub: noTopic(d.author || '') });
        this.on.track({ id, title: t, artist: noTopic(d.author || m.sub || '') });
      }
    },
    state(s) {
      if (s === 1) { this.errs = 0; this.begin(); }
      else if (s === 5 && !this.aim(false) && this.hold) { this.hold = false; this.call('playVideo'); }
      this.track();
      this.on.state(s);
    },
    err(code) {
      this.errs++;
      this.aimed = true;
      const msg = (code === 101 || code === 150 || code === 153) ? 'この曲はアプリ内で再生できない設定です'
        : code === 100 ? '曲が見つかりません（非公開か削除済み）' : `再生できませんでした（エラー${code}）`;
      const q = this.queue();
      const skip = q.ids.length > 1 && this.errs < 6;
      this.on.error(msg, skip);
      if (skip) setTimeout(() => this.next(), 900);
    }
  };

  /* ---------- YouTube Data API（検索・ライブラリ） ---------- */
  const CFG = 'lofi-study-yt-cfg', AUTH = 'lofi-study-yt-auth', STATE = 'lofi-study-yt-state';
  // WHO：接続した Google アカウント（次から「再接続」を押すだけで、画面を出さずに接続し直すため）
  // LIB：一度読み込んだライブラリ（接続が切れても、保存してある一覧から再生できるように）
  const WHO = 'lofi-study-yt-who', LIB = 'lofi-study-yt-lib';
  const SCOPE = 'openid email https://www.googleapis.com/auth/youtube.readonly';
  // prompt=none で「画面での操作が必要」と返されたときのエラー（このときは、ふつうの接続画面に切り替える）
  const NEED_UI = ['interaction_required', 'login_required', 'consent_required', 'account_selection_required'];
  const readJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できないときは保存しない */ } };
  const REASONS = {
    quotaExceeded: '今日の検索回数の上限に達しました（日本時間の夕方にリセットされます）',
    keyInvalid: 'API キーが正しくないようです。設定を確認してください',
    accessNotConfigured: 'Google Cloud で「YouTube Data API v3」が有効になっていません',
    ipRefererBlocked: 'API キーの「ウェブサイトの制限」に、このアプリのアドレスが入っていません',
    forbidden: 'アクセスが許可されませんでした',
    insufficientPermissions: 'ログインし直してください'
  };
  const A = {
    cfg() { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { return {}; } },
    saveCfg(c) { try { localStorage.setItem(CFG, JSON.stringify(c)); } catch (e) { /* 保存不可 */ } },
    token() {
      try { const a = JSON.parse(localStorage.getItem(AUTH)); return a && a.exp > Date.now() + 30000 ? a.t : ''; } catch (e) { return ''; }
    },
    hadLogin() { try { return !!localStorage.getItem(AUTH); } catch (e) { return false; } },
    who() { const w = readJ(WHO); return w && (w.email || w.sub) ? w : null; },
    // 前に接続したことがあるか（期限が切れても「再接続」を出す）
    known() { return !!(this.who() || this.hadLogin()); },
    canSearch() { return !!(this.token() || this.cfg().key); },
    canLogin() { return !!this.cfg().client && /^https?:$/.test(location.protocol); },
    redirectUri() { return location.origin + location.pathname; },
    // 前に接続したアカウントがわかっていれば、まず画面なし（prompt=none）で接続し直す。
    // Google にログインしたままなら、Google のページで止まらずにすぐ戻ってくる
    login(back, interactive) {
      const c = this.cfg().client;
      if (!c) return false;
      const who = this.who(), silent = !interactive && !!who;
      const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(STATE, JSON.stringify({ st, back: back || 'home', silent }));
      const q = new URLSearchParams({
        client_id: c, redirect_uri: this.redirectUri(), response_type: 'token',
        scope: SCOPE, include_granted_scopes: 'true', state: st
      });
      if (who) q.set('login_hint', who.email || who.sub);
      if (silent) q.set('prompt', 'none');
      location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString();
      return true;
    },
    // Google から戻ってきたときのアドレス（#access_token=…）を受け取る
    catchRedirect() {
      const h = location.hash;
      if (!/(^#|&)(access_token|error)=/.test(h)) return null;
      const p = new URLSearchParams(h.slice(1));
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(STATE)) || {}; } catch (e) { /* 無視 */ }
      localStorage.removeItem(STATE);
      const back = saved.back || 'home';
      history.replaceState(null, '', location.pathname + location.search + '#' + back);
      const stOk = !!saved.st && p.get('state') === saved.st;
      const err = p.get('error');
      if (err) {
        // 画面なしでは接続できなかった（Google からログアウトしていた など）→ ふつうの接続画面へ
        if (stOk && saved.silent && NEED_UI.includes(err)) return { retry: true, back };
        return { ok: false, msg: err === 'access_denied' ? 'YouTube Music への接続をやめました' : 'YouTube Music に接続できませんでした（' + err + '）' };
      }
      if (!stOk) return { ok: false, msg: '接続の確認に失敗しました。もう一度お試しください' };
      const t = p.get('access_token');
      localStorage.setItem(AUTH, JSON.stringify({ t, exp: Date.now() + (Number(p.get('expires_in')) || 3600) * 1000 }));
      this.learn(t);
      return { ok: true, silent: !!saved.silent };
    },
    // 接続したアカウントを覚えておく（メールアドレスと ID だけ。この端末の中だけに保存）
    learn(t) {
      return fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + t } })
        .then(r => r.ok ? r.json() : null)
        .then(j => { if (j && (j.email || j.sub)) writeJ(WHO, { email: String(j.email || ''), sub: String(j.sub || '') }); })
        .catch(() => {});
    },
    // ライブラリの保存（プレイリストの一覧と、開いたリストの曲。新しいほうから 40 個まで）
    lib() { const c = readJ(LIB); return c && typeof c === 'object' ? { pls: Array.isArray(c.pls) ? c.pls : null, items: c.items && typeof c.items === 'object' ? c.items : {}, at: c.at || 0 } : { pls: null, items: {}, at: 0 }; },
    keepPls(pls) { const c = this.lib(); c.pls = pls; c.at = Date.now(); writeJ(LIB, c); },
    keepItems(key, items) {
      const c = this.lib();
      c.items[key] = { at: Date.now(), items };
      const keys = Object.keys(c.items).sort((a, b) => (c.items[b].at || 0) - (c.items[a].at || 0));
      keys.slice(40).forEach(k => { delete c.items[k]; });
      writeJ(LIB, c);
    },
    logout() {
      const t = this.token();
      localStorage.removeItem(AUTH);
      localStorage.removeItem(WHO);
      localStorage.removeItem(LIB);
      if (t) fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(t) }).catch(() => {});
    },
    async get(path, params) {
      const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
      Object.keys(params).forEach(k => { if (params[k] !== '' && params[k] != null) u.searchParams.set(k, params[k]); });
      const t = this.token(), headers = {};
      if (t) headers.Authorization = 'Bearer ' + t;
      else if (this.cfg().key) u.searchParams.set('key', this.cfg().key);
      else throw Object.assign(new Error('設定が必要です'), { code: 'setup' });
      let r;
      try { r = await fetch(u.toString(), { headers }); } catch (e) { throw Object.assign(new Error('通信できませんでした'), { code: 'net' }); }
      let j = {};
      try { j = await r.json(); } catch (e) { /* 無視 */ }
      if (r.status === 401) { writeJ(AUTH, { t: '', exp: 0 }); throw Object.assign(new Error('YouTube Music への接続の期限が切れました。「再接続」を押してください'), { code: 'auth' }); }
      if (!r.ok) {
        const reason = j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason;
        throw Object.assign(new Error(REASONS[reason] || (j.error && j.error.message) || `エラー ${r.status}`), { code: reason || r.status });
      }
      return j;
    },
    norm(id, sn, type, sub) {
      const th = sn && sn.thumbnails ? (sn.thumbnails.medium || sn.thumbnails.high || sn.thumbnails.default || {}) : {};
      return { type, id, title: decode(sn ? sn.title : ''), sub: sub != null ? sub : noTopic(sn ? sn.channelTitle || sn.videoOwnerChannelTitle : ''), thumb: okThumb(th.url) || (type === 'v' ? thumb(id) : '') };
    },
    // YouTube Music の「曲」（アーティストの「- Topic」チャンネルの音源）と「アルバム」（OLAK5uy_ のリスト）を先に、
    // ミュージックビデオなどの動画・ふつうのプレイリストはそのあとに並べる（ytm: YouTube Music のものか）
    async search(q, type) {
      const p = { part: 'snippet', q, type, maxResults: 50, regionCode: 'JP' };
      if (type === 'video') Object.assign(p, { videoCategoryId: '10', videoEmbeddable: 'true', videoSyndicated: 'true' });
      const j = await this.get('search', p);
      const out = (j.items || []).map(it => {
        const pl = it.id && it.id.kind === 'youtube#playlist';
        const id = it.id && (pl ? it.id.playlistId : it.id.videoId);
        if (!id) return null;
        const r = this.norm(id, it.snippet, pl ? 'pl' : 'v');
        r.ytm = pl ? /^OLAK5uy_/.test(id) : /\s-\sTopic$/.test(decode(it.snippet && it.snippet.channelTitle));
        if (pl && r.ytm && !r.sub) r.sub = 'アルバム';
        return r;
      }).filter(Boolean);
      return out.filter(r => r.ytm).slice(0, 30).concat(out.filter(r => !r.ytm).slice(0, 15));
    },
    async likes() {
      const out = [];
      let page = '';
      for (let i = 0; i < 4; i++) {
        const j = await this.get('videos', { part: 'snippet,status', myRating: 'like', maxResults: 50, pageToken: page });
        for (const v of j.items || []) {
          if (v.snippet && v.snippet.categoryId === '10' && !(v.status && v.status.embeddable === false)) out.push(this.norm(v.id, v.snippet, 'v'));
        }
        page = j.nextPageToken;
        if (!page) break;
      }
      return out;
    },
    async playlists() {
      const j = await this.get('playlists', { part: 'snippet,contentDetails', mine: 'true', maxResults: 50 });
      return (j.items || []).map(p => this.norm(p.id, p.snippet, 'pl', `${(p.contentDetails && p.contentDetails.itemCount) || 0}曲`));
    },
    async items(list) {
      const j = await this.get('playlistItems', { part: 'snippet', playlistId: list, maxResults: 50 });
      return (j.items || []).map(it => {
        const id = it.snippet && it.snippet.resourceId && it.snippet.resourceId.videoId;
        return id ? this.norm(id, it.snippet, 'v') : null;
      }).filter(Boolean);
    }
  };

  window.YTKit = { parse, key, thumb, okThumb, P, A };
})();
