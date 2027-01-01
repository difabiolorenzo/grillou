/*
 * Parties commencées et pas finies : elles sont enregistrées dans le navigateur (localStorage) à chaque étape, et quand le joueur quitte la grille ou la page. La fin d'une partie efface la sienne.
 * Une partie par grille, la dernière jouée d'abord. La partie à plusieurs est à part, avec toutes ses manches : il n'y en a qu'une, et en lancer une autre l'efface.
 * Tout nouvel état de la partie doit être ajouté à enregistrerEnCours et à reprendreGrille.
 */
var CLE_EN_COURS = "grillou_en_cours";
var CLE_CLUB_EN_COURS = "grillou_club_en_cours";
var EN_COURS_GARDEES = 30;

var en_cours = [];

function chargerEnCours() {
    try {
        var donnees = JSON.parse(localStorage.getItem(CLE_EN_COURS));
    } catch (erreur) {
        donnees = null; // stockage refusé par le navigateur, ou contenu illisible
    }
    en_cours = Array.isArray(donnees) ? donnees : [];
}

// Appelée à la fin de setEtape. Pendant une animation d'attente, l'étape d'avant reste enregistrée
function enregistrerEnCours() {
    var partie = game.partie;
    if (game.mode != "game" || partie.etape == "attente") {
        return;
    }
    if (partie.club) {
        enregistrerClubEnCours(partie);
        return;
    }
    chargerEnCours();
    var cle = getClePartie(getSelectedGrille());
    en_cours = en_cours.filter(r => r.cle != cle);
    if (partie.etape != "fin") {
        en_cours.unshift({
            cle: cle,
            regles: {difficulte: reglages.difficulte, premier_mot: reglages.premier_mot, sans_chrono: reglages.sans_chrono, ecriture: reglages.ecriture},
            ...creerReprise(partie)
        });
    }
    en_cours.length = Math.min(en_cours.length, EN_COURS_GARDEES);
    ecrireEnCours(CLE_EN_COURS, en_cours);
}

function ecrireEnCours(cle, donnees) {
    try {
        donnees ? localStorage.setItem(cle, JSON.stringify(donnees)) : localStorage.removeItem(cle);
    } catch (erreur) {
        // Stockage refusé : la partie continue, mais ne pourra pas être reprise
    }
}

function creerReprise(partie) {
    return {
        etape: partie.etape,
        texte: partie_etape.textContent,
        temps: partie_chrono.classList.contains("actif") ? partie.temps : null, // null : le chrono de l'étape n'est pas encore parti
        score: partie.score,
        points_saut: partie.points_saut,
        liste_saut: partie.liste_saut,
        questions: partie.questions.map(getCleQuestion),
        question: game.question_en_cours && getCleQuestion(game.question_en_cours),
        mot: game.mot_en_cours,
        trouves: [...partie.trouves],
        manques: [...partie.manques],
        lettres: partie.lettres,
        cases: game.grille_en_cours.map((mot, id) => getWordCells(id).map(cell => cell.classList.contains("cell_white"))), // lettres découvertes de chaque mot
        saisie: Object.fromEntries([...game_grid.querySelectorAll("[data-saisie]")].map(cell => [cell.id, cell.dataset.saisie])) // lettres écrites, pas encore validées
    };
}

/* Partie à plusieurs */

function getGrillesClub(club) {
    return [...club.manches.map(manche => manche.grille), club.grille_finale];
}

function placerGrilles(club, choix) {
    club.manches.forEach((manche, i) => manche.grille = choix[i]);
    club.grille_finale = choix.at(-1);
}

function enregistrerClubEnCours(partie) {
    var club = partie.club;
    var finie = partie.etape == "fin" && (partie.finale != undefined || (club.manche == club.manches.length - 1 && !club.finale));
    ecrireEnCours(CLE_CLUB_EN_COURS, finie ? null : {
        ...creerReprise(partie),
        choix: game.choix,
        cles: getGrillesClub(club).map(choix => getClePartie(getGrille(choix))),
        cles_brouillon: getGrillesClub(club.brouillon).map(choix => choix && getClePartie(getGrille(choix))), // vide : grille au hasard
        partie_club: club,
        bilan: definition_question.textContent,
        main: partie.main,
        tour: partie.tour,
        temps_question: partie.temps_question,
        qualifies: partie.qualifies
    });
}

// Partie à plusieurs commencée, ou null. Une grille créée a pu changer de place : elle est retrouvée par ses mots. Si elle n'existe plus, la partie non plus
function getRepriseClub() {
    try {
        var reprise = JSON.parse(localStorage.getItem(CLE_CLUB_EN_COURS));
        var club = reprise.partie_club;
        var places = new Map(["perso", "finale", "jeu"].flatMap(getChoix).map(choix => [getClePartie(getGrille(choix)), choix]));
        var choix = reprise.cles.map(cle => places.get(cle));
        if (choix.includes(undefined)) {
            return null;
        }
        placerGrilles(club, choix);
        placerGrilles(club.brouillon, reprise.cles_brouillon.map(cle => places.get(cle) || "")); // pour « Rejouer avec les mêmes joueurs »
        reprise.choix = club.fini ? club.grille_finale : club.manches[club.manche].grille;
        return reprise;
    } catch (erreur) {
        return null; // aucune partie, ou contenu illisible
    }
}

