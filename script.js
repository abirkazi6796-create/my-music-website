/* ===== SONORA – script.js ===== */

/* ---------- 1. SAMPLE MUSIC DATA ----------
   Audio comes from SoundHelix (free demo tracks). To use your own MP3s:
   put them in a "music" folder next to index.html and change e.g.
   audio: "music/my-song.mp3" and cover: "images/my-cover.jpg"             */
const cover = n => `https://picsum.photos/seed/sonora${n}/500/500`;
const sample = n => `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${n}.mp3`;

const SONGS = [
  { id: 1,  title: "Neon Skyline",      artist: "Luna Vale",    album: "Midnight Drive", genre: "Pop",          year: 2024, cover: cover(1),  audio: sample(1),  duration: "6:12" },
  { id: 2,  title: "Glass Hearts",      artist: "Nova Reyes",   album: "Pastel Static",  genre: "Pop",          year: 2023, cover: cover(2),  audio: sample(2),  duration: "5:44" },
  { id: 3,  title: "Thunder Road Home", artist: "Iron Maple",   album: "Static Roots",   genre: "Rock",         year: 2022, cover: cover(3),  audio: sample(3),  duration: "5:12" },
  { id: 4,  title: "Burn the Map",      artist: "Iron Maple",   album: "Static Roots",   genre: "Rock",         year: 2022, cover: cover(3),  audio: sample(4),  duration: "5:04" },
  { id: 5,  title: "Concrete Crown",    artist: "MC Verse",     album: "Block Poetry",   genre: "Hip-Hop",      year: 2024, cover: cover(5),  audio: sample(5),  duration: "5:54" },
  { id: 6,  title: "Late Night Flow",   artist: "Dre Kingston", album: "Gold Hours",     genre: "Hip-Hop",      year: 2021, cover: cover(6),  audio: sample(6),  duration: "5:38" },
  { id: 7,  title: "Pulse Drive",       artist: "Kairo",        album: "Circuit Dreams", genre: "Electronic",   year: 2025, cover: cover(7),  audio: sample(7),  duration: "6:36" },
  { id: 8,  title: "Afterglow",         artist: "Kairo",        album: "Circuit Dreams", genre: "Electronic",   year: 2025, cover: cover(7),  audio: sample(8),  duration: "4:56" },
  { id: 9,  title: "Moonlit Sonata",    artist: "Elena Brandt", album: "Quiet Strings",  genre: "Classical",    year: 2020, cover: cover(9),  audio: sample(9),  duration: "5:03" },
  { id: 10, title: "Autumn Waltz",      artist: "Elena Brandt", album: "Quiet Strings",  genre: "Classical",    year: 2020, cover: cover(9),  audio: sample(10), duration: "6:20" },
  { id: 11, title: "Megher Gaan",       artist: "Rupa Sen",     album: "Nodir Sur",      genre: "Bangla Music", year: 2023, cover: cover(11), audio: sample(11), duration: "5:18" },
  { id: 12, title: "Shonar Bikel",      artist: "Arif Rahman",  album: "Brishti Bikel",  genre: "Bangla Music", year: 2024, cover: cover(12), audio: sample(12), duration: "5:27" }
];
const GENRES = ["All", "Pop", "Rock", "Hip-Hop", "Electronic", "Classical", "Bangla Music"];

const HERO = SONGS[0];   // the featured song on the home page stays fixed

// Artists and albums are built automatically from SONGS. Run again after songs change.
let ARTISTS = [], ALBUMS = [];
function buildIndexes() {
  ARTISTS = [...new Set(SONGS.map(s => s.artist))].map(name => {
    const first = SONGS.find(s => s.artist === name);
    return { name, genre: first.genre,
      img: first.custom ? first.cover : `https://picsum.photos/seed/artist${name.replace(/\W/g, "")}/300/300` };
  });
  ALBUMS = [...new Map(SONGS.map(s => [s.album, s])).values()]
    .map(s => ({ name: s.album, artist: s.artist, year: s.year, cover: s.cover }));
}
buildIndexes();

/* ---------- 2. HELPERS & STATE ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const byId = id => SONGS.find(s => s.id === id);

// Escape text before putting it in HTML (protects against broken markup)
const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Turn seconds into m:ss
const fmt = sec => !isFinite(sec) ? "0:00" : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

// Small wrapper around localStorage so errors never crash the site
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ } }
};

let favs = store.get("sonora_favs", []);           // liked song ids
let playlists = store.get("sonora_playlists", []); // [{id, name, songs:[ids]}]
let recent = store.get("sonora_recent", []);       // recently played ids
let follows = store.get("sonora_follows", []);     // followed artist names

let current = null, queue = [], qIndex = -1;
let shuffle = false, repeat = 0;                   // repeat: 0 off, 1 all, 2 one
let category = "All", openPlaylist = null, lastView = "home", dragging = false;
const audio = new Audio();
audio.volume = 0.7;

/* ---------- 3. TOASTS & MODAL ---------- */
function toast(msg, type = "") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = msg;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), 3000);
}

