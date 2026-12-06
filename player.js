const Player = (() => {
  const $ = id => document.getElementById(id), a = $('audio');
  let queue = [], idx = -1, shuffle = false, repeat = false, onChange = () => {};
  const fmt = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';

  function load(i) {
    idx = i; const t = queue[i]; if (!t) return;
    a.src = t.src; a.play().catch(() => {});
    $('t-title').textContent = t.title; $('t-artist').textContent = t.artist;
    $('art').style.background = t.img ? `center/cover url("${t.img}")` : '#222';
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, artwork: t.img ? [{ src: t.img }] : [{ src: 'icon.jpg' }] });
    onChange();
  }
  function play(list, i) { queue = list.slice(); load(i); }
  function next() {
    if (!queue.length) return;
    load(shuffle ? Math.floor(Math.random() * queue.length) : (idx + 1) % queue.length);
  }
  function prev() { if (a.currentTime > 3) a.currentTime = 0; else load((idx - 1 + queue.length) % queue.length); }
  const toggle = () => { if (!a.src) return; a.paused ? a.play() : a.pause(); };

  a.addEventListener('play', () => { $('play').textContent = '⏸'; onChange(); });
  a.addEventListener('pause', () => { $('play').textContent = '▶'; onChange(); });
  a.addEventListener('ended', () => repeat ? load(idx) : next());
  a.addEventListener('loadedmetadata', () => $('dur').textContent = fmt(a.duration));
  a.addEventListener('timeupdate', () => { $('cur').textContent = fmt(a.currentTime); if (a.duration) $('seek').value = a.currentTime / a.duration * 100; });
  $('seek').oninput = e => { if (a.duration) a.currentTime = e.target.value / 100 * a.duration; };
  $('vol').oninput = e => a.volume = e.target.value; a.volume = 0.8;
  $('play').onclick = toggle; $('next').onclick = next; $('prev').onclick = prev;
  $('shuf').onclick = e => { shuffle = !shuffle; e.currentTarget.classList.toggle('on', shuffle); };
  $('rep').onclick = e => { repeat = !repeat; e.currentTarget.classList.toggle('on', repeat); };
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('nexttrack', next);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
  }
  return { play, toggle, current: () => queue[idx], isPlaying: () => !a.paused, onChange: f => onChange = f };
})();
