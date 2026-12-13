/* Quillshire audio: plays the sounds assigned in the Sound Studio.
   Slots (theme:*, sfx:*, ui:*) and their sounds come from Supabase (public read).
   Edits are non-destructive: trim, volume, fades and loop are applied here at playback.
   Nothing plays until the player first touches the screen (browsers require a gesture). */
(function () {
  const cfg = window.QS_CONFIG || {};
  const PREFK = 'qs-audio';
  let prefs = { music: 0.7, sfx: 0.85, muteMusic: false, muteSfx: false };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFK) || '{}')); } catch (_) {}

  let AC = null, musicBus = null, sfxBus = null;
  const slots = {};          // key -> sound row (or null)
  const bufs = {};           // sound id -> Promise<AudioBuffer>
  const lastPlay = {};       // key -> time, to stop machine-gun repeats
  let ready = null, wantTheme = null, cur = null;

  const fileUrl = s => cfg.supabaseUrl + '/storage/v1/object/public/sounds/' + s.path.split('/').map(encodeURIComponent).join('/');

  function load() {
    if (ready) return ready;
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return (ready = Promise.resolve(false));
    ready = fetch(cfg.supabaseUrl + '/rest/v1/sound_slots?select=key,sound:sounds(*)', { headers: { apikey: cfg.supabaseKey } })
      .then(r => (r.ok ? r.json() : []))
      .then(rows => { for (const r of rows) slots[r.key] = r.sound || null; return true; })
      .catch(() => false);
    return ready;
  }

  function unlock() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    AC = new C();
    musicBus = AC.createGain(); sfxBus = AC.createGain();
    musicBus.connect(AC.destination); sfxBus.connect(AC.destination);
    applyPrefs();
    if (wantTheme) { const k = wantTheme; wantTheme = null; theme(k); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend(); else AC.resume(); });

  function applyPrefs() {
    if (!AC) return;
    musicBus.gain.setTargetAtTime(prefs.muteMusic ? 0 : prefs.music, AC.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(prefs.muteSfx ? 0 : prefs.sfx, AC.currentTime, 0.05);
  }
  function savePrefs() { try { localStorage.setItem(PREFK, JSON.stringify(prefs)); } catch (_) {} applyPrefs(); }

  function buffer(s) {
    if (!bufs[s.id]) bufs[s.id] = fetch(fileUrl(s)).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).catch(e => { delete bufs[s.id]; throw e; });
    return bufs[s.id];
  }
  const span = (s, b) => { const a = Math.max(0, Math.min(s.trim_start || 0, b.duration)); const e = Math.min(b.duration, s.trim_end || b.duration); return [a, Math.max(0.01, e - a)]; };

  /* a one-shot (or a loop when the sound says so) through the sound-effects bus */
  async function sfx(key, opt) {
    opt = opt || {};
    if (!AC || prefs.muteSfx) return;
    await load();
    const s = slots[key]; if (!s) return;
    const now = performance.now(); if (now - (lastPlay[key] || 0) < (opt.gap || 45)) return; lastPlay[key] = now;
    try {
      const b = await buffer(s), [a, d] = span(s, b), t = AC.currentTime;
      const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = b;
      const v = (s.volume ?? 1) * (opt.vol ?? 1), fi = Math.min(s.fade_in || 0, d / 2), fo = Math.min(s.fade_out || 0, d / 2);
      g.gain.setValueAtTime(fi ? 0 : v, t); if (fi) g.gain.linearRampToValueAtTime(v, t + fi);
      if (fo) { g.gain.setValueAtTime(v, t + d - fo); g.gain.linearRampToValueAtTime(0, t + d); }
      src.connect(g); g.connect(sfxBus); src.start(t, a, d);
    } catch (_) {}
  }

  /* land themes: loop the trimmed region, crossfade when the land changes */
  async function theme(key) {
    if (cur && cur.key === key) return;
    if (!AC) { wantTheme = key; return; }
    await load();
    const s = key ? slots[key] : null, t = AC.currentTime, old = cur;
    cur = { key };
    if (old && old.g) { old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + 1.4); const os = old.src; setTimeout(() => { try { os.stop(); } catch (_) {} }, 1600); }
    if (!s) return;
    try {
      const b = await buffer(s); if (cur.key !== key) return;
      const [a, d] = span(s, b), now = AC.currentTime;
      const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = b; src.loop = true; src.loopStart = a; src.loopEnd = a + d;
      const v = s.volume ?? 1; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + Math.max(1.2, s.fade_in || 0));
      src.connect(g); g.connect(musicBus); src.start(now, a);
      cur.src = src; cur.g = g;
    } catch (_) {}
  }

  window.QSA = {
    load, sfx, theme, unlock,
    has: k => !!slots[k],
    get prefs() { return { ...prefs }; },
    set(p) { Object.assign(prefs, p); savePrefs(); },
    toggleMusic() { prefs.muteMusic = !prefs.muteMusic; savePrefs(); return !prefs.muteMusic; },
    toggleSfx() { prefs.muteSfx = !prefs.muteSfx; savePrefs(); return !prefs.muteSfx; },
  };
  load();
})();
