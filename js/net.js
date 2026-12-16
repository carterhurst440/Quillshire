/* Quillshire · online play: a guest name, who's in the lobby, and brawl rooms.
   Built on js/cloud.js (anonymous sign-in) and Supabase Realtime (presence + broadcast).
   Everything fails soft: offline, the game still plays on its own. */
(() => {
  const BAD = ['fuck','shit','cunt','bitch','dick','cock','pussy','fag','nigg','nigger','nigga','slut','whore','rape','porn','penis','vagina',
    'jizz','tits','boob','dildo','hitler','nazi','retard','twat','wank','bastard','asshole','molest','pedo','sex','horny','kys','killyourself'];
  const squash = s => s.replace(/(.)\1+/g, '$1');
  function nameOk(n) {
    if (!n || !/^[A-Za-z0-9 _-]{2,16}$/.test(n)) return false;
    if (/k\W*k\W*k/i.test(n)) return false;
    const map = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i', '|': 'i', '8': 'b' };
    let s = n.toLowerCase().split('').map(c => map[c] ?? c).join('').replace(/[ _-]/g, '');
    s = squash(s);
    return !BAD.some(w => s.includes(squash(w)));
  }
  const clean = n => (n || '').replace(/\s+/g, ' ').trim();
  const COLS = ['#d93a2b', '#2846c8', '#e0ac12', '#2b8f52', '#7a3cb8', '#ec7418', '#1f8a8a', '#b8336a'];
  const colOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return COLS[Math.abs(h) % COLS.length]; };

  let me = null, initP = null;
  async function init() {
    if (initP) return initP;
    initP = (async () => {
      const QS = window.QS;
      if (!QS || !QS.enabled) throw new Error('offline');
      const client = await QS.ready();
      let prof = null; try { prof = await QS.profile(); } catch (_) {}
      const local = localStorage.getItem('qs-name') || '';
      // a name kept on this device but missing on the server (a fresh guest session): put it back so the boards show it
      if (!(prof && prof.display_name) && local && nameOk(local)) { try { await QS.setName(local); prof = Object.assign({}, prof, { display_name: local }); } catch (_) {} }
      me = { client, id: QS.user.id, admin: !!(prof && prof.is_admin), name: (prof && prof.display_name) || local || '', col: colOf(QS.user.id) };
      return me;
    })();
    initP.catch(() => { initP = null; });
    return initP;
  }

  // ---- the name card: ask once, check it here and on the server ----
  function askName(force) {
    return new Promise(async (done) => {
      let m = null; try { m = await init(); } catch (_) {}
      const known = (m && m.name) || localStorage.getItem('qs-name');
      if (known && !force) { done(known); return; }
      const wrap = document.createElement('div');
      wrap.id = 'qsName';
      wrap.innerHTML = `<style>#qsName{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(243,238,226,.9);font-family:"IM Fell English",Georgia,serif}
        #qsName .b{background:#f3eee2;border:2.5px solid #141210;border-radius:5px 14px 6px 12px;box-shadow:4px 5px 0 #141210;padding:20px 22px;width:min(330px,88vw);text-align:center}
        #qsName h2{margin:0;font:400 30px "IM Fell English SC",Georgia,serif}#qsName p{margin:4px 0 14px;font-style:italic;opacity:.75}
        #qsName input{width:100%;font:22px "IM Fell English",Georgia,serif;padding:8px 10px;border:2px solid #141210;border-radius:4px;background:#fbf8f1;text-align:center}
        #qsName .err{min-height:20px;color:#b3261e;font-size:15px;margin:6px 0}#qsName button{font:20px "IM Fell English SC",Georgia,serif;background:#141210;color:#f3eee2;border:0;border-radius:3px 9px 4px 10px;padding:9px 26px;cursor:pointer}</style>
        <div class="b"><h2>Who goes there?</h2><p>pick a name other players will see</p><input maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" value="${known || ''}"><div class="err"></div><button>Enter</button></div>`;
      document.body.appendChild(wrap);
      const inp = wrap.querySelector('input'), err = wrap.querySelector('.err'), btn = wrap.querySelector('button');
      setTimeout(() => inp.focus(), 50);
      const go = async () => {
        const n = clean(inp.value);
        if (!/^[A-Za-z0-9 _-]{2,16}$/.test(n)) { err.textContent = '2–16 letters, numbers, spaces, _ or -'; return; }
        if (!nameOk(n)) { err.textContent = 'Pick a different name'; return; }
        btn.disabled = true; err.textContent = '';
        try { if (m) await window.QS.setName(n); } catch (e) { btn.disabled = false; err.textContent = /not allowed/.test(e.message || '') ? 'Pick a different name' : 'Could not save, try again'; return; }
        localStorage.setItem('qs-name', n); if (m) m.name = n; wrap.remove(); done(n);
      };
      btn.onclick = go; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); };
      inp.onkeyup = e => e.stopPropagation();
    });
  }

  // ---- the lobby: who's here, and where they're walking ----
  function lobby(onChange) {
    const others = new Map(); let ch = null, last = 0;
    init().then(m => {
      ch = m.client.channel('lobby', { config: { presence: { key: m.id }, broadcast: { self: false } } });
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState(), seen = new Set();
        for (const [id, metas] of Object.entries(st)) { if (id === m.id) continue; seen.add(id); const meta = metas[0] || {};
          const o = others.get(id) || { id, x: meta.x || 0, z: meta.z || 14, fx: 0, fz: -1, tx: meta.x || 0, tz: meta.z || 14 };
          o.name = meta.name || 'Wanderer'; o.col = meta.col || colOf(id); others.set(id, o); }
        for (const id of [...others.keys()]) if (!seen.has(id)) others.delete(id);
        onChange && onChange(others);
      });
      ch.on('broadcast', { event: 'p' }, ({ payload: p }) => { const o = others.get(p.id); if (!o) return; o.tx = p.x; o.tz = p.z; o.fx = p.fx; o.fz = p.fz; o.mv = p.mv; o.at = performance.now(); });
      ch.subscribe(async s => { if (s === 'SUBSCRIBED') await ch.track({ name: m.name || 'Wanderer', col: m.col, x: 0, z: 14 }); });
    }).catch(() => {});
    return {
      others,
      send(x, z, fx, fz, mv) { if (!ch || !me) return; const t = performance.now(); if (t - last < 110) return; last = t; ch.send({ type: 'broadcast', event: 'p', payload: { id: me.id, x: +x.toFixed(2), z: +z.toFixed(2), fx: +fx.toFixed(2), fz: +fz.toFixed(2), mv: mv ? 1 : 0 } }); },
      rename(n) { if (ch && me) ch.track({ name: n, col: me.col, x: 0, z: 14 }); },
      leave() { if (ch) ch.unsubscribe(); }
    };
  }

  // ---- a brawl room: presence for who's in it, broadcast for everything that happens ----
  function room(code, h, kind = 'brawl') {
    let ch = null; const r = { code, players: new Map(), host: null, ready: false };
    r.joined = init().then(m => new Promise((ok, fail) => {
      ch = m.client.channel(kind + ':' + code, { config: { presence: { key: m.id }, broadcast: { self: false } } });
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState(); r.players.clear();
        for (const [id, metas] of Object.entries(st)) { const meta = metas[0] || {}; r.players.set(id, { id, name: meta.name || 'Wanderer', col: meta.col || colOf(id), t: meta.t || 0, me: id === m.id }); }
        // the host is whoever has been in the room longest
        r.host = [...r.players.values()].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))[0]?.id || null;
        h.presence && h.presence(r);
      });
      for (const ev of new Set(['start', 's', 'shot', 'cast', 'dmg', 'ko', 'end', 'pick', ...Object.keys(h).filter(k => k !== 'presence')])) ch.on('broadcast', { event: ev }, ({ payload }) => h[ev] && h[ev](payload));
      ch.subscribe(async s => { if (s === 'SUBSCRIBED') { await ch.track({ name: m.name || 'Wanderer', col: m.col, t: Date.now() }); r.ready = true; ok(r); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') fail(new Error(s)); });
    }));
    r.send = (event, payload) => { if (ch && r.ready) ch.send({ type: 'broadcast', event, payload }); };
    r.leave = () => { if (ch) ch.unsubscribe(); };
    r.isHost = () => me && r.host === me.id;
    return r;
  }

  window.QSNet = { init, nameOk, askName, lobby, room, colOf, get me() { return me; } };
})();
