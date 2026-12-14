// Общий набор для веб-игр: Playgama Bridge (реклама, сохранения, пауза), звук, вибрация.
// Без Bridge (артефакт, локальный файл) всё работает: реклама за награду выдаётся сразу.
const Kit = (() => {
  const BR = window.bridge && typeof window.bridge.initialize === "function" ? window.bridge : null;
  const K = { BR, paused: false, sound: true };
  K.msg = (m, d) => { if (BR) try { BR.platform.sendMessage(m, d).catch(() => { }); } catch (e) { } };
  K.canReward = () => !BR || !!BR.advertisement.isRewardedSupported;
  K.interstitial = () => { if (BR && BR.advertisement.isInterstitialSupported) try { BR.advertisement.showInterstitial(); } catch (e) { } };

  // реклама за награду: cb(true) только после полного просмотра
  let rwCb = null, rwGot = false;
  K.rewarded = cb => {
    if (!BR) { cb(true); return; }
    if (rwCb) return;
    rwCb = cb; rwGot = false;
    try { BR.advertisement.showRewarded(); } catch (e) { rwCb = null; cb(false); }
  };
  K._onRewarded = st => {
    if (!rwCb) return;
    if (st === "rewarded") rwGot = true;
    if (st === "closed" || st === "failed") { const cb = rwCb; rwCb = null; cb(rwGot); }
  };

  // сохранение: localStorage + облако платформы
  K.load = async (key, def) => {
    const s = JSON.parse(JSON.stringify(def));
    try { Object.assign(s, JSON.parse(localStorage.getItem(key)) || {}); } catch (e) { }
    if (BR) try {
      let v = await BR.storage.get(key);
      if (typeof v === "string") v = JSON.parse(v);
      if (v && typeof v === "object" && (v.ver || 0) >= (s.ver || 0)) Object.assign(s, v);
    } catch (e) { }
    return s;
  };
  K.store = (key, obj) => {
    obj.ver = (obj.ver || 0) + 1;
    const s = JSON.stringify(obj);
    try { localStorage.setItem(key, s); } catch (e) { }
    if (BR) try { BR.storage.set(key, s).catch(() => { }); } catch (e) { }
  };

  // звук
  let ac = null, noiseBuf = null, ext = false, plat = true;
  K.audio = () => {
    if (!K.sound || ext) return null;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { ac = null; }
    return ac;
  };
  const setExt = m => { ext = m; if (ac) try { m || !K.sound ? ac.suspend() : ac.resume(); } catch (e) { } };
  K.setSound = on => { K.sound = on; setExt(ext); if (on) K.audio(); };
  K.tone = (f, dur, vol, type, f2, when) => {
    const a = K.audio(); if (!a) return;
    const t0 = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  };
  K.noise = (dur, vol, f, q, when) => {
    const a = K.audio(); if (!a || !noiseBuf) return;
    const t0 = a.currentTime + (when || 0), s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; b.type = "bandpass"; b.frequency.setValueAtTime(f, t0); b.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(b).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + dur);
  };
  K.vib = p => { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } };
  document.addEventListener("visibilitychange", () => setExt(document.hidden || !plat));

  // идёт ли игровой процесс (для GameplayAPI платформы)
  let playing = false;
  K.setPlaying = want => { want = !!want && !K.paused; if (want !== playing) { playing = want; K.msg(want ? "gameplay_started" : "gameplay_stopped"); } };
  K.onPause = null;

  K.init = async () => {
    if (!BR) return;
    try { await BR.initialize(); } catch (e) { }
    try {
      const EV = BR.EVENT_NAME;
      BR.advertisement.on(EV.REWARDED_STATE_CHANGED, K._onRewarded);
      BR.platform.on(EV.AUDIO_STATE_CHANGED, on => { plat = !!on; setExt(!plat || document.hidden); });
      BR.platform.on(EV.PAUSE_STATE_CHANGED, p => { K.paused = !!p; if (K.onPause) K.onPause(K.paused); });
      plat = BR.platform.isAudioEnabled !== false; setExt(!plat || document.hidden);
    } catch (e) { }
  };
  K.ready = () => requestAnimationFrame(() => K.msg("game_ready"));
  document.addEventListener("contextmenu", e => e.preventDefault());
  return K;
})();