function openModal(title, html) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("#modal").showModal();
  const input = $("#modalBody input");
  if (input) input.focus();
}
$("#modalClose").onclick = () => $("#modal").close();
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").close(); }); // click on backdrop

/* ---------- 4. HTML BUILDERS ---------- */
const heart = id => favs.includes(id) ? "solid" : "regular";

function empty(icon, title, msg) {
  return `<div class="empty"><i class="fa-solid ${icon}"></i><h3>${title}</h3><p>${msg}</p></div>`;
}

// Big card used in grids
function songCard(s, list) {
  return `<article class="card" data-id="${s.id}" data-list="${list}" tabindex="0" aria-label="Play ${esc(s.title)} by ${esc(s.artist)}">
    <div class="cover"><img src="${s.cover}" alt="${esc(s.album)} cover" loading="lazy">
      <button class="play-fab" data-act="play" aria-label="Play ${esc(s.title)}"><i class="fa-solid fa-play"></i></button></div>
    <h3>${esc(s.title)}</h3><p>${esc(s.artist)}</p>
    <div class="card-actions">
      <button data-act="like" aria-label="Like ${esc(s.title)}" class="${favs.includes(s.id) ? "on" : ""}"><i class="fa-${heart(s.id)} fa-heart"></i></button>
      <button data-act="add" aria-label="Add ${esc(s.title)} to playlist"><i class="fa-solid fa-plus"></i></button>
      <button data-act="download" aria-label="Download ${esc(s.title)}"><i class="fa-solid fa-download"></i></button>
    </div></article>`;
}

// Compact row used in lists (recent, favorites, playlists, search)
function songRow(s, list, removable) {
  return `<div class="row" data-id="${s.id}" data-list="${list}" tabindex="0" aria-label="Play ${esc(s.title)} by ${esc(s.artist)}">
    <img src="${s.cover}" alt="" loading="lazy">
    <div class="meta"><strong>${esc(s.title)}</strong><span>${esc(s.artist)} • ${esc(s.album)}</span></div>
    <span class="dur">${s.duration}</span>
    <button data-act="like" aria-label="Like ${esc(s.title)}" class="${favs.includes(s.id) ? "on" : ""}"><i class="fa-${heart(s.id)} fa-heart"></i></button>
    <button data-act="add" aria-label="Add ${esc(s.title)} to playlist"><i class="fa-solid fa-plus"></i></button>
    <button data-act="download" aria-label="Download ${esc(s.title)}"><i class="fa-solid fa-download"></i></button>
    ${removable ? `<button data-act="remove" aria-label="Remove ${esc(s.title)} from playlist"><i class="fa-solid fa-trash"></i></button>` : ""}
  </div>`;
}

const artistCard = a => `<article class="card artist" data-playall="artist:${esc(a.name)}" tabindex="0" aria-label="Play songs by ${esc(a.name)}">
  <div class="cover"><img src="${a.img}" alt="${esc(a.name)}" loading="lazy"></div>
  <h3>${esc(a.name)}</h3><p>${esc(a.genre)}</p>
  <button class="btn ghost ${follows.includes(a.name) ? "on" : ""}" data-act="follow" data-artist="${esc(a.name)}" aria-pressed="${follows.includes(a.name)}">${follows.includes(a.name) ? "Following" : "Follow"}</button></article>`;

const albumCard = a => `<article class="card" data-playall="album:${esc(a.name)}" tabindex="0" aria-label="Play album ${esc(a.name)}">
  <div class="cover"><img src="${a.cover}" alt="${esc(a.name)} cover" loading="lazy"><button class="play-fab" aria-label="Play album"><i class="fa-solid fa-play"></i></button></div>
  <h3>${esc(a.name)}</h3><p>${esc(a.artist)} • ${a.year}</p></article>`;

/* ---------- 5. SONG LISTS ----------
   Every clickable song has a data-list name. This turns that name into the
   real list of songs, which also becomes the player's queue.               */
