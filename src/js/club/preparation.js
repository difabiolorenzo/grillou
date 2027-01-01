/*
 * Préparation d'une partie à plusieurs, ouverte par « Jouer » en mode club : la partie (joueurs et déroulement), les règles et l'écran public, en trois étapes que l'on parcourt dans l'ordre qu'on veut.
 * Tout ce qui est choisi va dans memoire_club.brouillon (manches.js), enregistré à chaque changement. « Lancer la partie » en fait game.partie_club.
 */
var NOMBRE_ETAPES = 3; // Partie, Règles, Écran public

// Réglages de l'étape Règles, dans l'ordre de l'écran : [nom dans regles.valeurs, texte, précision, unité]
var REGLAGES_CLUB = {
    "Trouver la lettre": [
        ["rapide", "Le plus rapide répond", "Sinon, chacun son tour"],
        ["relance", "Une erreur relance les autres", "Sinon, on passe à la suite"],
        ["temps_question", "Temps par question", "", " s"],
        ["temps_reponse", "Temps pour répondre", "", " s"]
    ],
    "Trouver le mot": [
        ["mot_rejouable", "Un mot manqué reste jouable", "Sinon, il est perdu"],
        ["premier_mot", "Premier mot offert", "Sans points"],
        ["temps_mot", "Temps par mot", "", " s"],
        ["questions", "Questions par grille", "", ""]
    ],
    "Grand saut": [
        ["saut", "Autorisé", "Entre deux questions"],
        ["saut_partage", "S'il est manqué, points partagés", "Sinon, chacun les reçoit tous"]
    ]
};

var etape_preparation = 1;
var etapes_vues = new Set();

function openPreparation() {
    chargerClub();
    chargerCreations();
    chargerParties();
    chargerEnCours();
    preparation_reinitialiser.textContent = "Réinitialiser";
    preparation_nom.value = "";
    showErreurNom("");
    preparation.showModal();
    choisirEtape(1);
}

// « Jouer » et « Autre grille »
function openJouer() {
    reglages.club ? openPreparation() : openSelection();
}

function quitterPreparation() {
    preparation.close();
    if (game.mode != "menu") {
        switchMode("menu");
    }
}

function choisirEtape(etape) {
    etape_preparation = etape;
    etapes_vues.add(etape);
    fermerNomRegles();
    showPreparation();
    preparation_contenu.scrollTop = 0;
    // Un champ qui prend le focus ouvre le clavier du téléphone : là, on attend que le joueur le touche
    (etape == 1 && !tactile.matches && !preparation_nom.disabled ? preparation_nom : preparation_etapes.children[etape - 1]).focus({preventScroll: true});
}

// Tout changement du brouillon passe ici
function enregistrerPreparation() {
    enregistrerClub();
    showPreparation();
}

function showPreparation() {
    var brouillon = memoire_club.brouillon;
    var manque = verifierBrouillon(brouillon);
    verifierGrilles(brouillon);
    preparation_pret.textContent = manque || "Prêt à lancer";
    preparation_etat.lastElementChild.textContent = club_refuse ? "Brouillon non enregistré" : "Brouillon enregistré";

    [...preparation_etapes.children].forEach(function(bouton, i) {
        var fait = etapes_vues.has(i + 1) && (i > 0 || !manque);
        bouton.querySelector("b").textContent = fait && i + 1 != etape_preparation ? "✓" : i + 1;
        bouton.toggleAttribute("aria-current", false);
        if (i + 1 == etape_preparation) {
            bouton.setAttribute("aria-current", "step");
        }
    });
    [...preparation_contenu.children].forEach((bloc, i) => bloc.hidden = i + 1 != etape_preparation);
    var derniere = etape_preparation == NOMBRE_ETAPES;
    preparation_precedent.disabled = etape_preparation == 1;
    preparation_suivant.hidden = derniere;
    preparation_lancer.disabled = manque != "";
    preparation_lancer.classList.toggle("principal", derniere);

    [showPartieClub, showReglesClub, showEcranPublic][etape_preparation - 1](brouillon);
}

