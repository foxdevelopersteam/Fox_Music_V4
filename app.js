(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GENRES = [['', 'Top'], ['pop', 'Pop'], ['rock', 'Rock'], ['hiphop', 'Hip-Hop'], ['electronic', 'Electronic'], ['jazz', 'Jazz'], ['classical', 'Classical'], ['lounge', 'Lounge'], ['ambient', 'Ambient'], ['indie', 'Indie'], ['metal', 'Metal'], ['reggae', 'Reggae'], ['folk', 'Folk'], ['blues', 'Blues'], ['country', 'Country'], ['soundtrack', 'Soundtrack'], ['world', 'World']];
  let user, data = { liked: [], playlists: [] }, view = 'home', openPl = null, genre = '', query = '', list = [], searchTimer;
  const persist = () => Auth.saveLibrary(data);
  const isLiked = id => data.liked.some(t => t.id === id);
  const cover = (t, cls = '') => `<div class="cover ${cls}" style="${t.img ? `background:center/cover url('${esc(t.img)}')` : 'background:#333'}"></div>`;

  /* ---------- AUTH SCREEN ---------- */
  let mode = 'login';
  function setMode(m) {
    mode = m;
    $('tab-login').classList.toggle('on', m === 'login'); $('tab-reg').classList.toggle('on', m === 'reg');
    $('p2').hidden = m === 'login'; $('p2').required = m === 'reg';
    $('go').textContent = m === 'login' ? 'Log in' : 'Create account';
    $('p').autocomplete = m === 'login' ? 'current-password' : 'new-password'; $('err').textContent = '';
  }
  $('tab-login').onclick = () => setMode('login'); $('tab-reg').onclick = () => setMode('reg');
  $('auth-form').onsubmit = async e => {
    e.preventDefault(); $('err').textContent = ''; $('go').disabled = true;
    try {
      if (mode === 'reg') { if ($('p').value !== $('p2').value) throw 'Passwords do not match'; await Auth.register($('u').value, $('p').value); }
      else await Auth.login($('u').value, $('p').value);
      $('auth-form').reset(); await start();
    } catch (x) { $('err').textContent = typeof x === 'string' ? x : 'Something went wrong'; }
    $('go').disabled = false;
  };
  $('logout').onclick = () => { Auth.logout(); location.reload(); };

  async function start() {
    user = Auth.current();
    if (!user) { $('auth').hidden = false; $('app').hidden = true; return; }
    $('auth').hidden = true; $('app').hidden = false; $('who').textContent = '@' + user.name;
    try { data = await Auth.loadLibrary(); } catch {}
    go('home');
  }

  /* ---------- NAV ---------- */
  function go(v, pl = null) {
    view = v; openPl = pl;
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === v || (v === 'playlist' && a.dataset.v === 'library')));
    render();
  }
  $('nav').onclick = e => { const a = e.target.closest('a'); if (a) go(a.dataset.v); };

  /* ---------- RENDER ---------- */
  function rows(tracks) {
    list = tracks;
    if (!tracks.length) return '<p class="muted">Nothing here yet.</p>';
    return `<div class="list">${tracks.map((t, i) => {
      const now = Player.current()?.id === t.id;
      return `<div class="row ${now ? 'now' : ''}" data-i="${i}">
        <div class="num">${now && Player.isPlaying() ? '🔊' : i + 1}</div>${cover(t)}
        <div class="meta"><b>${esc(t.title)}</b><span class="muted small">${esc(t.artist)}</span></div>
        <button class="ico like ${isLiked(t.id) ? 'on' : ''}" data-act="like">${isLiked(t.id) ? '♥' : '♡'}</button>
        <button class="ico" data-act="add" title="Add to playlist">＋</button></div>`;
    }).join('')}</div>`;
  }
  const loading = '<p class="muted">Loading music…</p>';
  const failed = m => `<p class="err">${esc(m)}</p>`;

  async function fillTracks(el, params) {
    el.innerHTML = loading;
    try { const r = await Auth.music(params); el.innerHTML = rows(r.tracks); }
    catch (x) { el.innerHTML = failed(typeof x === 'string' ? x : 'Could not load music'); }
  }

  function render() {
    const m = $('main'); let h = '', after = () => {};
    if (view === 'home') {
      const hr = new Date().getHours();
      h = `<h2>${hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'}, ${esc(user.name)} 🦊</h2>
        <div class="chips">${GENRES.map(([k, n]) => `<button class="chip ${k === genre ? 'on' : ''}" data-g="${k}">${n}</button>`).join('')}</div>
        <div id="tracks"></div>`;
      after = () => fillTracks($('tracks'), genre ? { tag: genre } : {});
    } else if (view === 'search') {
      h = `<h2>Search</h2><input id="q" class="search" placeholder="Songs, artists, albums…" value="${esc(query)}"><div id="tracks"></div>`;
      after = () => { if (query) fillTracks($('tracks'), { q: query }); else $('tracks').innerHTML = '<p class="muted">Type to search millions of songs.</p>'; };
    } else if (view === 'library') {
      h = `<h2>Your Library</h2><div class="cards">
        <div class="card" data-pl="__liked"><div class="cover big liked">♥</div><b>Liked Songs</b><span class="muted small">${data.liked.length} songs</span></div>
        ${data.playlists.map(p => `<div class="card" data-pl="${esc(p.id)}"><div class="cover big pl">🎵</div><b>${esc(p.name)}</b><span class="muted small">${p.tracks.length} songs</span></div>`).join('')}</div>
        <button class="btn sm" id="newpl">＋ New playlist</button>`;
    } else if (view === 'playlist') {
      const liked = openPl === '__liked', p = data.playlists.find(x => x.id === openPl);
      if (!liked && !p) return go('library');
      const tr = liked ? data.liked : p.tracks;
      h = `<button class="link" id="back">← Library</button><h2>${liked ? 'Liked Songs' : esc(p.name)}</h2>
        <div class="actions">${tr.length ? '<button class="btn sm" id="playall">▶ Play</button>' : ''}${liked ? '' : '<button class="btn sm alt" id="delpl">Delete playlist</button>'}</div>${rows(tr)}`;
    } else if (view === 'donate') {
      h = `<h2>Donate Fox Developers Team 🧡</h2>
        <p class="muted">Fox Music is built by the Fox Den team. If you enjoy it, a small donation keeps the music playing.</p>
        <div class="donate"><img src="donate-qr.jpg" alt="UPI QR code to donate"><p>Scan to pay with any UPI app</p></div>`;
    }
    m.innerHTML = h; m.scrollTop = 0; after(); wire();
  }

  function wire() {
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    const q = $('q');
    if (q) { q.focus(); q.oninput = () => { query = q.value.trim(); clearTimeout(searchTimer); searchTimer = setTimeout(() => query ? fillTracks($('tracks'), { q: query }) : ($('tracks').innerHTML = ''), 400); }; }
    on('newpl', () => modalInput('New playlist', 'Playlist name', n => { data.playlists.push({ id: 'p' + Date.now(), name: n, tracks: [] }); persist(); render(); }));
    on('back', () => go('library'));
    on('playall', () => Player.play(list, 0));
    on('delpl', () => { data.playlists = data.playlists.filter(p => p.id !== openPl); persist(); go('library'); });
  }

  $('main').onclick = e => {
    const chip = e.target.closest('.chip'); if (chip) { genre = chip.dataset.g; return render(); }
    const card = e.target.closest('.card'); if (card?.dataset.pl) return go('playlist', card.dataset.pl);
    const r = e.target.closest('.row'); if (!r) return;
    const t = list[+r.dataset.i], act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'like') return toggleLike(t);
    if (act === 'add') return addToPlaylist(t);
    Player.play(list, +r.dataset.i);
  };

  function toggleLike(t) {
    data.liked = isLiked(t.id) ? data.liked.filter(x => x.id !== t.id) : [t, ...data.liked];
    persist(); refreshLike();
    if (view === 'playlist' && openPl === '__liked') render();
    else document.querySelectorAll('.row').forEach(r => { const l = isLiked(list[+r.dataset.i].id), b = r.querySelector('.like'); b.classList.toggle('on', l); b.textContent = l ? '♥' : '♡'; });
  }
  function refreshLike() { const t = Player.current(), b = $('t-like'), l = t && isLiked(t.id); b.textContent = l ? '♥' : '♡'; b.classList.toggle('on', !!l); }
  $('t-like').onclick = () => { const t = Player.current(); if (t) toggleLike(t); };
  Player.onChange(() => {
    refreshLike();
    document.querySelectorAll('.row').forEach(r => { const now = Player.current()?.id === list[+r.dataset.i]?.id; r.classList.toggle('now', now); r.querySelector('.num').textContent = now && Player.isPlaying() ? '🔊' : +r.dataset.i + 1; });
  });

  /* ---------- MODALS ---------- */
  const modal = html => { $('modal-box').innerHTML = html; $('modal').hidden = false; };
  const closeModal = () => $('modal').hidden = true;
  $('modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  function modalInput(title, ph, cb) {
    modal(`<h3>${title}</h3><input id="mi" placeholder="${ph}" maxlength="40"><button class="btn sm" id="mok">Create</button>`);
    const ok = () => { const v = $('mi').value.trim(); if (v) { closeModal(); cb(v); } };
    $('mok').onclick = ok; $('mi').onkeydown = e => e.key === 'Enter' && ok(); $('mi').focus();
  }
  function addToPlaylist(t) {
    if (!data.playlists.length) return modalInput('Create a playlist first', 'Playlist name', n => { data.playlists.push({ id: 'p' + Date.now(), name: n, tracks: [t] }); persist(); });
    modal(`<h3>Add to playlist</h3>${data.playlists.map(p => `<button class="pick" data-p="${esc(p.id)}">${esc(p.name)}</button>`).join('')}`);
    $('modal-box').onclick = e => {
      const b = e.target.closest('.pick'); if (!b) return;
      const p = data.playlists.find(x => x.id === b.dataset.p);
      if (!p.tracks.some(x => x.id === t.id)) p.tracks.push(t);
      persist(); closeModal();
    };
  }

  start();
})();
