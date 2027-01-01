/*
 * Écran entre deux manches et à la fin d'une partie à plusieurs (#bilan) : classement, qui continue, manche suivante. Il prend la place de la grille et de la question dans la régie, à l'étape « fin ».
 * Avec lui, « Modifier la partie » (#modification) : les grilles qui restent à jouer, et ce que montre la fenêtre publique.
 */

/* Qui continue */

// Il faut assez de joueurs pour les manches qui restent : chacune en arrête au moins un, et une manche se joue à deux
function getMinimumQualifies(partie) {
    return partie.elimination ? partie.manches.length - partie.manche : JOUEURS_MIN;
}

// Le classement décide, sauf si l'opérateur a choisi lui-même
function getContinuent(partie) {
    return game.partie.qualifies ? game.partie.qualifies.map(place => partie.joueurs[place]) : getQualifies(partie);
}

function changerQualifie(place, continue_) {
    var partie = game.partie_club;
    var places = getContinuent(partie).map(joueur => partie.joueurs.indexOf(joueur));
    game.partie.qualifies = continue_ ? [...places, place] : places.filter(p => p != place);
    showFinManche();
    bilan_classement.querySelector(`[value="${place}"]`)?.focus();
}

/* Écran */

// Classement affiché en régie et dans la fenêtre publique. suivante : une autre manche vient, hors finale ; finie : la partie est terminée
function getBilan() {
    var partie = game.partie_club;
    var finale = game.partie.finale != undefined;
    var suivante = !finale && partie.manche < partie.manches.length - 1;
    var classes = suivante ? classerJoueurs(getJoueursEnJeu(partie.joueurs)) : getClassementFinal(partie);
    var continuent = suivante ? getContinuent(partie) : classes.slice(0, 1);
    var getManche = joueur => joueur.manche_arret ?? partie.manche + 1;
    return {
        suivante: suivante,
        finie: finale || (!suivante && !partie.finale),
        lignes: classes.map(function(joueur, i) {
            var continue_ = continuent.includes(joueur);
            return {
                place: partie.joueurs.indexOf(joueur),
                nom: joueur.nom,
                score: joueur.score,
                continue: continue_,
                detail: suivante ? (continue_ ? "Continue" : "S'arrête")
                    : i > 0 ? `Manche ${getManche(joueur)}`
                    : finale ? `Finale : ${compter(game.partie.trouves.size, "mot")} sur ${game.grille_en_cours.length}`
                    : partie.finale ? "Joue la finale" : "Gagne"
            };
        }),
        egalite: classes.some((joueur, i) => i > 0 && joueur.score == classes[i-1].score && getManche(joueur) == getManche(classes[i-1]))
    };
}

// Appelée par showRegie
function showBilan() {
    var visible = game.partie_club != null && game.partie.etape == "fin";
    document.body.classList.toggle("en_bilan", visible);
    bilan.hidden = !visible;
    if (!visible) {
        if (game.partie_club && game.partie.finale) {
            partie_titre.textContent = `Finale : ${getJoueursEnJeu(game.partie_club.joueurs)[0].nom}`;
        }
        return;
    }
    var partie = game.partie_club;
    var etat = getBilan();
    partie_titre.textContent = etat.finie ? "Partie terminée" : `Fin de la manche ${partie.manche + 1} sur ${partie.manches.length}`;
    bilan_titre.textContent = partie_etape.textContent;
    bilan_message.textContent = definition_question.textContent;
    bilan_classement.replaceChildren(...etat.lignes.map(function(l, i) {
        var ligne = creerElement("li", "", "bilan_joueur" + (l.continue ? " continue" : ""));
        ligne.append(creerElement("small", i + 1), creerElement("span", l.nom), etat.suivante ? creerChoixQualifie(partie, l, etat.lignes) : creerElement("em", l.detail), creerElement("b", l.score));
        return ligne;
    }));
    bilan_egalite.hidden = !etat.egalite;

    bilan_suite.hidden = etat.finie;
    if (!etat.finie) {
        var choix = etat.suivante ? partie.manches[partie.manche + 1].grille : partie.grille_finale;
        bilan_suite_titre.textContent = etat.suivante ? `Manche ${partie.manche + 2}` : "Finale";
        bilan_suite_regle.textContent = !etat.suivante ? "Le gagnant la joue seul." : partie.elimination ? "Les points repartent de zéro." : "Les points s'ajoutent.";
        bilan_grille.textContent = getTitreGrille(choix);
    }
}

