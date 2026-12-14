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
  { id: 'milan-futuro',   folder: 'milanfuturo',    title: 'MILAN FUTURO',   sub: 'SERIE D — ITALY — 2026',                   place: 'ITALY' },
  { id: 'torino-u19',     folder: 'torino_u19',     title: 'TORINO U19',     sub: 'PRIMAVERA — TURIN, ITALY — 2026',          place: 'TURIN, ITALY' },
  { id: 'stadio-olimpico',folder: 'olimpico',       title: 'STADIO OLIMPICO',sub: 'STADIO OLIMPICO GRANDE TORINO — TURIN, ITALY — 2026', place: 'TURIN, ITALY' },
  { id: 'skatepark',      folder: 'skate',          title: 'SKATEPARK VENICE BEACH', sub: 'VENICE BEACH — CALIFORNIA, USA', place: 'VENICE BEACH, USA' }
];

const $ = s => document.querySelector(s);
const chaptersEl = $('#chapters'), filtersEl = $('#filters');

/* ---------- Caricamento ----------
   Per sapere se una foto esiste e quanto è grande (serve all'impaginazione) si leggono
   solo i primi KB del file: le foto vere si scaricano poi solo quando si avvicinano allo schermo. */
const loadImg = src => new Promise(res => {
  const i = new Image();
  i.onload = () => res({ src, w: i.naturalWidth, h: i.naturalHeight });
  i.onerror = () => res(null);
  i.src = src;
});

function jpegDims(u) {
  try {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
    if (v.getUint16(0) !== 0xFFD8) return null;
    let p = 2, orient = 1;
    while (p + 9 < u.length) {
      if (u[p] !== 0xFF) { p++; continue; }
      const m = u[p + 1];
      if (m === 0xFF) { p++; continue; }
      const len = v.getUint16(p + 2);
      if (m === 0xE1 && v.getUint32(p + 4) === 0x45786966) {            // Exif: orientamento
        try {
          const t = p + 10, le = v.getUint16(t) === 0x4949;
          let q = t + v.getUint32(t + 4, le);
          const n = v.getUint16(q, le); q += 2;
          for (let k = 0; k < n; k++, q += 12) if (v.getUint16(q, le) === 0x0112) { orient = v.getUint16(q + 8, le); break; }
        } catch (e) {}
      }
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {   // intestazione dimensioni
        let h = v.getUint16(p + 5), w = v.getUint16(p + 7);
        if (orient >= 5) [w, h] = [h, w];
        return { w, h };
      }
      p += 2 + len;
    }
  } catch (e) {}
  return null;
}

async function photoInfo(src) {
  let r;
  try { r = await fetch(src, { headers: { Range: 'bytes=0-196607' } }); }
  catch (e) { return loadImg(src); }                 // es. aperto da file locale
  if (!r.ok) return null;                            // foto inesistente: fine del capitolo
  const rd = r.body.getReader(), chunks = []; let len = 0;
  while (len < 196608) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); len += value.length; }
  rd.cancel();
  const u = new Uint8Array(len); let o = 0;
  chunks.forEach(c => { u.set(c, o); o += c.length; });
  const d = jpegDims(u);
  return d ? { src, ...d } : loadImg(src);
}

async function probe(c) {
  const found = [];
  for (let n = 1; n <= MAX_PHOTOS; n += BATCH) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(BATCH, MAX_PHOTOS - n + 1) }, (_, k) => photoInfo(`${BASE}${c.folder}/foto-${n + k}.jpg`))
    );
    for (const info of batch) { if (!info) return found; found.push(info); }
  }
  return found;
}

/* ---------- Impaginazione editoriale (senza ritagli) ---------- */
const ratio = i => i.w / i.h;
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
const state = new Map(); // id -> { c, section, body, btn, photos, loaded, open }
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M4 8.5l8 8 8-8"/></svg>';
let single = false;

CHAPTERS.forEach((c, idx) => {
  const sec = document.createElement('section');
  sec.className = 'ch' + (idx % 2 ? ' ch--dark' : '');
  sec.id = c.id;
  sec.setAttribute('aria-label', c.title);
  sec.innerHTML = `<header class="ch__head"><div><p class="lbl">SPORTS PHOTOGRAPHY</p><h3>${c.title}</h3><p class="lbl">${c.sub}</p></div>
    <button class="toggle" type="button" aria-expanded="false" aria-controls="${c.id}-body" aria-label="Mostra le foto di ${c.title}">${CHEVRON}</button></header>
    <div class="ch__body" id="${c.id}-body" hidden></div>`;
  chaptersEl.appendChild(sec);
  const s = { c, section: sec, body: sec.querySelector('.ch__body'), btn: sec.querySelector('.toggle'), photos: [], loaded: false, open: false };
  s.btn.addEventListener('click', () => { s.open = !s.open; sync(s); });
  state.set(c.id, s);
});

