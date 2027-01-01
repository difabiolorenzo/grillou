/*
 * Partie : questions, saisie, score, chrono et finale.
 * L'état est dans game.partie, l'affichage de la grille et du bandeau dans grille.js.
 *
 * Étapes (game.partie.etape) :
 * attente -> question -> choix -> mot -> suite -> question... -> fin
 * saut : tous les mots restants, sans définition ni chrono, possible à tout moment, sauf pendant un mot sur un écran tactile ; une erreur fait perdre les points en jeu
 * derniere : plus de question, seul le Grand saut peut encore finir la grille
 * À plusieurs, d'autres étapes s'ajoutent, voir club/grille_club.js
 * Finale : lettres -> prete -> attente (la grille se construit) -> finale -> fin
 */
var REGLES = {
    questions: 12, // nombre maximum de questions
    // Selon la difficulté choisie avant la partie : points qui ouvrent la finale, et temps en secondes
    difficultes: {
        1: {objectif: 20, temps_question: 30, temps_mot: 25},
        2: {objectif: 30, temps_question: 20, temps_mot: 15},
        3: {objectif: 40, temps_question: 15, temps_mot: 10}
    },
    temps_finale: 70,
    lettres_finale: 5
};

function getDifficulte() {
    return REGLES.difficultes[reglages.difficulte];
}

// Durées, nombre de questions et mot offert : ceux de la partie à plusieurs (club/regles.js), sinon ceux de l'écran de sélection
function getRegles() {
    if (game.partie_club) {
        return {...game.partie_club.regles.valeurs, sans_chrono: false};
    }
    var difficulte = getDifficulte();
    return {
        questions: REGLES.questions,
        temps_question: difficulte.temps_question,
        temps_mot: difficulte.temps_mot,
        premier_mot: reglages.premier_mot,
        sans_chrono: reglages.sans_chrono
    };
}

// Points qui ouvrent la finale. Une petite grille créée en demande moins : tous ses points, sans le mot offert, même le plus long
function getObjectif(mots) {
    var longueurs = (mots || game.grille_en_cours).map(m => m.mot.length);
    return Math.min(getDifficulte().objectif, longueurs.reduce((total, n) => total + n, 0) - Math.max(...longueurs));
}

// État d'une partie qui commence, ou qui reprend, voir reprise.js
function creerPartie() {
    stopPartie();
    var finale = getSelectedFinale();
    game.partie = {
        etape: "attente",
        finale: finale,
        score: 0,
        points_saut: 0, // points gagnés seulement si le Grand saut réussit
        liste_saut: [], // places des mots à trouver au Grand saut, dans l'ordre de la liste ; en finale aussi
        questions: [], // questions déjà posées
        trouves: new Set(), // places des mots dans game.grille_en_cours
        manques: new Set(),
        lettres: [], // lettres ouvertes en finale
        historique: [], // étapes passées, pour les annuler en mode club, voir club/annulation.js
        annulees: [], // étapes annulées, pour les refaire
        main: null, // à plusieurs, le joueur qui a la main, celui dont c'est le tour, et le temps laissé aux autres après une erreur
        tour: null,
        temps_question: 0,
        qualifies: null,
        club: game.partie_club, // la partie à plusieurs de cette grille, pour l'enregistrer même quand une autre commence
        temps: 0,
        chrono: null,
        attente: null
    };
    game.question_en_cours = null;
    game.mot_en_cours = null;

    document.body.classList.toggle("finale", finale != undefined);
    partie_score_nom.textContent = finale ? "Mots" : "Points";
    creerJoueursRegie();
    showScore();
}

