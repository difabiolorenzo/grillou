/*
 * Partie à plusieurs, en mode club : une suite de manches, une grille chacune, puis une finale facultative.
 * Avec élimination (« Les meilleurs ») : les derniers s'arrêtent après chaque manche, et les points repartent de zéro. Sans élimination (« Tout le monde ») : personne ne s'arrête et les points s'ajoutent.
 *
 * Le brouillon (memoire_club.brouillon) est la partie qu'on prépare (preparation.js) : {noms, elimination, manches, finale, grille_finale, regles, affichage}. affichage : ce que montre la fenêtre publique. lancerPartieClub en fait game.partie_club, la partie qu'on joue.
 * Une manche : {grille, continuent}. grille est au format de game.choix, ou vide pour une grille au hasard.
 */
var CLE_CLUB = "grillou_club";
var MANCHES_MAX = 7;

var memoire_club = null; // {brouillon, regles}, voir chargerClub
var club_refuse = false; // le navigateur refuse d'enregistrer

/* Manches */

// Combien de joueurs continuent après chaque manche, jusqu'au gagnant : 6 joueurs en 3 manches donnent 3, 2, 1
function calculerContinuent(joueurs, manches) {
    var liste = [];
    for (var i=1; i<=manches; i++) {
        var avant = liste.at(-1) ?? joueurs;
        var restantes = manches - i;
        liste.push(Math.min(avant - 1, Math.max(restantes + 1, Math.round(joueurs ** (restantes / manches)))));
    }
    return liste;
}

// Avec élimination, on perd au moins un joueur par manche
function getManchesMax(brouillon) {
    return brouillon.elimination ? Math.max(1, brouillon.noms.length - 1) : MANCHES_MAX;
}

function creerBrouillon() {
    var brouillon = {noms: [], elimination: true, manches: [], finale: true, grille_finale: "", regles: creerRegles("grillou"), affichage: {points: true, classement: true}};
    changerNombreManches(brouillon, 3);
    return brouillon;
}

// Les grilles déjà choisies restent à leur place
function changerNombreManches(brouillon, nombre) {
    nombre = Math.min(getManchesMax(brouillon), Math.max(1, nombre));
    var joueurs = Math.max(JOUEURS_MIN, brouillon.noms.length);
    var continuent = brouillon.elimination ? calculerContinuent(joueurs, nombre) : Array(nombre).fill(joueurs);
    brouillon.manches = continuent.map((n, i) => ({grille: brouillon.manches[i]?.grille || "", continuent: n}));
}

function changerElimination(brouillon, elimination) {
    brouillon.elimination = elimination;
    changerNombreManches(brouillon, 3);
}

// Un joueur de plus ou de moins : trois manches si possible, ou le nombre déjà choisi
function changerJoueurs(brouillon, noms) {
    var automatique = brouillon.manches.length == Math.min(3, getManchesMax(brouillon));
    brouillon.noms = noms;
    changerNombreManches(brouillon, automatique ? 3 : brouillon.manches.length);
}

// Les manches suivantes s'adaptent : chacune perd au moins un joueur
function changerContinuent(brouillon, place, nombre) {
    var manches = brouillon.manches;
    var avant = place == 0 ? brouillon.noms.length : manches[place - 1].continuent;
    manches[place].continuent = Math.min(avant - 1, Math.max(manches.length - place, nombre));
    for (var i=place+1; i<manches.length; i++) {
        manches[i].continuent = Math.min(manches[i].continuent, manches[i-1].continuent - 1);
    }
}

// En minutes
function getDureeEstimee(brouillon) {
    return brouillon.manches.length * 12 + (brouillon.finale ? 4 : 0);
}

// Raison de ne pas pouvoir lancer la partie, ou ""
function verifierBrouillon(brouillon) {
    var manquants = JOUEURS_MIN - brouillon.noms.length;
    return manquants > 0 ? `Il manque ${compter(manquants, "joueur")}.` : "";
}

/* Partie en cours */

// choix, finales : grilles que le hasard peut donner, les plus utiles d'abord. Aucune ne revient deux fois tant qu'il en reste
function lancerPartieClub(brouillon, choix, finales) {
    var prises = brouillon.manches.map(m => m.grille).filter(grille => grille);
    var manches = brouillon.manches.map(function(manche) {
        var grille = manche.grille;
        if (!grille) {
            grille = choix.find(c => !prises.includes(c)) ?? choix[0];
            prises.push(grille);
        }
        return {grille: grille, continuent: manche.continuent};
    });
    game.partie_club = {
        joueurs: brouillon.noms.map(creerJoueur),
        elimination: brouillon.elimination,
        manches: manches,
        manche: 0, // place dans manches
        finale: brouillon.finale,
        grille_finale: brouillon.grille_finale || finales[0],
        regles: lireRegles(brouillon.regles), // une copie : le brouillon peut changer pendant la partie
        affichage: {...brouillon.affichage},
        brouillon: lireBrouillon(brouillon), // pour rejouer avec les mêmes joueurs
        fini: false // toutes les manches sont jouées
    };
}