// Remet le brouillon à zéro, après un second appui. Les règles enregistrées restent
function reinitialiserPreparation() {
    if (preparation_reinitialiser.textContent != "Confirmer : tout effacer") {
        preparation_reinitialiser.textContent = "Confirmer : tout effacer";
        return;
    }
    preparation_reinitialiser.textContent = "Réinitialiser";
    memoire_club.brouillon = creerBrouillon();
    etapes_vues.clear();
    enregistrerClub();
    choisirEtape(1);
}

// Une grille créée a pu être effacée depuis : la manche revient au hasard
function verifierGrilles(brouillon) {
    var perdue = choix => choix && (!getGrille(choix) || !estJouable(getGrille(choix)) && choix.startsWith("perso_"));
    brouillon.manches.filter(manche => perdue(manche.grille)).forEach(manche => manche.grille = "");
    if (perdue(brouillon.grille_finale)) {
        brouillon.grille_finale = "";
    }
}

function lancerPreparation() {
    var brouillon = memoire_club.brouillon;
    if (verifierBrouillon(brouillon)) {
        return;
    }
    enregistrerClub();
    preparation.close();
    lancerBrouillon(brouillon);
}

function lancerBrouillon(brouillon) {
    verifierGrilles(brouillon);
    lancerPartieClub(brouillon, melangerGrilles("jeu"), melangerGrilles("finale"));
    switchMode("game", game.partie_club.manches[0].grille, false, game.partie_club);
}

// Grilles que le hasard peut donner : d'abord celles que personne n'a commencées ni terminées ici
function melangerGrilles(rayon) {
    var melange = getChoix(rayon).map(choix => ({choix: choix, rang: (getStatutGrille(choix) ? 1 : 0) + Math.random()}));
    return melange.sort((a, b) => a.rang - b.rang).map(m => m.choix);
}

/* 1. Partie : joueurs */

function showPartieClub(brouillon) {
    showJoueursPreparation(brouillon);
    showManches(brouillon);
}

function showJoueursPreparation(brouillon) {
    var noms = brouillon.noms;
    var complet = noms.length >= JOUEURS_MAX;
    preparation_compte.textContent = `${compter(noms.length, "joueur")}, ${JOUEURS_MAX} au maximum`;
    preparation_nom.disabled = preparation_ajouter.disabled = complet;
    preparation_joueurs.replaceChildren(...noms.map(creerBadgeJoueur));
}

// Un clic sur le nom le modifie sur place ; glisser le badge change l'ordre des joueurs
function creerBadgeJoueur(nom, i) {
    var badge = creerElement("li", "", "preparation_joueur");
    var champ = document.createElement("input");
    champ.type = "text";
    champ.value = nom;
    champ.maxLength = NOM_MAX;
    champ.size = nom.length; // pour les navigateurs sans field-sizing, voir preparation.css
    champ.autocomplete = "off";
    champ.spellcheck = false;
    champ.enterKeyHint = "done";
    champ.ariaLabel = `Nom du joueur ${i + 1}`;
    champ.setAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight");
    champ.onkeydown = function(event) {
        if (event.key == "Enter") {
            champ.blur();
        } else if (event.altKey && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
            event.preventDefault(); // sinon, le navigateur change de page
            champ.blur(); // enregistre le nom en cours
            deplacerJoueur(i, i + (event.key == "ArrowLeft" ? -1 : 1));
            [...preparation_joueurs.querySelectorAll("input")].find(c => c.value == champ.value).focus({preventScroll: true});
        }
    };
    champ.onchange = () => renommerJoueur(i, champ);
    var retirer = creerElement("button", "", "preparation_retirer");
    retirer.type = "button";
    retirer.title = retirer.ariaLabel = `Retirer ${nom}`;
    retirer.innerHTML = "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M3 3l10 10M13 3L3 13\"/></svg>";
    retirer.onclick = () => retirerJoueur(i);
    var numero = creerElement("b", i + 1);
    numero.title = "Glisser pour changer l'ordre";
    badge.append(numero, champ, retirer);
    badge.onpointerdown = event => glisserJoueur(event, badge, champ);
    return badge;
}

function showErreurNom(message) {
    preparation_erreur.textContent = message;
}

// Bouton « + » ou touche Entrée
function ajouterJoueur(event) {
    event.preventDefault();
    if (ajouterNom(preparation_nom.value)) {
        preparation_nom.value = "";
    }
    (preparation_nom.disabled ? preparation_suivant : preparation_nom).focus({preventScroll: true});
}