function startPartie() {
    creerPartie();
    if (game.partie.finale) {
        jouerSon("finale");
        preparerFinale();
        return;
    }
    showBanner("Une lettre ouvre un mot, un mot rapporte des points", estAPlusieurs() ? `Manche ${game.partie_club.manche + 1} sur ${game.partie_club.manches.length}` : `Objectif : ${getObjectif()} points`);
    setEtape("attente", "Préparez-vous");
    jouerSon("grille");

    // La grille met 2,4 s à se construire (voir grid.css)
    plusTard(2500 * getVitesse(), function() {
        game_grid.classList.remove("construction");
        if (!getRegles().premier_mot) {
            poserQuestion();
            return;
        }
        // Un mot est offert, sans points
        var offert = Math.floor(Math.random() * game.grille_en_cours.length);
        game.partie.trouves.add(offert);
        displayWord(offert);
        jouerSon("mot", {nombre: game.grille_en_cours[offert].mot.length});
        setEtape("attente", "Un premier mot est offert");
        plusTard(1800, poserQuestion);
    });
}

// Arrête le temps et les actions prévues
function stopPartie() {
    if (game.partie) {
        stopChrono();
        clearTimeout(game.partie.attente);
        clearInterval(decompte_points);
        couperSons();
    }
    document.body.classList.remove("finale");
}

function plusTard(ms, action) {
    clearTimeout(game.partie.attente);
    game.partie.attente = setTimeout(action, ms);
}

/* Temps */

function startChrono(secondes) {
    stopChrono();
    if (getRegles().sans_chrono) {
        return;
    }
    game.partie.temps = secondes;
    showChrono();
    partie_chrono.classList.add("actif");
    showRegie();
    game.partie.chrono = setInterval(function() {
        game.partie.temps--;
        showChrono();
        if (game.partie.temps <= 0) {
            stopChrono();
            tempsEcoule();
        } else if (game.partie.temps <= 5) {
            jouerSon("chrono", {rang: game.partie.temps});
        }
    }, 1000);
}

function stopChrono() {
    clearInterval(game.partie.chrono);
    game.partie.pause = false; // pause demandée par l'opérateur, voir club/regie.js
    partie_chrono.classList.remove("actif", "urgent");
}

function showChrono() {
    partie_temps.textContent = game.partie.temps;
    partie_chrono.classList.toggle("urgent", game.partie.temps <= 5);
}

function tempsEcoule() {
    jouerSon("temps");
    if (game.partie.etape == "finale") {
        finFinale();
    } else {
        mauvaiseReponse("Temps écoulé");
    }
}

/* Affichage de l'étape */

// boutons : liste de [texte, action, principal, désactivé]
function setEtape(etape, texte, boutons) {
    game.partie.etape = etape;
    partie_etape.textContent = texte;

    var saisie = ["mot", "saut", "finale"].includes(etape);
    partie_form.hidden = !saisie;
    // Au Grand saut et en finale, le joueur a choisi les cases, le champ ou les deux
    partie_cases.hidden = !saisie || (etape != "mot" && reglages.ecriture == "champ");
    partie_reponse.hidden = !saisie || etape == "mot" || reglages.ecriture == "cases";
    preparerCases();
    showClavier();
    partie_reponse.value = "";

    partie_boutons.replaceChildren(...(boutons || []).map(function([texte, action, principal, desactive]) {
        var bouton = document.createElement("button");
        bouton.className = "grillou-btn" + (principal ? " principal" : "");
        bouton.textContent = texte;
        bouton.disabled = desactive == true;
        bouton.onclick = action;
        return bouton;
    }));

    // Numéros que le joueur peut choisir, dans la grille et sous la réponse
    var possibles = etape == "choix" ? getMotsPossibles() : [];
    game_grid.querySelectorAll(".grid_number").forEach(function(bouton) {
        bouton.disabled = !possibles.includes(bouton.textContent - 1);
    });
    partie_mots.hidden = possibles.length == 0;
    partie_mots.replaceChildren(...possibles.map(function(id) {
        var bouton = document.createElement("button");
        bouton.className = "partie_mot";
        bouton.textContent = id + 1;
        if (estAPlusieurs()) {
            bouton.append(creerElement("small", `${game.grille_en_cours[id].mot.length} lettres`));
        }
        bouton.setAttribute("aria-label", `Choisir le mot ${id + 1}, ${game.grille_en_cours[id].mot.length} lettres`);
        bouton.onclick = () => choisirMot(id);
        return bouton;
    }));

    // Le Grand saut garde toujours la même place, à l'écart des autres boutons
    // Sur un écran tactile, il laisse la place au mot à écrire
    // À plusieurs, il se tente entre deux questions : le reste du temps, il est grisé à la même place
    partie_saut.disabled = estAPlusieurs() && !["suite", "derniere"].includes(etape);
    partie_saut.hidden = estAPlusieurs() ? !getRegles().saut
        : !["question", "choix", "mot", "suite", "derniere"].includes(etape) || (etape == "mot" && tactile.matches);
    partie_saut_points.textContent = `${compter(game.partie.points_saut + getPointsRestants(), "point")} en jeu`;

    // Le clavier suffit pour jouer
    var cible = saisie ? (ecritAuChamp() ? partie_reponse : partie_cases)
        : etape == "question" ? partie_lettres // aucune lettre choisie d'avance : Entrée ne doit rien envoyer
        : etape == "choix" ? partie_mots.querySelector("button")
        : etape == "derniere" && !partie_saut.hidden ? partie_saut
        : etape == "reponse" ? null // Entrée ne doit pas juger la réponse
        : partie_boutons.querySelector("button:enabled");
    if (cible) {
        cible.focus({preventScroll: !saisie && etape != "question"});
    }
    memoriserEtape(etape, texte, boutons);
    enregistrerEnCours();
    showRegie();
}