/* Mostra o nasconde le foto: in "Tutti" solo su richiesta, in una categoria sempre */
function sync(s) {
  const expanded = single || s.open;
  s.body.hidden = !expanded;
  s.section.classList.toggle('ch--collapsed', !expanded);
  s.btn.setAttribute('aria-expanded', String(expanded));
  if (expanded && !s.loaded) { s.loaded = true; fill(s); }
}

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
      el.width = img.w; el.height = img.h;
      const first = single && idx < 2;
      el.loading = first ? 'eager' : 'lazy'; el.decoding = 'async';
      if (first) el.fetchPriority = 'high';
      b.appendChild(el);
      b.addEventListener('click', () => openLB(s, idx, b));
      r.appendChild(b);
    });
    body.appendChild(r);
  });
}

/* ---------- Filtri ---------- */
function setFilter(id, noScroll) {
  single = id !== 'all';
  document.body.classList.toggle('single', single);
  state.forEach((s, key) => { s.section.hidden = !(id === 'all' || id === key); sync(s); });
  filtersEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  const top = $('#portfolio').offsetTop;
  if (!noScroll && scrollY > top) scrollTo({ top, behavior: 'smooth' });
}
[{ id: 'all', title: 'TUTTI' }, ...CHAPTERS].forEach(c => {
  const b = document.createElement('button');
  b.textContent = c.title; b.dataset.id = c.id; b.type = 'button';
  b.addEventListener('click', () => setFilter(c.id));
  filtersEl.appendChild(b);
});
setFilter('all', true);

/* About e Contact vivono nella vista "Tutti": dal piè di pagina di una categoria si torna lì */
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const target = document.querySelector(a.getAttribute('href'));
  if (!target) return;
  if (single && (target.id === 'about' || target.id === 'contact' || target.id === 'portfolio')) {
    e.preventDefault();
    setFilter('all', true);
    target.scrollIntoView();
  }
}));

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

/* ---------- Titolo in copertina: allineato al pixel ai margini ---------- */
function fitHero() {
  const h1 = $('#heroTitle'); if (!h1) return;
  const lines = [...h1.children];
  const ctx = document.createElement('canvas').getContext('2d');
  const st = getComputedStyle(h1);
  ctx.font = `${st.fontWeight} 100px ${st.fontFamily}`;
  const ls = parseFloat(st.letterSpacing) / parseFloat(st.fontSize) * 100;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${ls}px`;
  const m = lines.map(l => { const t = ctx.measureText(l.textContent.toUpperCase()); return { l: -t.actualBoundingBoxLeft, w: t.actualBoundingBoxLeft + t.actualBoundingBoxRight }; });
  const width = $('#hero').clientWidth - 2 * parseFloat(getComputedStyle($('#hero')).paddingLeft);
  const k = width / Math.max(...m.map(x => x.w));
  h1.style.fontSize = `${100 * k}px`;
  lines.forEach((l, i) => { l.style.marginLeft = `${-m[i].l * k}px`; });
}
fitHero();
document.fonts && document.fonts.ready.then(fitHero);
addEventListener('resize', fitHero);

/* ---------- Form contatti ---------- */
const form = $('#form'), status = $('#formStatus');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const data = new FormData(form), btn = form.querySelector('.send');
  if (data.get('_gotcha')) return;
  if (form.action.includes('XXXXXXXX')) {   // endpoint non ancora configurato: apre il client di posta
    const body = `${data.get('message')}\n\n— ${data.get('name')} (${data.get('email')})`;
    location.href = `mailto:info.stefanoferrua@gmail.com?subject=${encodeURIComponent('Contatto dal portfolio')}&body=${encodeURIComponent(body)}`;
    return;
  }
  btn.disabled = true; status.textContent = 'Invio in corso…';
  try {
    const r = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error();
    form.reset(); status.textContent = 'Messaggio inviato. Ti rispondo presto.';
  } catch { status.textContent = 'Invio non riuscito. Scrivimi a info.stefanoferrua@gmail.com.'; }
  btn.disabled = false;
});