function ajouterNom(nom) {
    var brouillon = memoire_club.brouillon;
    var erreur = verifierNom(nom, brouillon.noms);
    showErreurNom(erreur);
    if (erreur) {
        secouer([preparation_nom]);
        return false;
    }
    changerJoueurs(brouillon, [...brouillon.noms, nettoyerNom(nom)]);
    enregistrerPreparation();
    return true;
}

// Renommer ne touche pas aux manches
function renommerJoueur(place, champ) {
    var noms = memoire_club.brouillon.noms;
    var erreur = verifierNom(champ.value, noms, place);
    showErreurNom(erreur);
    if (erreur) {
        champ.value = noms[place];
        return;
    }
    noms[place] = champ.value = nettoyerNom(champ.value);
    champ.size = noms[place].length;
    champ.nextElementSibling.title = champ.nextElementSibling.ariaLabel = `Retirer ${noms[place]}`;
    enregistrerClub();
}

function retirerJoueur(place) {
    var brouillon = memoire_club.brouillon;
    changerJoueurs(brouillon, brouillon.noms.filter((n, i) => i != place));
    showErreurNom("");
    enregistrerPreparation();
    (preparation_joueurs.children[Math.min(place, brouillon.noms.length - 1)]?.querySelector("button") || preparation_nom).focus({preventScroll: true});
}

function deplacerJoueur(depart, arrivee) {
    var noms = memoire_club.brouillon.noms;
    arrivee = Math.max(0, Math.min(arrivee, noms.length - 1));
    noms.splice(arrivee, 0, ...noms.splice(depart, 1));
    enregistrerPreparation();
}

// Tout le badge se tire, sauf « Retirer » et un nom en cours d'écriture : on y sélectionne du texte
function glisserJoueur(event, badge, champ) {
    if (event.button != 0 || !event.isPrimary || event.target.closest("button") || champ == document.activeElement) {
        return;
    }
    var depart = [...preparation_joueurs.children].indexOf(badge);
    var cadre = badge.getBoundingClientRect();
    var prise = {x: event.clientX - cadre.left, y: event.clientY - cadre.top};
    var glisse = false;
    badge.setPointerCapture(event.pointerId);
    // Le champ ne prend le focus qu'au relâchement, si le badge n'a pas bougé
    badge.onmousedown = e => e.preventDefault();

    badge.onpointermove = function(e) {
        if (!glisse) {
            if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 6) {
                return;
            }
            glisse = true;
            document.activeElement.blur(); // enregistre un autre nom en cours d'écriture
            badge.classList.add("glisse");
        }
        placerBadge(badge, e.clientX, e.clientY);
        badge.style.translate = "";
        var place = badge.getBoundingClientRect();
        badge.style.translate = `${e.clientX - prise.x - place.left}px ${e.clientY - prise.y - place.top}px`;
    };
    var finir = function(e) {
        badge.onpointermove = badge.onpointerup = badge.onpointercancel = badge.onmousedown = null;
        if (glisse) {
            var arrivee = [...preparation_joueurs.children].indexOf(badge);
            deplacerJoueur(depart, arrivee);
        } else if (e.type == "pointerup" && event.target == champ) {
            champ.select();
        }
    };
    badge.onpointerup = badge.onpointercancel = finir;
}

// Met le badge à la place visée : après ceux des lignes au-dessus, et ceux dont le pointeur a passé le milieu. Ce sont les autres qui bougent dans la page, car le badge perdrait le pointeur
function placerBadge(badge, x, y) {
    var autres = [...preparation_joueurs.children].filter(autre => autre != badge);
    var avant = autres.filter(function(autre) {
        var cadre = autre.getBoundingClientRect();
        return y > cadre.bottom || (y >= cadre.top && x > cadre.left + cadre.width / 2);
    });
    badge.before(...avant);
    badge.after(...autres.filter(autre => !avant.includes(autre)));
    [...preparation_joueurs.children].forEach((element, i) => element.firstElementChild.textContent = i + 1);
}

/* 1. Partie : déroulement */