// Joueurs qui continuent après la manche, d'après le classement. Après la dernière, seul le premier : il gagne, ou joue la finale
function getQualifies(partie) {
    var classes = classerJoueurs(getJoueursEnJeu(partie.joueurs));
    var derniere = partie.manche == partie.manches.length - 1;
    return classes.slice(0, derniere ? 1 : partie.elimination ? partie.manches[partie.manche].continuent : classes.length);
}

// qualifies : facultatif, quand l'opérateur change qui continue
function terminerManche(partie, qualifies) {
    qualifies = qualifies || getQualifies(partie);
    var enJeu = getJoueursEnJeu(partie.joueurs);
    partie.fini = partie.manche == partie.manches.length - 1;
    enJeu.forEach(function(joueur) {
        joueur.erreur = false;
        if (!qualifies.includes(joueur)) {
            joueur.manche_arret = partie.manche + 1;
        } else if (partie.elimination && !partie.fini) {
            joueur.score = 0;
            joueur.arrivee = 0;
        }
    });
    if (!partie.fini) {
        limiterContinuent(partie, qualifies.length);
        partie.manche++;
    }
}

// joueurs : ceux de la manche suivante. S'ils sont moins nombreux que prévu, chaque manche en arrête quand même au moins un
function limiterContinuent(partie, joueurs) {
    if (!partie.elimination) {
        return;
    }
    partie.manches.slice(partie.manche + 1).forEach(function(manche) {
        manche.continuent = joueurs = Math.min(manche.continuent, joueurs - 1);
    });
}

// Le gagnant, puis les joueurs arrêtés le plus tard. Dans une même manche, les points comptent
function getClassementFinal(partie) {
    var manche = joueur => joueur.manche_arret ?? Infinity;
    return classerJoueurs(partie.joueurs).sort((a, b) => manche(a) == manche(b) ? 0 : manche(b) - manche(a));
}

/* Enregistrement */

function chargerClub() {
    if (memoire_club) {
        return;
    }
    try {
        var donnees = JSON.parse(localStorage.getItem(CLE_CLUB)) || {};
    } catch (erreur) {
        donnees = {}; // stockage refusé par le navigateur, ou contenu illisible
    }
    memoire_club = {
        brouillon: lireBrouillon(donnees.brouillon),
        regles: Array.isArray(donnees.regles) ? donnees.regles.map(lireRegles).filter(r => r.nom) : []
    };
}

function enregistrerClub() {
    try {
        localStorage.setItem(CLE_CLUB, JSON.stringify(memoire_club));
        club_refuse = false;
    } catch (erreur) {
        club_refuse = true; // la partie se prépare quand même, jusqu'à la fermeture du jeu
    }
}

function lireNoms(donnees) {
    var noms = [];
    (Array.isArray(donnees) ? donnees : []).forEach(function(nom) {
        if (typeof nom == "string" && noms.length < JOUEURS_MAX && !noms.includes(nettoyerNom(nom)) && nettoyerNom(nom)) {
            noms.push(nettoyerNom(nom));
        }
    });
    return noms;
}

function lireBrouillon(donnees) {
    var brouillon = creerBrouillon();
    if (!donnees || typeof donnees != "object") {
        return brouillon;
    }
    brouillon.noms = lireNoms(donnees.noms);
    brouillon.elimination = donnees.elimination !== false;
    brouillon.finale = donnees.finale !== false;
    brouillon.grille_finale = typeof donnees.grille_finale == "string" ? donnees.grille_finale : "";
    brouillon.regles = lireRegles(donnees.regles);
    Object.keys(brouillon.affichage).forEach(nom => brouillon.affichage[nom] = donnees.affichage?.[nom] !== false);
    var manches = Array.isArray(donnees.manches) ? donnees.manches : [];
    changerNombreManches(brouillon, manches.length || 3);
    brouillon.manches.forEach(function(manche, i) {
        manche.grille = typeof manches[i]?.grille == "string" ? manches[i].grille : "";
        if (brouillon.elimination && brouillon.noms.length >= JOUEURS_MIN && Number.isInteger(manches[i]?.continuent)) {
            changerContinuent(brouillon, i, manches[i].continuent);
        }
    });
    return brouillon;
}

// Un nom déjà pris remplace les règles de ce nom
function enregistrerRegles(regles, nom) {
    var copie = lireRegles({...regles, nom: nettoyerNom(nom)});
    memoire_club.regles = [...memoire_club.regles.filter(r => r.nom != copie.nom), copie];
    enregistrerClub();
}

function oublierRegles(nom) {
    memoire_club.regles = memoire_club.regles.filter(r => r.nom != nom);
    enregistrerClub();
}
