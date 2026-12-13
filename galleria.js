/* ==========================================================
   STEFANO FERRUA — galleria.js
   Per aggiungere foto: carica foto-1.jpg, foto-2.jpg, ... nella
   cartella del capitolo (img/<folder>/). Le foto vengono trovate
   in automatico, in ordine, fino alla prima mancante.
   Per modificare titoli o sottotitoli cambia l'elenco qui sotto.
   ========================================================== */
const BASE = 'img/';
const MAX_PHOTOS = 80;   // limite di sicurezza per capitolo
const BATCH = 8;         // quante foto controllare in parallelo

const CHAPTERS = [
  { id: 'juventus-women', folder: 'juve_femminile', title: 'JUVENTUS WOMEN', sub: 'SERIE A FEMMINILE — TURIN, ITALY — 2026', place: 'TURIN, ITALY' },
  { id: 'juventus-u19',   folder: 'juventus_u19',   title: 'JUVENTUS U19',   sub: 'PRIMAVERA — TURIN, ITALY — 2026',          place: 'TURIN, ITALY' },
  { id: 'chisola-calcio', folder: 'chisola',        title: 'CHISOLA CALCIO', sub: 'SERIE D — PIEMONTE, ITALY — 2026',         place: 'PIEMONTE, ITALY' },
  { id: 'milan-futuro',   folder: 'milanfuturo',    title: 'MILAN FUTURO',   sub: 'SERIE C — ITALY — 2026',                   place: 'ITALY' },
  { id: 'torino-u19',     folder: 'torino_u19',     title: 'TORINO U19',     sub: 'PRIMAVERA — TURIN, ITALY — 2026',          place: 'TURIN, ITALY' },
  { id: 'stadio-olimpico',folder: 'olimpico',       title: 'STADIO OLIMPICO',sub: 'STADIO OLIMPICO GRANDE TORINO — TURIN, ITALY — 2026', place: 'TURIN, ITALY' },
  { id: 'skatepark',      folder: 'skate',          title: 'SKATEPARK VENICE BEACH', sub: 'VENICE BEACH — CALIFORNIA, USA', place: 'VENICE BEACH, USA' }
];

const $ = s => document.querySelector(s);
const chaptersEl = $('#chapters'), filtersEl = $('#filters');

/* ---------- Caricamento ---------- */
const loadImg = src => new Promise(res => {
  const i = new Image();
  i.decoding = 'async';
  i.onload = () => res(i);
  i.onerror = () => res(null);
  i.src = src;
});

async function probe(c) {
  const found = [];
  for (let n = 1; n <= MAX_PHOTOS; n += BATCH) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(BATCH, MAX_PHOTOS - n + 1) }, (_, k) => loadImg(`${BASE}${c.folder}/foto-${n + k}.jpg`))
    );
    for (const img of batch) { if (!img) return found; found.push(img); }
  }
  return found;
}

/* ---------- Impaginazione editoriale (senza ritagli) ---------- */
const ratio = i => i.naturalWidth / i.naturalHeight;
const isLand = i => ratio(i) >= 1.1;

function planRows(list) {
  const rows = []; let i = 0;
  while (i < list.length) {
    const a = list[i], b = list[i + 1], c = list[i + 2], k = rows.length;
    if (isLand(a)) {
      if (b && isLand(b) && k % 3 !== 0) { rows.push([a, b]); i += 2; }      // coppia orizzontale
      else { rows.push([a]); i += 1; }                                       // hero a tutta larghezza
    } else if (b && !isLand(b)) {
      if (c && !isLand(c) && k % 2 === 1) { rows.push([a, b, c]); i += 3; }  // trittico verticale
      else { rows.push([a, b]); i += 2; }                                    // dittico
    } else if (b) { rows.push([a, b]); i += 2; }                             // mosaico verticale + orizzontale
    else { rows.push([a]); i += 1; }
  }
  return rows;
}

/* ---------- Capitoli ---------- */
const state = new Map(); // id -> { c, section, photos, loaded }

