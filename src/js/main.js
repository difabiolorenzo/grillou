game = {
    questions: [],
    mots: [],
    grilles: [],
    finales: [],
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

// grille : valeur à choisir dans la liste des grilles, facultative
function switchMode(mode, grille) {
    stopPartie();
    jouerSon(mode == "menu" ? "titre" : "volet");

    // Changement affichage grille
    if (mode == "menu") {
        game.mode = "menu";
        showMenu();
    } else if (mode == "making") {
        game.mode = "making";

        openCreation();
    } else {
        game.mode = "game";
        fillGridChoice(grille);
        startGameGrid();
    }  

    var menu_view = document.getElementById("menu_view");
    var making_view = document.getElementById("making_view");
    var game_view = document.getElementById("game_view");

    menu_view.style.display = "none";
    making_view.style.display = "none";
    game_view.style.display = "none";

    // Affichage de la vue du mode choisi
    if (mode == "menu") {
        menu_view.style.display = "";
    } else if (mode == "making") {
        making_view.style.display = "";
    } else {
        game_view.style.display = "";
    }    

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
