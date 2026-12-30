/*
 * Clavier intégré, à la place de celui du téléphone, pour écrire un mot. Pendant une question, les lettres de #partie_lettres (saisie.js) prennent sa place.
 * Il ne sert que sur un écran tactile (classe tactile sur body). Les champs restent de vrais champs : inputmode="none" empêche seulement le téléphone d'ouvrir son clavier.
 * Les définitions, les titres et les codes gardent le clavier du téléphone, voir suivreClavier dans creation.js.
 */
// Trois rangées de 10 lettres au plus (8 pour la dernière, qui porte aussi Effacer et Valider).
// Pour une autre disposition, l'ajouter ici et changer CLAVIER : l'affichage s'adapte.
var DISPOSITIONS = {
    azerty: ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN"],
    // qwerty: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"],
    // qwertz: ["QWERTZUIOP", "ASDFGHJKL", "YXCVBNM"],
};
var CLAVIER = "azerty";

var tactile = matchMedia("(pointer: coarse)");

function initClavier() {
    var touche = (texte, valeur) => `<button type="button" class="touche" data-touche="${valeur || texte}">${texte}</button>`;
    var rangees = DISPOSITIONS[CLAVIER].map(lettres => [...lettres].map(lettre => touche(lettre)).join(""));
    rangees[2] = touche("Effacer", "effacer") + rangees[2] + touche("Valider", "valider");
    clavier.innerHTML = rangees.map(rangee => `<div class="rangee">${rangee}</div>`).join("");

    // Une lettre s'écrit dès l'appui : avec deux pouces rapides, le navigateur n'envoie pas toujours de clic
    var appuyee = null;
    clavier.addEventListener("pointerdown", function(event) {
        appuyee = event.target.closest(".touche:not([data-touche=valider])");
        if (appuyee) {
            appuyer(appuyee.dataset.touche);
        }
    });
    // Le clic sert à Valider et aux lecteurs d'écran
    clavier.addEventListener("click", function(event) {
        var bouton = event.target.closest(".touche");
        if (bouton && bouton != appuyee) {
            appuyer(bouton.dataset.touche);
        }
        appuyee = null;
    });
    // Le champ garde le focus et son curseur
    clavier.addEventListener("mousedown", event => event.preventDefault());

    creation_mot.addEventListener("focus", showClavier);
    creation_mot.addEventListener("blur", showClavier);
    tactile.addEventListener("change", suivreEcran);
    suivreEcran();
}

function suivreEcran() {
    document.body.classList.toggle("tactile", tactile.matches);
    [partie_reponse, creation_mot].forEach(champ => champ.inputMode = tactile.matches ? "none" : "");
    showClavier();
}

// Champ dans lequel le clavier écrit, ou null s'il n'y a rien à écrire
function getChampClavier() {
    if (game.mode == "game" && !partie_form.hidden) {
        return partie_reponse;
    }
    return game.mode == "making" && document.activeElement == creation_mot ? creation_mot : null;
}

function showClavier() {
    clavier.hidden = !tactile.matches || !getChampClavier();
    // À la souris, les 26 lettres écrivent aussi un mot
    partie_lettres.hidden = game.partie?.etape != "question" && (partie_cases.hidden || tactile.matches);
}

function appuyer(touche) {
    var champ = getChampClavier();
    if (!champ) {
        return;
    }
    // Un mot s'écrit dans ses cases, voir saisie.js
    if (champ == partie_reponse && !partie_cases.hidden) {
        touche == "valider" ? validerReponse() : touche == "effacer" ? effacerCase() : ecrireCase(touche);
        return;
    }
    champ.focus({preventScroll: true});
    if (touche == "valider") {
        champ.form.requestSubmit();
        return;
    }

    var debut = champ.selectionStart;
    var fin = champ.selectionEnd;
    if (touche == "effacer") {
        champ.setRangeText("", debut == fin ? Math.max(0, debut - 1) : debut, fin, "end");
    } else if (champ.maxLength < 0 || champ.value.length - (fin - debut) < champ.maxLength) {
        champ.setRangeText(touche, debut, fin, "end");
    }
    champ.dispatchEvent(new Event("input", {bubbles: true}));
}
