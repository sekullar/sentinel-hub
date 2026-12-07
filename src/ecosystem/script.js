'use strict';
  const document = {
    getElementById: (i) => root.getElementById(i),
    querySelector: (q) => root.querySelector(q),
    querySelectorAll: (q) => root.querySelectorAll(q),
    createElement: (t) => realDoc.createElement(t),
    createElementNS: (n, t) => realDoc.createElementNS(n, t),
    get documentElement() { return root.host; },
    get hidden() { return realDoc.hidden; },
    addEventListener: (...a) => realDoc.addEventListener(...a),
    startViewTransition: realDoc.startViewTransition ? (f) => realDoc.startViewTransition(f) : undefined
  };

  /* ==================== 1. PROTOTYPE DATA (Spec 6) ==================== */
  const INITIAL_APPS = () => ([
    { id:'phoneix',  name:'Phoneix',  sub:'Telefon köprüsü',  state:'running', ver:'0.6.4', ac:'#2DD4CF' },
    { id:'sentinel', name:'Sentinel', sub:'Sesli asistan',    state:'running', ver:'2.1.0', ac:'#8C9AFF', hotkey:'Ctrl + Alt + Space', lastCmd:'"Bilgisayarı kilitle"' },
    { id:'spotlight',name:'Spotlight',sub:'Arama · Win tuşu açık', state:'running', ver:'1.1.0', ac:'#4DA3FF', query:'Yazıcılar ve tarayıcılar' },
    { id:'dynbar',   name:'Dynamic Bar', sub:'Ada · Viola ile bağlı', state:'running', ver:'0.8.2', ac:'#F5B04C' },
    { id:'pyramid',  name:'Pyramid',  sub:'Çalışıyor',        state:'running', ver:'0.1.0', ac:'#E8E8E8' },
    { id:'viola',    name:'Viola',    sub:'Müzik',            state:'running', ver:'0.4.0', ac:'#B9A6FF' },
    { id:'aida',     name:'AIDA',     sub:'Kurulu · durdu',   state:'stopped', ver:'0.3.1', ac:'#FF8A6B' },
    { id:'vrmon',    name:'VR Monitor', sub:'Kurulu değil',   state:'missing', ver:'—',     ac:'#A9A3C9' },
    { id:'biz',      name:'Sentinel Business', sub:'Kurulu · durdu', state:'stopped', ver:'1.0.2', ac:'#4FD08A' },
    { id:'compade',  name:'Compade',  state:'deprecated', ac:'#8E94A3' }
  ]);

  const INITIAL_NOTIFS = () => ([
    { app:'Mesajlar', text:'Akşam yemeğe geliyor musun?', time:'14:28' },
    { app:'Kargo',    text:'Paketin yola çıktı',          time:'13:55' },
    { app:'Banka',    text:'Hesabınıza 250,00 ₺ geldi',   time:'12:10' },
    { app:'Takvim',   text:'Proje teslimi · 16:00',       time:'11:00' },
    { app:'WhatsApp', text:'Ece: Sunum dosyasını attım',  time:'10:42' }
  ]);

  const PLAYLIST = [
    { title:'Gece Yolu',    artist:'Mavi Hat',     durSec:221, initPos:84, cover:'#B9A6FF' },
    { title:'Kırmızı Işık', artist:'Mavi Hat',     durSec:192, initPos:0,  cover:'#FF8A9E' },
    { title:'Sabah Sisi',   artist:'Kıyı Kuşları', durSec:208, initPos:0,  cover:'#62D2A2' },
    { title:'Uzak Liman',   artist:'Kıyı Kuşları', durSec:245, initPos:0,  cover:'#6CA8FF' }
  ];

  const INITIAL_RECENT = () => ([
    { title:'Sabah Sisi',   artist:'Kıyı Kuşları', when:'dün',   cover:'#3C2D6A' },
    { title:'Kırmızı Işık', artist:'Mavi Hat',     when:'dün',   cover:'#4A3A82' },
    { title:'Uzak Liman',   artist:'Kıyı Kuşları', when:'2 gün', cover:'#3C2D6A' }
  ]);

  const CALL_INFO = { name:'Anne', number:'+90 5•• ••• 12 34', ringTimeoutMs:20000 };
  const SPOTLIGHT_DEMO = { typed:'hesap makinesi', result:'Hesap Makinesi' };
  const LAUNCH_STEPS = [
    [600,  30, 'Süreç açıldı'],
    [1300, 70, 'Bağlantı kuruldu'],
    [2200, 100,'Çalışıyor']
  ];
  const SENTINEL_SCENARIOS = [
    { spoken: 'Bilgisayarı kilitle', command: 'Ekran kilidi', result: 'Ekran kilitlendi' },
    { spoken: 'Sesi yüzde elli yap', command: 'Sistem sesi', result: 'Ses %50 ayarlandı' },
    { spoken: 'Ekran görüntüsü al',  command: 'Ekran yakalama', result: 'Panoya kopyalandı' }
  ];
  const SENTINEL_HOTKEYS = [
    'Ctrl + Alt + Space',
    'Win + Shift + S',
    'Alt + Space',
    'Ctrl + Shift + V'
  ];
  const INITIAL_SENTINEL_HISTORY = () => ([
    { spoken: 'Bilgisayarı kilitle', command: 'Ekran kilidi', result: 'Ekran kilitlendi', time: '14:18' },
    { spoken: 'Sesi yüzde elli yap', command: 'Sistem sesi', result: 'Ses %50 ayarlandı', time: '13:42' },
    { spoken: 'Viola\'yı duraklat',  command: 'Medya kontrolü', result: 'Viola duraklatıldı', time: '12:55' },
    { spoken: 'Oyun modunu aç',      command: 'Oyun modu', result: 'Oyun modu etkin', time: '11:30' }
  ]);

  /* ==================== 2. SINGLE STATE OBJECT ==================== */
  const state = {
    focus: {},
    focusTier: 0,       // 0 = normal, 1 = dikkat (event), 2 = tam odak (user clicked)
    focusedApp: null,   // app id in tier 1 or tier 2
    tier2ReturnFocus: null,
    game: { on: false, process: 'Gezgin.exe', pauses: ['sentinel', 'biz'] },
    call: { status: 'idle', muted: false, startedAt: null, ringTimeoutId: null },
    nowPlaying: {
      trackIndex: 0,
      playing: true,
      posSec: 84,
      durSec: 221,
      anchorTime: Date.now(),
      anchorPos: 84,
      volume: 72,
      ducked: false,
      recent: INITIAL_RECENT()
    },
    sentinel: {
      phase: 'idle',    // 'idle' | 'listening' | 'done'
      wakeWord: 'Hey Sentinel',
      wakeEnabled: true,
      hotkey: 'Ctrl + Alt + Space',
      transcript: '',
      command: '',
      result: '',
      demoIdx: 0,
      history: INITIAL_SENTINEL_HISTORY()
    },
    apps: INITIAL_APPS(),
    phone: {
      connected: true,
      battery: 82,
      notifications: INITIAL_NOTIFS()
    },
    integrations: {
      callToDynbar: true,
      duckViola: true,
      notifySpotlight: false
    },
    reducedMotionManual: false,
    activeScenario: null,
    dialogReturnFocus: null
  };

  /* ==================== 3. DOM REFERENCES ==================== */
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const liveEl = $('live');
  const railsSvg = $('rails-svg');
  const runningCountEl = $('running-count');

  const cardEls = {
    phoneix:   $('card-phoneix'),
    sentinel:  $('card-sentinel'),
    spotlight: $('card-spotlight'),
    dynbar:    $('card-dynbar'),
    pyramid:   $('card-pyramid'),
    aida:      $('card-aida'),
    vrmon:     $('card-vrmon'),
    biz:       $('card-biz'),
    viola:     $('card-viola')
  };

  const mediaReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isReducedMotion() {
    return mediaReduced.matches || state.reducedMotionManual;
  }

  function announce(msg) {
    liveEl.textContent = '';
    requestAnimationFrame(() => { liveEl.textContent = msg; });
  }

  function getApp(id) {
    return state.apps.find(a => a.id === id);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function formatCallTimer(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function currentClockStr() {
    return '14:32';
  }

  /* ==================== 4. THREE-TIER FOCUS & VIEW TRANSITIONS ==================== */
  let pendingLayoutPromise = Promise.resolve();
  const ALL_FOCUS_CLASSES = Object.keys(cardEls).map(id => `focus-${id}`);

  function syncDockStatuses() {
    const phx = getApp('phoneix');
    const phxDot = $('dock-dot-phoneix');
    const phxSt = $('dock-st-phoneix');
    if (phxDot && phxSt) {
      if (phx.state === 'stopped') { phxDot.className = 'dot off'; phxSt.textContent = 'Kapalı'; }
      else if (state.call.status === 'ringing') { phxDot.className = 'dot'; phxSt.textContent = `Gelen arama · ${CALL_INFO.name}`; }
      else if (state.call.status === 'active') { phxDot.className = 'dot'; phxSt.textContent = `Görüşmede · ${CALL_INFO.name}`; }
      else { phxDot.className = 'dot'; phxSt.textContent = `Bağlı · %${state.phone.battery}`; }
    }

    const senDot = $('dock-dot-sentinel');
    const senSt = $('dock-st-sentinel');
    if (senDot && senSt) {
      if (state.game.on) { senDot.className = 'dot off'; senSt.textContent = 'Oyun modunda duraklatıldı'; }
      else if (state.sentinel.phase === 'listening') { senDot.className = 'dot'; senSt.textContent = 'Dinliyor — konuşun…'; }
      else if (state.sentinel.phase === 'done') { senDot.className = 'dot'; senSt.textContent = state.sentinel.result; }
      else { senDot.className = 'dot'; senSt.textContent = 'Dinliyor'; }
    }

    const vioDot = $('dock-dot-viola');
    const vioSt = $('dock-st-viola');
    if (vioDot && vioSt) {
      const tr = PLAYLIST[state.nowPlaying.trackIndex];
      vioDot.className = state.nowPlaying.playing ? 'dot' : 'dot off';
      vioSt.textContent = `${tr.title} · ${tr.artist}`;
    }

    ['aida', 'biz'].forEach(id => {
      const app = getApp(id);
      const d = $(`dock-dot-${id}`);
      const s = $(`dock-st-${id}`);
      if (!d || !s) return;
      if (state.game.on && state.game.pauses.includes(id)) { d.className = 'dot off'; s.textContent = 'Duraklatıldı'; }
      else if (app.state === 'running') { d.className = 'dot'; s.textContent = `Çalışıyor · ${app.ver}`; }
      else if (app.state === 'starting') { d.className = 'dot warn'; s.textContent = 'Başlıyor…'; }
      else if (app.state === 'error') { d.className = 'dot err'; s.textContent = 'Başlatılamadı'; }
      else { d.className = 'dot off'; s.textContent = 'Kapalı'; }
    });
  }

  function setFocusTier(tier, appId = null, { focusTarget = false } = {}) {
    if (state.focusTier === tier && state.focusedApp === appId) {
      if (tier === 2 && appId) renderTier2View(appId);
      return Promise.resolve();
    }

    const apply = () => {
      stage.classList.remove('tier-1', 'tier-2', ...ALL_FOCUS_CLASSES);
      if (tier === 1 && appId) {
        stage.classList.add('tier-1', `focus-${appId}`);
      } else if (tier === 2 && appId) {
        stage.classList.add('tier-2', `focus-${appId}`);
      }

      Object.entries(cardEls).forEach(([id, el]) => {
        if (tier === 1 && id === appId) {
          el.setAttribute('data-tier', '1');
          el.removeAttribute('data-dock');
        } else if (tier === 2 && id === appId) {
          el.setAttribute('data-tier', '2');
          el.removeAttribute('data-dock');
        } else if (tier === 2) {
          el.setAttribute('data-tier', '0');
          el.setAttribute('data-dock', 'true');
        } else {
          el.setAttribute('data-tier', '0');
          el.removeAttribute('data-dock');
        }
      });

      state.focusTier = tier;
      state.focusedApp = appId;

      if (tier === 2 && appId) {
        syncDockStatuses();
        renderTier2View(appId);
      }
    };

    const afterLayout = () => {
      Rails.recompute();
      Rails.setVisible(true);
      if (focusTarget && tier === 2 && appId) {
        const heading = $(`tier2-heading-${appId}`);
        if (heading) heading.focus();
      }
    };

    if (typeof document.startViewTransition === 'function' && !isReducedMotion()) {
      Rails.setVisible(false);
      const vt = document.startViewTransition(() => {
        apply();
      });
      pendingLayoutPromise = vt.finished.catch(() => {}).then(afterLayout);
      return pendingLayoutPromise;
    } else {
      apply();
      afterLayout();
      pendingLayoutPromise = Promise.resolve();
      return pendingLayoutPromise;
    }
  }

  function enterTier2(appId, triggerEl = null) {
    if (!cardEls[appId]) return;
    if (state.focusTier !== 2) {
      state.tier2ReturnFocus = triggerEl || $(`open-${appId}`);
    }
    const app = getApp(appId);
    // Keep active focus highlight on this card; preserve linked cards if scenario is running
    const fMap = { ...state.focus };
    if (!state.activeScenario) {
      Object.keys(cardEls).forEach(id => { fMap[id] = id === appId ? 'now' : 'idle'; });
    } else {
      fMap[appId] = 'now';
    }
    applyFocusMap(fMap);
    setFocusTier(2, appId, { focusTarget: true });
    announce(`${app.name} tam odak görünümü. Çıkmak için Esc veya Geri düğmesini kullanın`);
  }

  function exitTier2() {
    if (state.focusTier !== 2) return;
    const prevApp = state.focusedApp;
    const returnEl = state.tier2ReturnFocus || (prevApp ? $(`open-${prevApp}`) : null);
    state.tier2ReturnFocus = null;

    // If an active call is still live on Phoneix, step back to Tier 1; otherwise return to Tier 0
    if (prevApp === 'phoneix' && state.call.status !== 'idle' && !state.game.on) {
      setFocusTier(1, 'phoneix').then(() => {
        if (returnEl && typeof returnEl.focus === 'function') returnEl.focus();
      });
      announce('Tam odaktan çıkıldı, aktif arama sürüyor');
      return;
    }

    setFocusTier(0, null).then(() => {
      if (!state.activeScenario) resetFocusToBase();
      if (returnEl && typeof returnEl.focus === 'function') returnEl.focus();
    });
    announce('Tam odaktan çıkıldı');
  }

  function finishTier1AutoReturn(expectedAppId = null) {
    // CRITICAL RULE: If user is in Tier 2 ('Tam odak'), NEVER auto-return to Tier 0!
    if (state.focusTier === 2) {
      if (state.focusedApp) renderTier2View(state.focusedApp);
      syncDockStatuses();
      return;
    }
    if (state.focusTier === 1 && (!expectedAppId || state.focusedApp === expectedAppId)) {
      resetFocusToBase();
      setFocusTier(0, null);
    } else {
      resetFocusToBase();
    }
  }

  /* ==================== 4b. TIER 2 FULL FOCUS RENDERER ==================== */
  function wireSpotlightLive(container) {
    const box = container.querySelector('.spo-box');
    const list = container.querySelector('.tier2-list');
    const stats = container.querySelectorAll('.tier2-stat-v');
    box.innerHTML = '<input id="t2-spo-q" type="text" placeholder="Ara…" autocomplete="off" spellcheck="false" style="all:unset;width:100%;color:inherit;font:inherit">';
    const inp = box.querySelector('input');
    const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const kindLabel = { app: 'Uygulama', folder: 'Klasör', doc: 'Belge', image: 'Resim', audio: 'Ses', video: 'Video', calc: 'Hesap', cmd: 'Komut', web: 'Web', other: 'Dosya' };
    let seq = 0, items = [];
    hub.rpc('spotlight', 'state', []).then((r) => { if (r && r.ok && r.result && stats[0]) stats[0].textContent = r.result.count != null ? r.result.count.toLocaleString('tr-TR') + ' öğe' : '—'; });
    if (stats[2]) stats[2].textContent = 'Köprü bağlı';
    const draw = (ms) => {
      list.innerHTML = items.slice(0, 7).map((r, i) => '<li class="tier2-list-item" data-i="' + i + '" style="cursor:pointer"><div><div class="sen-hist-cmd">' + (i === 0 ? '↵ ' : '') + esc(r.name) + '</div><div class="sen-hist-meta">' + esc(r.sub || r.path || r.group || '') + '</div></div>' + (i === 0 ? '<span class="chip">En iyi eşleşme</span>' : '<span class="sub">' + esc(kindLabel[r.kind] || r.kind) + '</span>') + '</li>').join('') || '<li class="tier2-list-item"><div class="sen-hist-meta">Sonuç yok</div></li>';
      if (stats[1] && ms != null) stats[1].textContent = ms + ' ms';
    };
    list.addEventListener('click', (e) => {
      const li = e.target.closest('[data-i]'); if (!li) return;
      hub.rpc('spotlight', 'open', [items[+li.dataset.i], 'default']);
    });
    inp.addEventListener('input', () => {
      const q = inp.value, my = ++seq;
      if (!q.trim()) { items = []; list.innerHTML = '<li class="tier2-list-item"><div class="sen-hist-meta">Aramak için yazın</div></li>'; return; }
      const t0 = performance.now();
      hub.rpc('spotlight', 'search', [q]).then((r) => { if (my !== seq) return; items = (r && r.ok && Array.isArray(r.result)) ? r.result : []; draw(Math.round(performance.now() - t0)); });
    });
    list.innerHTML = '<li class="tier2-list-item"><div class="sen-hist-meta">Aramak için yazın</div></li>';
    setTimeout(() => inp.focus(), 50);
  }
  function renderTier2View(appId) {
    const container = $(`tier2-${appId}`);
    if (!container) return;
    const app = getApp(appId);
    const monoMap = { phoneix:'P', sentinel:'S', spotlight:'Sp', dynbar:'DB', pyramid:'Py', aida:'A', vrmon:'VR', biz:'SB', viola:'V' };
    const mono = monoMap[appId] || app.name.slice(0, 2);

    const topBarHtml = (statusHtml, extraBtnHtml = '') => `
      <div class="tier2-topbar">
        <div class="tier2-topbar-left">
          <button type="button" class="btn-back tier2-interactive" data-exit-tier2 aria-label="Tam odaktan çık (Esc)">
            <span aria-hidden="true">←</span> Geri
          </button>
          <div class="mono">${mono}</div>
          <div>
            <h2 class="tier2-heading" id="tier2-heading-${appId}" tabindex="-1">${app.name}</h2>
            <div class="sub">${app.sub} · v${app.ver}</div>
          </div>
        </div>
        <div class="tier2-topbar-right">
          ${statusHtml}
          ${extraBtnHtml}
          <span class="chip">Tam odak · Esc</span>
        </div>
      </div>
    `;

    if (appId === 'sentinel') {
      const sen = state.sentinel;
      const paused = state.game.on;
      const dotCls = paused || (sen.phase === 'idle' && sen.listen === false) ? 'dot off' : 'dot';
      const stTxt = paused ? 'Oyun modunda duraklatıldı'
        : sen.phase === 'listening' ? 'Dinliyor — konuşun…'
        : sen.phase === 'done' ? 'Komut yürütüldü'
        : sen.listen === false ? 'Dinleme kapalı' : sen.listen === true ? 'Dinliyor · Hazır' : 'Çalışıyor';

      const historyHtml = sen.history.map(item => `
        <li class="tier2-list-item">
          <div>
            <div class="sen-hist-cmd">"${item.spoken}"</div>
            <div class="sen-hist-meta">Komut: ${item.command} · ${item.time}</div>
          </div>
          <div class="sen-hist-right">
            <span class="sen-res-chip"><span class="dot" aria-hidden="true"></span>${item.result}</span>
          </div>
        </li>
      `).join('');

      const hotkeyBtnsHtml = '<button type="button" class="hotkey-opt tier2-interactive" id="sen-t2-hk-cap" aria-pressed="false">Kısayolu değiştir</button><span class="sub" id="sen-t2-hk-msg" role="status"></span>';

      container.innerHTML = `
        ${topBarHtml(
          `<span class="chip"><span class="${dotCls}" aria-hidden="true"></span>${stTxt}</span>`,
          ''
        )}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Canlı Ses &amp; Algılama</h3>
            <svg class="sen-t2-wave deco" id="sen-t2-wave" viewBox="0 0 296 76" role="img" aria-label="Sentinel canlı ses dalgası">
              <g fill="#8C9AFF">
                <rect x="0" y="30" width="6" height="16" rx="3"/><rect x="16" y="22" width="6" height="32" rx="3"/><rect x="32" y="12" width="6" height="52" rx="3"/><rect x="48" y="26" width="6" height="24" rx="3"/><rect x="64" y="6" width="6" height="64" rx="3"/><rect x="80" y="18" width="6" height="40" rx="3"/><rect x="96" y="28" width="6" height="20" rx="3"/><rect x="112" y="10" width="6" height="56" rx="3"/><rect x="128" y="24" width="6" height="28" rx="3"/><rect x="144" y="32" width="6" height="12" rx="3"/><rect x="160" y="16" width="6" height="44" rx="3"/><rect x="176" y="26" width="6" height="24" rx="3"/><rect x="192" y="34" width="6" height="8" rx="3"/><rect x="208" y="30" width="6" height="16" rx="3"/><rect x="224" y="35" width="6" height="6" rx="3"/><rect x="240" y="35" width="6" height="6" rx="3"/><rect x="256" y="35" width="6" height="6" rx="3"/><rect x="272" y="35" width="6" height="6" rx="3"/><rect x="288" y="35" width="6" height="6" rx="3"/>
              </g>
            </svg>
            <div class="sen-live-box" style="display:flex;margin-top:0">
              <div class="sen-live-label" id="sen-t2-live-label">${sen.phase === 'idle' ? 'Uyandırma kelimesi bekleniyor · ' + sen.wakeWord : 'Uyandırma algılandı · ' + sen.wakeWord}</div>
              <div class="sen-transcript" id="sen-t2-transcript">${sen.transcript ? '"' + sen.transcript + '"' : 'Konuşma bekleniyor'}</div>
              <div class="sen-result-row ${sen.phase === 'done' || sen.result ? 'visible' : ''}" id="sen-t2-result-row">
                <span class="sen-cmd-chip" id="sen-t2-cmd-chip">Komut: ${sen.command || '—'}</span>
                <span class="sen-res-chip"><span class="dot" aria-hidden="true"></span><span id="sen-t2-res-text">${sen.result || '—'}</span></span>
              </div>
            </div>

            <h3 class="tier2-panel-title" style="margin-top:6px">Kısayol Ayarı</h3>
            <div class="sub">Etkin kısayol: <strong style="color:var(--text-1)" id="sen-t2-hotkey-val">${sen.hotkey}</strong></div>
            <div class="hotkey-opts" role="group" aria-label="Sentinel kısayol seçimi">
              ${hotkeyBtnsHtml}
            </div>
            <div class="dlg-switch-row" style="margin-top:6px">
              <span class="dlg-switch-label" id="sen-t2-wake-lbl">
                <span class="app-dot" style="background:#8C9AFF" aria-hidden="true"></span>
                Dinleme (kısayolla da açılır)
              </span>
              <button type="button" class="switch-btn tier2-interactive" id="sen-t2-wake-sw" role="switch" aria-checked="${String(sen.listen === true)}" aria-labelledby="sen-t2-wake-lbl">
                <span class="switch-track"><span class="switch-thumb"></span></span>
              </button>
            </div>
          </div>

          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Komut Geçmişi (${sen.history.length})</h3>
            <ul class="tier2-list" id="sen-t2-history">
              ${historyHtml}
            </ul>
          </div>
        </div>
      `;

      // Wire Sentinel Tier 2 interactions
      const hkBtn = container.querySelector('#sen-t2-hk-cap'), hkMsg = container.querySelector('#sen-t2-hk-msg');
      hkBtn.addEventListener('click', () => {
        if (!hub.sentinel) return;
        hkMsg.textContent = '';
        captureHotkey(hkBtn, hkMsg, (acc) => {
          if (!acc) { hkBtn.textContent = 'Kısayolu değiştir'; return; }
          hub.sentinel('/shortcut', { accelerator: acc }).then((r) => {
            if (r && r.ok) {
              state.sentinel.hotkey = fmtAccel(r.accelerator);
              setText('sen-hotkey-chip', state.sentinel.hotkey);
              announce('Sentinel kısayolu değişti: ' + state.sentinel.hotkey);
              renderTier2View('sentinel');
              if (hub.refresh) hub.refresh();
            } else {
              hkBtn.textContent = 'Kısayolu değiştir';
              hkMsg.textContent = (r && r.error) || 'Kısayol değiştirilemedi';
            }
          });
        });
      });
      container.querySelector('#sen-t2-wake-sw').addEventListener('click', () => {
        if (!hub.sentinel) return;
        hub.sentinel('/wake', {}).then(() => { setTimeout(() => hub.refresh && hub.refresh(), 500); });
      });
      if (paused) renderSentinelWave(true);
    } else if (appId === 'phoneix') {
      const notifsHtml = state.phone.notifications.map(n => `
        <li class="tier2-list-item">
          <div>
            <div class="sen-hist-cmd">${n.app}</div>
            <div class="sen-hist-meta">${n.text}</div>
          </div>
          <span class="sub">${n.time}</span>
        </li>
      `).join('');
      const callBanner = state.call.status !== 'idle' ? `
        <div class="sen-live-box" style="display:flex;margin-top:0;border-color:#2DD4CF">
          <div class="sen-live-label" style="color:#2DD4CF">${state.call.status === 'ringing' ? 'GELEN ARAMA' : 'ARAMA SÜRÜYOR'}</div>
          <div class="sen-transcript">${CALL_INFO.name} · ${CALL_INFO.number}</div>
          <div class="phx-actions" style="margin-top:4px" id="t2-phx-call-actions">
            ${state.call.status === 'ringing'
              ? '<button type="button" class="btn btn-primary tier2-interactive" id="t2-call-ans">Cevapla</button><button type="button" class="btn btn-danger tier2-interactive" id="t2-call-rej">Reddet</button>'
              : '<button type="button" class="btn btn-danger tier2-interactive" id="t2-call-end">Aramayı bitir</button>'
            }
          </div>
        </div>
      ` : '';

      container.innerHTML = `
        ${topBarHtml(
          `<span class="chip"><span class="${phxStatus().ok ? 'dot' : 'dot off'}" aria-hidden="true"></span>${phxStatus().label}</span>`,
          ''
        )}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Canlı Cihaz Durumu</h3>
            ${callBanner}
            ${phxStats()}
          </div>
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Son Bildirimler (${state.phone.notifications.length})</h3>
            <ul class="tier2-list">${notifsHtml || '<li class="tier2-list-item"><div class="sen-hist-meta">Henüz bildirim yok</div></li>'}</ul>
          </div>
        </div>
      `;
      const bAns = container.querySelector('#t2-call-ans');
      if (bAns) bAns.addEventListener('click', () => { answerCall(); renderTier2View('phoneix'); });
      const bRej = container.querySelector('#t2-call-rej');
      if (bRej) bRej.addEventListener('click', () => { endCall(false); renderTier2View('phoneix'); });
      const bEnd = container.querySelector('#t2-call-end');
      if (bEnd) bEnd.addEventListener('click', () => { endCall(false); renderTier2View('phoneix'); });
    } else if (appId === 'viola') {
      const tr = PLAYLIST[state.nowPlaying.trackIndex];
      const recHtml = state.nowPlaying.recent.map(r => `
        <li class="tier2-list-item">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="vio-recent-swatch" style="background:${r.cover}"></span>
            <div>
              <div class="sen-hist-cmd">${r.title}</div>
              <div class="sen-hist-meta">${r.artist}</div>
            </div>
          </div>
          <span class="sub">${r.when}</span>
        </li>
      `).join('');
      container.innerHTML = `
        ${topBarHtml(
          `<span class="chip"><span class="${state.nowPlaying.playing ? 'dot' : 'dot off'}" aria-hidden="true"></span>${state.nowPlaying.playing ? 'Şimdi çalıyor' : 'Duraklatıldı'}</span>`,
          `<button type="button" class="btn tier2-interactive" id="t2-vio-next">Sonraki parça (2)</button>`
        )}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Şimdi Çalıyor</h3>
            <div class="vio-cover-box" style="margin-top:0;height:250px">${coverSvgHtml(tr.cover)}</div>
            <div class="vio-title">${tr.title}</div>
            <div class="vio-artist">${tr.artist} · Ses %${state.nowPlaying.volume}${state.nowPlaying.ducked ? ' (Kısıldı)' : ''}</div>
            <div style="display:flex;gap:10px;margin-top:8px">
              <button type="button" class="btn tier2-interactive" id="t2-vio-prev">Önceki</button>
              <button type="button" class="btn btn-primary tier2-interactive" id="t2-vio-play">${state.nowPlaying.playing ? 'Duraklat' : 'Oynat'}</button>
            </div>
          </div>
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Son Çalınanlar</h3>
            <ul class="tier2-list">${recHtml}</ul>
          </div>
        </div>
      `;
      container.querySelector('#t2-vio-next').addEventListener('click', () => triggerTrackChange(1));
      container.querySelector('#t2-vio-prev').addEventListener('click', () => triggerTrackChange(-1));
      container.querySelector('#t2-vio-play').addEventListener('click', () => { $('btn-vio-play').click(); renderTier2View('viola'); });
    } else if (appId === 'spotlight') {
      container.innerHTML = `
        ${topBarHtml(
          `<span class="chip"><span class="dot" aria-hidden="true"></span>Çalışıyor · Win tuşu açık</span>`,
          `<button type="button" class="btn tier2-interactive" id="t2-spo-run">Arama dene (3)</button>`
        )}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Canlı Arama</h3>
            <div class="spo-box" style="height:50px;font-size:15px">${$('spo-query').textContent}</div>
            <ul class="tier2-list">
              <li class="tier2-list-item"><div><div class="sen-hist-cmd">↵ Hesap Makinesi</div><div class="sen-hist-meta">Uygulama · Dynamic Bar ile eşzamanlı</div></div><span class="chip">En iyi eşleşme</span></li>
              <li class="tier2-list-item"><div><div class="sen-hist-cmd">Yazıcılar ve tarayıcılar</div><div class="sen-hist-meta">Sistem Ayarları</div></div><span class="sub">Ayar</span></li>
              <li class="tier2-list-item"><div><div class="sen-hist-cmd">Birim dönüştürücü</div><div class="sen-hist-meta">Hızlı araç</div></div><span class="sub">Araç</span></li>
            </ul>
          </div>
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Dizin ve Bağlantılar</h3>
            <div class="tier2-stat-grid">
              <div class="tier2-stat"><div class="tier2-stat-k">Dizinlenen öğe</div><div class="tier2-stat-v">14.280 dosya</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Yanıt süresi</div><div class="tier2-stat-v">12 ms</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Dynamic Bar</div><div class="tier2-stat-v">Bağlı (R2)</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Kısayol</div><div class="tier2-stat-v">Win / Alt + Space</div></div>
            </div>
          </div>
        </div>
      `;
      container.querySelector('#t2-spo-run').addEventListener('click', triggerSpotlightSearch);
      if (hub.live && hub.live().includes('spotlight-clone')) wireSpotlightLive(container);
    } else if (appId === 'dynbar') {
      const mode = $('island-stage').getAttribute('data-mode') || 'music';
      const modeNames = { music: 'Müzik (Viola)', call: 'Gelen Arama (Phoneix)', search: 'Arama Sonucu (Spotlight)', sentinel: 'Sesli Komut (Sentinel)' };
      container.innerHTML = `
        ${topBarHtml(`<span class="chip"><span class="dot" aria-hidden="true"></span>Etkin ada: ${modeNames[mode] || mode}</span>`)}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Bağlı Ekosistem Kaynakları</h3>
            <ul class="tier2-list">
              <li class="tier2-list-item"><span class="dlg-switch-label"><span class="app-dot" style="background:#2DD4CF"></span>Phoneix · Arama ve bildirim adası</span><span class="chip">R1 · Bağlı</span></li>
              <li class="tier2-list-item"><span class="dlg-switch-label"><span class="app-dot" style="background:#8C9AFF"></span>Sentinel · Canlı komut ve sonuç adası</span><span class="chip">R6 · Bağlı</span></li>
              <li class="tier2-list-item"><span class="dlg-switch-label"><span class="app-dot" style="background:#4DA3FF"></span>Spotlight · Hızlı sonuç adası</span><span class="chip">R2 · Bağlı</span></li>
              <li class="tier2-list-item"><span class="dlg-switch-label"><span class="app-dot" style="background:#B9A6FF"></span>Viola · Şimdi çalıyor &amp; ses kısma</span><span class="chip">R3/R4 · Bağlı</span></li>
            </ul>
          </div>
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Ada Önizleme &amp; Durum</h3>
            <div class="tier2-stat-grid">
              <div class="tier2-stat"><div class="tier2-stat-k">Etkin Katman</div><div class="tier2-stat-v">${modeNames[mode] || mode}</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Oyun Modu</div><div class="tier2-stat-v">${state.game.on ? 'Sessiz ada modu' : 'Normal'}</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Yerel API</div><div class="tier2-stat-v">v0.8.2 · Açık</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Gecikme</div><div class="tier2-stat-v">&lt; 4 ms</div></div>
            </div>
          </div>
        </div>
      `;
    } else {
      // Generic rich Tier 2 view for Pyramid, AIDA, VR Monitor, Sentinel Business
      const isLaunchable = appId === 'aida' || appId === 'biz';
      const actionLabel = appId === 'vrmon' ? 'İndir' : app.state === 'running' ? 'Aç' : 'Başlat';
      container.innerHTML = `
        ${topBarHtml(
          `<span class="chip"><span class="${app.state === 'running' ? 'dot' : app.state === 'error' ? 'dot err' : 'dot off'}" aria-hidden="true"></span>${app.state === 'running' ? 'Çalışıyor' : app.state === 'missing' ? 'Kurulu değil' : 'Kapalı'}</span>`,
          `<button type="button" class="btn tier2-interactive" id="t2-gen-action">${actionLabel}</button>`
        )}
        <div class="tier2-grid">
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Uygulama Özeti</h3>
            <div class="tier2-stat-grid">
              <div class="tier2-stat"><div class="tier2-stat-k">Durum</div><div class="tier2-stat-v">${app.sub}</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Sürüm</div><div class="tier2-stat-v">${app.ver}</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Oyun Modu</div><div class="tier2-stat-v">${state.game.pauses.includes(appId) ? 'Otomatik duraklatılır' : 'Etkilenmez'}</div></div>
              <div class="tier2-stat"><div class="tier2-stat-k">Odak Kademesi</div><div class="tier2-stat-v">Kademe 2 · Canlı görünüm</div></div>
            </div>
          </div>
          <div class="tier2-panel">
            <h3 class="tier2-panel-title">Süreç Günlüğü</h3>
            <ul class="tier2-list">
              <li class="tier2-list-item"><span>Hub bağlantısı doğrulandı</span><span class="sub">Hazır</span></li>
              <li class="tier2-list-item"><span>${app.name} bileşen durumu denetlendi</span><span class="sub">${app.state}</span></li>
            </ul>
          </div>
        </div>
      `;
      const genBtn = container.querySelector('#t2-gen-action');
      if (genBtn) {
        genBtn.addEventListener('click', (e) => {
          if (isLaunchable && app.state !== 'running') triggerAppLaunch(appId, e.shiftKey);
          else announce(`${app.name} işlemi tetiklendi`);
        });
      }
    }

    const backBtn = container.querySelector('[data-exit-tier2]');
    if (backBtn) backBtn.addEventListener('click', exitTier2);
  }

  function applyFocusMap(map) {
    Object.keys(cardEls).forEach(id => {
      let val = map[id] || 'idle';
      if (state.game.on && state.game.pauses.includes(id) && val !== 'now') {
        val = 'paused';
      }
      state.focus[id] = val;
      cardEls[id].setAttribute('data-focus', val);
    });
    Rails.syncPortHighlights();
  }

  function resetFocusToBase() {
    const map = {};
    Object.keys(cardEls).forEach(id => {
      map[id] = (state.game.on && state.game.pauses.includes(id)) ? 'paused' : 'idle';
    });
    if ($('dlg-phoneix').open) {
      map.phoneix = 'recede';
    }
    applyFocusMap(map);
  }

  function countRunningApps() {
    return state.apps.filter(a => a.state === 'running' && !(state.game.on && state.game.pauses.includes(a.id))).length;
  }

  function updateRunningCount(animate = true) {
    const next = countRunningApps();
    const cur = parseInt(runningCountEl.textContent, 10);
    if (cur === next) return;
    if (!animate || isReducedMotion()) {
      runningCountEl.textContent = String(next);
      return;
    }
    const dir = next > cur ? -1 : 1;
    runningCountEl.style.willChange = 'transform, opacity';
    const outAnim = runningCountEl.animate(
      [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: `translateY(${dir * 12}px)`, opacity: 0 }
      ],
      { duration: 80, easing: 'ease-in', fill: 'forwards' }
    );
    outAnim.onfinish = () => {
      outAnim.cancel();
      runningCountEl.textContent = String(next);
      const inAnim = runningCountEl.animate(
        [
          { transform: `translateY(${-dir * 12}px)`, opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 }
        ],
        { duration: 100, easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
      inAnim.onfinish = () => { runningCountEl.style.willChange = ''; };
    };
  }

  /* ==================== 5. RAILS ENGINE (Spec 1.4) ==================== */
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  function buildRoundedOrthPath(pts, maxRadius = 8) {
    if (pts.length < 2) return '';
    // Deduplicate consecutive identical points
    const clean = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = clean[clean.length - 1];
      if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.5) clean.push(pts[i]);
    }
    if (clean.length < 2) return '';
    let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
    for (let i = 1; i < clean.length - 1; i++) {
      const p0 = clean[i - 1], p1 = clean[i], p2 = clean[i + 1];
      const v1x = p1.x - p0.x, v1y = p1.y - p0.y;
      const v2x = p2.x - p1.x, v2y = p2.y - p1.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 0.5 || l2 < 0.5) continue;
      // Collinear check
      if (Math.abs((v1x / l1) * (v2x / l2) + (v1y / l1) * (v2y / l2)) > 0.999) {
        continue;
      }
      const r = Math.min(maxRadius, l1 / 2, l2 / 2);
      const sx = p1.x - (v1x / l1) * r;
      const sy = p1.y - (v1y / l1) * r;
      const ex = p1.x + (v2x / l2) * r;
      const ey = p1.y + (v2y / l2) * r;
      d += ` L ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    }
    const last = clean[clean.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  const Rails = {
    defs: $('rails-defs'),
    gIdle: $('rails-idle'),
    gGlow: $('rails-glow'),
    gActive: $('rails-active'),
    gPorts: $('rails-ports'),
    gPackets: $('rails-packets'),
    data: {},       // id -> { d, revD, fromPt, toPt, fromColor, toColor, idlePath, glowPath, activePath, length, state, anims }
    ports: [],      // { el, appId, railId }
    disabledIdle: new Set(),

    relRect(el) {
      const s = stage.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const k = s.width / stage.offsetWidth || 1;
      return {
        left: (r.left - s.left) / k,
        right: (r.right - s.left) / k,
        top: (r.top - s.top) / k,
        bottom: (r.bottom - s.top) / k,
        width: r.width / k,
        height: r.height / k,
        cx: ((r.left + r.right) / 2 - s.left) / k,
        cy: ((r.top + r.bottom) / 2 - s.top) / k
      };
    },

    buildTier2Points(fromApp, toApp, rects, gmBtn, slotIdx) {
      const heroId = state.focusedApp;
      const hero = rects[heroId];
      const gxMid = hero.right + 8;
      const rightMarginX = 1348 - (slotIdx % 3) * 3;

      if (fromApp === 'hub') {
        const target = rects[toApp];
        const headerY = Math.min(hero.top - 5, (gmBtn.bottom + hero.top) / 2);
        if (toApp === heroId) {
          const tx = hero.left + Math.min(260, hero.width * 0.35);
          return [
            { x: gmBtn.cx, y: gmBtn.bottom },
            { x: gmBtn.cx, y: headerY },
            { x: tx,       y: headerY },
            { x: tx,       y: hero.top }
          ];
        }
        return [
          { x: gmBtn.cx,    y: gmBtn.bottom },
          { x: gmBtn.cx,    y: headerY },
          { x: gxMid,       y: headerY },
          { x: gxMid,       y: target.cy },
          { x: target.left, y: target.cy }
        ];
      }

      const rFrom = rects[fromApp];
      const rTo = rects[toApp];
      if (fromApp === heroId) {
        const y = rTo.cy;
        return [
          { x: hero.right, y },
          { x: rTo.left,   y }
        ];
      }
      if (toApp === heroId) {
        const y = rFrom.cy;
        return [
          { x: rFrom.left, y },
          { x: hero.right, y }
        ];
      }
      // Both cards are in the right dock: route cleanly in the 24px right margin
      return [
        { x: rFrom.right,  y: rFrom.cy },
        { x: rightMarginX, y: rFrom.cy },
        { x: rightMarginX, y: rTo.cy },
        { x: rTo.right,    y: rTo.cy }
      ];
    },

    recompute() {
      const rects = {};
      Object.keys(cardEls).forEach(id => { rects[id] = this.relRect(cardEls[id]); });
      const phx = rects.phoneix;
      const sen = rects.sentinel;
      const spo = rects.spotlight;
      const dyn = rects.dynbar;
      const biz = rects.biz;
      const vio = rects.viola;
      const gmBtn = this.relRect($('btn-gamemode'));
      const volRow = this.relRect($('vio-vol-row'));
      const mockup = this.relRect($('phone-mockup'));

      let specs;
      if (state.focusTier === 2 && state.focusedApp) {
        const pairs = [
          { id:'R1',  fromApp:'phoneix',   toApp:'dynbar',   fromColor:'#2DD4CF', toColor:'#F5B04C' },
          { id:'R2',  fromApp:'spotlight', toApp:'dynbar',   fromColor:'#4DA3FF', toColor:'#F5B04C' },
          { id:'R3',  fromApp:'viola',     toApp:'dynbar',   fromColor:'#B9A6FF', toColor:'#F5B04C' },
          { id:'R6',  fromApp:'sentinel',  toApp:'dynbar',   fromColor:'#8C9AFF', toColor:'#F5B04C' },
          { id:'R5a', fromApp:'hub',       toApp:'sentinel', fromColor:'#98A0B3', toColor:'#8C9AFF' },
          { id:'R5b', fromApp:'hub',       toApp:'biz',      fromColor:'#98A0B3', toColor:'#4FD08A' }
        ];
        specs = pairs.map((p, idx) => ({
          ...p,
          pts: this.buildTier2Points(p.fromApp, p.toApp, rects, gmBtn, idx)
        }));
      } else {
        // Gutters in Tier 0 & Tier 1
        const gy1 = (phx.bottom + dyn.top) / 2;
        const gy2 = (dyn.bottom + biz.top) / 2;
        const gxRight = (sen.right + vio.left) / 2;
        const headerGutterY = Math.min(phx.top - 5, (gmBtn.bottom + phx.top) / 2);

        // R1: Phoneix bottom -> gy1+3 -> Dynamic Bar top (left port)
        const hasMockup = mockup.width > 10;
        const r1FromX = hasMockup
          ? Math.min(phx.right - 36, Math.max(phx.left + 44, mockup.cx))
          : phx.left + phx.width * 0.62;
        const r1ToX = dyn.left + dyn.width * 0.24;
        const r1Pts = [
          { x: r1FromX, y: phx.bottom },
          { x: r1FromX, y: gy1 + 3 },
          { x: r1ToX,   y: gy1 + 3 },
          { x: r1ToX,   y: dyn.top }
        ];

        // R2: Spotlight right -> Dynamic Bar left
        const r2Y = (spo.cy + dyn.cy) / 2;
        const r2Pts = [
          { x: spo.right, y: r2Y },
          { x: dyn.left,  y: r2Y }
        ];

        // R6: Sentinel bottom -> gy1-3 -> Dynamic Bar top (center port)
        const r6FromX = sen.left + Math.min(76, sen.width * 0.32);
        const r6ToX = dyn.left + dyn.width * 0.54;
        const r6Pts = [
          { x: r6FromX, y: sen.bottom },
          { x: r6FromX, y: gy1 - 3 },
          { x: r6ToX,   y: gy1 - 3 },
          { x: r6ToX,   y: dyn.top }
        ];

        // R3/R4: Viola left (aligned to volume row) -> gxRight-3 -> gy1+3 -> Dynamic Bar top (right port)
        const r3ToX = dyn.left + dyn.width * 0.80;
        const r3Y = volRow.height > 4 ? volRow.cy : vio.cy;
        const r3Pts = [
          { x: vio.left,    y: r3Y },
          { x: gxRight - 3, y: r3Y },
          { x: gxRight - 3, y: gy1 + 3 },
          { x: r3ToX,       y: gy1 + 3 },
          { x: r3ToX,       y: dyn.top }
        ];

        // R5a: Game Mode button -> header gutter -> Sentinel top
        const gmX = gmBtn.cx;
        const r5aToX = sen.left + Math.min(64, sen.width * 0.35);
        const r5aPts = [
          { x: gmX,    y: gmBtn.bottom },
          { x: gmX,    y: headerGutterY },
          { x: r5aToX, y: headerGutterY },
          { x: r5aToX, y: sen.top }
        ];

        // R5b: Game Mode button -> header gutter -> gxRight+3 -> gy2 -> Sentinel Business top
        const r5bToX = biz.left + biz.width * 0.5;
        const r5bPts = [
          { x: gmX,         y: gmBtn.bottom },
          { x: gmX,         y: headerGutterY },
          { x: gxRight + 3, y: headerGutterY },
          { x: gxRight + 3, y: gy2 },
          { x: r5bToX,      y: gy2 },
          { x: r5bToX,      y: biz.top }
        ];

        specs = [
          { id:'R1',  pts:r1Pts,  fromApp:'phoneix',   toApp:'dynbar',   fromColor:'#2DD4CF', toColor:'#F5B04C' },
          { id:'R2',  pts:r2Pts,  fromApp:'spotlight', toApp:'dynbar',   fromColor:'#4DA3FF', toColor:'#F5B04C' },
          { id:'R3',  pts:r3Pts,  fromApp:'viola',     toApp:'dynbar',   fromColor:'#B9A6FF', toColor:'#F5B04C' },
          { id:'R6',  pts:r6Pts,  fromApp:'sentinel',  toApp:'dynbar',   fromColor:'#8C9AFF', toColor:'#F5B04C' },
          { id:'R5a', pts:r5aPts, fromApp:'hub',       toApp:'sentinel', fromColor:'#98A0B3', toColor:'#8C9AFF' },
          { id:'R5b', pts:r5bPts, fromApp:'hub',       toApp:'biz',      fromColor:'#98A0B3', toColor:'#4FD08A' }
        ];
      }

      // Preserve active held states across recomputes
      const prevStates = {};
      for (const [k, v] of Object.entries(this.data)) {
        prevStates[k] = { state: v.state, reverse: v.reverse };
      }

      this.defs.innerHTML = '';
      this.gIdle.innerHTML = '';
      this.gGlow.innerHTML = '';
      this.gActive.innerHTML = '';
      this.gPorts.innerHTML = '';
      this.ports = [];

      // Glow filters for luminous active rails & lit edge ports
      const glowFilter = svgEl('filter', { id: 'rail-glow-filter', x: '-40%', y: '-40%', width: '180%', height: '180%' });
      glowFilter.appendChild(svgEl('feGaussianBlur', { stdDeviation: '3.2' }));
      this.defs.appendChild(glowFilter);

      const portGlow = svgEl('filter', { id: 'rail-port-glow', x: '-80%', y: '-80%', width: '260%', height: '260%' });
      portGlow.appendChild(svgEl('feGaussianBlur', { stdDeviation: '2.2', result: 'blur' }));
      const merge = svgEl('feMerge');
      merge.appendChild(svgEl('feMergeNode', { in: 'blur' }));
      merge.appendChild(svgEl('feMergeNode', { in: 'SourceGraphic' }));
      portGlow.appendChild(merge);
      this.defs.appendChild(portGlow);

      specs.forEach(sp => {
        const d = buildRoundedOrthPath(sp.pts, 8);
        const revD = buildRoundedOrthPath([...sp.pts].reverse(), 8);
        const fromPt = sp.pts[0];
        const toPt = sp.pts[sp.pts.length - 1];

        // Forward gradient
        const gradFwd = svgEl('linearGradient', {
          id: `grad-${sp.id}`,
          gradientUnits: 'userSpaceOnUse',
          x1: fromPt.x, y1: fromPt.y, x2: toPt.x, y2: toPt.y
        });
        gradFwd.appendChild(svgEl('stop', { offset: '0%', 'stop-color': sp.fromColor }));
        gradFwd.appendChild(svgEl('stop', { offset: '100%', 'stop-color': sp.toColor }));
        this.defs.appendChild(gradFwd);

        // Reverse gradient (for R4 on R3 physical track)
        const gradRev = svgEl('linearGradient', {
          id: `grad-${sp.id}-rev`,
          gradientUnits: 'userSpaceOnUse',
          x1: toPt.x, y1: toPt.y, x2: fromPt.x, y2: fromPt.y
        });
        gradRev.appendChild(svgEl('stop', { offset: '0%', 'stop-color': sp.toColor }));
        gradRev.appendChild(svgEl('stop', { offset: '100%', 'stop-color': sp.fromColor }));
        this.defs.appendChild(gradRev);

        const idlePath = svgEl('path', {
          d,
          class: 'rail-path' + (this.disabledIdle.has(sp.id) ? ' disabled-idle' : ''),
          stroke: `url(#grad-${sp.id})`
        });
        const glowPath = svgEl('path', {
          d,
          class: 'rail-glow',
          stroke: `url(#grad-${sp.id})`
        });
        const activePath = svgEl('path', {
          d,
          class: 'rail-active',
          stroke: `url(#grad-${sp.id})`
        });

        this.gIdle.appendChild(idlePath);
        this.gGlow.appendChild(glowPath);
        this.gActive.appendChild(activePath);

        const len = idlePath.getTotalLength();

        // Visible edge connector port nodes (outer dark ring + colored border + bright core)
        const makePort = (pt, color, appId) => {
          const g = svgEl('g', { class: 'rail-port-group' });
          g.appendChild(svgEl('circle', { cx: pt.x, cy: pt.y, r: 4.8, stroke: color, class: 'rail-port-ring' }));
          g.appendChild(svgEl('circle', { cx: pt.x, cy: pt.y, r: 2.3, fill: color, class: 'rail-port-core' }));
          this.gPorts.appendChild(g);
          this.ports.push({ el: g, appId, railId: sp.id });
        };
        makePort(fromPt, sp.fromColor, sp.fromApp);
        makePort(toPt,   sp.toColor,   sp.toApp);

        this.data[sp.id] = {
          ...sp, d, revD, fromPt, toPt, idlePath, glowPath, activePath, length: len,
          state: 'idle', reverse: false, anims: []
        };

        // Restore held visual state if it was held before layout recompute
        const prev = prevStates[sp.id];
        if (prev && prev.state === 'held') {
          this.setHeldImmediate(sp.id, prev.reverse);
        }
      });

      this.syncPortHighlights();
    },

    cancelTrackAnims(track) {
      if (track.anims && track.anims.length) {
        track.anims.forEach(a => a.cancel());
        track.anims = [];
      }
    },

    setVisible(vis) {
      railsSvg.classList.toggle('hidden', !vis);
    },

    setIdleDisabled(railId, disabled) {
      if (disabled) this.disabledIdle.add(railId);
      else this.disabledIdle.delete(railId);
      const r = this.data[railId];
      if (r) r.idlePath.classList.toggle('disabled-idle', disabled);
    },

    syncPortHighlights() {
      this.ports.forEach(p => {
        const r = this.data[p.railId];
        const f = state.focus[p.appId];
        const active = (r && r.state !== 'idle') || f === 'now' || f === 'linked';
        p.el.classList.toggle('lit', !!active);
      });
    },

    resolveTrack(id) {
      if (id === 'R4') return { track: this.data['R3'], reverse: true };
      return { track: this.data[id], reverse: false };
    },

    setHeldImmediate(id, forceReverse = null) {
      const { track, reverse: defRev } = this.resolveTrack(id);
      if (!track) return;
      const reverse = forceReverse !== null ? forceReverse : defRev;
      this.cancelTrackAnims(track);
      track.state = 'held';
      track.reverse = reverse;
      const pathStr = reverse ? track.revD : track.d;
      const strokeUrl = `url(#grad-${track.id}${reverse ? '-rev' : ''})`;
      [track.activePath, track.glowPath].forEach(p => {
        p.setAttribute('d', pathStr);
        p.setAttribute('stroke', strokeUrl);
        p.style.strokeDasharray = 'none';
        p.style.strokeDashoffset = '0';
      });
      track.activePath.style.opacity = '0.92';
      track.glowPath.style.opacity = '0.42';
      this.syncPortHighlights();
    },

    spawnPacket(track, reverse) {
      if (isReducedMotion()) return;
      const pathStr = reverse ? track.revD : track.d;
      const pktColor = reverse ? track.fromColor : track.toColor;
      const leadColor = reverse ? track.toColor : track.fromColor;

      // Two-bead luminous pulse (leader + trail), finite one-shot, removed on finish
      [
        { cls: 'rail-packet', fill: '#FFFFFF', shadow: pktColor, delay: 0, dur: 520 },
        { cls: 'rail-packet trail', fill: leadColor, shadow: leadColor, delay: 75, dur: 520 }
      ].forEach(cfg => {
        const circle = svgEl('circle', { class: cfg.cls, fill: cfg.fill });
        circle.style.offsetPath = `path("${pathStr}")`;
        circle.style.filter = `drop-shadow(0 0 7px ${cfg.shadow})`;
        circle.style.willChange = 'offset-distance';
        this.gPackets.appendChild(circle);

        const anim = circle.animate(
          [{ offsetDistance: '0%' }, { offsetDistance: '100%' }],
          { duration: cfg.dur, delay: cfg.delay, easing: 'ease-in-out', fill: 'forwards' }
        );
        anim.onfinish = () => { circle.remove(); };
        anim.oncancel = () => { circle.remove(); };
      });
    },

    draw(id) {
      pendingLayoutPromise.then(() => {
        this._drawNow(id);
      });
    },

    _drawNow(id) {
      const { track, reverse } = this.resolveTrack(id);
      if (!track) return;
      this.cancelTrackAnims(track);

      if (isReducedMotion()) {
        this.setHeldImmediate(id, reverse);
        return;
      }

      const pathStr = reverse ? track.revD : track.d;
      const strokeUrl = `url(#grad-${track.id}${reverse ? '-rev' : ''})`;
      track.state = 'draw';
      track.reverse = reverse;

      const L = track.length;
      const pairs = [
        { el: track.activePath, targetOp: 1 },
        { el: track.glowPath,   targetOp: 0.52 }
      ];
      pairs.forEach(({ el, targetOp }) => {
        el.setAttribute('d', pathStr);
        el.setAttribute('stroke', strokeUrl);
        el.style.strokeDasharray = `${L}`;
        el.style.strokeDashoffset = `${L}`;
        el.style.opacity = String(targetOp);
        el.style.willChange = 'stroke-dashoffset, opacity';

        const anim = el.animate(
          [
            { strokeDashoffset: L, opacity: targetOp },
            { strokeDashoffset: 0, opacity: targetOp }
          ],
          { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
        );
        track.anims.push(anim);
        anim.onfinish = () => {
          el.style.willChange = '';
          el.style.strokeDashoffset = '0';
          el.style.opacity = String(targetOp);
          anim.cancel();
        };
      });

      this.spawnPacket(track, reverse);
      this.syncPortHighlights();
    },

    hold(id) {
      const { track, reverse } = this.resolveTrack(id);
      if (!track) return;
      this.cancelTrackAnims(track);
      track.state = 'held';
      track.reverse = reverse;
      [track.activePath, track.glowPath].forEach(el => {
        el.style.strokeDasharray = 'none';
        el.style.strokeDashoffset = '0';
      });
      if (isReducedMotion()) {
        track.activePath.style.opacity = '0.92';
        track.glowPath.style.opacity = '0.42';
      } else {
        const a1 = track.activePath.animate(
          [{ opacity: parseFloat(track.activePath.style.opacity) || 1 }, { opacity: 0.92 }],
          { duration: 180, easing: 'ease-out', fill: 'forwards' }
        );
        const a2 = track.glowPath.animate(
          [{ opacity: parseFloat(track.glowPath.style.opacity) || 0.52 }, { opacity: 0.42 }],
          { duration: 180, easing: 'ease-out', fill: 'forwards' }
        );
        track.anims.push(a1, a2);
        a1.onfinish = () => { track.activePath.style.opacity = '0.92'; a1.cancel(); };
        a2.onfinish = () => { track.glowPath.style.opacity = '0.42'; a2.cancel(); };
      }
      this.syncPortHighlights();
    },

    retract(id, duration = 240) {
      const { track } = this.resolveTrack(id);
      if (!track || track.state === 'idle') return;
      this.cancelTrackAnims(track);

      if (isReducedMotion()) {
        track.state = 'idle';
        [track.activePath, track.glowPath].forEach(el => {
          el.style.opacity = '0';
          el.style.strokeDasharray = 'none';
        });
        this.syncPortHighlights();
        return;
      }

      const L = track.length;
      track.state = 'retract';
      [
        { el: track.activePath, fallback: 0.92 },
        { el: track.glowPath,   fallback: 0.42 }
      ].forEach(({ el, fallback }, idx) => {
        const startOp = parseFloat(el.style.opacity) || fallback;
        el.style.strokeDasharray = `${L}`;
        el.style.willChange = 'stroke-dashoffset, opacity';
        const anim = el.animate(
          [
            { strokeDashoffset: 0,  opacity: startOp },
            { strokeDashoffset: -L, opacity: 0 }
          ],
          { duration, easing: 'ease-in', fill: 'forwards' }
        );
        track.anims.push(anim);
        anim.onfinish = () => {
          el.style.willChange = '';
          el.style.opacity = '0';
          el.style.strokeDasharray = 'none';
          el.style.strokeDashoffset = '0';
          anim.cancel();
          if (idx === 0) {
            track.state = 'idle';
            this.syncPortHighlights();
          }
        };
      });
    },

    retractAll(duration = 200) {
      ['R1', 'R2', 'R3', 'R6', 'R5a', 'R5b'].forEach(id => this.retract(id, duration));
    },

    pulseOnly(id) {
      const { track, reverse } = this.resolveTrack(id);
      if (!track) return;
      this.spawnPacket(track, reverse);
      const baseOp = this.disabledIdle.has(track.id) ? 0.16 : 0.54;
      const anim = track.idlePath.animate(
        [{ opacity: baseOp }, { opacity: 1 }, { opacity: baseOp }],
        { duration: isReducedMotion() ? 150 : 480, easing: 'ease-out' }
      );
      anim.onfinish = () => anim.cancel();
    }
  };

  /* ==================== 6. TIMELINE RUNNER (Spec App Note) ==================== */
  let activeRun = null;

  function clearActiveRun(retractRails = true) {
    if (activeRun) {
      activeRun.timers.forEach(t => clearTimeout(t));
      activeRun.onCancel && activeRun.onCancel();
      activeRun = null;
    }
    if (retractRails) {
      Rails.retractAll(200);
    }
    clearDemoButtonHighlights();
  }

  function runTimeline(name, steps, { onCancel } = {}) {
    clearActiveRun(true);
    const reduced = isReducedMotion();
    const maxAt = steps.reduce((m, s) => Math.max(m, s.at), 0);
    const scale = (reduced && maxAt > 300) ? (300 / maxAt) : 1;

    const run = { name, timers: [], onCancel };
    activeRun = run;
    state.activeScenario = name;

    steps.forEach(step => {
      const delay = Math.round(step.at * scale);
      if (delay === 0) {
        step.do();
      } else {
        const tid = setTimeout(() => {
          if (activeRun !== run) return;
          step.do();
        }, delay);
        run.timers.push(tid);
      }
    });
    return run;
  }

  function clearDemoButtonHighlights() {
    ['demo-call', 'demo-music', 'demo-spotlight', 'demo-sentinel', 'demo-launch'].forEach(id => {
      $(id).classList.remove('is-active');
    });
  }

  /* ==================== 7. RENDER HELPERS ==================== */
  function coverSvgHtml(accentColor) {
    return `
      <svg width="368" height="274" viewBox="0 0 368 274" fill="none" aria-hidden="true">
        <circle cx="184" cy="137" r="126" stroke="#2E2552" stroke-width="2"/>
        <circle cx="184" cy="137" r="94"  stroke="#3B2E66" stroke-width="2"/>
        <circle cx="184" cy="137" r="62"  stroke="${accentColor}" stroke-opacity="0.45" stroke-width="2"/>
        <circle cx="184" cy="137" r="32"  fill="${accentColor}"/>
        <circle cx="184" cy="137" r="7"   fill="#1B1633"/>
      </svg>
    `;
  }

  function renderPhoneNotifications() {
    // Card phone mockup (top 2 notifications)
    const mockupList = $('phone-notifs');
    const items = state.phone.notifications.slice(0, 2);
    mockupList.innerHTML = items.map(n => `
      <div class="phone-notif">
        <div class="phone-notif-app"><span>${n.app}</span><span>${n.time}</span></div>
        <div class="phone-notif-txt">${n.text}</div>
      </div>
    `).join('');

    // Popup full notifications list
    const dlgList = $('dlg-notifs');
    dlgList.innerHTML = state.phone.notifications.map(n => `
      <li class="dlg-notif-item">
        <span class="dlg-notif-app">${n.app}</span>
        <span class="dlg-notif-txt">${n.text}</span>
        <span class="dlg-notif-time">${n.time}</span>
      </li>
    `).join('');

    updatePhoneixMeta();
  }

  function updatePhoneixMeta() {
    const app = getApp('phoneix');
    const dot = $('phx-dot');
    const st = $('phx-status-text');
    const meta = $('phx-meta');
    const dlgDot = $('dlg-phx-dot');
    const dlgSt = $('dlg-phx-status');

    if (app.state !== 'running') {
      const ph = phxStatus();
      dot.className = 'dot off';
      st.textContent = ph.label;
      meta.textContent = ph.meta;
      dlgDot.className = 'dot off';
      dlgSt.textContent = ph.label;
      return;
    }

    if (state.call.status === 'ringing') {
      dot.className = 'dot';
      st.textContent = `Gelen arama · ${CALL_INFO.name}`;
      meta.textContent = `${CALL_INFO.number} · Dynamic Bar ve Viola eşzamanlı bildirildi`;
    } else if (state.call.status === 'active') {
      dot.className = 'dot';
      const elapsed = state.call.startedAt ? (Date.now() - state.call.startedAt) / 1000 : 0;
      st.textContent = `Görüşmede · ${formatCallTimer(elapsed)}`;
      meta.textContent = `${CALL_INFO.name}${state.call.muted ? ' · Mikrofon sessiz' : ' · Hoparlör açık'}`;
    } else {
      dot.className = 'dot';
      const ph = phxStatus();
      dot.className = ph.ok ? 'dot' : 'dot off';
      st.textContent = ph.label;
      meta.textContent = ph.meta;
    }

    dlgDot.className = 'dot';
    dlgSt.textContent = phxStatus().label;
  }

  function renderPhoneixActions() {
    const box = $('phx-actions');
    const app = getApp('phoneix');
    box.innerHTML = '';

    if (state.call.status === 'ringing') {
      const bAns = document.createElement('button');
      bAns.type = 'button';
      bAns.className = 'btn btn-primary';
      bAns.textContent = 'Cevapla';
      bAns.addEventListener('click', answerCall);

      const bRej = document.createElement('button');
      bRej.type = 'button';
      bRej.className = 'btn btn-danger';
      bRej.textContent = 'Reddet';
      bRej.addEventListener('click', () => endCall(false));

      box.append(bAns, bRej);
      return;
    }

    if (state.call.status === 'active') {
      const bMute = document.createElement('button');
      bMute.type = 'button';
      bMute.className = 'btn';
      bMute.setAttribute('aria-pressed', String(state.call.muted));
      bMute.textContent = state.call.muted ? 'Sesi aç' : 'Sessiz';
      bMute.addEventListener('click', () => {
        state.call.muted = !state.call.muted;
        renderPhoneixActions();
        updatePhoneixMeta();
        announce(state.call.muted ? 'Mikrofon sessize alındı' : 'Mikrofon açıldı');
      });

      const bEnd = document.createElement('button');
      bEnd.type = 'button';
      bEnd.className = 'btn btn-danger';
      bEnd.textContent = 'Bitir';
      bEnd.addEventListener('click', () => endCall(false));

      box.append(bMute, bEnd);
      return;
    }

    const bMain = document.createElement('button');
    bMain.type = 'button';
    bMain.className = 'btn';
    bMain.textContent = app.state === 'missing' ? 'Kur' : app.state === 'stopped' ? 'Başlat' : 'Aç';
    bMain.addEventListener('click', () => post({ type: app.state === 'missing' ? 'install' : 'launch', id: HUB_IDS.phoneix }));
    box.append(bMain);
  }

  function renderViolaRecent(animatePrepend = false) {
    const ul = $('vio-recent-list');
    const oldRects = new Map();
    if (animatePrepend && !isReducedMotion()) {
      Array.from(ul.children).forEach(li => {
        oldRects.set(li.dataset.key, li.getBoundingClientRect().top);
      });
    }

    ul.innerHTML = state.nowPlaying.recent.slice(0, 3).map(item => `
      <li class="vio-recent-item" data-key="${item.title}|${item.artist}">
        <span class="vio-recent-swatch deco" style="background:${item.cover}"></span>
        <div class="vio-recent-info">
          <div class="vio-recent-name">${item.title}</div>
          <div class="sub">${item.artist}</div>
        </div>
        <span class="vio-recent-when">${item.when}</span>
      </li>
    `).join('');

    if (animatePrepend && !isReducedMotion()) {
      Array.from(ul.children).forEach((li, idx) => {
        const key = li.dataset.key;
        if (idx === 0 && !oldRects.has(key)) {
          li.style.willChange = 'transform, opacity';
          const a = li.animate(
            [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }
          );
          a.onfinish = () => { li.style.willChange = ''; };
        } else if (oldRects.has(key)) {
          const dy = oldRects.get(key) - li.getBoundingClientRect().top;
          if (Math.abs(dy) > 0.5) {
            li.style.willChange = 'transform';
            const a = li.animate(
              [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
              { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }
            );
            a.onfinish = () => { li.style.willChange = ''; };
          }
        }
      });
    }
  }

  function updateViolaProgressUI() {
    const np = state.nowPlaying;
    const ratio = np.durSec > 0 ? Math.min(1, np.posSec / np.durSec) : 0;
    $('vio-prog-fill').style.transform = `scaleX(${ratio.toFixed(4)})`;
    $('vio-pos').textContent = formatTime(np.posSec);
    $('vio-dur').textContent = formatTime(np.durSec);
  }

  function setViolaVolume(vol, ducked) {
    state.nowPlaying.volume = vol;
    state.nowPlaying.ducked = ducked;
    $('vio-vol-fill').style.transform = `scaleX(${(vol / 100).toFixed(3)})`;
    $('vio-vol-val').textContent = `%${vol}`;
    const chip = $('vio-duck-chip');
    chip.classList.toggle('visible', ducked);
    chip.setAttribute('aria-hidden', String(!ducked));
  }

  function renderViolaPlayState() {
    const playing = state.nowPlaying.playing;
    $('vio-state-dot').className = playing ? 'dot' : 'dot off';
    $('vio-state-text').textContent = playing ? 'Şimdi çalıyor' : 'Duraklatıldı';
    $('btn-vio-play').setAttribute('aria-label', playing ? 'Duraklat' : 'Oynat');
    $('vio-play-icon').innerHTML = playing
      ? '<rect x="4" y="3" width="4" height="14" rx="1" fill="currentColor"/><rect x="12" y="3" width="4" height="14" rx="1" fill="currentColor"/>'
      : '<path d="M5 3.5L16.5 10L5 16.5V3.5Z" fill="currentColor"/>';
  }

  let sentinelWaveRaf = null;

  function stopSentinelWaveAnim() {
    if (sentinelWaveRaf !== null) {
      cancelAnimationFrame(sentinelWaveRaf);
      sentinelWaveRaf = null;
    }
    ['sen-wave', 'sen-t2-wave'].forEach(id => {
      const svg = $(id);
      if (svg) svg.classList.remove('animating');
    });
    renderSentinelWave(state.game.on);
  }

  function startSentinelWaveAnim() {
    stopSentinelWaveAnim();
    if (isReducedMotion()) {
      // Static energetic bar pattern in reduced motion
      ['sen-wave', 'sen-t2-wave'].forEach(id => {
        const svg = $(id);
        if (!svg) return;
        svg.querySelectorAll('rect').forEach((r, idx) => {
          const sy = 0.7 + ((idx * 37) % 10) * 0.08;
          r.style.transform = `scaleY(${sy.toFixed(2)})`;
        });
      });
      return;
    }

    const startTs = performance.now();
    const tick = (now) => {
      const t = (now - startTs) / 1000;
      ['sen-wave', 'sen-t2-wave'].forEach(id => {
        const svg = $(id);
        if (!svg) return;
        svg.classList.add('animating');
        const rects = svg.querySelectorAll('rect');
        rects.forEach((r, idx) => {
          const h = parseFloat(r.getAttribute('height')) || 20;
          const wave = 0.45 + 0.55 * Math.abs(Math.sin(t * 7.2 + idx * 0.55) * Math.cos(t * 3.1 + idx * 0.25));
          const targetPx = 10 + wave * 54;
          const sy = Math.min(3.2, Math.max(0.25, targetPx / h));
          r.style.transform = `scaleY(${sy.toFixed(3)})`;
        });
      });
      sentinelWaveRaf = requestAnimationFrame(tick);
    };
    sentinelWaveRaf = requestAnimationFrame(tick);
  }

  function renderSentinelWave(flattened) {
    ['sen-wave', 'sen-t2-wave'].forEach(id => {
      const svg = $(id);
      if (!svg) return;
      const rects = svg.querySelectorAll('rect');
      rects.forEach(r => {
        const h = parseFloat(r.getAttribute('height'));
        if (flattened) {
          const sy = Math.min(1, 6 / h);
          r.style.transform = `scaleY(${sy.toFixed(3)})`;
        } else {
          r.style.transform = 'scaleY(1)';
        }
      });
    });
  }

  function syncSentinelLiveUI() {
    const sen = state.sentinel;
    const tx = $('sen-transcript');
    if (tx) tx.textContent = sen.transcript ? `"${sen.transcript}"` : '';
    const resRow = $('sen-result-row');
    if (resRow) resRow.classList.toggle('visible', sen.phase === 'done');
    if (sen.command) $('sen-cmd-chip').textContent = `Komut: ${sen.command}`;
    if (sen.result) $('sen-res-text').textContent = sen.result;

    // Also keep Tier 2 Sentinel live elements in sync if open!
    const t2Lbl = $('sen-t2-live-label');
    const t2Tx = $('sen-t2-transcript');
    const t2ResRow = $('sen-t2-result-row');
    const t2Cmd = $('sen-t2-cmd-chip');
    const t2Res = $('sen-t2-res-text');
    if (t2Lbl) {
      t2Lbl.textContent = sen.phase === 'idle'
        ? `Uyandırma kelimesi bekleniyor · ${sen.wakeWord}`
        : `Uyandırma algılandı · ${sen.wakeWord}`;
    }
    if (t2Tx) {
      t2Tx.textContent = sen.transcript ? `"${sen.transcript}"` : 'Konuşma bekleniyor';
    }
    if (t2ResRow) {
      t2ResRow.classList.toggle('visible', sen.phase === 'done' || !!sen.result);
    }
    if (t2Cmd && sen.command) t2Cmd.textContent = `Komut: ${sen.command}`;
    if (t2Res && sen.result) t2Res.textContent = sen.result;
    syncDockStatuses();
  }

  function renderRow3Card(id) {
    const app = getApp(id);
    const dot = $(`dot-${id}`);
    const st = $(`status-${id}`);
    const sub = $(`sub-${id}`);
    const btn = $(`btn-${id}`);
    const step = $(`step-${id}`);
    const prog = $(`prog-${id}`);

    const pausedByGame = state.game.on && state.game.pauses.includes(id);

    if (pausedByGame) {
      dot.className = 'dot off';
      st.textContent = 'Duraklatıldı';
      sub.textContent = 'Oyun modunda duraklatıldı';
      step.classList.remove('visible');
      btn.disabled = true;
      btn.textContent = 'Başlat';
      return;
    }

    btn.disabled = false;
    btn.removeAttribute('aria-busy');

    if (app.state === 'running') {
      dot.className = 'dot';
      st.textContent = `Çalışıyor · ${app.ver}`;
      sub.textContent = 'Çalışıyor';
      step.classList.remove('visible');
      btn.textContent = 'Aç';
      prog.classList.remove('active', 'error');
      prog.style.transform = 'scaleX(0)';
    } else if (app.state === 'error') {
      dot.className = 'dot err';
      st.textContent = 'Başlatılamadı';
      sub.textContent = 'Başlatma hatası';
      step.classList.remove('visible');
      btn.textContent = 'Tekrar dene';
    } else {
      dot.className = 'dot off';
      st.textContent = 'Kapalı';
      sub.textContent = 'Kurulu · durdu';
      step.classList.remove('visible');
      btn.textContent = 'Başlat';
      prog.classList.remove('active', 'error');
      prog.style.transform = 'scaleX(0)';
    }
  }

  /* ==================== 8. SCENARIO (a): ARAMA GELDİ ==================== */
  function spawnRingingWaves() {
    if (isReducedMotion() || state.game.on) return;
    const wrap = $('phx-mono-wrap');
    // 3 waves, 600ms each, stops after 3 waves (Spec 2a & 4.1)
    [0, 220, 440].forEach(delay => {
      const wave = document.createElement('span');
      wave.className = 'ring-wave';
      wave.style.willChange = 'transform, opacity';
      wrap.appendChild(wave);
      const anim = wave.animate(
        [
          { transform: 'scale(1)', opacity: 0.6 },
          { transform: 'scale(1.8)', opacity: 0 }
        ],
        { duration: 600, delay, easing: 'ease-out', fill: 'forwards' }
      );
      anim.onfinish = () => wave.remove();
      anim.oncancel = () => wave.remove();
    });
  }

  function triggerIncomingCall() {
    // If Phoneix was stopped, reconnect automatically for demo clarity
    const phxApp = getApp('phoneix');
    if (phxApp.state !== 'running') {
      phxApp.state = 'running';
      Rails.setIdleDisabled('R1', false);
      updateRunningCount(false);
    }

    // Clear previous ring timeout if any
    if (state.call.ringTimeoutId) {
      clearTimeout(state.call.ringTimeoutId);
      state.call.ringTimeoutId = null;
    }

    // If Phoneix dialog is open, do NOT close it; prepend notification (Spec 3.4)
    if ($('dlg-phoneix').open) {
      state.phone.notifications.unshift({
        app: 'Telefon',
        text: `Gelen arama: ${CALL_INFO.name}`,
        time: currentClockStr()
      });
      renderPhoneNotifications();
    }

    const useDyn = state.integrations.callToDynbar;
    const useDuck = state.integrations.duckViola;
    const gameOn = state.game.on;

    state.call.status = 'ringing';
    state.call.muted = false;
    state.call.startedAt = null;

    const steps = [
      {
        at: 0,
        do: () => {
          $('demo-call').classList.add('is-active');
          announce(`Gelen arama: ${CALL_INFO.name}`);

          // Focus states
          if (gameOn) {
            // Game mode: don't disturb game layout, just highlight Dynamic Bar (+ Viola if ducking)
            const fMap = {};
            if (useDyn) fMap.dynbar = 'now';
            if (useDuck) fMap.viola = 'linked';
            applyFocusMap(fMap);
          } else {
            const fMap = {
              phoneix: 'now',
              dynbar: useDyn ? 'linked' : 'recede',
              viola: useDuck ? 'linked' : 'recede',
              sentinel: 'recede',
              spotlight: 'recede',
              pyramid: 'recede',
              aida: 'recede',
              vrmon: 'recede',
              biz: 'recede'
            };
            applyFocusMap(fMap);
          }

          // Phone mockup slide-in & call panel
          const panel = $('phone-call-panel');
          panel.classList.add('visible');
          $('phone-call-label').textContent = 'GELEN ARAMA';
          $('phone-call-name').textContent = CALL_INFO.name;
          $('phone-call-sub').textContent = CALL_INFO.number;

          if (!isReducedMotion() && !gameOn) {
            const mockup = $('phone-mockup');
            mockup.style.willChange = 'transform';
            const a = mockup.animate(
              [{ transform: 'translateY(-40px)' }, { transform: 'translateY(0)' }],
              { duration: 360, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease-out' }
            );
            a.onfinish = () => { mockup.style.willChange = ''; };
          }

          spawnRingingWaves();
          updatePhoneixMeta();

          if (!gameOn && state.focusTier !== 2) {
            setFocusTier(1, 'phoneix');
          } else if (state.focusTier === 2 && state.focusedApp === 'phoneix') {
            renderTier2View('phoneix');
          }
          syncDockStatuses();
        }
      },
      {
        at: 440,
        do: () => {
          if (useDyn) Rails.draw('R1');
        }
      },
      {
        at: 700,
        do: () => {
          if (useDyn) {
            $('island-call-title').textContent = CALL_INFO.name;
            $('island-call-state').textContent = 'Gelen arama';
            $('btn-island-accept').style.display = '';
            $('btn-island-decline').setAttribute('aria-label', 'Aramayı reddet');
            $('island-stage').setAttribute('data-mode', 'call');
          }
        }
      },
      {
        at: 760,
        do: () => {
          if (useDuck) Rails.draw('R4');
        }
      },
      {
        at: 1020,
        do: () => {
          if (useDuck) {
            setViolaVolume(20, true);
          }
        }
      },
      {
        at: 1420,
        do: () => {
          if (useDyn) Rails.hold('R1');
          if (useDuck) Rails.hold('R4');
          renderPhoneixActions();
          // 20s unanswered ring timeout (Spec 2a)
          state.call.ringTimeoutId = setTimeout(() => {
            if (state.call.status === 'ringing') {
              endCall(true);
            }
          }, CALL_INFO.ringTimeoutMs);
        }
      }
    ];

    runTimeline('call', steps, {
      onCancel: () => {
        if (state.call.ringTimeoutId) {
          clearTimeout(state.call.ringTimeoutId);
          state.call.ringTimeoutId = null;
        }
        if (state.call.status !== 'idle') {
          state.call.status = 'idle';
          state.call.startedAt = null;
          $('phone-call-panel').classList.remove('visible');
          $('island-stage').setAttribute('data-mode', 'music');
          if (state.nowPlaying.ducked) setViolaVolume(72, false);
          renderPhoneixActions();
          updatePhoneixMeta();
          finishTier1AutoReturn('phoneix');
        }
      }
    });
  }

  function answerCall() {
    if (state.call.status !== 'ringing') return;
    if (state.call.ringTimeoutId) {
      clearTimeout(state.call.ringTimeoutId);
      state.call.ringTimeoutId = null;
    }
    state.call.status = 'active';
    state.call.startedAt = Date.now();
    $('phone-call-label').textContent = 'ARAMA SÜRÜYOR';
    $('phone-call-sub').textContent = '00:00';
    $('island-call-state').textContent = '00:00';
    $('btn-island-accept').style.display = 'none';
    $('btn-island-decline').setAttribute('aria-label', 'Aramayı bitir');
    renderPhoneixActions();
    updatePhoneixMeta();
    announce(`Arama cevaplandı: ${CALL_INFO.name}`);
  }

  function endCall(missed = false) {
    if (state.call.status === 'idle') return;
    if (state.call.ringTimeoutId) {
      clearTimeout(state.call.ringTimeoutId);
      state.call.ringTimeoutId = null;
    }

    if (missed) {
      state.phone.notifications.unshift({
        app: 'Telefon',
        text: `Cevapsız arama · ${CALL_INFO.name}`,
        time: currentClockStr()
      });
      renderPhoneNotifications();
    }

    state.call.status = 'idle';
    state.call.startedAt = null;
    state.call.muted = false;
    $('phone-call-panel').classList.remove('visible');
    renderPhoneixActions();
    updatePhoneixMeta();

    // Spec 2a Close Sequence: 0ms retract -> 240ms island+vol -> 400ms layout idle
    runTimeline('call-end', [
      {
        at: 0,
        do: () => {
          Rails.retract('R4', 240);
          Rails.retract('R1', 240);
        }
      },
      {
        at: 240,
        do: () => {
          $('island-stage').setAttribute('data-mode', 'music');
          if (state.nowPlaying.ducked) setViolaVolume(72, false);
        }
      },
      {
        at: 400,
        do: () => {
          finishTier1AutoReturn('phoneix');
          announce(missed ? 'Cevapsız arama' : 'Arama bitti');
          state.activeScenario = null;
        }
      }
    ]);
  }

  /* ==================== 9. SCENARIO (b): MÜZİK DEĞİŞTİ ==================== */
  function triggerTrackChange(delta = 1) {
    const np = state.nowPlaying;
    const prevTrack = PLAYLIST[np.trackIndex];
    const nextIdx = (np.trackIndex + delta + PLAYLIST.length) % PLAYLIST.length;
    const nextTrack = PLAYLIST[nextIdx];

    runTimeline('music', [
      {
        at: 0,
        do: () => {
          $('demo-music').classList.add('is-active');
          applyFocusMap({ viola: 'now', dynbar: 'linked' });
          if (state.focusTier !== 2) {
            setFocusTier(1, 'viola');
          } else if (state.focusedApp === 'viola') {
            renderTier2View('viola');
          }
          announce(`Şimdi çalıyor: ${nextTrack.title} — ${nextTrack.artist}`);

          // Update track state & reset progress to 0:00
          np.trackIndex = nextIdx;
          np.durSec = nextTrack.durSec;
          np.posSec = 0;
          np.anchorPos = 0;
          np.anchorTime = Date.now();
          np.playing = true;
          renderViolaPlayState();
          updateViolaProgressUI();

          // Album cover transition (Spec 2b)
          const box = $('vio-cover-box');
          const oldLayer = $('vio-cover-current');
          if (isReducedMotion()) {
            oldLayer.innerHTML = coverSvgHtml(nextTrack.cover);
          } else {
            const newLayer = document.createElement('div');
            newLayer.className = 'vio-cover-layer';
            newLayer.innerHTML = coverSvgHtml(nextTrack.cover);
            newLayer.style.willChange = 'transform, opacity';
            box.insertBefore(newLayer, oldLayer);

            oldLayer.id = '';
            newLayer.id = 'vio-cover-current';
            oldLayer.style.willChange = 'transform, opacity';

            const outA = oldLayer.animate(
              [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.06)', opacity: 0 }],
              { duration: 300, easing: 'ease-out', fill: 'forwards' }
            );
            outA.onfinish = () => oldLayer.remove();

            const inA = newLayer.animate(
              [{ transform: 'scale(0.94)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
              { duration: 420, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease-out' }
            );
            inA.onfinish = () => { newLayer.style.willChange = ''; };
          }
        }
      },
      {
        at: 120,
        do: () => {
          // Title & artist 8px upward slide (40ms stagger)
          const swapText = (el, text, delay) => {
            if (isReducedMotion()) {
              el.textContent = text;
              return;
            }
            el.style.willChange = 'transform, opacity';
            const outA = el.animate(
              [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-8px)', opacity: 0 }],
              { duration: 110, delay, easing: 'ease-in', fill: 'forwards' }
            );
            outA.onfinish = () => {
              outA.cancel();
              el.textContent = text;
              const inA = el.animate(
                [{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
                { duration: 130, easing: 'cubic-bezier(.2,.8,.2,1)' }
              );
              inA.onfinish = () => { el.style.willChange = ''; };
            };
          };
          swapText($('vio-title'), nextTrack.title, 0);
          swapText($('vio-artist'), nextTrack.artist, 40);

          // Prepend previous track to "Son çalınanlar" (max 3 rows, FLIP)
          np.recent.unshift({
            title: prevTrack.title,
            artist: prevTrack.artist,
            when: 'az önce',
            cover: prevTrack.cover
          });
          if (np.recent.length > 3) np.recent.length = 3;
          renderViolaRecent(true);
        }
      },
      {
        at: 440,
        do: () => {
          Rails.draw('R3');
        }
      },
      {
        at: 700,
        do: () => {
          $('island-disc').style.background = nextTrack.cover;
          $('island-track').textContent = `${nextTrack.title} · ${nextTrack.artist}`;
          if (!isReducedMotion()) {
            const pill = $('island-music');
            const flash = pill.animate(
              [{ borderColor: '#F5B04C' }, { borderColor: '#FFFFFF' }, { borderColor: '#F5B04C' }],
              { duration: 300, easing: 'ease-out' }
            );
            flash.onfinish = () => flash.cancel();
          }
          Rails.hold('R3');
          syncDockStatuses();
        }
      },
      {
        at: 2400,
        do: () => {
          Rails.retract('R3', 240);
          clearDemoButtonHighlights();
          state.activeScenario = null;
          finishTier1AutoReturn('viola');
        }
      }
    ]);
  }

  /* ==================== 10. SCENARIO (c): OYUN MODU ==================== */
  function toggleGameMode() {
    const turningOn = !state.game.on;
    state.game.on = turningOn;

    const btn = $('btn-gamemode');
    const dot = $('gm-dot');
    const lbl = $('gm-label');

    btn.setAttribute('aria-pressed', String(turningOn));
    dot.className = turningOn ? 'dot warn' : 'dot off';
    lbl.textContent = turningOn ? `Oyun modu açık · ${state.game.process}` : 'Oyun modu kapalı';

    runTimeline('gamemode', [
      {
        at: 0,
        do: () => {
          announce(turningOn
            ? 'Oyun modu açık. Sentinel uygulamaları duraklatıldı'
            : 'Oyun modu kapalı. Sentinel uygulamaları devam ediyor');
          Rails.draw('R5a');
          Rails.draw('R5b');
        }
      },
      {
        at: 260,
        do: () => {
          // Update Sentinel & Sentinel Business cards
          resetFocusToBase();
          renderSentinelWave(turningOn);
          $('sen-dot').className = turningOn ? 'dot off' : 'dot';
          $('sen-status-text').textContent = turningOn ? 'Oyun modunda duraklatıldı' : 'Dinliyor';
          renderRow3Card('biz');
          syncDockStatuses();
          if (state.focusTier === 2 && state.focusedApp) renderTier2View(state.focusedApp);
        }
      },
      {
        at: 620,
        do: () => {
          updateRunningCount(true);
          Rails.retract('R5a', 240);
          Rails.retract('R5b', 240);
          state.activeScenario = null;
        }
      }
    ]);
  }

  /* ==================== 11. SCENARIO (d): UYGULAMA BAŞLAT ==================== */
  function triggerAppLaunch(appId, isErrorVariant = false) {
    const app = getApp(appId);
    if (!app) return;

    // If game mode pauses biz, notify instead
    if (state.game.on && state.game.pauses.includes(appId)) {
      announce(`${app.name} oyun modunda duraklatıldı`);
      return;
    }

    // If already running, reset to stopped briefly if triggered from top Demo button
    if (app.state === 'running') {
      app.state = 'stopped';
      renderRow3Card(appId);
      updateRunningCount(false);
    }

    const btn = $(`btn-${appId}`);
    const dot = $(`dot-${appId}`);
    const st = $(`status-${appId}`);
    const stepEl = $(`step-${appId}`);
    const prog = $(`prog-${appId}`);
    const mono = $(`mono-${appId}`);
    const card = cardEls[appId];

    const steps = [
      {
        at: 0,
        do: () => {
          $('demo-launch').classList.add('is-active');
          app.state = 'starting';
          btn.disabled = true;
          btn.setAttribute('aria-busy', 'true');
          btn.textContent = 'Başlatılıyor…';
          dot.className = 'dot warn';
          st.textContent = 'Başlıyor';
          stepEl.textContent = '';
          stepEl.classList.remove('visible');
          prog.classList.remove('error');
          prog.classList.add('active');
          prog.style.transform = 'scaleX(0.05)';
          announce(`${app.name} başlatılıyor`);

          const fMap = {};
          fMap[appId] = 'now';
          applyFocusMap(fMap);
          if (state.focusTier !== 2) {
            setFocusTier(1, appId);
          }
          const logTxt = $(`log-${appId}-text`);
          const logPct = $(`log-${appId}-pct`);
          if (logTxt) logTxt.textContent = 'Başlatma hazırlanıyor…';
          if (logPct) logPct.textContent = '%5';
        }
      },
      {
        at: 600,
        do: () => {
          prog.style.transition = isReducedMotion() ? 'none' : 'transform 450ms cubic-bezier(.2,.8,.2,1)';
          prog.style.transform = 'scaleX(0.30)';
          stepEl.textContent = `· ${LAUNCH_STEPS[0][2]}`;
          stepEl.classList.add('visible');
          const logTxt = $(`log-${appId}-text`);
          const logPct = $(`log-${appId}-pct`);
          if (logTxt) logTxt.textContent = LAUNCH_STEPS[0][2];
          if (logPct) logPct.textContent = '%30';
        }
      },
      {
        at: 1300,
        do: () => {
          prog.style.transform = 'scaleX(0.70)';
          const logTxt = $(`log-${appId}-text`);
          const logPct = $(`log-${appId}-pct`);
          if (isErrorVariant) {
            app.state = 'error';
            prog.classList.add('error');
            renderRow3Card(appId);
            if (logTxt) logTxt.textContent = 'Bağlantı zaman aşımı';
            if (logPct) logPct.textContent = 'Hata';
            announce(`${app.name} başlatılamadı`);
            if (!isReducedMotion()) {
              card.style.willChange = 'transform';
              const sh = card.animate(
                [
                  { transform: 'translateX(0)' },
                  { transform: 'translateX(-4px)' },
                  { transform: 'translateX(4px)' },
                  { transform: 'translateX(-4px)' },
                  { transform: 'translateX(4px)' },
                  { transform: 'translateX(0)' }
                ],
                { duration: 200, easing: 'ease-in-out' }
              );
              sh.onfinish = () => { card.style.willChange = ''; };
            }
          } else {
            stepEl.textContent = `· ${LAUNCH_STEPS[1][2]}`;
            if (logTxt) logTxt.textContent = LAUNCH_STEPS[1][2];
            if (logPct) logPct.textContent = '%70';
          }
        }
      }
    ];

    if (isErrorVariant) {
      steps.push({
        at: 2300,
        do: () => {
          prog.style.transition = '';
          clearDemoButtonHighlights();
          state.activeScenario = null;
          finishTier1AutoReturn(appId);
        }
      });
    } else {
      steps.push(
        {
          at: 2200,
          do: () => {
            prog.style.transform = 'scaleX(1)';
            app.state = 'running';
            renderRow3Card(appId);
            updateRunningCount(true);
            const logTxt = $(`log-${appId}-text`);
            const logPct = $(`log-${appId}-pct`);
            if (logTxt) logTxt.textContent = 'Hazır · çalışıyor';
            if (logPct) logPct.textContent = '%100';
            syncDockStatuses();
            announce(`${app.name} çalışıyor`);
            if (!isReducedMotion()) {
              mono.style.willChange = 'transform';
              const pop = mono.animate(
                [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
                { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }
              );
              pop.onfinish = () => { mono.style.willChange = ''; };
            }
          }
        },
        {
          at: 3200,
          do: () => {
            prog.style.transition = '';
            clearDemoButtonHighlights();
            state.activeScenario = null;
            finishTier1AutoReturn(appId);
          }
        }
      );
    }

    runTimeline('launch', steps, {
      onCancel: () => {
        prog.style.transition = '';
        if (app.state === 'starting') app.state = 'stopped';
        renderRow3Card(appId);
        finishTier1AutoReturn(appId);
      }
    });
  }

  /* ==================== 12. SCENARIO (e): SPOTLIGHT ARAMASI ==================== */
  function triggerSpotlightSearch() {
    const queryEl = $('spo-query');
    const text = SPOTLIGHT_DEMO.typed;
    const steps = [
      {
        at: 0,
        do: () => {
          $('demo-spotlight').classList.add('is-active');
          applyFocusMap({ spotlight: 'now', dynbar: 'linked' });
          if (state.focusTier !== 2) {
            setFocusTier(1, 'spotlight');
          }
          queryEl.classList.add('typing');
          queryEl.textContent = isReducedMotion() ? text : '';
          announce(`Spotlight araması: ${SPOTLIGHT_DEMO.result}`);
        }
      }
    ];

    if (!isReducedMotion()) {
      for (let i = 1; i <= text.length; i++) {
        steps.push({
          at: 180 + i * 35,
          do: () => { queryEl.textContent = text.slice(0, i); }
        });
      }
    }

    steps.push(
      {
        at: 700,
        do: () => {
          Rails.draw('R2');
          $('island-search-text').textContent = SPOTLIGHT_DEMO.result;
          $('island-stage').setAttribute('data-mode', 'search');
        }
      },
      {
        at: 960,
        do: () => { Rails.hold('R2'); }
      },
      {
        at: 2600,
        do: () => {
          $('island-stage').setAttribute('data-mode', state.call.status === 'idle' ? 'music' : 'call');
          Rails.retract('R2', 240);
          queryEl.classList.remove('typing');
          queryEl.textContent = getApp('spotlight').query;
          clearDemoButtonHighlights();
          state.activeScenario = null;
          finishTier1AutoReturn('spotlight');
        }
      }
    );

    runTimeline('spotlight', steps, {
      onCancel: () => {
        $('island-stage').setAttribute('data-mode', state.call.status === 'idle' ? 'music' : 'call');
        queryEl.classList.remove('typing');
        queryEl.textContent = getApp('spotlight').query;
      }
    });
  }

  /* ==================== 12b. SCENARIO (f): SENTINEL TETİKLENDİ (Kısayol: 4) ==================== */
  let sentinelReturnTimer = null;

  function clearSentinelReturnTimer() {
    if (sentinelReturnTimer !== null) {
      clearTimeout(sentinelReturnTimer);
      sentinelReturnTimer = null;
    }
  }

  function triggerSentinelWake() {
    clearSentinelReturnTimer();

    // If Game Mode was pausing Sentinel, resume Sentinel cleanly so demo scenario runs visibly
    if (state.game.on) {
      state.game.on = false;
      $('btn-gamemode').setAttribute('aria-pressed', 'false');
      $('gm-dot').className = 'dot off';
      $('gm-label').textContent = 'Oyun modu kapalı';
      renderRow3Card('biz');
      updateRunningCount(false);
    }

    const sc = SENTINEL_SCENARIOS[state.sentinel.demoIdx % SENTINEL_SCENARIOS.length];
    state.sentinel.demoIdx = (state.sentinel.demoIdx + 1) % SENTINEL_SCENARIOS.length;

    const spoken = sc.spoken;
    const steps = [
      {
        at: 0,
        do: () => {
          $('demo-sentinel').classList.add('is-active');
          state.sentinel.phase = 'listening';
          state.sentinel.transcript = isReducedMotion() ? spoken : '';
          state.sentinel.command = '';
          state.sentinel.result = '';

          $('sen-dot').className = 'dot';
          $('sen-status-text').textContent = 'Dinliyor — konuşun…';
          $('sen-wake-badge').classList.add('visible');
          $('sen-live-label').textContent = `Uyandırma algılandı · ${state.sentinel.wakeWord}`;

          const fMap = {
            sentinel: 'now',
            dynbar: 'linked',
            phoneix: 'recede',
            spotlight: 'recede',
            pyramid: 'recede',
            aida: 'recede',
            vrmon: 'recede',
            biz: 'recede',
            viola: 'recede'
          };
          applyFocusMap(fMap);

          if (state.focusTier !== 2) {
            setFocusTier(1, 'sentinel');
          } else if (state.focusedApp === 'sentinel') {
            renderTier2View('sentinel');
          }

          syncSentinelLiveUI();
          startSentinelWaveAnim();
          announce(`Sentinel uyandı: ${state.sentinel.wakeWord} algılandı`);
        }
      },
      {
        at: 440,
        do: () => {
          Rails.draw('R6');
          $('island-sen-title').textContent = 'Sentinel dinliyor…';
          $('island-sen-sub').textContent = state.sentinel.wakeWord;
          $('island-stage').setAttribute('data-mode', 'sentinel');
        }
      }
    ];

    if (!isReducedMotion()) {
      for (let i = 1; i <= spoken.length; i++) {
        steps.push({
          at: 500 + i * 44,
          do: () => {
            const partial = spoken.slice(0, i);
            state.sentinel.transcript = partial;
            $('island-sen-title').textContent = `"${partial}"`;
            $('island-sen-sub').textContent = 'Canlı konuşma';
            syncSentinelLiveUI();
          }
        });
      }
    }

    const resultAt = isReducedMotion() ? 220 : Math.max(1460, 500 + spoken.length * 44 + 140);
    steps.push({
      at: resultAt,
      do: () => {
        stopSentinelWaveAnim();
        state.sentinel.phase = 'done';
        state.sentinel.transcript = spoken;
        state.sentinel.command = sc.command;
        state.sentinel.result = sc.result;

        // Prepend to command history & update last command
        state.sentinel.history.unshift({
          spoken,
          command: sc.command,
          result: sc.result,
          time: 'az önce'
        });
        if (state.sentinel.history.length > 8) state.sentinel.history.length = 8;
        getApp('sentinel').lastCmd = `"${spoken}"`;
        $('sen-last-cmd').textContent = `"${spoken}"`;

        $('sen-status-text').textContent = 'Komut yürütüldü';
        $('sen-live-label').textContent = 'Komut algılandı ve uygulandı';
        $('island-sen-title').textContent = `✓ ${sc.result}`;
        $('island-sen-sub').textContent = `Sentinel · ${spoken}`;

        Rails.hold('R6');
        Rails.pulseOnly('R6');

        if (state.focusTier === 2 && state.focusedApp === 'sentinel') {
          renderTier2View('sentinel');
        }
        syncSentinelLiveUI();
        announce(`Sentinel komutu: ${spoken}. Sonuç: ${sc.result}`);

        // Auto-return after 4 seconds (unless user clicked into Tier 2 Tam Odak!)
        const holdDuration = isReducedMotion() ? 1800 : 4000;
        sentinelReturnTimer = setTimeout(() => {
          sentinelReturnTimer = null;
          Rails.retract('R6', 240);
          $('island-stage').setAttribute('data-mode', state.call.status === 'idle' ? 'music' : 'call');
          state.sentinel.phase = 'idle';
          $('sen-status-text').textContent = state.game.on ? 'Oyun modunda duraklatıldı' : 'Dinliyor';
          $('sen-wake-badge').classList.remove('visible');
          clearDemoButtonHighlights();
          state.activeScenario = null;
          // Auto-returns from Tier 1 to Tier 0; stays open if user is in Tier 2!
          finishTier1AutoReturn('sentinel');
        }, holdDuration);
      }
    });

    runTimeline('sentinel', steps, {
      onCancel: () => {
        clearSentinelReturnTimer();
        stopSentinelWaveAnim();
        state.sentinel.phase = 'idle';
        $('sen-wake-badge').classList.remove('visible');
        $('sen-status-text').textContent = state.game.on ? 'Oyun modunda duraklatıldı' : 'Dinliyor';
        $('island-stage').setAttribute('data-mode', state.call.status === 'idle' ? 'music' : 'call');
      }
    });
  }

  /* ==================== 13. RESET (SIFIRLA) ==================== */
  function resetAll() {
    clearActiveRun(false);
    clearSentinelReturnTimer();
    stopSentinelWaveAnim();
    if (state.call.ringTimeoutId) {
      clearTimeout(state.call.ringTimeoutId);
      state.call.ringTimeoutId = null;
    }

    state.apps = INITIAL_APPS();
    state.game.on = false;
    state.call = { status: 'idle', muted: false, startedAt: null, ringTimeoutId: null };
    state.phone = { connected: true, battery: 82, notifications: INITIAL_NOTIFS() };
    state.integrations = { callToDynbar: true, duckViola: true, notifySpotlight: false };
    state.sentinel = {
      phase: 'idle',
      wakeWord: 'Hey Sentinel',
      wakeEnabled: true,
      hotkey: 'Ctrl + Alt + Space',
      transcript: '',
      command: '',
      result: '',
      demoIdx: 0,
      history: INITIAL_SENTINEL_HISTORY()
    };
    state.nowPlaying = {
      trackIndex: 0,
      playing: true,
      posSec: 84,
      durSec: 221,
      anchorTime: Date.now(),
      anchorPos: 84,
      volume: 72,
      ducked: false,
      recent: INITIAL_RECENT()
    };

    // Header Game Mode
    $('btn-gamemode').setAttribute('aria-pressed', 'false');
    $('gm-dot').className = 'dot off';
    $('gm-label').textContent = 'Oyun modu kapalı';

    // Phoneix
    $('phone-call-panel').classList.remove('visible');
    renderPhoneNotifications();
    renderPhoneixActions();
    updatePhoneixMeta();

    // Sentinel
    renderSentinelWave(false);
    $('sen-dot').className = 'dot';
    $('sen-status-text').textContent = 'Dinliyor';
    $('sen-wake-badge').classList.remove('visible');
    $('sen-transcript').textContent = '';
    $('sen-result-row').classList.remove('visible');
    $('sen-last-cmd').textContent = '"Bilgisayarı kilitle"';
    $('sen-hotkey-chip').textContent = 'Ctrl + Alt + Space';

    // Spotlight & Dynamic Bar
    $('spo-query').classList.remove('typing');
    $('spo-query').textContent = getApp('spotlight').query;
    $('island-stage').setAttribute('data-mode', 'music');
    $('island-disc').style.background = PLAYLIST[0].cover;
    $('island-track').textContent = `${PLAYLIST[0].title} · ${PLAYLIST[0].artist}`;

    // Row 3
    renderRow3Card('aida');
    renderRow3Card('biz');

    // Viola
    $('vio-cover-current').innerHTML = coverSvgHtml(PLAYLIST[0].cover);
    $('vio-title').textContent = PLAYLIST[0].title;
    $('vio-artist').textContent = PLAYLIST[0].artist;
    renderViolaPlayState();
    updateViolaProgressUI();
    setViolaVolume(72, false);
    renderViolaRecent(false);

    // Popup switches & Stop button
    $('sw-dyn').setAttribute('aria-checked', 'true');
    $('sw-vio').setAttribute('aria-checked', 'true');
    $('sw-spo').setAttribute('aria-checked', 'false');
    $('dlg-btn-stop').textContent = 'Durdur';
    $('dlg-btn-stop').disabled = false;

    // Rails & Layout -> Tier 0
    Rails.setIdleDisabled('R1', false);
    Rails.retractAll(120);
    setFocusTier(0, null).then(() => {
      resetFocusToBase();
      Rails.recompute();
    });

    updateRunningCount(false);
    syncDockStatuses();
    announce('Durum sıfırlandı');
  }

  /* ==================== 14. PHONEIX POPUP DIALOG (Spec 3) ==================== */
  const dlg = $('dlg-phoneix');
  let dlgClosing = false;

  function openPhoneixDialog(triggerEl) {
    if (dlg.open) return;
    state.dialogReturnFocus = triggerEl || $('open-phoneix');
    renderPhoneNotifications();
    updatePhoneixMeta();
    const app = getApp('phoneix');
    $('dlg-btn-stop').textContent = app.state === 'running' ? 'Durdur' : 'Başlat';
    $('dlg-btn-stop').disabled = false;

    dlg.classList.remove('is-closing');
    dlg.showModal();
    dlg.classList.add('is-open');

    // Source card recedes simultaneously (Spec 3.3)
    if (!state.activeScenario) {
      cardEls.phoneix.setAttribute('data-focus', 'recede');
    }

    // Focus h2 title (Spec 3.4)
    $('dlg-phx-title').focus();

    // Opening motion (Spec 3.3): origin from Phoneix card center
    const cardRect = cardEls.phoneix.getBoundingClientRect();
    const dlgRect = dlg.getBoundingClientRect();
    const dx = (cardRect.left + cardRect.width / 2) - (dlgRect.left + dlgRect.width / 2);
    const dy = (cardRect.top + cardRect.height / 2) - (dlgRect.top + dlgRect.height / 2);

    if (isReducedMotion()) {
      dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
    } else {
      dlg.style.transformOrigin = `${(dlgRect.width / 2 + dx).toFixed(0)}px ${(dlgRect.height / 2 + dy).toFixed(0)}px`;
      dlg.style.willChange = 'transform, opacity';
      const anim = dlg.animate(
        [
          { opacity: 0, transform: `translate(${(dx * 0.15).toFixed(1)}px, ${(dy * 0.15).toFixed(1)}px) scale(0.9)` },
          { opacity: 1, transform: 'translate(0, 0) scale(1)' }
        ],
        { duration: 280, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'ease-out' }
      );
      anim.onfinish = () => { dlg.style.willChange = ''; };
    }
  }

  function closePhoneixDialog() {
    if (!dlg.open || dlgClosing) return;
    dlgClosing = true;
    dlg.classList.remove('is-open');
    dlg.classList.add('is-closing');

    const finishClose = () => {
      dlg.classList.remove('is-closing');
      dlg.style.willChange = '';
      dlg.close();
      dlgClosing = false;
      if (!state.activeScenario) {
        resetFocusToBase();
      }
      if (state.dialogReturnFocus && typeof state.dialogReturnFocus.focus === 'function') {
        state.dialogReturnFocus.focus();
      }
    };

    if (isReducedMotion()) {
      const a = dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { a.cancel(); finishClose(); };
    } else {
      dlg.style.willChange = 'transform, opacity';
      const a = dlg.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.96)' }
        ],
        { duration: 180, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }
      );
      a.onfinish = () => { a.cancel(); finishClose(); };
    }
  }

  // Esc handling (Spec 3.4)
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    closePhoneixDialog();
  });

  // Backdrop click handling (Spec 3.4)
  dlg.addEventListener('pointerdown', (e) => {
    if (e.target === dlg) closePhoneixDialog();
  });

  $('dlg-phx-close').addEventListener('click', closePhoneixDialog);
  $('dlg-btn-open').addEventListener('click', () => {
    announce('Phoneix penceresi açıldı');
    closePhoneixDialog();
  });
  $('dlg-btn-settings').addEventListener('click', () => {
    announce('Phoneix ayarları');
    closePhoneixDialog();
  });

  function togglePhoneixPower(btnEl) {
    const app = getApp('phoneix');
    const dlgBtn = $('dlg-btn-stop');
    if (app.state === 'running') {
      btnEl.disabled = true;
      btnEl.textContent = 'Durduruluyor…';
      if (dlgBtn !== btnEl) { dlgBtn.disabled = true; dlgBtn.textContent = 'Durduruluyor…'; }
      announce('Phoneix durduruluyor');

      setTimeout(() => {
        app.state = 'stopped';
        Rails.setIdleDisabled('R1', true);
        updatePhoneixMeta();
        renderPhoneixActions();
        dlgBtn.disabled = false;
        dlgBtn.textContent = 'Başlat';
        updateRunningCount(true);
        announce('Phoneix kapatıldı');
      }, isReducedMotion() ? 180 : 800);
    } else {
      btnEl.disabled = true;
      btnEl.textContent = 'Başlatılıyor…';
      if (dlgBtn !== btnEl) { dlgBtn.disabled = true; dlgBtn.textContent = 'Başlatılıyor…'; }
      setTimeout(() => {
        app.state = 'running';
        Rails.setIdleDisabled('R1', false);
        updatePhoneixMeta();
        renderPhoneixActions();
        dlgBtn.disabled = false;
        dlgBtn.textContent = 'Durdur';
        updateRunningCount(true);
        announce('Phoneix bağlandı');
      }, isReducedMotion() ? 150 : 450);
    }
  }

  $('dlg-btn-stop').addEventListener('click', () => togglePhoneixPower($('dlg-btn-stop')));

  // Popup Integration Switches (Spec 3.2: toggling pulses corresponding rail behind dialog!)
  function wireSwitch(btnId, key, railId, label) {
    $(btnId).addEventListener('click', () => {
      const next = !state.integrations[key];
      state.integrations[key] = next;
      $(btnId).setAttribute('aria-checked', String(next));
      Rails.pulseOnly(railId);
      announce(`${label} ${next ? 'açık' : 'kapalı'}`);
    });
  }
  wireSwitch('sw-dyn', 'callToDynbar', 'R1', 'Gelen aramayı Dynamic Bar\'da göster');
  wireSwitch('sw-vio', 'duckViola',    'R4', 'Aramada Viola\'nın sesini kıs');
  wireSwitch('sw-spo', 'notifySpotlight', 'R2', 'Bildirimleri Spotlight\'ta ara');

  /* ==================== 15. ONE-SECOND TICKER (Spec 4.2) ==================== */
  let tickerId = null;

  function syncTimedValues() {
    const now = Date.now();
    // Viola playback position (updates 1x/sec, no CSS transition)
    const np = state.nowPlaying;
    if (np.playing) {
      const elapsed = (now - np.anchorTime) / 1000;
      np.posSec = np.anchorPos + elapsed;
      if (np.posSec >= np.durSec) {
        np.posSec = 0;
        np.anchorPos = 0;
        np.anchorTime = now;
      }
      updateViolaProgressUI();
    }
    // Active call duration counter (text only)
    if (state.call.status === 'active' && state.call.startedAt) {
      const callSec = (now - state.call.startedAt) / 1000;
      const tStr = formatCallTimer(callSec);
      $('island-call-state').textContent = tStr;
      $('phone-call-sub').textContent = tStr;
      $('phx-status-text').textContent = `Görüşmede · ${tStr}`;
    }
  }

  function startTicker() {
    if (tickerId !== null) return;
    tickerId = setInterval(syncTimedValues, 1000);
  }

  function stopTicker() {
    if (tickerId !== null) {
      clearInterval(tickerId);
      tickerId = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopTicker();
    } else {
      syncTimedValues();
      startTicker();
    }
  });
  window.addEventListener('blur', stopTicker);
  window.addEventListener('focus', () => {
    if (!document.hidden) {
      syncTimedValues();
      startTicker();
    }
  });

  /* ==================== 16. EVENT LISTENERS ==================== */
  // All-card stretched buttons: Tier 1 -> Tier 2; Tier 0 -> Phoneix opens dialog popup, others open Tier 2
  document.querySelectorAll('[data-card-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const appId = btn.getAttribute('data-card-open');
      if (false) {
        openPhoneixDialog(btn);
      } else {
        enterTier2(appId, btn);
      }
    });
  });

  // Docked mini-cards in Tier 2: switch Tam Odak directly to clicked card
  document.querySelectorAll('[data-dock-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const appId = btn.getAttribute('data-dock-open');
      enterTier2(appId, btn);
    });
  });

  $('btn-gamemode').addEventListener('click', toggleGameMode);

  // Demo bar buttons
  $('demo-call').addEventListener('click', triggerIncomingCall);
  $('demo-music').addEventListener('click', () => triggerTrackChange(1));
  $('demo-spotlight').addEventListener('click', triggerSpotlightSearch);
  $('demo-sentinel').addEventListener('click', triggerSentinelWake);
  $('demo-launch').addEventListener('click', (e) => {
    // Launch AIDA, or Sentinel Business if AIDA is already running
    const target = getApp('aida').state !== 'running' ? 'aida' : 'biz';
    triggerAppLaunch(target, e.shiftKey);
  });
  $('demo-reset').addEventListener('click', resetAll);

  // Dynamic Bar island call buttons
  $('btn-island-accept').addEventListener('click', answerCall);
  $('btn-island-decline').addEventListener('click', () => endCall(false));

  // Card action buttons
  $('btn-aida').addEventListener('click', (e) => {
    if (getApp('aida').state === 'running') {
      announce('AIDA penceresi açıldı');
    } else {
      triggerAppLaunch('aida', e.shiftKey);
    }
  });
  $('btn-biz').addEventListener('click', (e) => {
    if (getApp('biz').state === 'running') {
      announce('Sentinel Business penceresi açıldı');
    } else {
      triggerAppLaunch('biz', e.shiftKey);
    }
  });
  $('btn-vrmon').addEventListener('click', () => announce('VR Monitor indirme bağlantısı hazır'));
  $('btn-compade').addEventListener('click', () => announce('Compade eski sürüm kurulumu seçildi'));
  $('btn-sen-open').addEventListener('click', () => enterTier2('sentinel', $('btn-sen-open')));
  $('btn-spo-compact').addEventListener('click', triggerSpotlightSearch);
  $('btn-pyr-compact').addEventListener('click', () => announce('Pyramid açıldı'));

  // Viola transport controls
  $('btn-vio-next').addEventListener('click', () => triggerTrackChange(1));
  $('btn-vio-prev').addEventListener('click', () => triggerTrackChange(-1));
  $('btn-vio-play').addEventListener('click', () => {
    const np = state.nowPlaying;
    if (np.playing) {
      np.posSec = np.anchorPos + (Date.now() - np.anchorTime) / 1000;
      np.anchorPos = np.posSec;
      np.playing = false;
      announce('Viola duraklatıldı');
    } else {
      np.anchorTime = Date.now();
      np.playing = true;
      announce('Viola çalıyor');
    }
    renderViolaPlayState();
    updateViolaProgressUI();
  });

  // Settings popover & Reduced Motion toggle
  const settingsBtn = $('btn-settings');
  const settingsPop = $('settings-pop');
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !settingsPop.classList.contains('open');
    settingsPop.classList.toggle('open', open);
    settingsBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('pointerdown', (e) => {
    if (settingsPop.classList.contains('open') && !settingsPop.contains(e.target) && e.target !== settingsBtn) {
      settingsPop.classList.remove('open');
      settingsBtn.setAttribute('aria-expanded', 'false');
    }
  });

  $('opt-reduce-motion').addEventListener('click', () => {
    state.reducedMotionManual = !state.reducedMotionManual;
    $('opt-reduce-motion').setAttribute('aria-checked', String(state.reducedMotionManual));
    document.documentElement.toggleAttribute('data-reduced-motion', state.reducedMotionManual);
    announce(state.reducedMotionManual ? 'Hareket azaltma etkin' : 'Hareket azaltma kapalı');
  });

  // Keyboard shortcuts: 1, 2, 3, 4, G, Escape
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === '1') { e.preventDefault(); triggerIncomingCall(); }
    else if (e.key === '2') { e.preventDefault(); triggerTrackChange(1); }
    else if (e.key === '3') { e.preventDefault(); triggerSpotlightSearch(); }
    else if (e.key === '4') { e.preventDefault(); triggerSentinelWake(); }
    else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); toggleGameMode(); }
    else if (e.key === 'Escape') {
      if (settingsPop.classList.contains('open')) {
        settingsPop.classList.remove('open');
        settingsBtn.setAttribute('aria-expanded', 'false');
        settingsBtn.focus();
      } else if (state.focusTier === 2 && !dlg.open) {
        e.preventDefault();
        exitTier2();
      }
    }
  });

  // Recompute rails only on window resize (debounced, Spec 1.4)
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => Rails.recompute(), 100);
  });

  /* ==================== 17. INITIALIZATION ==================== */
  function init() {
    $('vio-cover-current').innerHTML = coverSvgHtml(PLAYLIST[0].cover);
    renderPhoneNotifications();
    renderPhoneixActions();
    updatePhoneixMeta();
    renderRow3Card('aida');
    renderRow3Card('biz');
    renderViolaPlayState();
    updateViolaProgressUI();
    setViolaVolume(72, false);
    renderViolaRecent(false);
    syncDockStatuses();
    resetFocusToBase();

    // Initial rail measurement after first layout pass
    requestAnimationFrame(() => {
      Rails.recompute();
    });

    startTicker();
  }

  /* ==================== HUB BAĞDAŞTIRICISI ==================== */
  const HUB_IDS = { phoneix: 'phoneix', sentinel: 'sentinel', spotlight: 'spotlight-clone', dynbar: 'dynamic-bar', pyramid: 'pyramid', aida: 'aida', vrmon: 'vr-monitor', biz: 'sentinel-business' };
  const post = (m) => { try { hub.onAction(m); } catch (e) {} };
  function updateOld(d) {
    for (const pid of Object.keys(HUB_IDS)) {
      const a = getApp(pid);
      if (!a) continue;
      const info = d.installed && d.installed[HUB_IDS[pid]];
      const live = (d.bridges || []).includes(HUB_IDS[pid]);
      if (!info) { a.state = 'missing'; a.ver = '—'; }
      else {
        a.ver = String(info.version || '').replace(/^v?/, '');
        if (['aida', 'vrmon', 'biz'].includes(pid)) a.state = live ? 'running' : 'stopped';
        else if (a.state === 'missing') a.state = 'running';
      }
    }
    if (d.version) { const t = root.querySelector('.ver-tag'); if (t) t.textContent = 'v' + String(d.version).replace(/^v?/, ''); }
    renderRow3Card('aida'); renderRow3Card('biz');
    const vb = $('btn-vrmon'); if (vb) vb.textContent = getApp('vrmon').state === 'missing' ? 'İndir' : 'Aç';
    syncDockStatuses();
  }
  const route = (btnId, appKey, act) => {
    const b = $(btnId);
    if (!b) return;
    b.addEventListener('click', (ev) => {
      const a = getApp(appKey);
      post({ type: a && a.state === 'missing' ? 'install' : act, id: HUB_IDS[appKey] });
      ev.stopImmediatePropagation();
    }, true);
  };
  route('btn-aida', 'aida', 'launch');
  route('btn-biz', 'biz', 'launch');
  route('btn-vrmon', 'vrmon', 'launch');
  route('btn-phx-open', 'phoneix', 'launch');

  /* ==================== GERÇEK VERİ KATMANI (demo yok) ==================== */
  const HUB2PID = Object.fromEntries(Object.entries(HUB_IDS).map(([k, v]) => [v, k]));
  const setText = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
  const qText = (sel, t) => { const e = root.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; };
  const stLabel = (a) => (a.state === 'missing' ? 'Kurulu değil' : a.state === 'running' ? 'Çalışıyor · ' + a.ver : 'Kapalı');

  const escH = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ACCEL_NAMES = { CommandOrControl: 'Ctrl', CmdOrCtrl: 'Ctrl', Control: 'Ctrl', Ctrl: 'Ctrl', Command: 'Cmd', Super: 'Win', Meta: 'Win' };
  const fmtAccel = (a) => String(a).split('+').map((x) => ACCEL_NAMES[x] || x).join(' + ');

  // Sentinel dinlemeye başlayınca kart odaklanır, bitince eski haline döner
  function senListen(on) {
    clearSentinelReturnTimer();
    const idle = state.call.status === 'idle';
    if (on) {
      state.sentinel.phase = 'listening'; state.sentinel.transcript = ''; state.sentinel.command = ''; state.sentinel.result = '';
      $('sen-dot').className = 'dot';
      $('sen-wake-badge').classList.add('visible');
      setText('sen-live-label', 'Dinleme açık · konuşabilirsiniz');
      if (idle) {
        applyFocusMap({ sentinel: 'now', dynbar: 'linked', phoneix: 'recede', spotlight: 'recede', pyramid: 'recede', aida: 'recede', vrmon: 'recede', biz: 'recede', viola: 'recede' });
        if (state.focusTier !== 2) setFocusTier(1, 'sentinel');
        Rails.draw('R6');
        setText('island-sen-title', 'Sentinel dinliyor…'); setText('island-sen-sub', 'Canlı dinleme');
        $('island-stage').setAttribute('data-mode', 'sentinel');
      }
      if (state.focusTier === 2 && state.focusedApp === 'sentinel') renderTier2View('sentinel');
      syncSentinelLiveUI(); startSentinelWaveAnim();
    } else {
      stopSentinelWaveAnim();
      state.sentinel.phase = 'idle';
      $('sen-wake-badge').classList.remove('visible');
      setText('sen-live-label', 'Dinleme kapalı');
      if (idle) { Rails.retract('R6', 240); $('island-stage').setAttribute('data-mode', 'music'); }
      state.activeScenario = null;
      finishTier1AutoReturn('sentinel');
      if (state.focusTier === 2 && state.focusedApp === 'sentinel') renderTier2View('sentinel');
    }
  }

  // Phoneix'in gerçek durumu: uygulama çalışıyor mu, telefon eşleşmiş mi, son zamanlarda görüldü mü
  function phxStatus() {
    const a = getApp('phoneix'), p = state.phone.live;
    if (a.state === 'missing') return { ok: false, label: 'Kurulu değil', meta: 'Phoneix kurulu değil · Kur düğmesine tıklayın' };
    if (a.state === 'stopped') return { ok: false, label: 'Servis kapalı', meta: 'Phoneix çalışmıyor · Başlat düğmesine tıklayın' };
    if (!p) return { ok: false, label: 'Servis yanıt vermiyor', meta: 'Phoneix açık ama Hub a bağlantı bilgisi vermiyor, Phoneix i yeniden başlatın' };
    if (!p.paired) return { ok: false, label: 'Telefon eşleşmemiş', meta: 'Eşleştirmek için Phoneix uygulamasını açın' };
    if (p.seenAgo == null || p.seenAgo > 90000) return { ok: false, label: 'Telefon bağlı değil', meta: p.seenAgo == null ? 'Telefondan henüz mesaj gelmedi' : 'Son görülme ' + (Math.round(p.seenAgo / 60000) || 1) + ' dk önce' };
    return { ok: true, label: 'Telefon bağlı', meta: (p.battery != null ? 'Pil %' + p.battery + (p.charging ? ' · şarjda' : '') : 'Pil bilgisi yok') + ' · Gelen arama Dynamic Bar ile gösterilir' };
  }

  // Phoneix tam odak: gerçek cihaz bilgisi
  function phxStats() {
    const p = state.phone.live;
    if (!p) return '<div class="sub">' + escH(phxStatus().meta) + '</div>';
    const row = (k, v) => '<div class="tier2-stat"><div class="tier2-stat-k">' + k + '</div><div class="tier2-stat-v">' + escH(v) + '</div></div>';
    const ago = p.seenAgo == null ? '—' : p.seenAgo < 60000 ? 'az önce' : Math.round(p.seenAgo / 60000) + ' dk önce';
    const ports = (p.adbports || []).length ? ' · ADB portları: ' + p.adbports.join(', ') : '';
    return '<div class="tier2-stat-grid">' + row('Cihaz', p.phone || '—') + row('Eşleşme', p.paired ? (p.secure ? 'Eşleşmiş · güvenli' : 'Eşleşmiş') : 'Eşleşmemiş')
      + row('Pil', p.battery != null ? '%' + p.battery + (p.charging ? ' · şarjda' : '') : '—') + row('Son görülme', ago) + '</div>'
      + '<div class="sub" style="margin-top:auto">' + (p.ip ? 'Adres: ' + escH(p.ip) : '') + (p.adbwifi ? ' · Kablosuz hata ayıklama açık' : '') + escH(ports) + '</div>';
  }

  // Sentinel kısayol seçici: tuşlara basılınca gerçek kısayol değişir
  function captureHotkey(btn, msg, done) {
    btn.textContent = 'Tuşlara basın… (Esc iptal)';
    const names = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc' };
    const onKey = (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.key === 'Escape') { realDoc.removeEventListener('keydown', onKey, true); done(null); return; }
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
      const parts = [];
      if (e.ctrlKey) parts.push('CommandOrControl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      if (e.metaKey) parts.push('Super');
      const k = names[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
      if (parts.length < 1) { msg.textContent = 'En az bir değiştirici tuş (Ctrl, Alt, Shift, Win) ile birlikte basın'; return; }
      parts.push(k);
      realDoc.removeEventListener('keydown', onKey, true);
      done(parts.join('+'));
    };
    realDoc.addEventListener('keydown', onKey, true);
  }

  // Demo düğmeleri ve sahte örnek içerik kaldırılır
  const demoBar = root.querySelector('[data-demo]'); if (demoBar) demoBar.style.display = 'none';
  state.phone.notifications = [];
  state.phone.battery = null;
  CALL_INFO.name = 'Gelen arama'; CALL_INFO.number = 'Phoneix';
  state.game.pauses = Object.keys(HUB_IDS);
  state.game.process = 'oyun';
  state.nowPlaying.recent = [];

  function offButton(pid, a) {
    const card = $('card-' + pid);
    if (!card) return;
    const off = a.state !== 'running';
    card.classList.toggle('is-off', off);
    let b = card.querySelector('.live-start');
    if (!off) { if (b) b.remove(); return; }
    if (!b) {
      b = realDoc.createElement('button');
      b.type = 'button'; b.className = 'btn live-start';
      b.addEventListener('click', (ev) => { ev.stopPropagation(); post({ type: getApp(pid).state === 'missing' ? 'install' : 'launch', id: HUB_IDS[pid] }); });
      card.appendChild(b);
    }
    b.textContent = a.state === 'missing' ? 'Kur' : 'Başlat';
  }

  let liveGame = null;
  function applyLive(d) {
    // Durumlar: kurulu mu, çalışıyor mu (gerçek süreç)
    const gameOn = !!(d.game && d.game.active);
    for (const pid of Object.keys(HUB_IDS)) {
      const a = getApp(pid); if (!a) continue;
      const info = d.installed && d.installed[HUB_IDS[pid]];
      const run = d.live && d.live.running && d.live.running[HUB_IDS[pid]];
      a.ver = info ? String(info.version || '').replace(/^v?/, '') : '—';
      a.state = !info ? 'missing' : run ? 'running' : 'stopped';
    }
    // Oyun modu: Hub'ın gerçek oyun modu
    if (d.game && gameOn !== state.game.on) toggleGameMode();

    const L = d.live || {};
    // Phoneix
    const p = L.phoneix;
    if (p) { state.phone.battery = p.battery != null ? p.battery : state.phone.battery; state.phone.live = p; }
    else state.phone.live = null;
    const ringing = !!(p && p.ringing) && getApp('phoneix').state === 'running';
    if (ringing && state.call.status === 'idle') triggerIncomingCall();
    if (!ringing && state.call.status === 'ringing' && state.call.fromLive) { state.call.fromLive = false; endCall(true); }
    if (ringing) state.call.fromLive = true;
    setText('phone-clock', new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    // Phoneix bildirimleri (telefondan gelen gerçek liste)
    state.phone.notifications = ((p && p.notifs) || []).map((n) => ({
      app: escH(n.app), text: escH(n.title && n.title !== n.app ? n.title + (n.text ? ': ' + n.text : '') : n.text),
      time: n.t ? new Date(n.t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '',
    }));
    renderPhoneNotifications();

    // Sentinel: kısayol ve dinleme durumu Sentinel masaüstünden gelir
    const sd = L.sentinel || {};
    const sUp = !!sd.up;
    const deskKnown = !!sd.desk;
    const listenNow = deskKnown ? !!sd.listening : null;
    const sen = state.sentinel;
    sen.listen = listenNow;
    const hk = deskKnown ? (sd.shortcut ? fmtAccel(sd.shortcut) : 'Atanmamış') : '—';
    sen.hotkey = hk; getApp('sentinel').hotkey = hk;
    setText('sen-hotkey-chip', hk);
    if (deskKnown && !gameOn) {
      if (listenNow && !sen._was) senListen(true);
      else if (!listenNow && sen._was) senListen(false);
      sen._was = listenNow;
    } else if (gameOn && sen._was) { senListen(false); sen._was = false; }
    const sMiss = getApp('sentinel').state === 'missing';
    $('sen-dot').className = !gameOn && ((listenNow === true) || (listenNow === null && sUp)) ? 'dot' : 'dot off';
    setText('sen-status-text', gameOn ? 'Oyun modunda duraklatıldı' : sMiss ? 'Kurulu değil'
      : listenNow === true ? 'Dinliyor — konuşun…' : listenNow === false ? 'Dinleme kapalı' : sUp ? 'Çalışıyor' : 'Kapalı');
    sen.history = [];
    setText('sen-last-cmd', '—');

    // Dynamic Bar + Viola (çalan medya Dynamic Bar'dan gelir)
    const dy = L.dynbar;
    const media = dy && dy.media;
    const trackTxt = media ? (media.title + (media.artist ? ' · ' + media.artist : '')) : 'Çalan yok';
    setText('island-track', trackTxt);
    setText('dyn-sub', getApp('dynbar').state === 'running' ? (dy ? (dy.dnd ? 'Ada · Rahatsız etme açık' : dy.focus ? 'Ada · Odak modu' : 'Ada · Bağlı') : 'Ada') : 'Ada');
    setText('vio-title', media ? media.title : 'Çalan yok');
    setText('vio-artist', media ? (media.artist || '—') : 'Dynamic Bar medya algılamıyor');
    setText('vio-state-text', media ? (/pause/i.test(media.status || '') ? 'Duraklatıldı' : 'Şimdi çalıyor') : 'Çalan yok');
    $('vio-state-dot').className = media && !/pause/i.test(media.status || '') ? 'dot' : 'dot off';
    setText('dock-st-viola', media ? trackTxt : 'Çalan yok');
    for (const id of ['vio-prog-fill', 'vio-vol-row', 'vio-recent-list', 'btn-vio-prev', 'btn-vio-play', 'btn-vio-next']) { const e = $(id); const t = e && (e.closest('.vio-prog-wrap, .vio-controls, .vio-vol-row') || e.parentElement); if (t) t.style.display = 'none'; }
    const rl = $('vio-recent-list'); if (rl && rl.parentElement) rl.parentElement.style.display = 'none';

    // Spotlight kartı
    setText('spo-query', 'Alt + Space ile ara');
    const sl = $('spo-live-results'); if (sl) sl.style.display = 'none';

    // Pyramid: son not
    const n = L.pyramid;
    const pv = root.querySelector('.pyr-preview');
    if (pv) { pv.classList.remove('deco'); pv.textContent = n ? n.title + (n.body ? ' — ' + n.body : '') : 'Henüz not yok'; pv.style.cssText = 'font-size:12px;line-height:1.45;white-space:normal;overflow:hidden;padding:10px 12px;text-align:left;color:var(--text-2)'; }

    // Durum yazıları + kapalı kart düğmeleri
    for (const pid of Object.keys(HUB_IDS)) {
      const a = getApp(pid);
      setText('dock-st-' + pid, stLabel(a));
      if (['spotlight', 'pyramid'].includes(pid)) { const c = $('card-' + pid); const s = c && c.querySelector('.r2-status .sub'); if (s) s.textContent = stLabel(a); const dt = c && c.querySelector('.r2-status .dot'); if (dt) dt.className = a.state === 'running' ? 'dot' : 'dot off'; }
      if (!['aida', 'vrmon', 'biz'].includes(pid)) offButton(pid, a); else { const c3 = $('card-' + pid); if (c3) c3.classList.remove('is-off'); }
    }
    if (dy) setText('dock-st-dynbar', 'Çalışıyor · ' + getApp('dynbar').ver);
    setText('dock-st-phoneix', ringing ? 'Gelen arama' : phxStatus().label);
    renderRow3Card('aida'); renderRow3Card('biz');
    const vb = $('btn-vrmon'); if (vb) vb.textContent = getApp('vrmon').state === 'missing' ? 'İndir' : (L.vrmon && L.vrmon.up ? 'Aç' : 'Başlat');
    updatePhoneixMeta();
    updateRunningCount(true);
    syncDockStatuses();
    setText('dock-st-viola', trackTxt);
    setText('dock-st-sentinel', $('sen-status-text').textContent);
    if (state.focusTier === 2 && state.focusedApp && !root.querySelector('#t2-spo-q')) { /* tam odak görünümü kendi verisini yeniden çizer */ }
  }
  const gm = $('btn-gamemode');
  if (gm) gm.addEventListener('click', (ev) => { post({ type: 'game' }); ev.stopImmediatePropagation(); }, true);

  function update(d) { applyLive(d); }

  function fit() {
    // Sahne pencerenin kullanılabilir alanını doldurur; yalnızca 1280x800'ün altına inerse ölçeklenir
    const top = root.host.getBoundingClientRect().top;
    const W = root.host.parentElement.clientWidth || 1360;
    const H = Math.max(420, window.innerHeight - top - 44);
    const k = Math.min(1, W / 1280, H / 800);
    root.host.style.height = H + 'px';
    stage.style.width = Math.round(W / k) + 'px';
    stage.style.height = Math.round(H / k) + 'px';
    stage.style.transform = k === 1 ? 'none' : 'scale(' + k + ')';
  }
  window.addEventListener('resize', () => { fit(); Rails.recompute(); });
  const ro = new ResizeObserver(() => { fit(); Rails.recompute(); });
  ro.observe(root.host.parentElement);
  fit();

  init();
  return { update, destroy() { ro.disconnect(); window.removeEventListener('resize', fit); try { stopTicker(); } catch (e) {} } };