/*
 * Annulation, en mode club : chaque étape garde l'état de la partie au moment où elle commence. Annuler reprend celui de l'étape d'avant, refaire celui de l'étape annulée.
 * Tout nouvel état de la partie doit être ajouté à memoriserEtape et à reprendreEtape.
 */

// Appelée à la fin de setEtape, avec les mêmes valeurs
function memoriserEtape(etape, texte, boutons) {
    if (!reglages.club) {
        return;
    }
    var partie = game.partie;
    partie.annulees = []; // la partie continue autrement : plus rien à refaire
    var precedente = partie.historique.at(-1);
    if (precedente && precedente.temps == null) {
        precedente.temps = partie.temps; // temps qui restait quand elle a pris fin
    }
    if (etape == "attente") {
        return;
    }

    var grille = game_grid.cloneNode(true);
    grille.querySelectorAll("td > div").forEach(cell => cell.classList.remove(...ANIMATIONS_CASE));
    try {
        var parties = localStorage.getItem(CLE_PARTIES);
    } catch (erreur) {
        parties = null; // stockage refusé : rien n'y est enregistré non plus
    }
    partie.historique.push({
        etape: [etape, texte, boutons],
        temps: null,
        partie: {
            score: partie.score,
            points_saut: partie.points_saut,
            questions: [...partie.questions],
            trouves: new Set(partie.trouves),
            manques: new Set(partie.manques),
            lettres: [...partie.lettres],
            main: partie.main,
            tour: partie.tour,
            temps_question: partie.temps_question,
            qualifies: partie.qualifies
        },
        joueurs: game.partie_club?.joueurs.map(joueur => ({...joueur})), // points et erreurs
        question: game.question_en_cours,
        mot: game.mot_en_cours,
        grille: grille,
        bandeau: [definition_question.innerHTML, definition_propos.textContent, definition_lettre.textContent, definition_explication.innerHTML],
        reponse: definition_reponse.className,
        parties: parties
    });
}

// Pendant une animation d'attente, rien à annuler ni à refaire
function peutAnnuler() {
    return game.partie.etape != "attente" && game.partie.historique.length > 1;
}

function peutRefaire() {
    return game.partie.etape != "attente" && game.partie.annulees.length > 0;
}

function annulerEtape() {
    if (!peutAnnuler()) {
        return;
    }
    var partie = game.partie;
    var annulee = partie.historique.pop();
    annulee.temps = partie.temps;
    reprendreEtape(partie.historique.pop(), [...partie.annulees, annulee]); // setEtape remet l'étape dans l'historique
}

function refaireEtape() {
    if (!peutRefaire()) {
        return;
    }
    reprendreEtape(game.partie.annulees.at(-1), game.partie.annulees.slice(0, -1));
}

// Ctrl+Z et Ctrl+Y, tant que la régie est affichée
function raccourciRegie(event) {
    var raccourci = getRaccourciAnnulation(event);
    if (!raccourci || regie.hidden || game.mode != "game" || saut_confirmation.open || selection.open || preparation.open || correction.open || modification.open) {
        return;
    }
    event.preventDefault();
    raccourci == "annuler" ? annulerEtape() : refaireEtape();
}

// annulees : étapes qu'on pourra encore refaire
function reprendreEtape(avant, annulees) {
    var partie = game.partie;
    stopChrono();
    clearTimeout(partie.attente);
    couperSons();

    Object.assign(partie, avant.partie);
    avant.joueurs?.forEach((joueur, i) => Object.assign(game.partie_club.joueurs[i], joueur));
    game.question_en_cours = avant.question;
    game.mot_en_cours = avant.mot;
    // Les cases sont reprises une à une : une nouvelle grille rejouerait ses animations
    game_grid.className = avant.grille.className;
    var cases = avant.grille.querySelectorAll("td > div");
    game_grid.querySelectorAll("td > div").forEach(function(cell, i) {
        if (cell.className != cases[i].className) {
            cell.className = cases[i].className;
        }
        if (cell.textContent != cases[i].textContent) {
            cell.innerHTML = cases[i].innerHTML;
        }
    });
    showBanner(...avant.bandeau);
    definition_reponse.className = avant.reponse;
    showScore();
    annulerParties(avant.parties);
    setEtape(...avant.etape);
    partie.annulees = annulees;

    // Le chrono attend l'opérateur, avec le temps qui restait
    if (["question", "reponse", "mot", "finale"].includes(partie.etape) && !getRegles().sans_chrono) {
        partie.temps = Math.max(avant.temps, 5);
        partie.pause = true;
        showChrono();
        partie_chrono.classList.add("actif");
    }
    showRegie();
}

// Une fin de partie annulée ne compte plus dans la bibliothèque
function annulerParties(parties) {
    try {
        if (localStorage.getItem(CLE_PARTIES) == parties) {
            return;
        }
        parties == null ? localStorage.removeItem(CLE_PARTIES) : localStorage.setItem(CLE_PARTIES, parties);
    } catch (erreur) {
        // Stockage refusé : la partie n'avait pas été enregistrée
    }
}
