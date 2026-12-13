/* Quillshire · public connection settings.
   The URL and publishable key are meant to be public: what a player can do is limited by the
   row-level security rules in supabase/migrations. Never put a secret or service key here. */
window.QS_CONFIG = {
  supabaseUrl: '',          // e.g. https://abcdefgh.supabase.co
  supabaseKey: '',          // the project's publishable key (sb_publishable_...)
  storyLabUrl: 'https://claude.ai/artifact/5d5gQaEDi5nxUnHC5ENDx1'
};