// Le temps qui reste et les lettres écrites changent entre deux étapes. Un téléphone peut fermer une page cachée sans prévenir
addEventListener("pagehide", enregistrerEnCours);
addEventListener("visibilitychange", () => document.hidden && enregistrerEnCours());

/* Reprise */

// Partie commencée sur une grille, au format de game.choix, ou undefined
function getReprise(choix) {
    var cle = getClePartie(getGrille(choix));
    return en_cours.find(r => r.cle == cle);
}

// Grille de la dernière partie commencée, ou undefined. Une grille créée a pu changer ou disparaître depuis
function getDerniereReprise() {
    chargerEnCours();
    var choix = new Map(["perso", "finale", "jeu"].flatMap(getChoix).map(c => [getClePartie(getGrille(c)), c]));
    return choix.get(en_cours.find(r => choix.has(r.cle))?.cle);
}

function getEtatReprise(choix) {
    var reprise = getReprise(choix);
    return choix.startsWith("finale_")
        ? `${compter(reprise.trouves.length, "mot")} sur ${getGrille(choix).mots.length}`
        : `${compter(reprise.score, "point")}, question ${reprise.questions.length} sur ${REGLES.questions}`;
}

// Remet la grille et la partie comme elles étaient, sans rejouer les animations, puis reprend l'étape
function reprendreGrille(reprise) {
    if (reprise.regles) {
        Object.assign(reglages, reprise.regles); // les règles de la partie, même si le joueur en a choisi d'autres depuis
        changerReglage("difficulte", reglages.difficulte);
    }
    partie_titre.textContent = getTitreGrille(game.choix);
    createGameGrid(10, 10);
    creerPartie();
    effacerLettres();

    var partie = game.partie;
    var questions = new Map(game.questions.map(q => [getCleQuestion(q), q]));
    partie.main = reprise.main ?? null;
    partie.tour = reprise.tour ?? null;
    partie.temps_question = reprise.temps_question || 0;
    partie.qualifies = reprise.qualifies || null;
    partie.score = reprise.score;
    partie.points_saut = reprise.points_saut;
    partie.liste_saut = reprise.liste_saut;
    partie.questions = reprise.questions.map(cle => questions.get(cle)).filter(q => q);
    partie.trouves = new Set(reprise.trouves);
    partie.manques = new Set(reprise.manques);
    partie.lettres = reprise.lettres;
    game.question_en_cours = questions.get(reprise.question) || null;
    showScore();
    if (["lettres", "prete"].includes(reprise.etape)) {
        preparerFinale();
        return;
    }

    game_grid.classList.remove("construction");
    reprise.cases.forEach((cases, id) => getWordCells(id).forEach(function(cell, i) {
        if (cases[i]) {
            cell.className = "cell_white";
            cell.innerHTML = "<a class=\"grid_letter\">" + game.grille_en_cours[id].mot[i] + "</a>";
        }
    }));
    showMotsManques();
    reprendreEtapeEnCours(reprise);

    rangs.flatMap(r => r.cases).filter(c => !c.fixe && reprise.saisie[c.cell.id]).forEach(c => c.cell.dataset.saisie = reprise.saisie[c.cell.id]);
    if (rangs.length > 0) {
        activerRang(rang_actif);
    }
    // L'opérateur relance le temps quand les joueurs sont prêts
    if (game.partie_club && partie_chrono.classList.contains("actif")) {
        changerPause();
    }
}

function reprendreEtapeEnCours(reprise) {
    var regles = getRegles();
    // Quelques secondes au moins, pour relire la question
    var getTemps = entier => reprise.temps == null ? entier : Math.max(reprise.temps, 5);

    if (reprise.etape == "finale") {
        showBanner(game.partie.finale.titre);
        startChrono(getTemps(REGLES.temps_finale));
        suiteFinale(reprise.texte);
    } else if (reprise.etape == "fin") {
        showBanner("");
        definition_question.textContent = reprise.bilan;
        devoilerGrille();
        showFinManche();
    } else if (reprise.etape == "sauteur") {
        showSuite("Reprise de la partie"); // le Grand saut peut être demandé de nouveau
    } else if (reprise.etape == "saut") {
        showSaut();
    } else if (reprise.etape == "mot") {
        demanderMot(reprise.mot, getTemps(regles.temps_mot));
    } else if (reprise.etape == "derniere" || !game.question_en_cours) {
        poserQuestion(); // elle retrouve la dernière étape, ou remplace une question qui n'existe plus
    } else if (reprise.etape == "question") {
        showQuestion();
        estAPlusieurs() ? attendreJoueur(getTemps(regles.temps_question)) : demanderLettre(getTemps(regles.temps_question));
    } else if (reprise.etape == "reponse") {
        showQuestion();
        donnerMain(reprise.main);
    } else {
        // Une lettre ou un mot vient d'être jugé
        if (reprise.mot != null) {
            showMotEnJeu(reprise.mot);
            showBanner(game.grille_en_cours[reprise.mot].definition);
        } else {
            showQuestion();
            definition_reponse.className = "displayed";
        }
        reprise.etape != "choix" ? showSuite(reprise.texte) : estAPlusieurs() ? demanderChoix() : setEtape("choix", reprise.texte);
    }
}
