/*
 * Règles d'une partie à plusieurs, en mode club : trois modèles, et dix réglages qui les personnalisent.
 * Des règles gardent leur modèle de départ : {modele, nom, valeurs}. nom reste vide, sauf pour des règles enregistrées par le joueur.
 * partie.js lit les valeurs avec getRegles().
 */
var MODELES = {
    grillou: {
        nom: "Grillou",
        detail: "Les règles habituelles du jeu",
        valeurs: {
            rapide: true, // le plus rapide répond ; sinon, chacun son tour
            relance: true, // après une erreur, les autres peuvent répondre ; sinon, on passe à la suite
            temps_question: 20,
            temps_reponse: 5, // pour répondre, une fois la main prise
            mot_rejouable: true, // un mot manqué reste jouable ; sinon, il est perdu
            premier_mot: true, // un mot est offert, sans points
            temps_mot: 15,
            questions: 12, // nombre maximum par grille
            saut: true, // Grand saut autorisé
            saut_partage: true // Grand saut manqué : points partagés entre les adversaires ; sinon, tous à chacun
        }
    }
};

MODELES.emission = {
    nom: "Émission",
    detail: "10 s par mot, pas de mot offert, Grand saut manqué : tous les points à chacun",
    valeurs: {...MODELES.grillou.valeurs, temps_mot: 10, premier_mot: false, saut_partage: false}
};

MODELES.tour = {
    nom: "Chacun son tour",
    detail: "Pas de rapidité, et 30 s par question",
    valeurs: {...MODELES.grillou.valeurs, rapide: false, temps_question: 30}
};

// Le plus petit nombre, le plus grand, et le pas des boutons − et +
var BORNES_REGLES = {
    temps_question: [10, 60, 5],
    temps_reponse: [3, 20, 1],
    temps_mot: [5, 60, 5],
    questions: [6, 20, 1]
};

function creerRegles(modele) {
    return {modele: modele, nom: "", valeurs: {...MODELES[modele].valeurs}};
}

function limiterRegle(cle, nombre) {
    var [min, max] = BORNES_REGLES[cle];
    return Math.min(max, Math.max(min, Math.round(nombre)));
}

function changerRegle(regles, cle, valeur) {
    regles.valeurs[cle] = cle in BORNES_REGLES ? limiterRegle(cle, valeur) : valeur;
}

// Réglages qui ne suivent plus le modèle : aucun, et les règles sont celles du modèle
function getReglagesChanges(regles) {
    var modele = MODELES[regles.modele].valeurs;
    return Object.keys(modele).filter(cle => regles.valeurs[cle] != modele[cle]);
}

function getNomRegles(regles) {
    return regles.nom || (getReglagesChanges(regles).length == 0 ? MODELES[regles.modele].nom : "Règles personnalisées");
}

// Relit des règles enregistrées : une valeur absente ou inattendue reprend celle du modèle
function lireRegles(donnees) {
    var regles = creerRegles(Object.hasOwn(MODELES, donnees?.modele) ? donnees.modele : "grillou");
    regles.nom = typeof donnees?.nom == "string" ? donnees.nom : "";
    Object.keys(regles.valeurs).forEach(function(cle) {
        var valeur = donnees?.valeurs?.[cle];
        if (typeof valeur == typeof regles.valeurs[cle] && !Number.isNaN(valeur)) {
            changerRegle(regles, cle, valeur);
        }
    });
    return regles;
}
