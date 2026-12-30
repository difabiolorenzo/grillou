game = {
    questions: [],
    mots: [],
    grilles: [],
    finales: [],
    choix: "0", // grille à jouer, voir getGrille (grille.js)
    partie: null, // état de la partie en cours, voir partie.js
    grille_en_cours: [],
    question_en_cours: null,
    mot_en_cours: null // place dans grille_en_cours du mot dont la définition est affichée
};

function init() {
    if (vue_publique) {
        initPublique();
        return;
    }
    initRegie();
    switchMode("menu");
    fermerEnDehors();
    initSaisie();
    initClavier();
    showBoutonSon();
    bouton_son.addEventListener("mousedown", event => event.preventDefault()); // le champ de réponse garde le focus
    [partie_reponse, creation_mot].forEach(champ => champ.addEventListener("input", () => jouerSon("touche")));
    installerHorsLigne();
}

// Jeu sans réseau et installable, voir sw.js. Impossible quand index.html est ouvert depuis un fichier
async function installerHorsLigne() {
    if (!location.protocol.startsWith("http")) {
        return;
    }
    try {
        await navigator.serviceWorker.register("./sw.js");
    } catch (erreur) {
        // Refusé par le navigateur : le jeu marche quand même, avec le réseau
    }
}

// grille : grille à jouer, au format de game.choix, facultative
function switchMode(mode, grille) {
    stopPartie();
    game.mode = mode;

    if (mode == "menu") {
        showMenu();
    } else if (mode == "making") {
        openCreation();
    } else {
        game.choix = grille || game.choix;
        verifierChoix();
        startGameGrid();
    }
    jouerSon(mode == "menu" ? "titre" : "volet"); // après startGameGrid, qui coupe les sons de la partie précédente

    ["menu", "making", "game"].forEach(function(vue) {
        document.getElementById(`${vue}_view`).style.display = vue == mode ? "" : "none";
    });

    // Le bouton du son suit la vue
    document.getElementById(`${mode}_view`).prepend(bouton_son);

    // Le clavier intégré suit la vue, dont il prend les dimensions
    document.getElementById(mode == "making" ? "making_view" : "game_view").append(clavier);
    showClavier();
    window.scrollTo(0, 0);
}

// « Comment jouer ? » est mis en avant tant que le joueur n'a terminé aucune partie
function showMenu() {
    chargerParties();
    menu_aide.classList.toggle("nouveau", parties_jouees.length == 0);
}

/* Crédits */

async function openCredits() {
    credits.showModal();
    // La version vient du nom de la mémoire du jeu, voir sw.js : rien à afficher quand index.html est ouvert depuis un fichier
    try {
        var versions = (await caches.keys()).filter(nom => nom.startsWith("grillou-v")).map(nom => +nom.slice(9));
    } catch (erreur) {
        versions = [];
    }
    credits_version.hidden = versions.length == 0;
    credits_version.textContent = `Version ${Math.max(...versions)}`;
}
