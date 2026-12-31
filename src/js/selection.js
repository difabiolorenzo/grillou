/*
 * Écran de sélection, ouvert par « Jouer » : la grille et les règles de la partie, puis « Lancer la partie ».
 * Il s'ouvre aussi à la fin d'une partie. Le choix reste dans selection_choix, au format de game.choix : la partie affichée derrière ne change pas tant que la nouvelle n'est pas lancée.
 */
var selection_choix = "0";

function openSelection() {
    preparerSelection();
    selection.showModal();
    selection.scrollTop = 0;
}

// Une grille est déjà choisie : celle de la dernière partie commencée, sinon la dernière jouée, ou, si elle a été terminée, la première grille du jeu qui ne l'a pas encore été
function preparerSelection() {
    verifierChoix();
    chargerParties();
    var reprise = getDerniereReprise();
    selection_choix = reprise || game.choix;
    if (!reprise && estTerminee(game.choix)) {
        selection_choix = getChoix("jeu").find(choix => !estTerminee(choix)) || game.choix;
    }
    var genre = selection_choix.split("_")[0];
    choisirRayonGrilles(["perso", "finale"].includes(genre) ? genre : "jeu");
    showChoix();
}

function quitterSelection() {
    selection.close();
    if (game.mode != "menu") {
        switchMode("menu");
    }
}

// Une partie commencée reprend, sauf avec « Recommencer »
function lancerSelection(recommencer) {
    selection.close();
    switchMode("game", selection_choix, !recommencer);
}

/* Grilles */

// Grilles à jouer d'un rayon : jeu, perso ou finale
function getChoix(rayon) {
    if (rayon == "perso") {
        return creation.grilles.map((grille, i) => "perso_" + i).filter(choix => estJouable(getGrille(choix)));
    }
    return rayon == "finale" ? game.finales.map((finale, i) => "finale_" + i) : game.grilles.map((grille, i) => String(i));
}

function getPartieJouee(choix) {
    var cle = getClePartie(getGrille(choix));
    return parties_jouees.find(p => getClePartie(p) == cle);
}

// Sa partie est allée jusqu'au bout, même s'il manque des mots : les réponses ont été montrées
function estTerminee(choix) {
    return getPartieJouee(choix) != undefined;
}

// « Jouée » seulement si tous les mots ont été trouvés
function getStatutGrille(choix) {
    var jouee = getPartieJouee(choix);
    return getReprise(choix) ? "En cours"
        : !jouee ? ""
        : jouee.trouves < jouee.mots.length ? `${compter(jouee.trouves, "mot")} sur ${jouee.mots.length}`
        : "Jouée";
}

function choisirRayonGrilles(rayon) {
    selection.querySelector(`[name=selection_rayon][value=${rayon}]`).checked = true;
    var liste = getChoix(rayon);
    selection_hasard.disabled = liste.length < 2;
    selection_liste.replaceChildren(...liste.map(choix => creerCarteGrille(choix, "selection_grille", selection_choix)));
    if (liste.length == 0) {
        selection_liste.append(creerElement("p", "Aucune grille prête. Avec « Créer », dans le menu principal, placez au moins 2 mots et écrivez leurs définitions."));
    }
}

// nom : celui du groupe de boutons ; choisie : la grille déjà choisie. Sert aussi à la préparation d'une partie à plusieurs
function creerCarteGrille(choix, nom, choisie) {
    var carte = document.createElement("label");
    var bouton = document.createElement("input");
    bouton.type = "radio";
    bouton.name = nom;
    bouton.value = choix;
    bouton.checked = choix == choisie;
    var texte = creerElement("span", "", "carte_texte");
    var titre = creerElement("b", getTitreGrille(choix));
    var statut = getStatutGrille(choix);
    if (statut) {
        titre.append(" ", creerElement("span", statut, "carte_statut"));
    }
    texte.append(titre, creerElement("small", getEtatGrille(choix)));
    var cadre = creerElement("span", "", "carte");
    cadre.append(creerDessin(choix), texte);
    carte.append(bouton, cadre);
    return carte;
}

// Les cases sans leurs lettres. Le thème et la forme d'une finale restent une surprise, voir startPartie
function creerDessin(choix) {
    var dessin = creerElement("span", "", "carte_dessin");
    dessin.setAttribute("aria-hidden", "true");
    if (choix.startsWith("finale_") && !estTerminee(choix)) {
        dessin.classList.add("cache");
        dessin.textContent = "?";
        return dessin;
    }
    dessin.append(...occuper(getGrille(choix).mots).map(c => creerElement("i", "", c.lettre ? "pleine" : "")));
    return dessin;
}

function getEtatGrille(choix) {
    var grille = getGrille(choix);
    if (choix.startsWith("finale_")) {
        return estTerminee(choix) ? grille.titre : "Thème surprise";
    }
    var points = grille.mots.reduce((total, m) => total + m.mot.length, 0);
    return `Mots ${["", "faciles", "moyens", "difficiles"][grille.niveau]}, ${points} points`;
}

function choisirGrille(choix) {
    selection_choix = choix;
    showChoix();
}

// Une autre grille du rayon affiché, pas encore terminée s'il en reste
function tirerGrille() {
    var autres = getChoix(selection.querySelector("[name=selection_rayon]:checked").value).filter(choix => choix != selection_choix);
    var nouvelles = autres.filter(choix => !estTerminee(choix));
    var liste = nouvelles.length > 0 ? nouvelles : autres;
    var choix = liste[Math.floor(Math.random() * liste.length)];
    var bouton = selection_liste.querySelector(`[value="${choix}"]`);
    bouton.checked = true;
    bouton.parentElement.scrollIntoView({block: "nearest"});
    choisirGrille(choix);
}

/* Règles et résumé */

function showChoix() {
    selection_nom.textContent = getTitreGrille(selection_choix);
    var reprise = getReprise(selection_choix);
    selection_etat.textContent = reprise ? `En cours, ${getEtatReprise(selection_choix)}` : getEtatGrille(selection_choix);
    selection_lancer.textContent = reprise ? "Reprendre" : "Lancer la partie";
    selection_recommencer.hidden = !reprise;
    showRegles();
}

// La finale a ses propres règles : ni difficulté ni mot offert. Celles d'une partie commencée ne changent pas : les règles choisies ici servent à la recommencer
function showRegles() {
    var finale = selection_choix.startsWith("finale_");
    var difficulte = getDifficulte();
    selection.querySelector(`[name=difficulte][value="${reglages.difficulte}"]`).checked = true;
    selection.querySelector(`[name=ecriture][value=${reglages.ecriture}]`).checked = true;
    selection_premier_mot.checked = reglages.premier_mot;
    selection_chrono.checked = !reglages.sans_chrono;
    selection_difficulte.disabled = selection_premier_mot.disabled = finale;
    selection_detail.textContent = (getReprise(selection_choix) ? "« Reprendre » garde les règles de la partie commencée, « Recommencer » suit celles-ci. " : "") + (finale
        ? `Finale : ${REGLES.lettres_finale} lettres à ouvrir, puis tous les mots à trouver ` + (reglages.sans_chrono ? "sans limite de temps" : `en ${REGLES.temps_finale} s`)
        : `Objectif de ${getObjectif(getGrille(selection_choix).mots)} points, ` + (reglages.sans_chrono ? "sans limite de temps" : `${difficulte.temps_question} s par question, ${difficulte.temps_mot} s par mot`));
}