function showManches(brouillon) {
    var manches = brouillon.manches;
    var focus = [...preparation_manches.querySelectorAll("button, input")].indexOf(document.activeElement);
    preparation.querySelector(`[name=preparation_elimination][value="${brouillon.elimination ? 1 : ""}"]`).checked = true;
    preparation_manches.replaceChildren(...manches.map((manche, i) => creerCarteManche(brouillon, manche, i)), creerCarteFinale(brouillon));
    // Les cartes viennent d'être refaites : le bouton utilisé garde le focus, ou son voisin s'il ne sert plus
    if (focus >= 0) {
        var boutons = [...preparation_manches.querySelectorAll("button, input")];
        (boutons[focus]?.disabled ? boutons.slice(Math.max(0, focus - 1), focus + 2).find(b => !b.disabled) : boutons[focus])?.focus({preventScroll: true});
    }

    var maximum = getManchesMax(brouillon);
    preparation_plus.disabled = manches.length >= maximum;
    preparation_moins.disabled = manches.length <= 1;
    preparation_duree.textContent = `${compter(manches.length, "grille")}${brouillon.finale ? " et une finale" : ""}, environ ${getDureeEstimee(brouillon)} minutes`;
    // Sans explication, « Ajouter une manche » grisé surprendrait
    preparation_limite.textContent = verifierBrouillon(brouillon) ? "Ajoutez au moins 2 joueurs pour régler le déroulement."
        : brouillon.elimination && manches.length >= maximum && maximum < MANCHES_MAX ? `${compter(maximum, "manche")} au plus à ${brouillon.noms.length} joueurs, car chacune en arrête au moins un.`
        : "";
}

function creerCarteManche(brouillon, manche, i) {
    var manches = brouillon.manches;
    var joueurs = i > 0 ? manches[i - 1].continuent : Math.max(JOUEURS_MIN, brouillon.noms.length);
    var derniere = i == manches.length - 1;
    var continuent = derniere ? 1 : manche.continuent;
    var carte = creerElement("li", "", "manche");
    carte.append(creerElement("h3", `Manche ${i + 1}`), creerElement("p", compter(joueurs, "joueur")), creerPions(joueurs, continuent));

    if (derniere) {
        carte.append(creerElement("p", brouillon.finale ? "Le premier joue la finale" : "Le premier gagne", "manche_suite"));
    } else if (!brouillon.elimination) {
        carte.append(creerElement("p", "Tous continuent", "manche_suite"));
    } else {
        var changer = function(pas) {
            changerContinuent(brouillon, i, manche.continuent + pas);
            enregistrerPreparation();
        };
        carte.append(creerCompteur(`${continuent} continue${continuent > 1 ? "nt" : ""}`, "Joueurs qui continuent",
            continuent > manches.length - i, continuent < joueurs - 1, changer));
    }
    carte.append(creerBoutonGrille(manche.grille, i));
    return carte;
}

// Un pion par joueur : jaune s'il continue, pâle s'il s'arrête
function creerPions(joueurs, continuent) {
    var pions = creerElement("span", "", "pions");
    pions.setAttribute("aria-hidden", "true");
    pions.append(...Array.from({length: joueurs}, (rien, i) => creerElement("i", "", i < continuent ? "continue" : "")));
    return pions;
}

function creerCarteFinale(brouillon) {
    var carte = creerElement("li", "", "manche finale");
    carte.classList.toggle("retiree", !brouillon.finale);
    var texte = creerElement("label", "Jouer la finale", "interrupteur");
    var bouton = document.createElement("input");
    bouton.type = "checkbox";
    bouton.role = "switch";
    bouton.checked = brouillon.finale;
    bouton.onchange = function() {
        brouillon.finale = bouton.checked;
        enregistrerPreparation();
    };
    texte.append(bouton);
    var grille = creerBoutonGrille(brouillon.grille_finale, -1);
    grille.disabled = !brouillon.finale;
    carte.append(creerElement("h3", "Finale"), creerElement("p", brouillon.finale ? "1 joueur" : "Pas de finale"), creerPions(1, brouillon.finale ? 1 : 0), texte, grille);
    return carte;
}