CHAPTERS.forEach((c, idx) => {
  const sec = document.createElement('section');
  sec.className = 'ch' + (idx % 2 ? ' ch--dark' : '');
  sec.id = c.id;
  sec.setAttribute('aria-label', c.title);
  sec.innerHTML = `<header class="ch__head"><p class="lbl">SPORTS PHOTOGRAPHY</p><h3>${c.title}</h3><p class="lbl">${c.sub}</p></header><div class="ch__body"></div>`;
  chaptersEl.appendChild(sec);
  state.set(c.id, { c, section: sec, photos: [], loaded: false });
});

const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const s = [...state.values()].find(v => v.section === e.target);
    if (s && !s.loaded) { s.loaded = true; fill(s); }
  });
}, { rootMargin: '1400px 0px' });
state.forEach(s => io.observe(s.section));

async function fill(s) {
  const body = s.section.querySelector('.ch__body');
  const imgs = await probe(s.c);
  if (!imgs.length) {
    body.innerHTML = `<p class="ch__note">Foto in arrivo.</p>`;
    return;
  }
  s.photos = imgs.map(i => i.src);
  let n = 0;
  planRows(imgs).forEach(row => {
    const r = document.createElement('div');
    r.className = 'row row--' + row.length;
    row.forEach(img => {
      const idx = n++;
      const b = document.createElement('button');
      b.className = 'ph';
      b.style.setProperty('--ar', ratio(img).toFixed(4));
      b.setAttribute('aria-label', `${s.c.title}, foto ${idx + 1} di ${imgs.length}: apri a schermo intero`);
      const el = document.createElement('img');
      el.src = img.src; el.alt = `${s.c.title} — foto ${idx + 1}`;
      el.width = img.naturalWidth; el.height = img.naturalHeight;
      el.loading = 'lazy'; el.decoding = 'async';
      b.appendChild(el);
      b.addEventListener('click', () => openLB(s, idx, b));
      r.appendChild(b);
    });
    body.appendChild(r);
  });
}

/* ---------- Filtri ---------- */
function setFilter(id) {
  state.forEach((s, key) => { s.section.hidden = !(id === 'all' || id === key); });
  filtersEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  const top = $('#portfolio').offsetTop;
  if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
}
[{ id: 'all', title: 'TUTTI' }, ...CHAPTERS].forEach(c => {
  const b = document.createElement('button');
  b.textContent = c.title; b.dataset.id = c.id; b.type = 'button';
  b.addEventListener('click', () => setFilter(c.id));
  filtersEl.appendChild(b);
});
setFilter('all');

/* ---------- Header: solido dopo la copertina ---------- */
const header = $('#header');
new IntersectionObserver(([e]) => header.classList.toggle('solid', !e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' }).observe($('#hero'));

/* ---------- Lightbox ---------- */
const lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbCount = $('#lbCount');
let cur = null, pos = 0, opener = null;

function show(i) {
  pos = (i + cur.photos.length) % cur.photos.length;
  lbImg.src = cur.photos[pos];
  lbImg.alt = `${cur.c.title} — foto ${pos + 1}`;
  lbCap.textContent = `${cur.c.title} — ${cur.c.place}`;
  lbCount.textContent = `${String(pos + 1).padStart(2, '0')} / ${String(cur.photos.length).padStart(2, '0')}`;
  [pos + 1, pos - 1].forEach(k => { new Image().src = cur.photos[(k + cur.photos.length) % cur.photos.length]; });
}
function openLB(s, i, from) {
  cur = s; opener = from;
  lb.hidden = false; document.body.classList.add('lb-open');
  show(i); $('#lbClose').focus();
}
function closeLB() {
  lb.hidden = true; document.body.classList.remove('lb-open');
  lbImg.removeAttribute('src');
  if (opener) opener.focus({ preventScroll: true });
}
$('#lbClose').addEventListener('click', closeLB);
$('#lbPrev').addEventListener('click', () => show(pos - 1));
$('#lbNext').addEventListener('click', () => show(pos + 1));
lb.addEventListener('click', e => { if (e.target === lb) closeLB(); });
document.addEventListener('keydown', e => {
  if (lb.hidden) return;
  if (e.key === 'Escape') closeLB();
  else if (e.key === 'ArrowLeft') show(pos - 1);
  else if (e.key === 'ArrowRight') show(pos + 1);
});
let tx = 0, ty = 0;
lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
lb.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(pos + (dx < 0 ? 1 : -1));
  else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLB();
}, { passive: true });