function getList(name) {
  if (name === "trending") return SONGS.slice(0, 8);
  if (name === "favs") return favs.map(byId).filter(Boolean);
  if (name === "recent") return recent.map(byId).filter(Boolean);
  if (name === "cat") return category === "All" ? SONGS : SONGS.filter(s => s.genre === category);
  if (name === "search") return searchResults().songs;
  if (name.startsWith("pl:")) { const p = playlists.find(p => p.id === name.slice(3)); return p ? p.songs.map(byId).filter(Boolean) : []; }
  if (name.startsWith("artist:")) return SONGS.filter(s => s.artist === name.slice(7));
  if (name.startsWith("album:")) return SONGS.filter(s => s.album === name.slice(6));
  return SONGS;
}

/* ---------- 6. RENDERING ---------- */
function renderAll() {
  $("#trendingGrid").innerHTML = getList("trending").map(s => songCard(s, "trending")).join("");
  $("#artistsGrid").innerHTML = ARTISTS.slice(0, 6).map(artistCard).join("");
  $("#albumsGrid").innerHTML = ALBUMS.slice(0, 6).map(albumCard).join("");
  $("#albumsAll").innerHTML = ALBUMS.map(albumCard).join("");
  $("#artistsAll").innerHTML = ARTISTS.map(artistCard).join("");
  renderRecent(); renderDiscover(); renderPlaylists(); renderFavs(); renderSearch(); renderAds(); renderAdminLists(); markPlaying(); updatePlayerUI();
}
function renderRecent() {
  const list = getList("recent");
  $("#recentList").innerHTML = list.length ? list.map(s => songRow(s, "recent")).join("")
    : empty("fa-clock-rotate-left", "Nothing played yet", "Songs you play will show up here.");
}
function renderDiscover() {
  $("#chips").innerHTML = GENRES.map(g => `<button class="chip ${g === category ? "active" : ""}" data-chip="${g}" aria-pressed="${g === category}">${g}</button>`).join("");
  $("#discoverGrid").innerHTML = getList("cat").map(s => songCard(s, "cat")).join("");
}
function renderFavs() {
  const list = getList("favs");
  $("#favList").innerHTML = list.length ? list.map(s => songRow(s, "favs")).join("")
    : empty("fa-heart", "No favorites yet", "Tap the heart on any song to save it here.");
}
function renderPlaylists() {
  if (openPlaylist && !playlists.find(p => p.id === openPlaylist)) openPlaylist = null;
  $("#playlistListWrap").hidden = !!openPlaylist;
  $("#playlistDetail").hidden = !openPlaylist;

  $("#playlistGrid").innerHTML = playlists.length ? playlists.map(p => {
    const first = byId(p.songs[0]);
    return `<article class="card" data-pl="${p.id}" tabindex="0" aria-label="Open playlist ${esc(p.name)}">
      <div class="cover">${first ? `<img src="${first.cover}" alt="">` : `<div class="pl-art" style="width:100%;height:auto;aspect-ratio:1"><i class="fa-solid fa-music"></i></div>`}</div>
      <h3>${esc(p.name)}</h3><p>${p.songs.length} song${p.songs.length === 1 ? "" : "s"}</p></article>`;
  }).join("") : empty("fa-compact-disc", "No playlists yet", "Create a playlist to collect your favorite songs.");

  if (openPlaylist) {
    const p = playlists.find(p => p.id === openPlaylist), list = getList("pl:" + p.id), first = list[0];
    $("#playlistDetail").innerHTML = `
      <button class="btn ghost" data-act="pl-back"><i class="fa-solid fa-arrow-left"></i> All playlists</button>
      <div class="pl-head">
        <div class="pl-art">${first ? `<img src="${first.cover}" alt="">` : `<i class="fa-solid fa-music"></i>`}</div>
        <div><h2>${esc(p.name)}</h2><p class="muted">${list.length} song${list.length === 1 ? "" : "s"}</p>
          <div class="row-btns">
            <button class="btn primary" data-act="pl-playall"><i class="fa-solid fa-play"></i> Play all</button>
            <button class="btn ghost danger" data-act="pl-delete"><i class="fa-solid fa-trash"></i> Delete playlist</button>
          </div></div></div>
      <div class="rows">${list.length ? list.map(s => songRow(s, "pl:" + p.id, true)).join("")
        : empty("fa-music", "This playlist is empty", "Use the + button on any song to add it here.")}</div>`;
  }
}

