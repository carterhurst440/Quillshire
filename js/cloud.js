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
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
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
        const { error } = await c.rpc('submit_run', { p_arena: arena, p_score: Math.round(score), p_round: round ?? null, p_erased: erased ?? null });
        if (error) throw error; return true;
      } catch (e) { console.warn('[cloud] score not sent', e); return false; }
    },
    async leaderboard(arena, limit = 10) {
      const c = await ready();
      let q = c.from('arcade_leaderboard').select('arena, display_name, best, round, place, achieved_at').order('best', { ascending: false }).limit(limit);
      if (arena) q = q.eq('arena', arena);
      const { data, error } = await q; if (error) throw error; return data || [];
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
})();
