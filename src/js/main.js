game = {
    questions: [],
    mots: [],
    grilles: [],
    finales: [],
    choix: "0", // grille à jouer, voir getGrille (grille.js)
    partie: null, // état de la partie en cours, voir partie.js
    partie_club: null, // partie à plusieurs en cours, voir club/manches.js ; null quand on joue seul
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
    menu_version.textContent = credits_version.textContent = `Version ${VERSION}`;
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
    // Le jeu s'ouvre avec la version gardée. Quand une nouvelle vient d'arriver, le menu se recharge pour la montrer ; ailleurs, elle attend la prochaine ouverture
    if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener("controllerchange", () => game.mode == "menu" && !document.querySelector("dialog[open]") && location.reload());
    }
    try {
        await navigator.serviceWorker.register("./sw.js", {updateViaCache: "none"}); // version.js, lu par sw.js, est toujours relu sur le serveur
    } catch (erreur) {
        // Refusé par le navigateur : le jeu marche quand même, avec le réseau
    }
}

// grille : grille à jouer, au format de game.choix, facultative ; reprendre : true pour continuer la partie commencée sur cette grille, ou une partie à plusieurs enregistrée, voir reprise.js ; partie_club : partie à plusieurs, voir club/preparation.js
function switchMode(mode, grille, reprendre, partie_club) {
    enregistrerEnCours(); // la partie quittée pourra être reprise
    stopPartie();
    game.mode = mode;
    game.partie_club = partie_club || null; // sinon, une grille jouée seul suivrait ses règles

    if (mode == "menu") {
        showMenu();
    } else if (mode == "making") {
        openCreation();
    } else {
        game.choix = grille || game.choix;
        verifierChoix();
        chargerEnCours();
        var reprise = reprendre === true ? getReprise(game.choix) : reprendre;
        reprise ? reprendreGrille(reprise) : startGameGrid();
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

// « Comment jouer ? » est mis en avant tant que le joueur n'a terminé aucune partie, et « Reprendre » apparaît s'il en a commencé une
function showMenu() {
    chargerParties();
    chargerCreations();
    var choix = getDerniereReprise();
    menu_reprendre.hidden = !choix;
    menu_reprendre.textContent = choix ? `Reprendre « ${getTitreGrille(choix)} »` : "";
    menu_reprendre.onclick = () => switchMode("game", choix, true);
    // En mode club, la partie à plusieurs passe devant
    var club = reglages.club && getRepriseClub();
    if (club) {
        menu_reprendre.hidden = false;
        menu_reprendre.textContent = "Reprendre la partie à plusieurs";
        menu_reprendre.onclick = () => switchMode("game", club.choix, club, club.partie_club);
    }
    menu_aide.classList.toggle("nouveau", parties_jouees.length == 0);
}