// Search: matches song title/artist/album/genre, plus artists and albums
function searchResults() {
  const q = $("#searchInput").value.trim().toLowerCase();
  if (!q) return { q, songs: [], artists: [], albums: [] };
  return {
    q,
    songs: SONGS.filter(s => [s.title, s.artist, s.album, s.genre].some(v => v.toLowerCase().includes(q))),
    artists: ARTISTS.filter(a => a.name.toLowerCase().includes(q)),
    albums: ALBUMS.filter(a => a.name.toLowerCase().includes(q))
  };
}
function renderSearch() {
  const r = searchResults();
  if (!r.q) { $("#searchResults").innerHTML = ""; return; }
  if (!r.songs.length && !r.artists.length && !r.albums.length) {
    $("#searchResults").innerHTML = empty("fa-magnifying-glass", `No results for “${esc(r.q)}”`, "Check the spelling or try a different song, artist or album.");
    return;
  }
  let html = "";
  if (r.songs.length) html += `<h3 class="sub">Songs</h3><div class="rows">${r.songs.map(s => songRow(s, "search")).join("")}</div>`;
  if (r.artists.length) html += `<h3 class="sub">Artists</h3><div class="grid artists">${r.artists.map(artistCard).join("")}</div>`;
  if (r.albums.length) html += `<h3 class="sub">Albums</h3><div class="grid">${r.albums.map(albumCard).join("")}</div>`;
  $("#searchResults").innerHTML = html;
}

// Highlight whichever song is playing
function markPlaying() {
  $$("[data-id]").forEach(el => el.classList.toggle("playing", !!current && +el.dataset.id === current.id));
}

/* ---------- 7. PLAYER ---------- */
// Start playing a song from a named list (that list becomes the queue)
function playFromList(id, listName) {
  queue = getList(listName).map(s => s.id);
  if (!queue.includes(id)) queue = [id];
  qIndex = queue.indexOf(id);
  playSong(byId(id));
}
function playSong(song) {
  current = song;
  audio.src = song.audio;
  audio.play().catch(() => {});            // errors are reported by the "error" listener below
  recent = [song.id, ...recent.filter(x => x !== song.id)].slice(0, 10);
  store.set("sonora_recent", recent);
  renderRecent(); updatePlayerUI(); markPlaying();
}
function togglePlay() {
  if (!current) { playFromList(SONGS[0].id, "all"); return; }
  audio.paused ? audio.play() : audio.pause();
}
// dir: 1 = next, -1 = previous. auto = true when a song ended by itself
function step(dir, auto = false) {
  if (!queue.length) return;
  let i;
  if (shuffle && queue.length > 1) {
    do { i = Math.floor(Math.random() * queue.length); } while (i === qIndex);
  } else {
    i = qIndex + dir;
    if (i >= queue.length) {
      if (repeat === 1 || !auto) i = 0;
      else { audio.pause(); audio.currentTime = 0; return; }   // end of queue, repeat off
    }
    if (i < 0) i = queue.length - 1;
  }
  qIndex = i;
  playSong(byId(queue[i]));
}
function updatePlayerUI() {
  const s = current;
  $("#pCover").src = s ? s.cover : $("#pCover").src;
  $("#pTitle").textContent = s ? s.title : "Nothing playing";
  $("#pArtist").textContent = s ? s.artist : "Pick a song to start";
  const liked = !!s && favs.includes(s.id);
  $("#pLike").classList.toggle("on", liked);
  $("#pLike i").className = `fa-${liked ? "solid" : "regular"} fa-heart`;
}
function setPlayingState(on) {
  $("#playBtn i").className = `fa-solid fa-${on ? "pause" : "play"}`;
  $("#playBtn").setAttribute("aria-label", on ? "Pause" : "Play");
  $("#heroViz").classList.toggle("active", on);
}

audio.addEventListener("play", () => setPlayingState(true));
audio.addEventListener("pause", () => setPlayingState(false));
audio.addEventListener("loadedmetadata", () => { $("#durTime").textContent = fmt(audio.duration); });
audio.addEventListener("timeupdate", () => {
  $("#curTime").textContent = fmt(audio.currentTime);
  if (audio.duration && !dragging) {
    const v = audio.currentTime / audio.duration * 1000;
    $("#seek").value = v; $("#seek").style.setProperty("--pct", v / 10 + "%");
  }
});
audio.addEventListener("ended", () => { if (repeat === 2) { audio.currentTime = 0; audio.play(); } else step(1, true); });
audio.addEventListener("error", () => { if (current) toast("This audio could not be loaded. Check your internet or replace the URL with your own MP3.", "error"); });

// Seek bar
$("#seek").addEventListener("pointerdown", () => dragging = true);
window.addEventListener("pointerup", () => dragging = false);
$("#seek").addEventListener("input", e => {
  const v = +e.target.value;
  e.target.style.setProperty("--pct", v / 10 + "%");
  if (audio.duration) { audio.currentTime = v / 1000 * audio.duration; $("#curTime").textContent = fmt(audio.currentTime); }
});

