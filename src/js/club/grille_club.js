/*
 * Une grille à plusieurs, en mode club : qui a la main, à qui vont les points, et la suite des manches. partie.js mène la partie et appelle ce fichier quand game.partie_club existe.
 *
 * Étapes en plus de celles de partie.js :
 * question -> reponse (un joueur a la main) -> choix... ; après une erreur, retour à question, ou reponse pour le joueur suivant
 * suite ou derniere -> sauteur (qui tente le Grand saut ?) -> saut
 * L'état est dans game.partie : main et tour, places dans game.partie_club.joueurs, temps_question, et qualifies, places de ceux qui continuent quand l'opérateur les choisit (bilan.js). Les points et les erreurs sont dans chaque joueur, voir joueurs.js.
 */

// Partie à plusieurs, sauf pendant sa finale : le gagnant la joue seul
function estAPlusieurs() {
    return game.partie_club != null && !game.partie.finale;
}

// Joueur qui a la main, ou undefined
function getJoueurEnMain() {
    return game.partie_club.joueurs[game.partie.main];
}

function peutRepondre(joueur) {
    return joueur.manche_arret == null && !joueur.erreur;
}

/* Joueurs, sous la question */

// Un bouton par joueur, gardé pendant toute la manche. Celui d'un joueur éliminé est caché
function creerJoueursRegie() {
    regie_joueurs.replaceChildren(...(estAPlusieurs() ? game.partie_club.joueurs : []).map(function(joueur, i) {
        var bouton = creerElement("button", "", "regie_joueur");
        bouton.type = "button";
        bouton.hidden = joueur.manche_arret != null;
        bouton.onclick = () => choisirJoueur(i);
        bouton.append(creerElement("span", joueur.nom), creerElement("b", joueur.score));
        return bouton;
    }));
    var en_jeu = estAPlusieurs() ? getJoueursEnJeu(game.partie_club.joueurs) : [];
    var nombre = en_jeu.length;
    regie_joueurs.style.setProperty("--colonnes", nombre <= 4 ? nombre : Math.ceil(nombre / 2));
    regie_joueurs.classList.toggle("beaucoup", nombre > 4);
    regie_joueurs.style.setProperty("--signes", Math.max(4, ...en_jeu.map(joueur => joueur.nom.length)));
}

// Appelée par showRegie. Les points sont écrits par showScore
function showJoueursRegie() {
    var etape = game.partie.etape;
    regie_joueurs.hidden = !estAPlusieurs();
    document.body.classList.toggle("a_plusieurs", estAPlusieurs());
    if (!estAPlusieurs()) {
        return;
    }
    partie_titre.textContent = `Manche ${game.partie_club.manche + 1} sur ${game.partie_club.manches.length}` + (game.partie.questions.length > 0 ? `, ${getTexteQuestion()}` : "");
    game.partie_club.joueurs.forEach(function(joueur, i) {
        var bouton = regie_joueurs.children[i];
        var en_main = i == game.partie.main && ["reponse", "choix", "mot", "saut"].includes(etape);
        var trompe = joueur.erreur && ["question", "reponse"].includes(etape);
        bouton.classList.toggle("en_main", en_main);
        bouton.classList.toggle("trompe", trompe);
        bouton.disabled = !peutChoisirJoueur(i);
        bouton.ariaLabel = `${joueur.nom}, ${compter(joueur.score, "point")}` + (en_main ? ", a la main" : trompe ? ", s'est trompé" : "");
    });
}

function peutChoisirJoueur(place) {
    var joueur = game.partie_club.joueurs[place];
    return joueur != undefined && (game.partie.etape == "question" ? peutRepondre(joueur) : game.partie.etape == "sauteur" && joueur.manche_arret == null);
}

function choisirJoueur(place) {
    if (!peutChoisirJoueur(place)) {
        return;
    }
    if (game.partie.etape == "sauteur") {
        game.partie.main = place;
        lancerSaut();
        return;
    }
    game.partie.temps_question = game.partie.temps; // les autres le retrouvent après une erreur
    jouerSon("choix");
    donnerMain(place);
}

