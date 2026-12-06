// Server-backed accounts. Session token is kept in this browser; the account and library live on the server,
// so the same username/password works on any device.
const Auth = (() => {
  const TOKEN = 'fox_token', NAME = 'fox_name';
  const token = () => localStorage.getItem(TOKEN);

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: { 'content-type': 'application/json', ...(token() ? { authorization: 'Bearer ' + token() } : {}) }
    });
    let body = {}; try { body = await res.json(); } catch {}
    if (res.status === 401 && path !== '/api/auth') { logout(); location.reload(); }
    if (!res.ok) throw body.error || 'Server error. Please try again.';
    return body;
  }

  async function submit(action, username, password) {
    const r = await api('/api/auth', { method: 'POST', body: JSON.stringify({ action, username, password }) });
    localStorage.setItem(TOKEN, r.token); localStorage.setItem(NAME, r.username);
  }
  const register = (u, p) => submit('register', u, p);
  const login = (u, p) => submit('login', u, p);
  const logout = () => { localStorage.removeItem(TOKEN); localStorage.removeItem(NAME); };
  const current = () => token() ? { name: localStorage.getItem(NAME) } : null;

  const loadLibrary = () => api('/api/library');
  let timer;
  const saveLibrary = d => { clearTimeout(timer); timer = setTimeout(() => api('/api/library', { method: 'PUT', body: JSON.stringify(d) }).catch(() => {}), 600); };
  const music = (params) => api('/api/music?' + new URLSearchParams(params));

  return { register, login, logout, current, loadLibrary, saveLibrary, music };
})();