// Volume + mute
function updateVolumeUI() {
  const v = audio.muted ? 0 : audio.volume;
  $("#vol").value = v * 100; $("#vol").style.setProperty("--pct", v * 100 + "%");
  $("#muteBtn i").className = `fa-solid fa-volume-${v === 0 ? "xmark" : v < 0.5 ? "low" : "high"}`;
  $("#muteBtn").setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
}
$("#vol").addEventListener("input", e => { audio.volume = e.target.value / 100; audio.muted = false; updateVolumeUI(); });
$("#muteBtn").onclick = () => { audio.muted = !audio.muted; updateVolumeUI(); };

// Control buttons
$("#playBtn").onclick = togglePlay;
$("#nextBtn").onclick = () => current ? step(1) : togglePlay();
$("#prevBtn").onclick = () => { if (audio.currentTime > 3) audio.currentTime = 0; else step(-1); };
$("#shuffleBtn").onclick = e => {
  shuffle = !shuffle;
  e.currentTarget.classList.toggle("on", shuffle);
  e.currentTarget.setAttribute("aria-pressed", shuffle);
  e.currentTarget.setAttribute("aria-label", "Shuffle " + (shuffle ? "on" : "off"));
  toast("Shuffle " + (shuffle ? "on" : "off"));
};
$("#repeatBtn").onclick = e => {
  repeat = (repeat + 1) % 3;
  const label = ["off", "all songs", "current song"][repeat];
  e.currentTarget.classList.toggle("on", repeat > 0);
  e.currentTarget.setAttribute("aria-pressed", repeat > 0);
  e.currentTarget.setAttribute("aria-label", "Repeat " + label);
  $("#repeatOne").hidden = repeat !== 2;
  toast("Repeat: " + label);
};
$("#pLike").onclick = () => current ? toggleLike(current.id) : toast("Play a song first");
$("#pDownload").onclick = () => current ? downloadSong(current) : toast("Play a song first");

/* ---------- 8. LIKES, FOLLOWS, PLAYLISTS ---------- */
function toggleLike(id) {
  const had = favs.includes(id);
  favs = had ? favs.filter(x => x !== id) : [id, ...favs];
  store.set("sonora_favs", favs);
  toast(had ? "Removed from favorites" : "Added to favorites");
  renderAll();
}
function toggleFollow(name) {
  const had = follows.includes(name);
  follows = had ? follows.filter(n => n !== name) : [...follows, name];
  store.set("sonora_follows", follows);
  toast(had ? `Unfollowed ${name}` : `Following ${name}`);
  renderAll();
}
function savePlaylists() { store.set("sonora_playlists", playlists); }

function createPlaylist(name) {
  const p = { id: "p" + Date.now().toString(36), name: name.trim(), songs: [] };
  playlists.push(p); savePlaylists();
  return p;
}
function addToPlaylist(pid, songId) {
  const p = playlists.find(p => p.id === pid);
  if (!p) return;
  if (p.songs.includes(songId)) { toast(`Already in “${p.name}”`); return; }
  p.songs.push(songId); savePlaylists();
  toast(`Added to “${p.name}”`); renderAll();
}
function removeFromPlaylist(pid, songId) {
  const p = playlists.find(p => p.id === pid);
  if (!p) return;
  p.songs = p.songs.filter(x => x !== songId); savePlaylists();
  toast("Removed from playlist"); renderAll();
}

function openNewPlaylistModal() {
  openModal("New playlist", `<form id="plForm" class="inline-form"><input name="n" placeholder="Playlist name" aria-label="Playlist name" required maxlength="40"><button class="btn primary">Create</button></form>`);
  $("#plForm").onsubmit = e => {
    e.preventDefault();
    const p = createPlaylist(new FormData(e.target).get("n"));
    $("#modal").close(); toast(`Created “${p.name}”`); renderAll();
  };
}
function openAddModal(songId) {
  const s = byId(songId);
  openModal(`Add “${s.title}” to a playlist`, `
    <div class="pl-pick">${playlists.map(p => `<button data-pick="${p.id}"><i class="fa-solid fa-music"></i> ${esc(p.name)} <small>${p.songs.length} songs</small></button>`).join("")
      || `<p class="muted">You have no playlists yet. Create one below.</p>`}</div>
    <form id="plForm" class="inline-form"><input name="n" placeholder="New playlist name" aria-label="New playlist name" required maxlength="40"><button class="btn primary">Create &amp; add</button></form>`);
  $$("[data-pick]", $("#modalBody")).forEach(b => b.onclick = () => { addToPlaylist(b.dataset.pick, songId); $("#modal").close(); });
  $("#plForm").onsubmit = e => {
    e.preventDefault();
    const p = createPlaylist(new FormData(e.target).get("n"));
    addToPlaylist(p.id, songId); $("#modal").close();
  };
}

