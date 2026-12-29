/*
 * Annulation, en mode club : chaque étape garde l'état de la partie au moment où elle commence. Annuler reprend celui de l'étape d'avant.
 * Tout nouvel état de la partie doit être ajouté à memoriserEtape et à annulerEtape.
 */

// Appelée à la fin de setEtape, avec les mêmes valeurs
function memoriserEtape(etape, texte, boutons) {
    if (!reglages.club) {
        return;
    }
    var partie = game.partie;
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
            lettres: [...partie.lettres]
        },
        question: game.question_en_cours,
        mot: game.mot_en_cours,
        grille: grille,
        bandeau: [definition_question.innerHTML, definition_propos.textContent, definition_lettre.textContent, definition_explication.innerHTML],
        reponse: definition_reponse.className,
        parties: parties
    });
}

function annulerEtape() {
    var partie = game.partie;
    if (partie.etape == "attente" || partie.historique.length < 2) {
        return;
    }
    stopChrono();
    clearTimeout(partie.attente);
    couperSons();
    partie.historique.pop();
    var avant = partie.historique.pop(); // setEtape la remet

    Object.assign(partie, avant.partie);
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

    // Le chrono attend l'opérateur, avec le temps qui restait
    if (!partie_form.hidden && !reglages.sans_chrono) {
        partie.temps = Math.max(avant.temps, 5);
        partie.pause = true;
        showChrono();
        partie_chrono.classList.add("actif");
        showRegie();
    }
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
