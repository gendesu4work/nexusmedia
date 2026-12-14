/* Check My Parlay accounts (Supabase project aqjvsajxowtsogyzmrlu, the client's own project).
   Used by the app (index.html) and the sign-in page (login/). Needs supabase-js loaded first.
   The publishable key is meant to be public: the database only lets a signed-in user read their own profile.
   Pro comes from profiles.pro, which only the owner can change (Table Editor, or a payment webhook later).
   The app reads two cached values so it can draw instantly: cmp-account ({name, email}) and cmp-pro ('1'). */
(function () {
  const URL = 'https://aqjvsajxowtsogyzmrlu.supabase.co';
  const KEY = 'sb_publishable_qO1CsRoXaKlE83cJs6f_og_McapWtEC';
  if (!window.supabase) return;

  // "Keep me signed in" on: the session lives in localStorage. Off: in sessionStorage, so it ends with the browser.
  const keep = () => { try { return localStorage.getItem('cmp-keep') !== '0'; } catch { return true; } };
  const storage = {
    getItem: k => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; } },
    setItem: (k, v) => { try { const [a, b] = keep() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]; a.setItem(k, v); b.removeItem(k); } catch {} },
    removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch {} }
  };
  const sb = window.supabase.createClient(URL, KEY, {
    auth: { storage, storageKey: 'cmp-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const cached = () => { try { return JSON.parse(localStorage.getItem('cmp-account')); } catch { return null; } };
  function clear() { try { localStorage.removeItem('cmp-account'); localStorage.removeItem('cmp-pro'); } catch {} }

  // Read the signed-in account and its Pro flag from Supabase and update the cache. Returns the account or null.
  async function refresh() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { clear(); return null; }
    const { data, error } = await sb.from('profiles').select('display_name,email,pro').eq('id', session.user.id).maybeSingle();
    if (error) return cached(); // offline or a hiccup: keep what we had
    const a = { name: data?.display_name || session.user.email.split('@')[0], email: data?.email || session.user.email };
    try {
      localStorage.setItem('cmp-account', JSON.stringify(a));
      data?.pro ? localStorage.setItem('cmp-pro', '1') : localStorage.removeItem('cmp-pro');
    } catch {}
    return a;
  }
  async function signOut() { try { await sb.auth.signOut(); } catch {} clear(); }
  function setKeep(on) { try { on ? localStorage.removeItem('cmp-keep') : localStorage.setItem('cmp-keep', '0'); } catch {} }

  // Start the SikatPay checkout for Pro. Resolves with the checkout page address.
  async function checkout() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error('Please sign in first.');
    const r = await fetch(URL + '/functions/v1/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + session.access_token }, body: '{}'
    });
    const j = await r.json().catch(() => ({}));
    if (!j.url) throw new Error(j.error || 'Could not start the payment. Please try again.');
    return j.url;
  }

  window.CMPAuth = { sb, refresh, signOut, setKeep, checkout };
})();
