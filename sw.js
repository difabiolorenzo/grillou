/*
 * Garde le jeu dans le navigateur, pour l'installer et y jouer sans réseau.
 * À chaque changement d'un fichier du jeu, augmenter VERSION dans src/js/version.js : sinon les joueurs gardent l'ancienne version.
 * Un fichier ajouté au jeu doit aussi être ajouté à PRECACHE.
 */
importScripts("./src/js/version.js"); // VERSION
const PREFIXE = "grillou-v";
const CACHE = PREFIXE + VERSION;

const PRECACHE = [
    "./",
    "./index.html",
    "./Manifest.webmanifest",
    "./src/css/grid.css",
    "./src/css/base.css",
    "./src/css/composants.css",
    "./src/css/menu.css",
    "./src/css/bibliotheque.css",
    "./src/css/selection.css",
    "./src/css/jeu.css",
    "./src/css/creation.css",
    "./src/css/aide.css",
    "./src/css/clavier.css",
    "./src/css/club.css",
    "./src/css/preparation.css",
    "./src/font/Montserrat/style.css",
    "./src/font/Montserrat/Montserrat.woff2",
    "./src/font/Montserrat/OFL.txt",
    "./src/js/version.js",
    "./src/js/main.js",
    "./src/js/outils.js",
    "./src/js/grille.js",
    "./src/js/partie.js",
    "./src/js/saisie.js",
    "./src/js/reglages.js",
    "./src/js/sons.js",
    "./src/js/placement.js",
    "./src/js/mes_grilles.js",
    "./src/js/creation.js",
    "./src/js/clavier.js",
    "./src/js/bibliotheque.js",
    "./src/js/selection.js",
    "./src/js/reprise.js",
    "./src/js/aide.js",
    "./src/js/club/joueurs.js",
    "./src/js/club/regles.js",
    "./src/js/club/manches.js",
    "./src/js/club/preparation.js",
    "./src/js/club/grille_club.js",
    "./src/js/club/bilan.js",
    "./src/js/club/regie.js",
    "./src/js/club/annulation.js",
    "./src/js/club/publique.js",
    "./src/js/data/questions.js",
    "./src/js/data/mots.js",
    "./src/js/data/grilles.js",
    "./src/js/data/finales.js",
    "./src/icones/icone.svg",
    "./src/icones/icone-192.png",
    "./src/icones/icone-512.png",
    "./src/icones/icone-masquable-512.png",
    "./src/icones/icone-apple-180.png"
];

// cache: "reload" va chercher les fichiers sur le serveur, sans passer par la mémoire du navigateur
self.addEventListener("install", function(event) {
    event.waitUntil(
        caches.open(CACHE)
            .then(cache => cache.addAll(PRECACHE.map(url => new Request(url, {cache: "reload"}))))
            .then(() => self.skipWaiting())
    );
});

// Supprime les anciennes versions de Grillou seulement : les autres jeux de la même adresse partagent cet espace
self.addEventListener("activate", function(event) {
    event.waitUntil(
        caches.keys()
            .then(noms => Promise.all(noms.filter(nom => nom.startsWith(PREFIXE) && nom != CACHE).map(nom => caches.delete(nom))))
            .then(() => self.clients.claim())
    );
});

// Le cache d'abord, le réseau ensuite ; ce qui vient du réseau est gardé. Sur localhost, l'inverse : un essai montre toujours les derniers fichiers
self.addEventListener("fetch", function(event) {
    if (event.request.method != "GET" || !event.request.url.startsWith(self.registration.scope)) {
        return;
    }
    event.respondWith(repondre(event));
});

async function repondre(event) {
    const cache = await caches.open(CACHE);
    const garde = await cache.match(event.request, {ignoreSearch: true});
    if (garde && ["localhost", "127.0.0.1"].includes(self.location.hostname)) {
        return fetch(event.request, {cache: "no-cache"}).catch(() => garde);
    }
    if (garde) {
        return garde;
    }
    const reponse = await fetch(event.request);
    if (reponse.status == 200) {
        event.waitUntil(cache.put(event.request, reponse.clone()));
    }
    return reponse;
}
