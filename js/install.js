/* "Add to home screen" chip for the lobby. Hidden when already installed or once dismissed.
   Android/desktop Chrome: shows the browser's own install prompt. iPhone/iPad: shows the Share-sheet steps. */
(function () {
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); } catch (_) {}
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let dismissed = false; try { dismissed = localStorage.getItem('qs-install-off') === '1'; } catch (_) {}
  if (standalone || dismissed) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferred = null;
  const css = `#qsInst{position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:15;display:flex;align-items:center;gap:7px;height:32px;padding:0 4px 0 10px;background:#f3eee2;color:#141210;border:1.5px solid #141210;border-radius:4px 10px 5px 9px;box-shadow:2px 3px 0 #141210;font:15px "IM Fell English SC",serif;cursor:pointer}
#qsInst img{width:20px;height:20px;border-radius:5px}#qsInst .x{border:0;background:none;font:18px serif;color:#141210;opacity:.55;padding:0 6px;cursor:pointer}
#qsInstTip{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 24px);transform:translateX(-50%);z-index:40;width:min(330px,88vw);background:#f3eee2;color:#141210;border:2px solid #141210;border-radius:4px 12px 5px 10px;box-shadow:3px 4px 0 #141210;padding:14px 16px;font:15px "IM Fell English",serif;text-align:center}
#qsInstTip b{font:19px "IM Fell English SC",serif;display:block;margin-bottom:6px}#qsInstTip svg{vertical-align:-4px}#qsInstTip button{margin-top:10px;font:15px "IM Fell English SC",serif;background:#141210;color:#f3eee2;border:0;border-radius:3px 8px 3px 7px;padding:6px 16px;cursor:pointer}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const chip = document.createElement('div'); chip.id = 'qsInst'; chip.hidden = true;
  chip.innerHTML = '<img src="/icons/icon-192.png" alt=""><span>Add to home screen</span><button class="x" aria-label="Not now">×</button>';
  const show = () => { if (!document.body.contains(chip)) document.body.appendChild(chip); chip.hidden = false; chip.style.display = 'flex'; };
  const hide = () => { chip.hidden = true; chip.style.display = 'none'; };
  chip.querySelector('.x').onclick = e => { e.stopPropagation(); hide(); try { localStorage.setItem('qs-install-off', '1'); } catch (_) {} };
  const share = '<svg width="17" height="20" viewBox="0 0 17 20" fill="none" stroke="#141210" stroke-width="1.6"><path d="M8.5 1v12M4.5 5l4-4 4 4"/><path d="M5 8H2v11h13V8h-3"/></svg>';
  chip.onclick = async () => {
    if (deferred) { deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; if (r && r.outcome === 'accepted') hide(); return; }
    if (document.getElementById('qsInstTip')) return;
    const t = document.createElement('div'); t.id = 'qsInstTip';
    t.innerHTML = ios
      ? '<b>Keep Quillshire on your phone</b>Tap ' + share + ' <i>Share</i> in Safari, then <i>Add to Home Screen</i>.<br><button>Got it</button>'
      : '<b>Keep Quillshire handy</b>Open your browser menu and choose <i>Install app</i> or <i>Add to Home screen</i>.<br><button>Got it</button>';
    t.querySelector('button').onclick = () => t.remove(); document.body.appendChild(t);
  };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; show(); });
  window.addEventListener('appinstalled', hide);
  // iPhone never fires beforeinstallprompt, so offer the steps there (Safari only: other iOS browsers can't add to home screen as an app on old iOS)
  if (ios) { const go = () => setTimeout(show, 2500); document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go(); }
})();