var decompte_points = null;

// Le score affiché monte point par point, une fois le mot découvert, avec les notes du son « points »
// avant : score d'avant ces points ; nombre : cases retournées ; retard : attente de plus, en secondes
// Le score a déjà sa valeur finale : tout appel à showScore l'affiche et arrête le décompte
function compterPoints(avant, nombre, retard) {
    var gain = getScore() - avant;
    if (gain == 0) {
        return;
    }
    showScore();
    var element = getCaseScore();
    element.parentElement.classList.remove("gain");
    element.textContent = avant;
    retard = (retard || 0) + nombre * getPasVague() + .55;
    jouerSon("points", {nombre: gain, retard: retard});
    var debut = performance.now() + retard * 1000;
    decompte_points = setInterval(function() {
        var points = Math.floor((performance.now() - debut) / 1000 / PAS_POINTS) + 1;
        if (points >= gain) {
            showScore();
        } else if (points > 0) {
            element.textContent = avant + points;
        }
    }, 20);
}

function showScore() {
    clearInterval(decompte_points);
    if (estAPlusieurs()) {
        game.partie_club.joueurs.forEach((joueur, i) => ecrireScore(regie_joueurs.children[i].lastElementChild, joueur.score));
        return;
    }
    ecrireScore(partie_score, game.partie.finale ? `${game.partie.trouves.size}/${game.grille_en_cours.length}` : game.partie.score);
}

function ecrireScore(element, score) {
    if (element.textContent != score) {
        element.textContent = score;
        element.parentElement.classList.remove("gain");
        void element.offsetWidth;
        element.parentElement.classList.add("gain");
    }
}

// Fait pâlir la grille sauf un mot ; sans mot, toute la grille redevient nette
function showMotEnJeu(id) {
    game.mot_en_cours = id;
    game_grid.querySelectorAll(".en_jeu").forEach(cell => cell.classList.remove("en_jeu"));
    game_grid.classList.toggle("focus", id != null);
    if (id != null) {
        getWordCells(id).forEach(cell => cell.classList.add("en_jeu"));
        [...game_grid.querySelectorAll(".grid_number")].find(bouton => bouton.textContent == id + 1).parentElement.classList.add("en_jeu");
    }
}

/* État de la grille */

// À plusieurs, une règle peut faire perdre un mot manqué
function getMotsRestants() {
    var perdus = estAPlusieurs() && !getRegles().mot_rejouable ? game.partie.manques : new Set();
    return game.grille_en_cours.map((mot, i) => i).filter(i => !game.partie.trouves.has(i) && !perdus.has(i));
}

// Mots restants qui contiennent la lettre trouvée
function getMotsPossibles() {
    return getMotsRestants().filter(i => game.grille_en_cours[i].mot.includes(game.question_en_cours.reponse));
}