// Boutons − et + autour d'une valeur
function creerCompteur(valeur, nom, moins, plus, changer) {
    var compteur = creerElement("span", "", "compteur");
    compteur.role = "group";
    compteur.ariaLabel = nom;
    var creer = function(signe, texte, possible, pas) {
        var bouton = creerElement("button", signe, "grillou-btn");
        bouton.type = "button";
        bouton.ariaLabel = `${texte} : ${nom}`;
        bouton.disabled = !possible;
        bouton.onclick = () => changer(pas);
        return bouton;
    };
    var texte = creerElement("b", valeur);
    texte.role = "status";
    compteur.append(creer("−", "Moins", moins, -1), texte, creer("+", "Plus", plus, 1));
    return compteur;
}

function creerBoutonGrille(choix, place) {
    var bouton = creerElement("button", "", "grillou-btn manche_grille");
    bouton.type = "button";
    bouton.ariaHasPopup = "dialog";
    bouton.ariaLabel = `Choisir la grille : ${choix ? getTitreGrille(choix) : "au hasard"}`;
    var dessin = creerElement("span", "?", "carte_dessin cache");
    dessin.setAttribute("aria-hidden", "true");
    bouton.append(choix ? creerDessin(choix) : dessin, creerElement("span", choix ? getTitreGrille(choix) : "Au hasard"));
    bouton.onclick = () => openGrilleManche(place);
    return bouton;
}

function changerManches(pas) {
    var brouillon = memoire_club.brouillon;
    changerNombreManches(brouillon, brouillon.manches.length + pas);
    enregistrerPreparation();
}

/* Choisir une grille */

var place_grille = 0; // manche dont on choisit la grille, ou -1 pour la finale
var grille_vue = ""; // grille affichée, au format de game.choix

function openGrilleManche(place) {
    place_grille = place;
    var brouillon = memoire_club.brouillon;
    var actuelle = place < 0 ? brouillon.grille_finale : brouillon.manches[place].grille;
    preparation_grille_titre.textContent = `Quelle grille pour la ${place < 0 ? "finale" : `manche ${place + 1}`} ?`;
    preparation_reponses.checked = false;
    preparation_rayons.hidden = place < 0;
    preparation_grille.showModal();
    showRayonManche(place < 0 ? "finale" : actuelle.startsWith("perso_") ? "perso" : "jeu", actuelle);
}

// choix : grille à montrer d'abord ; sinon, la première encore libre
function showRayonManche(rayon, choix) {
    var liste = getChoix(rayon);
    if (rayon != "finale") {
        preparation_rayons.querySelector(`[value=${rayon}]`).checked = true;
    }
    grille_vue = choix || liste.find(c => !getManchePrise(c) && !getStatutGrille(c)) || liste.find(c => !getManchePrise(c)) || liste[0] || "";
    preparation_grilles.replaceChildren(...liste.map(c => creerCarteGrille(c, "preparation_grille_choix", grille_vue)));
    if (liste.length == 0) {
        preparation_grilles.append(creerElement("p", "Aucune grille prête. Avec « Créer », dans le menu principal, placez au moins 2 mots et écrivez leurs définitions."));
    }
    showGrilleManche();
    var carte = preparation_grilles.querySelector(":checked");
    carte?.parentElement.scrollIntoView({block: "nearest"});
    (carte || preparation_grille.querySelector("button")).focus({preventScroll: true});
}

// Manche qui a déjà cette grille, à partir de 1, ou 0
function getManchePrise(choix) {
    return memoire_club.brouillon.manches.findIndex((manche, i) => i != place_grille && manche.grille == choix) + 1;
}

function voirGrille(choix) {
    grille_vue = choix;
    showGrilleManche();
}

