/*
 * Joueurs d'une partie à plusieurs, en mode club : 2 à 8, chacun avec son nom, ses points et son état.
 * La liste est dans game.partie_club.joueurs, voir club/manches.js.
 */
var JOUEURS_MIN = 2;
var JOUEURS_MAX = 8;
var NOM_MAX = 16; // lettres d'un nom : au-delà, il ne tient plus à huit joueurs

function creerJoueur(nom) {
    return {
        nom: nom,
        score: 0,
        arrivee: 0, // ordre d'arrivée à ce score : à égalité, le plus petit passe devant
        erreur: false, // s'est trompé sur la question en cours, il ne peut plus y répondre
        manche_arret: null // manche, à partir de 1, après laquelle il s'est arrêté
    };
}

function nettoyerNom(nom) {
    return nom.trim().replace(/\s+/g, " ").slice(0, NOM_MAX).trim();
}

// Sans tenir compte des majuscules ni des accents
function estMemeNom(a, b) {
    return a.localeCompare(b, "fr", {sensitivity: "base"}) == 0;
}

// Raison de refuser un nom, ou "". place : joueur renommé, qui ne se compare pas à lui-même
function verifierNom(nom, noms, place) {
    var propre = nettoyerNom(nom);
    if (!propre) {
        return "Écrivez un nom.";
    }
    if (noms.some((autre, i) => i != place && estMemeNom(autre, propre))) {
        return `${propre} joue déjà.`;
    }
    if (place == undefined && noms.length >= JOUEURS_MAX) {
        return `${JOUEURS_MAX} joueurs au maximum.`;
    }
    return "";
}

/* Points */

function changerScore(joueurs, joueur, score) {
    if (score == joueur.score) {
        return;
    }
    joueur.score = score;
    joueur.arrivee = Math.max(...joueurs.map(j => j.arrivee)) + 1;
}

// Points du Grand saut manqué, pour chaque adversaire : partagés, ou tous à chacun. Un partage qui ne tombe pas juste est arrondi au point supérieur
function getPointsParAdversaire(points, adversaires, partages) {
    return partages && adversaires > 0 ? Math.ceil(points / adversaires) : points;
}

// joueur a manqué le Grand saut : ses adversaires encore en jeu reçoivent les points
function donnerPointsSautManque(joueurs, joueur, points, partages) {
    var adversaires = getJoueursEnJeu(joueurs).filter(j => j != joueur);
    var gain = getPointsParAdversaire(points, adversaires.length, partages);
    if (gain == 0 || adversaires.length == 0) {
        return;
    }
    // Ils les reçoivent au même moment
    var rang = Math.max(...joueurs.map(j => j.arrivee)) + 1;
    adversaires.forEach(function(j) {
        j.score += gain;
        j.arrivee = rang;
    });
}

/* Classement */

function getJoueursEnJeu(joueurs) {
    return joueurs.filter(j => j.manche_arret == null);
}

// Le plus de points d'abord ; à égalité, le premier arrivé à son score. Le tri garde l'ordre d'inscription pour le reste
function classerJoueurs(joueurs) {
    return [...joueurs].sort((a, b) => b.score - a.score || a.arrivee - b.arrivee);
}