// Lettres qui ont encore au moins une case à trouver
function getHiddenLetters() {
    var lettres = new Set();
    getMotsRestants().forEach(function(id) {
        getWordCells(id).forEach(function(cell, j) {
            if (!cell.classList.contains("cell_white")) {
                lettres.add(game.grille_en_cours[id].mot[j]);
            }
        });
    });
    return lettres;
}

function trouverMot(id) {
    displayWord(id);
    compterMot(id);
    compterMotsComplets();
}

function compterMot(id) {
    game.partie.trouves.add(id);
    game.partie.manques.delete(id);
    var points = game.grille_en_cours[id].mot.length;
    if (game.partie.etape == "saut") {
        game.partie.points_saut += points;
    } else {
        ajouterPoints(points);
    }
}

// Un mot dont toutes les lettres sont apparues est trouvé aussi
function compterMotsComplets() {
    getMotsRestants().forEach(function(id) {
        if (getWordCells(id).every(cell => cell.classList.contains("cell_white"))) {
            compterMot(id);
        }
    });
}

// Une case est grise si tous les mots qui passent par elle ont été manqués
function showMotsManques() {
    var jouables = new Set();
    getMotsRestants().filter(id => !game.partie.manques.has(id)).forEach(id => getWordCells(id).forEach(cell => jouables.add(cell)));
    game.partie.manques.forEach(id => getWordCells(id).forEach(function(cell) {
        if (!cell.classList.contains("cell_white") && !jouables.has(cell)) {
            cell.classList.remove("cell_yellow");
            cell.classList.add("cell_gray");
        }
    }));
}

// Tout le mot se retourne en gris, en vague ; les cases encore jouables et les lettres trouvées reprennent ensuite leur couleur (voir grid.css)
function retournerMotManque(cells) {
    var grises = cells.filter(cell => cell.classList.contains("cell_gray"));
    showMotsManques();
    if (getVitesse() == 0) {
        return;
    }
    cells.forEach(function(cell, i) {
        cell.classList.remove("revele", "vague", "manque", "manque_retour");
        void cell.offsetWidth;
        cell.style.setProperty("--i", i);
        var devientGrise = cell.classList.contains("cell_gray") && !grises.includes(cell);
        cell.classList.add(devientGrise ? "manque" : "manque_retour");
    });
}

// En fin de partie, les lettres manquantes s'affichent sur des cases grises
function devoilerGrille() {
    game.grille_en_cours.forEach((mot, id) => getWordCells(id).forEach(function(cell, j) {
        if (!cell.classList.contains("cell_white")) {
            cell.className = "cell_gray";
            cell.innerHTML = "<a class=\"grid_letter\">" + mot.mot[j] + "</a>";
        }
    }));
}

/* Déroulement d'une grille */

function poserQuestion() {
    showMotEnJeu(null);

    var lettres = getHiddenLetters();
    var questions = game.questions.filter(q => lettres.has(q.reponse) && !game.partie.questions.includes(q));
    if (questions.length == 0 || game.partie.questions.length >= getRegles().questions) {
        if (estAPlusieurs() && !getRegles().saut) {
            finGrille("C'était la dernière question");
            return;
        }
        showBanner(`C'était la dernière question. ${estAPlusieurs() ? "Quelqu'un tente-t-il" : "Tentez-vous"} le Grand saut ?`);
        setEtape("derniere", `Il reste ${compter(getMotsRestants().length, "mot")}, ${compter(getPointsRestants(), "point")} en jeu`,
            [[estAPlusieurs() ? "Terminer la manche" : "Arrêter la grille", () => finGrille()]]);
        return;
    }

    var data = questions[Math.floor(Math.random() * questions.length)];
    game.question_en_cours = data;
    game.partie.questions.push(data);
    showQuestion();
    jouerSon("question");
    estAPlusieurs() ? demanderJoueurs() : demanderLettre(getRegles().temps_question);
}

function showQuestion() {
    var data = game.question_en_cours;
    // *MOT* : passage souligné ; [X] : lettre réponse en couleur
    showBanner(
        data.question.replace(/\*(.+?)\*/g, "<span id=\"definition_hiding\">$1</span>"),
        data.propos,
        data.reponse,
        data.explication.replace(/\[(.+?)\]/g, "<span id=\"definition_highlight\">$1</span>")
    );
}

