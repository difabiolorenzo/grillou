/*
 * Réglages du jeu : ceux de la fenêtre Paramètres du menu principal, et ceux de la partie (difficulté, premier mot offert, chrono, écriture des mots), qui se choisissent dans l'écran de sélection (selection.js).
 * Les choix sont dans reglages et enregistrés dans le navigateur (localStorage) à chaque changement.
 * Les temps et l'objectif de chaque difficulté sont dans REGLES (partie.js).
 */
var CLE_REGLAGES = "grillou_reglages";

var reglages = {
    difficulte: 2, // 1 facile, 2 normal, 3 difficile
    premier_mot: true, // un mot est offert au début d'une grille
    sans_chrono: false, // l'interrupteur affiche l'inverse, « Chrono » ; ce nom reste, pour les choix déjà enregistrés
    ecriture: "deux", // mots du Grand saut et de la finale : "cases" (une liste, une case par lettre), "champ" (un champ libre) ou "deux"
    sons: true,
    saut_connu: false, // le premier Grand saut a été confirmé, voir demanderSaut (partie.js)
    club: false, // fenêtre publique et régie, voir club/regie.js
    griser: true, // la grille du public pâlit pendant la recherche d'une lettre, voir club/regie.js
    contraste: null, // true ou false ; null tant que le joueur n'a rien choisi : le réglage de l'appareil décide
    animations: "" // completes, rapides ou aucune ; vide tant que le joueur n'a rien choisi : le réglage de l'appareil décide
};

var mouvement_reduit = matchMedia("(prefers-reduced-motion: reduce)");
var contraste_appareil = matchMedia("(prefers-contrast: more)");

function chargerReglages() {
    try {
        var donnees = JSON.parse(localStorage.getItem(CLE_REGLAGES)) || {};
    } catch (erreur) {
        donnees = {}; // stockage refusé par le navigateur, ou contenu illisible
    }
    if ([1, 2, 3].includes(donnees.difficulte)) {
        reglages.difficulte = donnees.difficulte;
    }
    reglages.premier_mot = donnees.premier_mot !== false;
    reglages.sans_chrono = donnees.sans_chrono === true;
    if (["cases", "champ", "deux"].includes(donnees.ecriture)) {
        reglages.ecriture = donnees.ecriture;
    }
    reglages.sons = donnees.sons !== false;
    reglages.saut_connu = donnees.saut_connu === true;
    reglages.club = donnees.club === true;
    reglages.griser = donnees.griser !== false;
    if (typeof donnees.contraste == "boolean") {
        reglages.contraste = donnees.contraste;
    }
    if (["completes", "rapides", "aucune"].includes(donnees.animations)) {
        reglages.animations = donnees.animations;
    }
}

function changerReglage(nom, valeur) {
    reglages[nom] = valeur;
    try {
        localStorage.setItem(CLE_REGLAGES, JSON.stringify(reglages));
    } catch (erreur) {
        // Le choix vaut quand même jusqu'à la fermeture du jeu
    }
    appliquerAffichage();
    if (parametres.open) {
        showParametres();
    }
    if (selection.open) {
        showRegles();
    }
}

// Un exemple quand on les active, le silence tout de suite quand on les coupe
function changerSons(actifs) {
    changerReglage("sons", actifs);
    showBoutonSon();
    actifs ? jouerSon("juste") : couperSons();
}

// Bouton haut-parleur du menu, du jeu et de la création
function showBoutonSon() {
    bouton_son.setAttribute("aria-checked", reglages.sons);
    bouton_son.title = reglages.sons ? "Couper le son" : "Remettre le son";
}

/* Contraste et animations */

function getContraste() {
    return reglages.contraste ?? contraste_appareil.matches;
}

function getAnimations() {
    return reglages.animations || (mouvement_reduit.matches ? "aucune" : "completes");
}

// Attributs lus par base.css
function appliquerAffichage() {
    document.documentElement.dataset.contraste = getContraste() ? "eleve" : "normal";
    document.documentElement.dataset.animations = getAnimations();
}

// Multiplie les attentes liées aux animations ; à garder égal à --vitesse (base.css)
function getVitesse() {
    return {completes: 1, rapides: .4, aucune: 0}[getAnimations()];
}

/* Fenêtre */

function openParametres() {
    chargerCreations();
    ouvrirImport("parametres", false);
    showParametres();
    parametres.showModal();
}

function showParametres(message) {
    parametres.querySelector(`[name=animations][value="${getAnimations()}"]`).checked = true;
    parametres_sons.checked = reglages.sons;
    parametres_contraste.checked = getContraste();

    var nombre = getGrillesRemplies().length;
    parametres_compte.textContent = nombre == 0
        ? "Aucune grille créée sur cet appareil."
        : `${compter(nombre, "grille")}, sur cet appareil seulement. ${nombre > 1 ? "Copiez-les pour les" : "Copiez-la pour la"} garder ailleurs. Un navigateur peut effacer un jeu resté longtemps sans visite : installer Grillou réduit ce risque.`;
    parametres_copier.disabled = nombre == 0;
    parametres_effacer.disabled = nombre == 0;
    parametres_effacer.textContent = "Effacer toutes mes grilles";
    parametres_info.textContent = message || "";
    if (message) {
        parametres_info.scrollIntoView({block: "nearest"});
    }
}

/* Mes grilles */

function getGrillesRemplies() {
    return creation.grilles.filter(grille => grille.mots.length > 0);
}

function exporterGrilles() {
    var grilles = getGrillesRemplies();
    var code = "[\n" + grilles.map(getCode).join(",\n") + "\n]";
    copierTexte("parametres", code).then(
        () => showParametres(`Code de ${compter(grilles.length, "grille")} copié. Gardez-le dans une note, ou importez-le dans Grillou sur un autre appareil.`),
        () => showParametres("Copie refusée : sélectionnez le code et copiez-le.")
    );
}

// Ajoute les grilles du code à celles de l'appareil, sans doubler celles qui y sont déjà
function importerGrilles() {
    try {
        var lues = lireGrilles(parametres_code.value);
    } catch (erreur) {
        showParametres(erreur.message);
        return;
    }
    var ouverte = creation.ouverte;
    var connues = new Set(creation.grilles.map(getCode));
    var nouvelles = lues.filter(grille => !connues.has(getCode(grille)));
    nouvelles.forEach(grille => ajouterGrille(grille));
    creation.ouverte = ouverte; // la grille en cours de création reste ouverte
    enregistrerCreations();
    ouvrirImport("parametres", false);
    showParametres(creation.panne
        || (nouvelles.length == 0 ? "Vous avez déjà ces grilles." : `${compter(nouvelles.length, "grille")} de plus dans vos grilles.`));
}

// Demande un second appui, car les grilles effacées ne reviennent pas
function effacerGrilles() {
    if (parametres_effacer.textContent != "Confirmer : tout effacer") {
        parametres_effacer.textContent = "Confirmer : tout effacer";
        return;
    }
    creation.grilles = [];
    oublierChoix();
    ajouterGrille();
    ouvrirGrille(creation.ouverte);
    showParametres(creation.panne || "Toutes vos grilles sont effacées.");
}

chargerReglages();
appliquerAffichage();
mouvement_reduit.addEventListener("change", appliquerAffichage);
contraste_appareil.addEventListener("change", appliquerAffichage);