/* ---------- 9. CLICK + KEYBOARD HANDLING (one listener for the whole page) ---------- */
document.addEventListener("click", e => {
  const btn = e.target.closest("[data-act]");
  const item = e.target.closest("[data-id]");
  const id = item ? +item.dataset.id : null;

  if (btn) {
    switch (btn.dataset.act) {
      case "play": playFromList(id, item.dataset.list); break;
      case "like": toggleLike(id); break;
      case "add": openAddModal(id); break;
      case "download": downloadSong(byId(id)); break;
      case "del-song": deleteSong(+btn.dataset.sid); break;
      case "del-ad": deleteAd(+btn.dataset.aid); break;
      case "remove": removeFromPlaylist(openPlaylist, id); break;
      case "follow": toggleFollow(btn.dataset.artist); break;
      case "new-pl": openNewPlaylistModal(); break;
      case "pl-back": openPlaylist = null; renderPlaylists(); break;
      case "pl-playall": { const l = getList("pl:" + openPlaylist); l.length ? playFromList(l[0].id, "pl:" + openPlaylist) : toast("Add songs to this playlist first"); break; }
      case "pl-delete":
        if (confirm("Delete this playlist?")) { playlists = playlists.filter(p => p.id !== openPlaylist); savePlaylists(); openPlaylist = null; toast("Playlist deleted"); renderAll(); }
        break;
      case "fav-play": { const l = getList("favs"); l.length ? playFromList(l[0].id, "favs") : toast("Like a song first"); break; }
    }
    return;
  }
  const chip = e.target.closest("[data-chip]");
  if (chip) { category = chip.dataset.chip; renderDiscover(); return; }
  const pl = e.target.closest("[data-pl]");
  if (pl) { openPlaylist = pl.dataset.pl; renderPlaylists(); return; }
  const all = e.target.closest("[data-playall]");     // artist or album card
  if (all) { const l = getList(all.dataset.playall); if (l.length) playFromList(l[0].id, all.dataset.playall); return; }
  if (item) playFromList(id, item.dataset.list);      // click anywhere on a song card/row
});

document.addEventListener("keydown", e => {
  const t = e.target;
  // Enter / Space on a focused card or row = click it
  if ((e.key === "Enter" || e.key === " ") && t.matches(".card,.row")) { e.preventDefault(); t.click(); return; }
  // Space anywhere else toggles play/pause (unless typing or on a control)
  if (e.code === "Space" && !t.closest("input,select,button,a,dialog,textarea")) { e.preventDefault(); togglePlay(); }
});

