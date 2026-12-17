/* "New version available" toast. Remembers the fingerprint (ETag / Last-Modified) of this page and the
   scripts it loaded, re-checks when the app comes back to the foreground and every few minutes,
   and offers a reload when a deploy has changed any of them. Never reloads on its own. */
(function () {
  const urls = [location.pathname, ...[...document.scripts].map(s => s.src).filter(u => u && u.startsWith(location.origin) && !/update\.js/.test(u))];
  const seen = {}; let shown = false, busy = false, last = 0;
  const tag = async u => {
    try {
      const r = await fetch(u, { method: 'HEAD', cache: 'no-store' });
      if (!r.ok) return null;
      return r.headers.get('etag') || r.headers.get('last-modified') || r.headers.get('content-length');
    } catch (_) { return null; }
  };
  async function check() {
    if (shown || busy || document.hidden) return; busy = true; last = Date.now();
    try {
      for (const u of urls) {
        const t = await tag(u); if (!t) continue;
        if (!(u in seen)) seen[u] = t; else if (seen[u] !== t) { show(); break; }
      }
    } finally { busy = false; }
  }
  function show() {
    shown = true;
    const st = document.createElement('style');
    st.textContent = `#qsUpd{position:fixed;left:50%;bottom:calc(max(16px,env(safe-area-inset-bottom)) + 92px);transform:translate(-50%,10px);z-index:60;display:flex;align-items:center;gap:10px;padding:7px 6px 7px 14px;background:#f3eee2;color:#141210;border:1.6px solid #141210;border-radius:4px 12px 5px 10px;box-shadow:2px 3px 0 #141210;font:italic 15px "IM Fell English",Georgia,serif;white-space:nowrap;opacity:0;transition:opacity .4s,transform .4s;animation:qsUpdBob 2.6s ease-in-out 1s infinite}
#qsUpd.on{opacity:1;transform:translate(-50%,0)}@keyframes qsUpdBob{0%,100%{margin-bottom:0}50%{margin-bottom:3px}}
#qsUpd button{font:15px "IM Fell English SC",serif;border:0;border-radius:3px 8px 3px 7px;cursor:pointer}
#qsUpd .go{background:#141210;color:#f3eee2;padding:5px 12px}#qsUpd .x{background:none;color:#141210;opacity:.55;font:18px serif;padding:0 6px}`;
    document.head.appendChild(st);
    const el = document.createElement('div'); el.id = 'qsUpd';
    el.innerHTML = '<span>A new version is ready</span><button class="go">Refresh</button><button class="x" aria-label="Later">×</button>';
    const stop = e => e.stopPropagation();
    ['pointerdown', 'touchstart', 'mousedown'].forEach(t => el.addEventListener(t, stop, { passive: true }));
    el.querySelector('.go').onclick = () => location.reload();
    el.querySelector('.x').onclick = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); };
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  }
  const start = () => { check(); setInterval(check, 4 * 60 * 1000); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 30 * 1000) check(); });
  document.readyState === 'complete' ? start() : addEventListener('load', start);
})();
