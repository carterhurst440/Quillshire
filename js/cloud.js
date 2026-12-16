/* Quillshire cloud: sign-in, story save slots and arcade scores.
   Everything fails soft: with no config, or offline, the game keeps saving on the device. */
(() => {
  const cfg = window.QS_CONFIG || {};
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseKey);
  let client = null, user = null, readyP = null;
  const pending = {};

  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = '/js/vendor/supabase.js';
      s.onload = ok; s.onerror = () => fail(new Error('Could not load Supabase'));
      document.head.appendChild(s);
    });
  }

  function ready() {
    if (!enabled) return Promise.reject(new Error('Cloud not configured'));
    if (readyP) return readyP;
    readyP = (async () => {
      await loadLib();
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
      let { data: { session } } = await client.auth.getSession();
      if (!session) {
        const { data, error } = await client.auth.signInAnonymously();
        if (error) throw error;
        session = data.session;
      }
      user = session.user;
      return client;
    })();
    readyP.catch(() => { readyP = null; });
    return readyP;
  }

  const QS = {
    enabled,
    get user() { return user; },
    ready,
    /* ---- story slots ---- */
    async listSlots() {
      const c = await ready();
      const { data, error } = await c.from('save_slots').select('slot, summary, updated_at').order('slot');
      if (error) throw error; return data || [];
    },
    async loadSlot(slot) {
      const c = await ready();
      const { data, error } = await c.from('save_slots').select('data, updated_at, version').eq('slot', slot).maybeSingle();
      if (error) throw error; return data;
    },
    /* debounced: the game can call this on every save */
    saveSlot(slot, data, summary) {
      if (!enabled) return;
      clearTimeout(pending[slot]);
      pending[slot] = setTimeout(async () => {
        try {
          const c = await ready();
          const { error } = await c.from('save_slots').upsert({ user_id: user.id, slot, data, summary: summary || {}, version: 1, updated_at: new Date().toISOString() });
          if (error) throw error;
          window.dispatchEvent(new CustomEvent('qs:saved', { detail: { slot } }));
        } catch (e) { console.warn('[cloud] save failed', e); }
      }, 1500);
    },
    async eraseSlot(slot) {
      const c = await ready();
      const { error } = await c.from('save_slots').delete().eq('slot', slot);
      if (error) throw error;
    },
    /* ---- arcade ---- */
    async submitRun(arena, score, round, erased) {
      try {
        const c = await ready();
        const { data, error } = await c.rpc('submit_run', { p_arena: arena, p_score: Math.round(score), p_round: round ?? null, p_erased: erased ?? null });
        if (error) throw error; return data || true;
      } catch (e) { console.warn('[cloud] score not sent', e); return false; }
    },
    async leaderboard(arena, limit = 10) {
      const c = await ready();
      let q = c.from('arcade_leaderboard').select('arena, user_id, display_name, best, round, place, achieved_at').order('best', { ascending: false }).limit(limit);
      if (arena) q = q.eq('arena', arena);
      const { data, error } = await q; if (error) throw error; return data || [];
    },
    // one player's top run in an arena (0 if none)
    async myBest(arena, uid) {
      const c = await ready();
      const { data } = await c.from('arcade_run_board').select('score').eq('arena', arena).eq('user_id', uid || user.id).order('score', { ascending: false }).limit(1);
      return data && data[0] ? +data[0].score : 0;
    },
    // the board of runs: every game ranked, top first, and where a score sits among them
    async runBoard(arena, score, limit = 10) {
      const c = await ready();
      const [top, above, all] = await Promise.all([
        c.from('arcade_run_board').select('id, user_id, display_name, score, round, place').eq('arena', arena).order('score', { ascending: false }).order('created_at').limit(limit),
        c.from('arcade_run_board').select('id', { count: 'exact', head: true }).eq('arena', arena).gt('score', Math.round(score)),
        c.from('arcade_run_board').select('id', { count: 'exact', head: true }).eq('arena', arena)
      ]);
      if (top.error) throw top.error;
      return { top: top.data || [], place: (above.count || 0) + 1, total: all.count || 0 };
    },
    /* ---- profile ---- */
    async setName(name) {
      const c = await ready();
      const { error } = await c.from('profiles').update({ display_name: name }).eq('id', user.id);
      if (error) throw error;
    },
    async profile() {
      const c = await ready();
      const { data } = await c.from('profiles').select('display_name, is_admin').eq('id', user.id).maybeSingle();
      return data;
    }
  };
  window.QS = QS;

  /* ---- Claude, outside an artifact ----
     Inside a Claude artifact the game uses the built-in claude.use('sample'). On our own site
     that doesn't exist, so we provide the same shape and route it through the ink-read Edge
     Function, which holds the Anthropic key. sample(prompt, opts) -> {text};
     sample.json(prompt, opts) -> parsed object. opts: {images:[Blob], modelTier, onText}. */
  const toB64 = (blob) => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = fail; r.readAsDataURL(blob);
  });
  async function ask(prompt, opts = {}, json = false) {
    const c = await ready();
    const images = await Promise.all((opts.images || []).slice(0, 3).map(toB64));
    const { data, error } = await c.functions.invoke('ink-read', { body: { prompt, images, tier: opts.modelTier || 'default', json, max: opts.maxTokens } });
    if (error) {
      let msg = error.message;
      try { const b = await error.context.json(); if (b && b.error) msg = b.error; } catch (_) {}
      throw new Error(msg);
    }
    const text = (data && data.text) || '';
    if (opts.onText) try { opts.onText({ text }); } catch (_) {}
    return text;
  }
  const sample = async (prompt, opts) => ({ text: await ask(prompt, opts, false) });
  sample.json = async (prompt, opts) => {
    const t = (await ask(prompt, opts, true)).replace(/```(?:json)?/g, '');
    const a = Math.min(...['{', '['].map(ch => { const i = t.indexOf(ch); return i < 0 ? Infinity : i; }));
    const b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (!isFinite(a) || b < a) throw new Error('No JSON in reply');
    return JSON.parse(t.slice(a, b + 1));
  };
  QS.sample = sample;
  if (enabled && typeof window.claude === 'undefined') {
    window.claude = { use: async (name) => (name === 'sample' ? sample : null) };
    ready().catch(() => {}); // sign in early so the first drawing isn't slowed down
  }
})();