/* ---------- 10. NAVIGATION ---------- */
const VIEWS = ["home", "discover", "albums", "artists", "playlists", "search", "admin"];
function showView(v) {
  VIEWS.forEach(n => $("#view-" + n).hidden = n !== v);
  $$("[data-nav]").forEach(a => {
    const on = a.dataset.nav === v;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  if (v !== "search") lastView = v;
  if (v === "admin") renderAdmin();
  closeMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function route() {
  const h = location.hash.slice(1);
  showView(VIEWS.includes(h) && h !== "search" ? h : "home");
}
window.addEventListener("hashchange", () => { $("#searchInput").value = ""; renderSearch(); route(); });
$$("[data-nav],[data-nav-link]").forEach(a => a.addEventListener("click", () => {
  $("#searchInput").value = ""; renderSearch(); setTimeout(route, 0);
}));

function closeMenu() { $("#mainNav").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false"); }
$("#menuBtn").onclick = () => {
  const open = $("#mainNav").classList.toggle("open");
  $("#menuBtn").setAttribute("aria-expanded", open);
};

// Live search while typing
$("#searchInput").addEventListener("input", () => {
  renderSearch();
  $("#searchInput").value.trim() ? showView("search") : showView(lastView);
});

/* ---------- 11. DOWNLOAD, STORAGE (IndexedDB), ADMIN PANEL & ADS ---------- */
// IMPORTANT: change this password. It only protects the panel inside this browser.
const ADMIN_PASSWORD = "admin123";
const NO_COVER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%234c1d95'/%3E%3Ccircle cx='50' cy='50' r='22' fill='%23d8b4fe'/%3E%3C/svg%3E";

// Download a song to the user's device
async function downloadSong(s) {
  if (!s) return;
  try {
    const res = await fetch(s.audio);
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const ext = (blob.type.split("/")[1] || "mp3").replace("mpeg", "mp3").replace("x-", "");
    const name = `${s.artist} - ${s.title}.${ext}`.replace(/[\\/:*?"<>|]/g, "");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("Download started");
  } catch {
    // Some sample links block direct downloads, so open the file instead
    window.open(s.audio, "_blank", "noopener");
    toast("Opened in a new tab. Use the player's menu and choose Download.");
  }
}

// --- Tiny IndexedDB helper: it can store big files like MP3s (localStorage cannot) ---
let dbPromise;
function db() {
  dbPromise = dbPromise || new Promise((resolve, reject) => {
    const req = indexedDB.open("sonora", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("songs", { keyPath: "id" });
      req.result.createObjectStore("ads", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
async function dbRun(storeName, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(storeName, mode), req = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const dbAll = name => dbRun(name, "readonly", s => s.getAll());
const dbPut = (name, v) => dbRun(name, "readwrite", s => s.put(v));
const dbDel = (name, id) => dbRun(name, "readwrite", s => s.delete(id));

// Turn saved records into objects the website can use
let ADS = [];
const toSong = r => ({ id: r.id, title: r.title, artist: r.artist, album: r.album || "Single", genre: r.genre, year: r.year,
  cover: r.cover ? URL.createObjectURL(r.cover) : NO_COVER, audio: URL.createObjectURL(r.audio), duration: r.duration, custom: true });
const toAd = r => ({ id: r.id, title: r.title, link: r.link, pos: r.pos, image: r.image ? URL.createObjectURL(r.image) : "" });

// Load admin-added songs and ads when the page opens (newest song goes first)
async function loadSaved() {
  try {
    (await dbAll("songs")).sort((a, b) => a.id - b.id).forEach(r => SONGS.unshift(toSong(r)));
    ADS = (await dbAll("ads")).sort((a, b) => a.id - b.id).map(toAd);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch { toast("Saved songs could not be loaded in this browser.", "error"); }
  buildIndexes();
}

// Read the length of an audio file
function getDuration(file) {
  return new Promise(resolve => {
    const a = new Audio(), url = URL.createObjectURL(file);
    const done = d => { URL.revokeObjectURL(url); resolve(d); };
    a.onloadedmetadata = () => done(fmt(a.duration));
    a.onerror = () => done("0:00");
    a.src = url;
  });
}

// --- Admin login ---
let isAdmin = sessionStorage.getItem("sonora_admin") === "1";
function renderAdmin() {
  $("#adminLogin").hidden = isAdmin;
  $("#adminPanel").hidden = !isAdmin;
  renderAdminLists();
}
$("#loginForm").onsubmit = e => {
  e.preventDefault();
  if ($("#adminPass").value === ADMIN_PASSWORD) {
    isAdmin = true; sessionStorage.setItem("sonora_admin", "1");
    e.target.reset(); renderAdmin(); toast("Welcome, admin");
  } else toast("Wrong password", "error");
};
$("#logoutBtn").onclick = () => { isAdmin = false; sessionStorage.removeItem("sonora_admin"); renderAdmin(); toast("Logged out"); };

// --- Add / delete songs ---
$("#songForm").onsubmit = async e => {
  e.preventDefault();
  if (!isAdmin) return;
  const f = new FormData(e.target), audioFile = f.get("audio"), coverFile = f.get("cover");
  if (!audioFile || !audioFile.size) { toast("Choose an audio file first", "error"); return; }
  const btn = $("#songSubmit");
  btn.disabled = true; btn.textContent = "Uploading...";
  try {
    const rec = {
      id: Date.now(), title: f.get("title").trim(), artist: f.get("artist").trim(), album: f.get("album").trim(),
      genre: f.get("genre"), year: +f.get("year") || new Date().getFullYear(),
      audio: audioFile, cover: coverFile && coverFile.size ? coverFile : null, duration: await getDuration(audioFile)
    };
    await dbPut("songs", rec);
    SONGS.unshift(toSong(rec)); buildIndexes(); renderAll();
    e.target.reset(); toast(`“${rec.title}” added`);
  } catch { toast("Could not save the song. Browser storage may be full.", "error"); }
  btn.disabled = false; btn.textContent = "Upload song";
};
async function deleteSong(id) {
  const s = byId(id);
  if (!s || !confirm(`Delete “${s.title}”?`)) return;
  await dbDel("songs", id);
  if (current && current.id === id) { audio.pause(); audio.removeAttribute("src"); current = null; queue = []; }
  SONGS.splice(SONGS.indexOf(s), 1);
  favs = favs.filter(x => x !== id); recent = recent.filter(x => x !== id);
  playlists.forEach(p => p.songs = p.songs.filter(x => x !== id));
  store.set("sonora_favs", favs); store.set("sonora_recent", recent); savePlaylists();
  buildIndexes(); toast("Song deleted"); renderAll();
}

// --- Add / delete ads ---
const safeLink = u => /^https?:\/\//i.test(u) ? u : "";
function adHTML(a) {
  const inner = a.image ? `<img src="${a.image}" alt="${esc(a.title)}">` : `<div class="ad-text">${esc(a.title)}</div>`;
  const link = safeLink(a.link);
  return `<aside class="ad-slot" aria-label="Advertisement">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener sponsored">${inner}</a>` : inner}<span class="ad-tag">Ad</span></aside>`;
}
function renderAds() {
  $("#adTop").innerHTML = ADS.filter(a => a.pos === "top").map(adHTML).join("");
  $("#adMid").innerHTML = ADS.filter(a => a.pos === "mid").map(adHTML).join("");
  $("#adBottom").innerHTML = ADS.filter(a => a.pos === "bottom").map(adHTML).join("");
}
$("#adForm").onsubmit = async e => {
  e.preventDefault();
  if (!isAdmin) return;
  const f = new FormData(e.target), img = f.get("image");
  const rec = { id: Date.now(), title: f.get("title").trim(), link: f.get("link").trim(), pos: f.get("pos"), image: img && img.size ? img : null };
  try {
    await dbPut("ads", rec);
    ADS.push(toAd(rec)); e.target.reset(); renderAds(); renderAdminLists(); toast("Ad added");
  } catch { toast("Could not save the ad.", "error"); }
};
async function deleteAd(id) {
  await dbDel("ads", id);
  ADS = ADS.filter(a => a.id !== id);
  renderAds(); renderAdminLists(); toast("Ad deleted");
}

// Lists inside the admin panel
function renderAdminLists() {
  const mine = SONGS.filter(s => s.custom);
  $("#adminSongs").innerHTML = mine.length ? mine.map(s => `<div class="row static"><img src="${s.cover}" alt="">
      <div class="meta"><strong>${esc(s.title)}</strong><span>${esc(s.artist)} • ${esc(s.genre)} • ${s.duration}</span></div>
      <button data-act="del-song" data-sid="${s.id}" aria-label="Delete ${esc(s.title)}"><i class="fa-solid fa-trash"></i></button></div>`).join("")
    : empty("fa-music", "No uploaded songs yet", "Use the form above to add your first song.");
  $("#adminAds").innerHTML = ADS.length ? ADS.map(a => `<div class="row static">${a.image ? `<img src="${a.image}" alt="">` : `<i class="fa-solid fa-rectangle-ad"></i>`}
      <div class="meta"><strong>${esc(a.title)}</strong><span>Position: ${a.pos}${a.link ? " • " + esc(a.link) : ""}</span></div>
      <button data-act="del-ad" data-aid="${a.id}" aria-label="Delete ad ${esc(a.title)}"><i class="fa-solid fa-trash"></i></button></div>`).join("")
    : empty("fa-rectangle-ad", "No ads yet", "Add an ad with the form above and it will show on the home page.");
}

/* ---------- 12. START-UP ---------- */
function initHero() {
  const h = HERO;
  $("#hero").style.setProperty("--hero-img", "url(https://picsum.photos/seed/sonorahero/1600/900)");
  $("#heroTitle").textContent = h.album;
  $("#heroArtist").textContent = h.artist;
  $("#heroDesc").textContent = "Eleven neon-lit tracks for late drives and quiet cities. Press play and let the night begin.";
  $("#heroCover").src = h.cover;
  $("#heroPlay").onclick = () => playFromList(h.id, "all");
  // Visualizer bars with random speeds
  $("#heroViz").innerHTML = Array.from({ length: 28 }, () => `<span style="--d:${(0.4 + Math.random() * 0.9).toFixed(2)}s"></span>`).join("");
  $$("#loader .viz span").forEach((s, i) => s.style.setProperty("--d", (0.5 + i * 0.12) + "s"));
}

async function init() {
  await loadSaved();          // songs and ads added in the admin panel
  initHero(); updateVolumeUI(); renderAll(); route();
}
init().finally(() => setTimeout(() => $("#loader").classList.add("done"), 700));