// Touches 1 à 8, dans l'ordre des joueurs affichés, à la même place sur tous les claviers
function raccourciJoueur(event) {
    var numero = event.code.match(/^(?:Digit|Numpad)([1-8])$/)?.[1];
    if (!numero || event.repeat || event.ctrlKey || event.metaKey || event.altKey || game.mode != "game" || !estAPlusieurs() || document.querySelector("dialog:modal")) {
        return;
    }
    var boutons = [...regie_joueurs.children];
    choisirJoueur(boutons.indexOf(boutons.filter(bouton => !bouton.hidden)[numero - 1]));
}

/* Points */

// Points de la partie : ceux du joueur qui a la main, ou ceux du joueur seul
function getScore() {
    return estAPlusieurs() ? getJoueurEnMain()?.score ?? 0 : game.partie.score;
}

function ajouterPoints(points) {
    if (!estAPlusieurs()) {
        game.partie.score += points;
    } else {
        changerScore(game.partie_club.joueurs, getJoueurEnMain(), getScore() + points);
    }
}

// Élément où s'écrivent ces points
function getCaseScore() {
    return estAPlusieurs() ? regie_joueurs.children[game.partie.main].lastElementChild : partie_score;
}

/* Lettre */

// Nouvelle question : tout le monde peut y répondre
function demanderJoueurs() {
    var regles = getRegles();
    game.partie_club.joueurs.forEach(joueur => joueur.erreur = false);
    game.partie.main = null;
    if (regles.rapide) {
        attendreJoueur(regles.temps_question);
        return;
    }
    game.partie.tour = getSuivant(game.partie.tour);
    donnerMain(game.partie.tour);
}

function getTexteQuestion() {
    return `question ${game.partie.questions.length} sur ${getRegles().questions}`;
}

// Bouton de la régie, à la place des deux jugements ou à côté
function passerQuestion() {
    stopChrono();
    showReponse("Personne n'a trouvé");
}

function attendreJoueur(temps) {
    setEtape("question", "Qui prend la main ?");
    startChrono(temps);
}

// Le plus rapide n'a que quelques secondes pour répondre. Chacun son tour, le joueur a tout le temps de la question
function donnerMain(place) {
    var regles = getRegles();
    game.partie.main = place;
    stopChrono();
    setEtape("reponse", `${getJoueurEnMain().nom} répond`);
    startChrono(regles.rapide ? regles.temps_reponse : regles.temps_question);
}

// Place du prochain joueur qui peut répondre, en faisant le tour ; null s'il n'y en a plus
function getSuivant(place) {
    var joueurs = game.partie_club.joueurs;
    for (var i = 1; i <= joueurs.length; i++) {
        var suivant = ((place ?? -1) + i) % joueurs.length;
        if (peutRepondre(joueurs[suivant])) {
            return suivant;
        }
    }
    return null;
}

// Le joueur ne peut plus répondre à cette question. Renvoie false si plus personne ne le peut : la réponse s'affiche
function relancerQuestion() {
    var regles = getRegles();
    getJoueurEnMain().erreur = true;
    var suivant = regles.relance ? getSuivant(game.partie.main) : null;
    if (suivant == null) {
        return false;
    }
    if (regles.rapide) {
        game.partie.main = null;
        attendreJoueur(Math.max(game.partie.temps_question, 5)); // le temps de relire la question
    } else {
        donnerMain(suivant);
    }
    return true;
}

// Bonne lettre : seul ce joueur choisit le mot, ou n'en joue aucun
function demanderChoix() {
    setEtape("choix", `${getJoueurEnMain().nom} choisit un mot`, [["Ne veut pas jouer", () => showSuite(`${getJoueurEnMain().nom} ne joue pas`)]]);
}

/* Grand saut */

function demanderSauteur() {
    setEtape("sauteur", "Qui tente le Grand saut ?", [["Retour", annulerEtape]]);
}

