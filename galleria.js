// INSERISCI QUI I TUOI DATI GITHUB (Una volta sola e poi non tocchi più il file)
const GITHUB_USER = "Stonda146278"; // es. "stefanoferrua"
const GITHUB_REPO = "portfolio";  // es. "portfolio"

// Le tue 7 cartelle (se un domani crei una nuova cartella dentro /img/, aggiungila qui)
const CARTELLE = [
    { cartella: "juve_femminile", etichetta: "Juventus Women", descrizione: "Juventus Women" },
    { cartella: "juventus_u19",   etichetta: "Juventus U19",   descrizione: "Juventus U19" },
    { cartella: "chisola",        etichetta: "Chisola Calcio", descrizione: "ASD Chisola Calcio" },
    { cartella: "milanfuturo",    etichetta: "Milan Futuro",   descrizione: "Milan Futuro" },
    { cartella: "torino_u19",     etichetta: "Torino U19",     descrizione: "Torino U19" },
    { cartella: "olimpico",       etichetta: "Olimpico",       descrizione: "Stadio Olimpico" },
    { cartella: "skate",          etichetta: "Skate",          descrizione: "Skate" }
];

// --- DA QUI IN POI È TUTTO AUTOMATICO ---

let FOTO = [];
let cartelleAttive = [];
let cartellaAttiva = "tutte";
let listaCorrente = [];
let indiceCorrente = 0;

const filterBar = document.getElementById("filter-bar");
const galleryGrid = document.getElementById("gallery-grid");
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCaption = document.getElementById("lightbox-caption");
const lightboxCounter = document.getElementById("lightbox-counter");
const lbClose = document.getElementById("lb-close");
const lbPrev = document.getElementById("lb-prev");
const lbNext = document.getElementById("lb-next");
const lbStage = document.getElementById("lb-stage");

async function caricaFotoDaGitHub() {
    galleryGrid.innerHTML = "<p style='color:#8e8e93;'>Caricamento galleria...</p>";

    const fotoPerCartella = {};

    // Chiede a GitHub la lista reale dei file dentro ogni cartella
    await Promise.all(CARTELLE.map(async (cat) => {
        try {
            const url = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/contents/img/${cat.cartella}`;
            const res = await fetch(url);
            if (!res.ok) return;
            const files = await res.json();

            // Filtra solo le immagini e le ordina numericamente (foto-1, foto-2, ..., foto-10)
            const immagini = files
                .filter(f => f.type === "file" && /\.(jpg|jpeg|png|webp)$/i.test(f.name))
                .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
                .map(f => ({
                    cartella: cat.cartella,
                    file: f.name,
                    descrizione: cat.descrizione
                }));

            if (immagini.length > 0) {
                fotoPerCartella[cat.cartella] = immagini;
                cartelleAttive.push(cat);
            }
        } catch (err) {
            console.error("Errore caricamento cartella:", cat.cartella, err);
        }
    }));

    // Mantiene l'ordine delle categorie definito sopra
    cartelleAttive = CARTELLE.filter(c => fotoPerCartella[c.cartella]);

    // Alterna le foto nella vista "Tutte" per dare ritmo visivo
    const maxLen = Math.max(0, ...Object.values(fotoPerCartella).map(arr => arr.length));
    for (let i = 0; i < maxLen; i++) {
        cartelleAttive.forEach(cat => {
            if (fotoPerCartella[cat.cartella][i]) {
                FOTO.push(fotoPerCartella[cat.cartella][i]);
            }
        });
    }

    creaPulsantiCategorie();
    renderGalleria();
}

function creaPulsantiCategorie() {
    filterBar.innerHTML = "";

    const btnTutte = document.createElement("button");
    btnTutte.className = "filter-btn" + (cartellaAttiva === "tutte" ? " active" : "");
    btnTutte.textContent = "Tutte";
    btnTutte.onclick = () => {
        cartellaAttiva = "tutte";
        creaPulsantiCategorie();
        renderGalleria();
    };
    filterBar.appendChild(btnTutte);

    cartelleAttive.forEach(cat => {
        const btn = document.createElement("button");
        btn.className = "filter-btn" + (cartellaAttiva === cat.cartella ? " active" : "");
        btn.textContent = cat.etichetta;
        btn.onclick = () => {
            cartellaAttiva = cat.cartella;
            creaPulsantiCategorie();
            renderGalleria();
        };
        filterBar.appendChild(btn);
    });
}

function renderGalleria() {
    galleryGrid.innerHTML = "";

    listaCorrente = cartellaAttiva === "tutte"
        ? FOTO
        : FOTO.filter(item => item.cartella === cartellaAttiva);

    listaCorrente.forEach((item, index) => {
        const card = document.createElement("div");
        card.className = "photo-card";

        const img = document.createElement("img");
        img.src = `img/${item.cartella}/${item.file}`;
        img.alt = item.descrizione || item.cartella;
        img.loading = "lazy";

        card.onclick = () => openLightbox(index);

        card.appendChild(img);
        galleryGrid.appendChild(card);
    });
}

function openLightbox(index) {
    indiceCorrente = index;
    aggiornaLightbox();
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}

function aggiornaLightbox() {
    if (!listaCorrente.length) return;
    const item = listaCorrente[indiceCorrente];
    lightboxImg.src = `img/${item.cartella}/${item.file}`;
    lightboxCaption.textContent = item.descrizione || "";
    lightboxCounter.textContent = `${indiceCorrente + 1} / ${listaCorrente.length}`;
}

function fotoPrecedente(e) {
    if (e) e.stopPropagation();
    indiceCorrente = (indiceCorrente - 1 + listaCorrente.length) % listaCorrente.length;
    aggiornaLightbox();
}

function fotoSuccessiva(e) {
    if (e) e.stopPropagation();
    indiceCorrente = (indiceCorrente + 1) % listaCorrente.length;
    aggiornaLightbox();
}

lbClose.onclick = closeLightbox;
lbPrev.onclick = fotoPrecedente;
lbNext.onclick = fotoSuccessiva;

lbStage.onclick = (e) => {
    if (e.target === lbStage) closeLightbox();
};

document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") fotoPrecedente();
    if (e.key === "ArrowRight") fotoSuccessiva();
});

let touchStartX = 0;
lightbox.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

lightbox.addEventListener("touchend", (e) => {
    const touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 40) {
        if (diff > 0) fotoSuccessiva();
        else fotoPrecedente();
    }
}, { passive: true });

// Avvio
caricaFotoDaGitHub();