function demanderLettre(temps) {
    setEtape("question", `Question ${game.partie.questions.length} sur ${getRegles().questions}`,
        [["Passer", () => mauvaiseReponse("Question passée")]]);
    startChrono(temps);
}

function donnerReponse(texte) {
    var reponse = normaliser(texte);
    var etape = game.partie.etape;
    if (!reponse) {
        return;
    }

    if (etape == "question") {
        reponse == game.question_en_cours.reponse ? bonneLettre() : mauvaiseReponse(`Ce n'est pas la lettre ${reponse}`, true);
    } else if (etape == "mot") {
        reponse == game.grille_en_cours[game.mot_en_cours].mot ? bonMot() : mauvaiseReponse(`Ce n'est pas ${reponse}`, true);
    } else {
        // Grand saut et finale : les mots restants, dans n'importe quel ordre
        var id = getMotsRestants().find(i => game.grille_en_cours[i].mot == reponse);
        if (id != undefined) {
            trouverMot(id);
            showScore();
            jouerSon(etape == "saut" ? "mot" : "motfinale", {nombre: reponse.length});
            etape == "saut" ? suiteSaut() : suiteFinale(`${reponse} trouvé`);
        } else if (etape == "saut") {
            mauvaiseReponse(`${reponse} n'est pas dans la grille`, true);
        } else {
            refuserMot(`${reponse} n'est pas à trouver`);
        }
    }
}

function bonneLettre() {
    stopChrono();
    definition_reponse.className = "displayed";
    noterQuestion();
    // Les cases finissent de se retourner quand leurs notes arrivent
    var avant = getScore();
    var nombre = displayLetter(game.question_en_cours.reponse);
    jouerSon("juste");
    jouerSon("lettre", {nombre: nombre, retard: .35});
    compterMotsComplets();
    compterPoints(avant, nombre, .35);

    if (getMotsPossibles().length > 0) {
        estAPlusieurs()
            ? demanderChoix()
            : setEtape("choix", "Bonne lettre ! Choisissez un mot");
    } else {
        showSuite("Bonne lettre !");
    }
}

function choisirMot(id) {
    if (game.partie.etape != "choix" || !getMotsPossibles().includes(id)) {
        return;
    }
    jouerSon("choix");
    demanderMot(id, getRegles().temps_mot);
}

function demanderMot(id, temps) {
    var data = game.grille_en_cours[id];
    showMotEnJeu(id);
    showBanner(data.definition);
    setEtape("mot", estAPlusieurs() ? `${getJoueurEnMain().nom} cherche le mot ${id+1}` : `Mot ${id+1}, ${data.mot.length} lettres`, [["Passer", () => mauvaiseReponse("Mot passé")]]);
    startChrono(temps);
}

function bonMot() {
    stopChrono();
    var mot = game.grille_en_cours[game.mot_en_cours].mot;
    var avant = getScore();
    trouverMot(game.mot_en_cours);
    jouerSon("mot", {nombre: mot.length});
    compterPoints(avant, mot.length);
    showSuite(`${mot} trouvé : ${compter(getScore() - avant, "point")}${estAPlusieurs() ? ` pour ${getJoueurEnMain().nom}` : ""}`);
}

// erreur : le joueur s'est trompé, au lieu de passer ou de laisser filer le temps
function mauvaiseReponse(message, erreur) {
    stopChrono();
    if (erreur) {
        jouerSon("faux");
    }
    if (estAPlusieurs()) {
        if (game.partie.etape == "saut") {
            manquerSaut(`Grand saut manqué par ${getJoueurEnMain().nom}`);
            return;
        }
        if (game.partie.etape == "reponse" && relancerQuestion()) {
            return;
        }
    }
    if (game.partie.etape == "saut") {
        finGrille("Grand saut manqué. " + message);
        return;
    }
    if (["question", "reponse"].includes(game.partie.etape)) {
        showReponse(message);
        return;
    }
    game.partie.manques.add(game.mot_en_cours);
    retournerMotManque(getWordCells(game.mot_en_cours));
    // Le son du temps écoulé suffit
    if (getRegles().sans_chrono || game.partie.temps > 0) {
        jouerSon("manque", {nombre: getWordCells(game.mot_en_cours).length, apres: erreur});
    }
    showSuite(message + (getMotsRestants().includes(game.mot_en_cours) ? ". Ce mot reste jouable plus tard" : ". Ce mot est perdu"));
}