function manquerSaut(message) {
    var joueurs = game.partie_club.joueurs;
    var points = game.partie.points_saut + getPointsRestants();
    var partages = getRegles().saut_partage;
    var adversaires = getJoueursEnJeu(joueurs).length - 1;
    donnerPointsSautManque(joueurs, getJoueurEnMain(), points, partages);
    showScore();
    finManche(`${message}. ${compter(getPointsParAdversaire(points, adversaires, partages), "point")} pour ${adversaires > 1 ? "chaque " : "l'"}adversaire`);
}

/* Fin d'une manche */

function finManche(message) {
    stopChrono();
    jouerSon("victoire", {apres: true});
    showMotEnJeu(null);
    devoilerGrille();
    showBanner("");
    definition_question.textContent = `Manche ${game.partie_club.manche + 1} terminée` + (message ? `. ${message}` : ""); // un nom n'est pas du HTML
    showFinManche();
}

// Rappelée quand l'opérateur corrige les points ou change qui continue
function showFinManche() {
    var partie = game.partie_club;
    var qualifies = getContinuent(partie);
    var noms = qualifies.map(j => j.nom);
    if (partie.manche < partie.manches.length - 1) {
        var liste = noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)} continuent` : `${noms[0]} continue`;
        setEtape("fin", qualifies.length == getJoueursEnJeu(partie.joueurs).length ? "Tout le monde continue" : liste, // classés, sauf si l'opérateur a choisi
            [[`Lancer la manche ${partie.manche + 2}`, lancerManche, true]]);
    } else if (partie.finale) {
        setEtape("fin", `${noms[0]} joue la finale`, [["Jouer la finale", lancerManche, true]]);
    } else {
        showFinPartie();
    }
}

// Manche suivante, ou finale
function lancerManche() {
    var partie = game.partie_club;
    terminerManche(partie, partie.manche < partie.manches.length - 1 ? getContinuent(partie) : undefined);
    game.choix = partie.fini ? partie.grille_finale : partie.manches[partie.manche].grille;
    startGameGrid();
}

// « Corriger les points » et « Modifier la partie » arrêtent le temps. À la fermeture, il reprend où il en était
function ouvrirSansTemps(fenetre) {
    var chrono = partie_chrono.classList.contains("actif") && !game.partie.pause;
    if (chrono) {
        clearInterval(game.partie.chrono);
    }
    fenetre.dataset.chrono = chrono;
    fenetre.showModal();
}

function relancerTemps(fenetre) {
    if (fenetre.dataset.chrono == "true") {
        startChrono(game.partie.temps);
    }
}

/* Corriger les points */

function openCorrection() {
    correction_joueurs.replaceChildren(...game.partie_club.joueurs.map(function(joueur, i) {
        var ligne = creerElement("label", "");
        var champ = creerElement("input", "");
        Object.assign(champ, {type: "number", min: 0, max: 999, required: true, value: joueur.score});
        ligne.hidden = joueur.manche_arret != null;
        ligne.append(creerElement("span", joueur.nom), champ);
        return ligne;
    }));
    correction.returnValue = "";
    ouvrirSansTemps(correction);
}

function fermerCorrection() {
    if (correction.returnValue == "corriger") {
        corrigerPoints([...correction_joueurs.querySelectorAll("input")].map(champ => champ.valueAsNumber));
    }
    relancerTemps(correction);
}

function corrigerPoints(scores) {
    var joueurs = game.partie_club.joueurs;
    if (joueurs.every((joueur, i) => joueur.score == scores[i])) {
        return;
    }
    joueurs.forEach((joueur, i) => changerScore(joueurs, joueur, scores[i]));
    showScore();
    if (game.partie.etape == "fin") {
        game.partie.qualifies = null; // le classement décide de nouveau
        showFinManche();
        return;
    }
    memoriserEtape(...game.partie.historique.at(-1).etape); // une étape de plus, pour pouvoir annuler
    showRegie();
}