function creerChoixQualifie(partie, ligne, lignes) {
    var label = creerElement("label", "", "interrupteur");
    var champ = creerElement("input", "");
    var assez = lignes.filter(l => l.continue).length > getMinimumQualifies(partie);
    Object.assign(champ, {type: "checkbox", value: ligne.place, checked: ligne.continue, disabled: ligne.continue && !assez, ariaLabel: `${ligne.nom} continue`});
    champ.role = "switch";
    champ.onchange = () => changerQualifie(ligne.place, champ.checked);
    label.append(creerElement("span", ligne.detail), champ);
    return label;
}

// Après la finale, ou après la dernière manche s'il n'y en a pas
function showFinPartie() {
    setEtape("fin", `${getClassementFinal(game.partie_club)[0].nom} gagne la partie`,
        [["Rejouer avec les mêmes joueurs", rejouerPartieClub, true], ["Préparer une autre partie", openJouer]]);
}

// Mêmes joueurs, manches et règles ; les grilles au hasard changent
function rejouerPartieClub() {
    lancerBrouillon(game.partie_club.brouillon);
}

/* Modifier la partie */

// Manches suivantes, puis finale : leur nom, les grilles possibles, et où leur grille est enregistrée
function getGrillesRestantes() {
    var partie = game.partie_club;
    var lignes = partie.manches.map((manche, i) => ({nom: `Manche ${i + 1}`, rayons: ["jeu", "perso"], objet: manche, cle: "grille"})).slice(partie.manche + 1);
    if (partie.finale && !game.partie.finale) {
        lignes.push({nom: "Finale", rayons: ["finale"], objet: partie, cle: "grille_finale"});
    }
    return lignes;
}

function openModification() {
    modification_grilles.replaceChildren(...getGrillesRestantes().map(function(ligne) {
        var label = creerElement("label", "");
        label.append(creerElement("span", ligne.nom), creerListeGrilles(ligne));
        return label;
    }));
    modification_points.checked = game.partie_club.affichage.points;
    modification_classement.checked = game.partie_club.affichage.classement;
    if (!modification.open) {
        ouvrirSansTemps(modification);
    }
}

// « Rejouer avec les mêmes joueurs » garde aussi ce choix
function modifierAffichage(nom, valeur) {
    game.partie_club.affichage[nom] = game.partie_club.brouillon.affichage[nom] = valeur;
    enregistrerEnCours();
    envoyerGrille([]);
}

// Une grille déjà prise par une autre manche ne peut pas revenir
function creerListeGrilles(ligne) {
    var liste = creerElement("select", "");
    var prises = game.partie_club.manches.map(manche => manche.grille);
    ligne.rayons.filter(rayon => getChoix(rayon).length > 0).forEach(function(rayon) {
        var groupe = creerElement("optgroup", "");
        groupe.label = {jeu: "Grilles du jeu", perso: "Mes grilles", finale: "Finales"}[rayon];
        groupe.append(...getChoix(rayon).map(function(choix) {
            var option = creerElement("option", getTitreGrille(choix));
            option.value = choix;
            option.disabled = prises.includes(choix) && choix != ligne.objet[ligne.cle];
            return option;
        }));
        liste.append(groupe);
    });
    liste.value = ligne.objet[ligne.cle];
    liste.onchange = function() {
        ligne.objet[ligne.cle] = liste.value;
        enregistrerEnCours();
        showRegie();
        openModification();
        modification_grilles.querySelectorAll("select").forEach(l => l.value == liste.value && l.focus());
    };
    return liste;
}