// Personne n'a trouvé la lettre
function showReponse(message) {
    definition_reponse.className = "displayed";
    noterQuestion();
    showSuite(message);
}

function showSuite(message) {
    if (getMotsRestants().length == 0) {
        finGrille(message);
        return;
    }
    setEtape("suite", message, [["Continuer", poserQuestion, true]]);
}

/* Grand saut */

function getPointsRestants() {
    return getMotsRestants().reduce((total, id) => total + game.grille_en_cours[id].mot.length, 0);
}

// Le premier Grand saut demande une confirmation, avec le temps en pause. Ensuite, il part tout de suite
function demanderSaut() {
    if (estAPlusieurs()) {
        demanderSauteur(); // choisir le joueur vaut confirmation
        return;
    }
    if (reglages.saut_connu) {
        lancerSaut();
        return;
    }
    clearInterval(game.partie.chrono);
    saut_regle.textContent = `Donnez tous les mots restants, sans définition et sans limite de temps. À la première erreur, la grille s'arrête.`;
    saut_gardes.textContent = game.partie.score;
    saut_risques.textContent = getPointsRestants();
    saut_confirmation.returnValue = "";
    saut_confirmation.showModal();
}

function repondreSaut() {
    if (saut_confirmation.returnValue == "saut") {
        changerReglage("saut_connu", true);
        lancerSaut();
        return;
    }
    // Le temps reprend où il en était, sauf si l'opérateur l'avait déjà arrêté
    if (partie_chrono.classList.contains("actif") && !game.partie.pause) {
        startChrono(game.partie.temps);
    }
    (partie_form.hidden ? partie_lettres : partie_cases.hidden ? partie_reponse : partie_cases).focus({preventScroll: true});
}

function lancerSaut() {
    stopChrono();
    showMotEnJeu(null);
    effacerLettres();
    game.partie.liste_saut = getMotsRestants();
    jouerSon("saut");
    showSaut();
}

function showSaut() {
    showBanner("Donnez tous les mots restants, sans définition et sans erreur", `${compter(getPointsRestants(), "point")} en jeu`);
    suiteSaut();
}

function suiteSaut() {
    var restants = getMotsRestants().length;
    if (restants == 0) {
        ajouterPoints(game.partie.points_saut);
        showScore();
        finGrille(`Grand saut réussi : ${compter(game.partie.points_saut, "point")} ${estAPlusieurs() ? `pour ${getJoueurEnMain().nom}` : "de plus"}`);
        return;
    }
    // Les points en jeu y sont répétés : le bandeau est caché quand la liste a besoin de sa place
    setEtape("saut", `${estAPlusieurs() ? getJoueurEnMain().nom : "Grand saut"} : ${restants == 1 ? "dernier mot" : `encore ${restants} mots`}, ${compter(game.partie.points_saut + getPointsRestants(), "point")} en jeu`,
        [["Abandonner", () => mauvaiseReponse("Vous avez abandonné")]]);
}

function finGrille(message) {
    if (estAPlusieurs()) {
        finManche(message);
        return;
    }
    stopChrono();
    enregistrerPartie();
    var trouves = game.partie.trouves.size;
    var objectif = getObjectif();
    var gagne = game.partie.score >= objectif;
    jouerSon(gagne ? "victoire" : "fin", {apres: true});
    showMotEnJeu(null);
    devoilerGrille();
    showBanner(
        gagne ? `Objectif atteint : ${game.partie.score} points` : `${compter(game.partie.score, "point")}, il en fallait ${objectif}`,
        `${compter(trouves, "mot")} sur ${game.grille_en_cours.length}`
    );
    var boutons = [["Rejouer cette grille", startGameGrid, !gagne], ["Autre grille", openJouer]];
    if (gagne && game.finales.length > 0) {
        boutons.unshift(["Jouer la finale", lancerFinale, true]);
    }
    setEtape("fin", message || "La grille est terminée", boutons);
}

