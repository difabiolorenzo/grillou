/*
 * Saisie d'une réponse : 26 boutons pour une lettre (#partie_lettres), et une case par lettre pour un mot (#partie_cases).
 * Au Grand saut et en finale, reglages.ecriture décide : tous les mots restants en liste, avec leurs cases, un champ ordinaire (#partie_reponse) où écrire n'importe lequel, ou les deux.
 * Sur un écran tactile, le clavier intégré écrit dans les cases, voir appuyer dans clavier.js.
 */

var rangs = []; // mots affichés, voir creerRang
var rang_actif = 0;
var cases_mot = []; // cases du rang actif. Une entrée par lettre : sa case dans la grille, son bouton, la bonne lettre, et « fixe » si elle est déjà trouvée
var case_active = 0; // où va la prochaine lettre ; cases_mot.length quand le mot est complet
var champ_actif = false; // avec les cases et le champ à l'écran, le dernier des deux où le joueur est allé

function initSaisie() {
    partie_lettres.replaceChildren(...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(function(lettre) {
        var bouton = creerElement("button", lettre, "partie_lettre");
        bouton.type = "button";
        bouton.onclick = () => game.partie.etape == "question" ? donnerReponse(lettre) : ecrireLettre(lettre);
        return bouton;
    }));
    // Un clic ne prend pas le focus : la touche Entrée valide toujours le mot
    [partie_lettres, partie_cases, partie_form.querySelector("button")].forEach(groupe => groupe.addEventListener("mousedown", event => event.preventDefault()));
    partie_reponse.addEventListener("focus", () => champ_actif = true);
    partie_cases.addEventListener("focus", () => champ_actif = false);
    document.addEventListener("keydown", toucheSaisie);
    // Le deuxième clic d'un double clic tombe sur ce qui remplace le bouton : il ne doit ni continuer, ni choisir un mot, ni lancer le Grand saut
    [partie_boutons, partie_mots, partie_saut].forEach(groupe => groupe.addEventListener("click", event => event.detail > 1 && event.stopImmediatePropagation(), true));
}