// Le dessin entier et les mots de la grille. Sans les réponses, seulement les cases et le nombre de lettres ; pour une finale, dont la forme est une surprise, rien
function showGrilleManche() {
    var grille = grille_vue && getGrille(grille_vue);
    var reponses = preparation_reponses.checked;
    var secrete = grille_vue.startsWith("finale_") && !reponses;
    preparation_apercu.replaceChildren(...(!grille ? [] : secrete ? [creerElement("p", "Le thème et les mots d'une finale sont une surprise. « Montrer les réponses » les affiche.")] : [creerDessinGrille(grille, reponses)]));
    preparation_mots.replaceChildren(...(!grille || secrete ? [] : reponses ? [creerListeMots(grille)] : [creerListeLongueurs(grille)]));
    preparation_mots.hidden = !grille || secrete;

    var prise = grille ? getManchePrise(grille_vue) : 0;
    preparation_grille_nom.textContent = grille ? getTitreGrille(grille_vue) + (reponses && grille_vue.startsWith("finale_") ? ` : ${grille.titre}` : "") : "";
    preparation_grille_etat.textContent = prise ? `Déjà choisie pour la manche ${prise}`
        : grille ? [getEtatGrille(grille_vue), compter(grille.mots.length, "mot"), getStatutGrille(grille_vue)].filter(texte => texte).join(", ") : "";
    preparation_prendre.disabled = !grille || prise > 0;
}

function creerListeLongueurs(grille) {
    var liste = creerElement("ol", "", "biblio_mots longueurs");
    liste.append(...grille.mots.map(function(m) {
        var element = document.createElement("li");
        element.append(creerElement("strong", compter(m.mot.length, "lettre")));
        return element;
    }));
    return liste;
}

// choix : "" pour laisser au hasard
function prendreGrille(choix) {
    var brouillon = memoire_club.brouillon;
    if (place_grille < 0) {
        brouillon.grille_finale = choix;
    } else {
        brouillon.manches[place_grille].grille = choix;
    }
    preparation_grille.close();
    enregistrerPreparation();
}

/* 2. Règles */

function showReglesClub(brouillon) {
    var regles = brouillon.regles;
    var changes = getReglagesChanges(regles);
    var modele = MODELES[regles.modele];
    var personnalisees = !regles.nom && changes.length > 0;

    preparation_modeles.replaceChildren(...Object.keys(MODELES).map(function(cle) {
        return creerCarteModele(MODELES[cle].nom, MODELES[cle].detail, !regles.nom && !personnalisees && cle == regles.modele, personnalisees && cle == regles.modele, () => creerRegles(cle));
    }), ...memoire_club.regles.map(function(enregistrees) {
        var carte = creerCarteModele(enregistrees.nom, `D'après ${MODELES[enregistrees.modele].nom}`, regles.nom == enregistrees.nom, false, () => lireRegles(enregistrees));
        var effacer = creerElement("button", "Effacer", "effacer");
        effacer.type = "button";
        effacer.ariaLabel = `Effacer ${enregistrees.nom}`;
        effacer.onclick = () => effacerRegles(enregistrees.nom);
        carte.append(effacer);
        return carte;
    }));

    preparation_regles_nom.textContent = personnalisees || regles.nom ? getNomRegles(regles) : `Règles ${modele.nom}`;
    preparation_regles_etat.textContent = changes.length == 0 ? "Changer un réglage les personnalise."
        : `D'après ${modele.nom}, ${changes.length} réglage${changes.length > 1 ? "s changés" : " changé"}`;
    preparation_enregistrer.hidden = !personnalisees || !preparation_nommer.hidden;

    var actif = document.activeElement.closest?.("[data-regle]");
    var bouton = actif && [...actif.querySelectorAll("button, input")].indexOf(document.activeElement);
    preparation_reglages.replaceChildren(...Object.entries(REGLAGES_CLUB).map(function([titre, lignes]) {
        var groupe = creerElement("section", "", "reglages_groupe");
        groupe.append(creerElement("h3", titre), ...lignes.map(ligne => creerLigneRegle(regles, changes, ...ligne)));
        return groupe;
    }));
    if (actif) {
        var boutons = [...preparation_reglages.querySelectorAll(`[data-regle=${actif.dataset.regle}] :is(button, input)`)];
        (boutons[bouton].disabled ? boutons.find(b => !b.disabled) : boutons[bouton])?.focus({preventScroll: true});
    }
}

// creer : renvoie les règles que donne cette carte
function creerCarteModele(nom, detail, choisi, depart, creer) {
    var carte = creerElement("div", "", "modele");
    var choix = document.createElement("label");
    var bouton = document.createElement("input");
    bouton.type = "radio";
    bouton.name = "preparation_modele";
    bouton.checked = choisi;
    bouton.onchange = function() {
        memoire_club.brouillon.regles = creer();
        fermerNomRegles();
        enregistrerPreparation();
        preparation_modeles.querySelector(":checked").focus({preventScroll: true});
    };
    var texte = creerElement("span", "", "modele_texte");
    texte.append(creerElement("b", nom), ...(depart ? [creerElement("em", "Point de départ")] : []), creerElement("small", detail));
    choix.append(bouton, texte);
    carte.append(choix);
    return carte;
}