/* Finale */

function lancerFinale() {
    game.choix = "finale_" + Math.floor(Math.random() * game.finales.length);
    startGameGrid();
}

// La grille et son thème restent cachés jusqu'au choix des lettres
function preparerFinale() {
    game_grid.classList.add("cachee");
    showBanner("Ouvrez des lettres avant de découvrir la grille et son thème");
    choisirLettres();
}

function choisirLettres() {
    var lettres = game.partie.finale.lettres;
    var reste = REGLES.lettres_finale - game.partie.lettres.length;
    if (reste == 0) {
        setEtape("prete", getRegles().sans_chrono ? "Trouvez tous les mots, sans limite de temps" : `${REGLES.temps_finale} secondes pour trouver tous les mots`, [["Découvrir la grille", decouvrirFinale, true]]);
        return;
    }
    setEtape("lettres", `Ouvrez encore ${compter(reste, "lettre")}`, lettres.map(function(lettre, i) {
        var ouverte = game.partie.lettres.includes(lettre);
        return [ouverte ? lettre : i+1, function() {
            jouerSon("ouverte", {rang: game.partie.lettres.length});
            game.partie.lettres.push(lettre);
            choisirLettres();
        }, false, ouverte];
    }));
}

// Le thème s'affiche, la grille se construit, les lettres ouvertes se placent et le temps démarre
function decouvrirFinale() {
    showBanner(game.partie.finale.titre);
    setEtape("attente", "Voici le thème");
    jouerSon("grille");
    game_grid.classList.remove("cachee");
    plusTard(2500 * getVitesse(), function() {
        game_grid.classList.remove("construction");
        // Chaque lettre commence sa propre vague : les notes suivent la plus longue
        jouerSon("lettre", {nombre: Math.max(...game.partie.lettres.map(displayLetter))});
        compterMotsComplets();
        showScore();
        startChrono(REGLES.temps_finale);
        suiteFinale("Dans l'ordre de votre choix");
    });
}

function suiteFinale(message) {
    if (getMotsRestants().length == 0) {
        finFinale();
        return;
    }
    // Sur un téléphone, la liste des mots prend la place du bandeau : le thème se lit alors dans le titre
    partie_titre.textContent = `${getTitreGrille(game.choix)} : ${game.partie.finale.titre}`;
    if (game.partie.liste_saut.length == 0) {
        game.partie.liste_saut = getMotsRestants();
    }
    // Sans chrono, seul le joueur peut arrêter une finale inachevée
    setEtape("finale", message, getRegles().sans_chrono ? [["Arrêter la finale", finFinale]] : []);
}

// Une erreur ne coûte que le temps de la réécrire
function refuserMot(message) {
    partie_etape.textContent = message;
    viderReponse();
    jouerSon("faux");
}

function finFinale() {
    var temps = game.partie.temps;
    var total = game.grille_en_cours.length;
    var trouves = game.partie.trouves.size;
    stopChrono();
    enregistrerPartie();
    devoilerGrille();
    jouerSon(trouves == total ? "victoire" : "fin", {apres: true});
    if (trouves == total) {
        game_grid.classList.add("gagnee");
    }
    showBanner(trouves == total ? "Finale gagnée !" : `${compter(trouves, "mot")} sur ${total}`);
    var message = trouves == total ? "Tous les mots sont trouvés" : "Temps écoulé";
    if (getRegles().sans_chrono) {
        message = trouves == total ? message : "La finale est arrêtée";
    } else if (trouves == total) {
        message += `, avec ${temps} secondes d'avance`;
    }
    if (game.partie_club) {
        showFinPartie();
        return;
    }
    setEtape("fin", message,
        [["Rejouer la finale", startGameGrid, true], ["Autre grille", openJouer]]);
}
