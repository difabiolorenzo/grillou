/*
 * Grilles créées par le joueur : enregistrement dans le navigateur (localStorage), et code pour les copier ou les importer.
 * Elles ont le même format que game.grilles et sont dans creation.grilles, voir creation.js.
 */

/* Enregistrement */

function chargerCreations() {
    if (creation.grilles && !creation.perimee) {
        return;
    }
    var ouverte = creation.ouverte;
    var titre = creation.grilles && getCreation().titre;
    var choisie = creation.grilles && game.choix.startsWith("perso_") && getSelectedGrille().titre;
    try {
        var donnees = JSON.parse(localStorage.getItem(CREATION.cle));
        creation.grilles = donnees.grilles;
        creation.ouverte = donnees.ouverte;
    } catch (erreur) {
        // Rien d'enregistré, ou stockage refusé par le navigateur
    }
    if (!Array.isArray(creation.grilles) || creation.grilles.length == 0) {
        creation.grilles = [];
        ajouterGrille();
    }
    if (!creation.grilles[creation.ouverte]) {
        creation.ouverte = 0;
    }
    if (creation.perimee) {
        creation.perimee = false;
        // Cet onglet reste sur sa grille, même si l'autre en a ouvert ou supprimé une
        var place = creation.grilles[ouverte]?.titre == titre ? ouverte : creation.grilles.findIndex(grille => grille.titre == titre);
        if (place >= 0) {
            creation.ouverte = place;
        }
        if (choisie && getSelectedGrille()?.titre != choisie) {
            oublierChoix();
        }
        creation.historique = [];
        creation.annules = [];
        if (creation.saisie && creation.saisie.index != null) {
            viderSaisie("Vos grilles ont changé dans un autre onglet."); // le mot modifié a pu bouger ou disparaître
        }
    }
}

// Un autre onglet a enregistré des grilles : les relire avant d'enregistrer ici, sinon les siennes seraient effacées
// Pendant une partie, elles sont relues à la sortie : la grille jouée ne doit pas changer. L'écran de sélection et la préparation ne s'ouvrent qu'avant une partie ou une fois qu'elle est finie
addEventListener("storage", function(event) {
    if (event.key != CREATION.cle || !creation.grilles || creation.panne) {
        return;
    }
    creation.perimee = true;
    if (game.mode == "game" && !selection.open && !preparation.open) {
        return;
    }
    chargerCreations();
    if (game.mode == "making") {
        showCreation();
    }
    if (creation_reglages.open) {
        showReglages();
    }
    if (parametres.open) {
        showParametres();
    }
    if (selection.open) {
        preparerSelection();
    }
    if (preparation.open) {
        preparation_grille.close();
        showPreparation();
    }
    if (bibliotheque.open) {
        showCreees();
    }
});

function enregistrerCreations() {
    try {
        localStorage.setItem(CREATION.cle, JSON.stringify({ouverte: creation.ouverte, grilles: creation.grilles}));
        creation.panne = "";
        protegerCreations();
    } catch (erreur) {
        creation.panne = "Le navigateur refuse d'enregistrer : copiez le code de la grille avant de quitter.";
    }
}

// Demande au navigateur de ne pas effacer les grilles : sans cela, Safari le fait après 7 jours sans visite. Il peut refuser, surtout si le jeu n'est pas installé
function protegerCreations() {
    if (!creation.protegee && navigator.storage?.persist) {
        creation.protegee = true;
        navigator.storage.persist().catch(() => {});
    }
}

function getCreation() {
    return creation.grilles[creation.ouverte];
}

function ajouterGrille(grille) {
    var numero = 1;
    while (creation.grilles.some(g => g.titre == "Ma grille " + numero)) {
        numero++;
    }
    creation.grilles.push(grille || {titre: "Ma grille " + numero, niveau: 1, mots: []});
    creation.ouverte = creation.grilles.length - 1;
}

function estJouable(grille) {
    return grille.mots.length >= 2 && grille.mots.every(m => m.definition);
}

/* Code d'une grille */

// Même présentation que src/js/data/grilles.js, pour y coller la grille
function getCode(grille) {
    var mots = grille.mots.map(m => "        " + JSON.stringify({mot: m.mot, y: m.y, x: m.x, orientation: m.orientation, definition: m.definition}));
    return `    {"titre":${JSON.stringify(grille.titre)},"niveau":${grille.niveau},"mots":[\n${mots.join(",\n")}\n    ]}`;
}

// Lit une ou plusieurs grilles, séparées par des virgules, entre crochets ou non
function lireGrilles(texte) {
    try {
        var donnees = JSON.parse("[" + texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1) + "]");
    } catch (erreur) {
        donnees = [];
    }
    if (donnees.length == 0) {
        throw new Error("Ce code n'est pas celui d'une grille. Vérifiez qu'il est entier.");
    }
    return donnees.map(lireGrille);
}

// Contrôle une grille venue d'ailleurs avant de l'accepter
function lireGrille(donnees) {
    if (!Array.isArray(donnees.mots)) {
        throw new Error("Ce code ne contient pas de mots.");
    }
    var grille = {titre: String(donnees.titre || "Sans titre"), niveau: [1, 2, 3].includes(donnees.niveau) ? donnees.niveau : 1, mots: []};
    donnees.mots.forEach(function(m) {
        var mot = {mot: normaliser(String(m.mot)), y: m.y, x: m.x, orientation: m.orientation, definition: String(m.definition || "")};
        var valable = mot.mot.length >= 2 && ["h", "v"].includes(mot.orientation) && [mot.y, mot.x].every(n => Number.isInteger(n) && n >= 0 && n < CREATION.taille);
        var erreur = valable ? verifierPlace(mot, occuper(grille.mots)).erreur : "Sa position n'est pas valable.";
        if (erreur) {
            throw new Error(`Grille refusée à cause de ${mot.mot}. ${erreur}`);
        }
        grille.mots.push(mot);
    });
    return grille;
}