// Pour une question, l'ordre alphabétique : un clavier AZERTY donnerait la réponse de plusieurs d'entre elles. Pour écrire un mot, la même disposition que le clavier intégré, avec des rangées centrées
function rangerLettres(clavier) {
    var rangees = clavier ? DISPOSITIONS[CLAVIER] : ["ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    var boutons = new Map([...partie_lettres.children].map(bouton => [bouton.textContent, bouton]));
    partie_lettres.classList.toggle("disposition", clavier);
    partie_lettres.replaceChildren(...rangees.flatMap(rangee => [...rangee].map(function(lettre, i) {
        var bouton = boutons.get(lettre);
        bouton.tabIndex = clavier ? -1 : 0; // les touches écrivent déjà le mot : Tab va droit au champ ou à Valider
        bouton.style.gridColumnStart = clavier && i == 0 ? Math.floor((10 - rangee.length) / 2) + 1 : "";
        return bouton;
    })));
}

function toucheSaisie(event) {
    var affichee = [partie_lettres, partie_cases].some(groupe => groupe.getClientRects().length > 0);
    if (!affichee || event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog:modal")) {
        return;
    }
    if (document.activeElement == partie_reponse) {
        // Le champ s'occupe de ses touches ; les flèches haut et bas ramènent aux cases
        if (["ArrowUp", "ArrowDown"].includes(event.key) && !partie_cases.hidden) {
            partie_cases.focus({preventScroll: true});
            event.preventDefault();
        }
        return;
    }
    var lettres = event.key.length == 1 ? normaliser(event.key) : "";
    if (game.partie.etape == "question") {
        // Une touche choisit la lettre sans l'envoyer : Entrée la valide, comme pour un mot
        if (lettres.length == 1) {
            [...partie_lettres.children].find(bouton => bouton.textContent == lettres).focus();
            jouerSon("touche");
        }
        return;
    }

    if (lettres) {
        [...lettres].forEach(ecrireCase);
    } else if (event.key == "Backspace") {
        effacerCase();
    } else if (event.key == "ArrowLeft" || event.key == "ArrowRight") {
        deplacerCase(event.key == "ArrowLeft" ? -1 : 1);
    } else if (event.key == "ArrowUp" || event.key == "ArrowDown") {
        activerRang(chercherRang(event.key == "ArrowUp" ? -1 : 1));
    } else if (event.key == "Enter" && !document.activeElement.matches("button")) {
        if (!event.repeat) {
            validerReponse();
        }
    } else {
        return;
    }
    event.preventDefault();
}

// Où vont les lettres et Valider : dans le champ, ou dans les cases
function ecritAuChamp() {
    return partie_cases.hidden || (!partie_reponse.hidden && champ_actif);
}

// Bouton Valider et touche Entrée. Un mot incomplet n'est pas envoyé
function validerReponse() {
    if (ecritAuChamp()) {
        donnerReponse(partie_reponse.value);
        return;
    }
    var vides = cases_mot.filter(c => !getLettre(c));
    if (vides.length > 0) {
        activerCase(chercherVide(0));
        secouer(vides.map(c => c.bouton));
        return;
    }
    var reponse = cases_mot.map(getLettre).join("");
    var id = rangs[rang_actif].id;
    if (game.partie.etape != "mot" && reponse != game.grille_en_cours[id].mot) {
        var message = `${reponse} n'est pas le mot ${id + 1}`;
        game.partie.etape == "saut" ? mauvaiseReponse(message, true) : refuserMot(message);
        return;
    }
    donnerReponse(reponse);
}

// Efface un mot refusé en finale, là où il est écrit
function viderReponse() {
    if (ecritAuChamp()) {
        partie_reponse.value = "";
        secouer([partie_reponse]);
        return;
    }
    var ecrites = cases_mot.filter(c => !c.fixe);
    ecrites.forEach(c => delete c.cell.dataset.saisie);
    activerCase(chercherVide(0));
    secouer(ecrites.map(c => c.bouton));
}

/* Cases d'un mot, ou des mots du Grand saut et de la finale */

// Un rang par mot. Au Grand saut et en finale, la liste garde les mots trouvés, pour que rien ne bouge
// Les lettres écrites restent dans la grille, dans un attribut : deux mots qui se croisent partagent leur case, et la fenêtre publique, qui ne reçoit que le texte, ne les voit pas
function preparerCases() {
    var etape = game.partie.etape;
    var liste = etape == "saut" || etape == "finale";
    if (!liste) {
        effacerLettres();
    }
    game_grid.querySelectorAll(".cell_white[data-saisie]").forEach(cell => delete cell.dataset.saisie);
    rangs = (partie_cases.hidden ? [] : liste ? game.partie.liste_saut : [game.mot_en_cours]).map(creerRang);
    partie_cases.classList.toggle("liste", liste && rangs.length > 0);
    partie_cases.style.setProperty("--rangs", Math.ceil(rangs.length / 2)); // sur deux colonnes, voir jeu.css
    partie_cases.setAttribute("aria-label", liste ? "Mots à trouver" : "Votre mot");
    partie_cases.replaceChildren(...rangs.map(r => r.element));
    rangerLettres(rangs.length > 0);
    // Après un mot trouvé, on passe au suivant de la liste
    activerRang(rangs[rang_actif] && !rangs[rang_actif].trouve ? rang_actif : chercherRang(1));
}

function creerRang(id, rang) {
    var mot = game.grille_en_cours[id].mot;
    var trouve = game.partie.trouves.has(id);
    var element = creerElement("div", "", "partie_rang" + (trouve ? " trouve" : ""));
    element.role = "group";
    element.ariaLabel = `Mot ${id + 1}, ${compter(mot.length, "lettre")}`;
    var numero = creerElement("button", id + 1, "partie_numero");
    var cases = getWordCells(id).map(function(cell, i) {
        var fixe = cell.classList.contains("cell_white");
        var bouton = creerElement("button", "", "partie_case" + (fixe ? " fixe" : ""));
        bouton.disabled = fixe;
        bouton.onclick = () => choisirRang(rang, i);
        return {cell: cell, bouton: bouton, fixe: fixe, lettre: mot[i]};
    });
    numero.disabled = trouve;
    numero.ariaLabel = `Écrire le mot ${id + 1}`;
    numero.onclick = () => choisirRang(rang);
    element.append(numero, ...cases.map(c => c.bouton));
    element.querySelectorAll("button").forEach(function(bouton) {
        bouton.type = "button";
        bouton.tabIndex = -1; // au clavier, les flèches suffisent
    });
    return {id: id, element: element, cases: cases, trouve: trouve};
}

function effacerLettres() {
    game_grid.querySelectorAll("[data-saisie]").forEach(cell => delete cell.dataset.saisie);
    rang_actif = 0;
    champ_actif = game.partie.finale != undefined; // contre le temps, le champ d'abord
}

// Rang voisin dont le mot reste à trouver, en faisant le tour de la liste
function chercherRang(sens) {
    for (var i = 1; i < rangs.length; i++) {
        var rang = (rang_actif + i * sens + rangs.length * i) % rangs.length;
        if (!rangs[rang].trouve) {
            return rang;
        }
    }
    return rang_actif;
}

// Au clic, les lettres reviennent aussi dans les cases
function choisirRang(rang, place) {
    partie_cases.focus({preventScroll: true});
    activerRang(rang, place);
}

// place : case choisie, sinon la première vide
function activerRang(rang, place) {
    rang_actif = rang;
    cases_mot = rangs[rang]?.cases || [];
    activerCase(place ?? chercherVide(0));
}

function getLettre(c) {
    return c.fixe ? c.lettre : c.cell.dataset.saisie || "";
}

function activerCase(place) {
    case_active = place;
    rangs.forEach(function(r, rang) {
        var actif = rang == rang_actif;
        r.element.classList.toggle("actif", actif);
        r.element.ariaCurrent = actif;
        r.cases.forEach(function(c, i) {
            c.bouton.textContent = getLettre(c);
            c.bouton.classList.toggle("active", actif && i == place);
            c.bouton.ariaLabel = `Lettre ${i + 1} : ${getLettre(c) || "vide"}`;
        });
    });
    // Dans une liste, le numéro du mot qu'on écrit ressort aussi dans la grille
    game_grid.querySelectorAll("[data-actif]").forEach(cell => delete cell.dataset.actif);
    if (partie_cases.classList.contains("liste")) {
        getCell(caseDuMot(game.grille_en_cours[rangs[rang_actif].id], -1)).dataset.actif = "";
    }
}

// Première case vide à partir d'une place, sinon depuis le début du mot
function chercherVide(depart) {
    var place = cases_mot.findIndex((c, i) => i >= depart && !getLettre(c));
    if (place == -1) {
        place = cases_mot.findIndex(c => !getLettre(c));
    }
    return place == -1 ? cases_mot.length : place;
}

// Case voisine, sans compter les lettres déjà trouvées, ou -1
function chercherVoisine(sens) {
    var place = case_active + sens;
    while (cases_mot[place]?.fixe) {
        place += sens;
    }
    return cases_mot[place] ? place : -1;
}

// Clic sur une des 26 lettres
function ecrireLettre(lettre) {
    if (!ecritAuChamp()) {
        ecrireCase(lettre);
        return;
    }
    appuyer(lettre);
}

function ecrireCase(lettre) {
    var c = cases_mot[case_active];
    if (!c) {
        return;
    }
    // Après une lettre remplacée, on continue sur la case voisine ; sinon, sur la prochaine case vide
    var voisine = getLettre(c) ? chercherVoisine(1) : -1;
    c.cell.dataset.saisie = lettre;
    activerCase(voisine == -1 ? chercherVide(case_active) : voisine);
    jouerSon("touche");
}

// Vide la case active, ou la précédente si elle est déjà vide
function effacerCase() {
    var place = cases_mot[case_active] && getLettre(cases_mot[case_active]) ? case_active : chercherVoisine(-1);
    if (place == -1) {
        return;
    }
    delete cases_mot[place].cell.dataset.saisie;
    activerCase(place);
    jouerSon("touche");
}

function deplacerCase(sens) {
    var place = chercherVoisine(sens);
    if (place != -1) {
        activerCase(place);
    }
}
