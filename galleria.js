/* ==========================================================
   STEFANO FERRUA — galleria.js
   Per aggiungere foto: carica foto-1.jpg, foto-2.jpg, ... nella
   cartella del capitolo (img/<folder>/). Le foto vengono trovate
   in automatico, in ordine, fino alla prima mancante.
   Per modificare titoli, sottotitoli o testi cambia l'elenco GROUPS qui sotto.
   ========================================================== */
const BASE = 'img/';
const MAX_PHOTOS = 80;   // limite di sicurezza per capitolo
const BATCH = 8;         // quante foto controllare in parallelo

const GROUPS = [
  { id: 'sport', title: 'SPORT', cover: 'img/copertine/sport.jpg', chapters: [
    { id: 'juventus-women', folder: 'juve_femminile', title: 'JUVENTUS WOMEN', sub: 'SERIE A FEMMINILE — TURIN, ITALY — 2026', place: 'TURIN, ITALY' },
    { id: 'chisola-calcio', folder: 'chisola',        title: 'CHISOLA CALCIO', sub: 'SERIE D — PIEMONTE, ITALY — 2026',         place: 'PIEMONTE, ITALY' },
    { id: 'juventus-u19',   folder: 'juventus_u19',   title: 'JUVENTUS U19',   sub: 'PRIMAVERA — TURIN, ITALY — 2026',          place: 'TURIN, ITALY' },
    { id: 'milan-futuro',   folder: 'milanfuturo',    title: 'MILAN FUTURO',   sub: 'SERIE D — ITALY — 2026',                   place: 'ITALY' },
    { id: 'torino-u19',     folder: 'torino_u19',     title: 'TORINO U19',     sub: 'PRIMAVERA — TURIN, ITALY — 2026',          place: 'TURIN, ITALY' },
    { id: 'stadio-olimpico',folder: 'olimpico',       title: 'STADIO OLIMPICO GRANDE TORINO', sub: 'TURIN, ITALY — 2026', place: 'TURIN, ITALY' },
    { id: 'skatepark',      folder: 'skate',          title: 'SKATEPARK VENICE BEACH', sub: 'VENICE BEACH — CALIFORNIA, USA', place: 'VENICE BEACH, USA' }
  ]},
  { id: 'live-music', title: 'LIVE MUSIC', cover: 'img/copertine/live-music.jpg', chapters: [
    { id: 'shiva',          folder: 'shiva',           title: 'SHIVA',          sub: 'VANGELO TOUR — INALPI ARENA — 2026',                place: 'INALPI ARENA' },
    { id: 'sayf',           folder: 'sayf',            title: 'SAYF',           sub: 'SANTISSIMO TOUR — TEATRO CONCORDIA — 2026',         place: 'TEATRO CONCORDIA' },
    { id: 'sarah-toscano',  folder: 'sarah_toscano',   title: 'SARAH TOSCANO',  sub: 'MET GALA TOUR — HIROSHIMA MON AMOUR — 2026',        place: 'HIROSHIMA MON AMOUR' },
    { id: '22simba',        folder: '22simba',         title: '22SIMBA',        sub: 'MIRIA TOUR — TEATRO CONCORDIA — 2026',              place: 'TEATRO CONCORDIA' },
    { id: 'simone-bernini', folder: 'simone_bernini',  title: 'SIMONE BERNINI', sub: 'PRIMA DATA DEL TOUR ESTIVO — RIVOLI — 2026',        place: 'RIVOLI' },
    { id: 'medusa',         folder: 'medusa',          title: 'MEDUSA',         sub: 'EL BARRIO — 2024',                                  place: 'EL BARRIO' }
  ]},
  { id: 'global', title: 'GLOBAL', cover: 'img/copertine/global.jpg', chapters: [
    { id: 'india',   folder: 'india',   title: 'INDIA',           sub: 'VIAGGIO — 2025', place: '2025',
      text: 'Un viaggio in cui mi sono immerso nella cultura indiana, raccontandone le persone, le usanze e i costumi.' },
    { id: 'senegal', folder: 'senegal', title: 'BOPA IN SENEGAL', sub: 'PROGETTO — M’BORO, SENEGAL', place: 'M’BORO, SENEGAL',
      text: 'Il racconto dell’arrivo della carovana della troupe di Io Capitano nel villaggio di M’Boro e del paese stesso, tra le scuole e le strade.' },
    { id: 'usa',     folder: 'usa',     title: 'USA',             sub: 'LOS ANGELES — SAN FRANCISCO — LAS VEGAS', place: '' }
  ]},
  { id: 'backstage', title: 'BACKSTAGE', cover: 'img/copertine/backstage.jpg',
    text: 'Ho avuto il piacere di partecipare ai set di alcuni cortometraggi del giovane regista Stefano Ressico, sperimentando stili fotografici diversi per raccontarli.',
    chapters: [
    { id: 'bigboy',          folder: 'bigboy',          title: 'BIGBOY',             sub: 'BACKSTAGE DEL CORTOMETRAGGIO', place: 'BACKSTAGE' },
    { id: 'guess-whos-back', folder: 'guess_whos_back', title: 'GUESS WHO’S BACK',   sub: 'BACKSTAGE DEL CORTOMETRAGGIO', place: 'BACKSTAGE' },
    { id: 'il-colloquio',    folder: 'il_colloquio',    title: 'IL COLLOQUIO',       sub: 'BACKSTAGE DEL CORTOMETRAGGIO', place: 'BACKSTAGE' }
  ]}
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

/* ---------- Copertine, capitoli ---------- */
const state = new Map(); // "gruppo/capitolo" -> { g, c, section, body, btn, photos, loaded, open }
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M4 8.5l8 8 8-8"/></svg>';
let single = false;
const coversEl = $('#covers');

GROUPS.forEach(g => {
  // copertina della categoria: img/copertine/<id>.jpg, altrimenti la prima foto del primo progetto
  const a = document.createElement('a');
  a.className = 'cover'; a.href = '#' + g.id;
  const img = new Image();
  img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.src = g.cover;
  img.addEventListener('error', () => {
    if (!img.dataset.fb) { img.dataset.fb = '1'; img.src = `${BASE}${g.chapters[0].folder}/foto-1.jpg`; } else img.remove();
  });
  const n = String(g.chapters.length).padStart(2, '0');
  a.append(img);
  a.insertAdjacentHTML('beforeend', `<div class="cover__txt"><h3>${g.title}</h3><span class="lbl">${n} PROGETTI</span></div>`);
  coversEl.appendChild(a);

  g.chapters.forEach((c, idx) => {
    const sec = document.createElement('section');
    sec.className = 'ch' + (idx % 2 ? ' ch--dark' : '');
    sec.id = `${g.id}-${c.id}`; sec.hidden = true;
    sec.setAttribute('aria-label', c.title);
    sec.innerHTML = `<header class="ch__head"><div><p class="lbl">${g.title}</p><h3>${c.title}</h3><p class="lbl">${c.sub}</p>${c.text ? `<p class="ch__text">${c.text}</p>` : ''}</div>
      <button class="toggle" type="button" aria-expanded="false" aria-controls="${sec.id}-body" aria-label="Mostra le foto di ${c.title}">${CHEVRON}</button></header>
      <div class="ch__body" id="${sec.id}-body" hidden></div>`;
    chaptersEl.appendChild(sec);
    const s = { g, c, section: sec, body: sec.querySelector('.ch__body'), btn: sec.querySelector('.toggle'), photos: [], loaded: false, open: false };
    s.btn.addEventListener('click', () => { s.open = !s.open; sync(s); });
    state.set(`${g.id}/${c.id}`, s);
  });
});

/* Mostra o nasconde le foto: nella vista di una categoria solo su richiesta, in un progetto sempre */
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

/* ---------- Navigazione: #categoria  e  #categoria/progetto (il tasto Indietro funziona) ---------- */
const homeEl = $('#home'), catView = $('#catView'), groupbar = $('#groupbar'), ghead = $('#ghead');

function link(href, text, current) {
  const a = document.createElement('a');
  a.href = href; a.textContent = text;
  if (current) a.setAttribute('aria-current', 'true');
  return a;
}
function renderBars(g, ch) {
  groupbar.replaceChildren(...GROUPS.map(x => link('#' + x.id, x.title, x === g)));
  ghead.hidden = !!ch;
  ghead.innerHTML = `<p class="lbl">Portfolio</p><h2>${g.title}</h2>${g.text ? `<p>${g.text}</p>` : ''}`;
  filtersEl.replaceChildren(link('#' + g.id, 'TUTTI', !ch), ...g.chapters.map(c => link(`#${g.id}/${c.id}`, c.title, c === ch)));
}
function route(first) {
  const raw = decodeURIComponent(location.hash.slice(1));
  const [a, b] = raw.split('/');
  const g = GROUPS.find(x => x.id === a);
  const ch = g && g.chapters.find(c => c.id === b);
  single = !!ch;
  document.body.classList.toggle('cat', !!g);
  document.body.classList.toggle('one', single);
  homeEl.hidden = !!g; catView.hidden = !g;
  if (g) {
    renderBars(g, ch);
    state.forEach(s => { const show = s.g === g && (!ch || s.c === ch); s.section.hidden = !show; if (show) sync(s); });
  }
  const target = !g && ['about', 'contact', 'portfolio'].includes(raw) ? document.getElementById(raw) : null;
  if (target) target.scrollIntoView();
  else if (g) { const top = $('#portfolio').offsetTop; if (first || scrollY > top) scrollTo({ top, behavior: first ? 'auto' : 'smooth' }); }
  else if (raw === 'top') scrollTo(0, 0);
}
addEventListener('hashchange', () => route());
route(true);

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
  lbCap.textContent = cur.c.place ? `${cur.c.title} — ${cur.c.place}` : cur.c.title;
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
lb.addEventListener('click', e => {   // si chiude cliccando fuori dalla foto
  if (e.target !== lb) return;
  const r = lbImg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeLB();
});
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

/* ---------- Protezione immagini ----------
   Il tasto destro, il trascinamento e la pressione lunga sulle foto mostrano un avviso di copyright.
   È un deterrente: chi vuole può comunque fare uno screenshot, per questo le foto sono pubblicate
   a 2000 px e vanno esportate con il tuo copyright nei metadati. */
const toast = $('#toast'); let toastTimer;
function notice() {
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6500);
}
document.addEventListener('contextmenu', e => {
  if (e.target.closest && e.target.closest('img, .ph, .cover, .lightbox, .hero, .about__fig')) { e.preventDefault(); notice(); }
});
document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });
$('#yr').textContent = new Date().getFullYear();