function creerLigneRegle(regles, changes, cle, nom, detail, unite) {
    var valeur = regles.valeurs[cle];
    var depart = MODELES[regles.modele];
    var change = changes.includes(cle);
    var ecrire = v => typeof v == "boolean" ? (v ? "oui" : "non") : v + unite;
    var changer = function(nouvelle) {
        changerRegle(regles, cle, nouvelle);
        regles.nom = ""; // des règles enregistrées ne changent pas : celles-ci en repartent
        enregistrerPreparation();
    };

    var precision = change ? `${depart.nom} : ${ecrire(depart.valeurs[cle])}` : detail;
    var texte = creerElement("span", nom);
    if (precision) {
        texte.append(creerElement("small", precision));
    }
    var ligne;
    if (typeof valeur == "boolean") {
        ligne = creerElement("label", "", "interrupteur");
        var bouton = document.createElement("input");
        bouton.type = "checkbox";
        bouton.role = "switch";
        bouton.checked = valeur;
        bouton.disabled = cle == "saut_partage" && !regles.valeurs.saut; // sans Grand saut, rien à partager
        bouton.onchange = () => changer(bouton.checked);
        ligne.append(texte, bouton);
    } else {
        var [min, max, pas] = BORNES_REGLES[cle];
        ligne = creerElement("div", "", "interrupteur");
        ligne.append(texte, creerCompteur(ecrire(valeur), nom, valeur > min, valeur < max, sens => changer(valeur + sens * pas)));
    }
    ligne.dataset.regle = cle;
    ligne.classList.toggle("change", change);
    return ligne;
}

function ouvrirNomRegles() {
    preparation_nommer.hidden = false;
    preparation_enregistrer.hidden = true;
    preparation_regles_champ.value = "";
    showErreurRegles();
    preparation_regles_champ.focus();
}

function fermerNomRegles() {
    preparation_nommer.hidden = true;
}

// Le nom d'un modèle est refusé ; un nom déjà pris remplace ses règles, et le bouton le dit
function showErreurRegles() {
    var nom = nettoyerNom(preparation_regles_champ.value);
    var modele = Object.values(MODELES).find(m => estMemeNom(m.nom, nom));
    preparation_regles_erreur.textContent = modele ? `${modele.nom} est déjà le nom d'un modèle.` : "";
    preparation_regles_valider.textContent = memoire_club.regles.some(r => estMemeNom(r.nom, nom)) ? "Remplacer" : "Enregistrer";
    preparation_regles_valider.disabled = !nom || modele != undefined;
}

function nommerRegles(event) {
    event.preventDefault();
    if (preparation_regles_valider.disabled) {
        return;
    }
    var nom = nettoyerNom(preparation_regles_champ.value);
    // Le même nom, écrit autrement : on remplace, sans créer un double
    nom = memoire_club.regles.find(r => estMemeNom(r.nom, nom))?.nom || nom;
    enregistrerRegles(memoire_club.brouillon.regles, nom);
    memoire_club.brouillon.regles.nom = nom;
    fermerNomRegles();
    enregistrerPreparation();
    preparation_modeles.querySelector(":checked").focus({preventScroll: true});
}

// Si ce sont les règles choisies, leurs réglages restent, sans nom
function effacerRegles(nom) {
    oublierRegles(nom);
    if (memoire_club.brouillon.regles.nom == nom) {
        memoire_club.brouillon.regles.nom = "";
    }
    enregistrerPreparation();
    preparation_etapes.children[1].focus({preventScroll: true});
}

/* 3. Écran public */

function showEcranPublic(brouillon) {
    preparation_points.checked = brouillon.affichage.points;
    preparation_classement.checked = brouillon.affichage.classement;
    preparation_griser.checked = reglages.griser;
}

function changerAffichage(nom, valeur) {
    memoire_club.brouillon.affichage[nom] = valeur;
    enregistrerPreparation();
}
