/*
 * Bibliothèque, ouverte depuis le menu principal : la base de mots, les questions par lettre, les grilles créées et les grilles du jeu.
 * Les grilles jouées, même s'il y manque des mots, sont enregistrées dans le navigateur (localStorage) à la fin d'une partie, quand toutes leurs lettres sont déjà dévoilées.
 * Un mot, une question ou une grille que le joueur n'a pas encore joué reste caché, pour ne pas donner de réponse, jusqu'à ce qu'il demande à tout voir.
 */
var CLE_PARTIES = "grillou_parties";
var PARTIES_GARDEES = 100;
var CLE_QUESTIONS = "grillou_questions";
var MOTS_PAR_PAGE = 30;

// Grilles terminées, la dernière jouée d'abord : {titre, finale, niveau, mots, parties, score, trouves, date}. score et trouves sont les meilleurs
var parties_jouees = [];

function chargerParties() {
    try {
        var donnees = JSON.parse(localStorage.getItem(CLE_PARTIES));
    } catch (erreur) {
        donnees = null; // stockage refusé par le navigateur, ou contenu illisible
    }
    parties_jouees = Array.isArray(donnees) ? donnees : [];
}

function getClePartie(grille) {
    return JSON.stringify([grille.titre, grille.mots.map(m => m.mot)]);
}

// Appelée à la fin d'une grille ou d'une finale
function enregistrerPartie() {
    chargerParties();
    var grille = getSelectedGrille();
    var cle = getClePartie(grille);
    var place = parties_jouees.findIndex(p => getClePartie(p) == cle);
    var avant = place < 0 ? {parties: 0, score: 0, trouves: 0} : parties_jouees.splice(place, 1)[0];
    parties_jouees.unshift({
        titre: grille.titre,
        finale: game.partie.finale != undefined,
        niveau: grille.niveau,
        mots: grille.mots,
        parties: avant.parties + 1,
        score: Math.max(avant.score, game.partie.score),
        trouves: Math.max(avant.trouves, game.partie.trouves.size),
        date: Date.now()
    });
    parties_jouees.length = Math.min(parties_jouees.length, PARTIES_GARDEES);
    try {
        localStorage.setItem(CLE_PARTIES, JSON.stringify(parties_jouees));
    } catch (erreur) {
        // Stockage refusé : la partie n'apparaîtra pas dans la bibliothèque
    }
}

// Questions dont le joueur a déjà vu la réponse, voir getCleQuestion
var questions_vues = new Set();
var devoiles = new Set(); // rayons que le joueur a demandé à voir en entier, jusqu'à la prochaine ouverture : mots, questions ou grilles

function chargerQuestions() {
    try {
        var donnees = JSON.parse(localStorage.getItem(CLE_QUESTIONS));
    } catch (erreur) {
        donnees = null;
    }
    questions_vues = new Set(Array.isArray(donnees) ? donnees : []);
}

function getCleQuestion(question) {
    return question.question + (question.propos || "");
}

// Appelée quand la réponse de la question en cours s'affiche
function noterQuestion() {
    chargerQuestions();
    questions_vues.add(getCleQuestion(game.question_en_cours));
    try {
        localStorage.setItem(CLE_QUESTIONS, JSON.stringify([...questions_vues]));
    } catch (erreur) {
        // Stockage refusé : la question restera cachée dans la bibliothèque
    }
}

/* Fenêtre */

function openBibliotheque() {
    chargerCreations();
    chargerParties();
    chargerEnCours();
    chargerQuestions();
    devoiles.clear();
    showMots();
    showQuestions("A");
    showCreees();
    bibliotheque.querySelectorAll("#biblio_filtres [value='']").forEach(bouton => bouton.checked = true);
    showGrilles();
    choisirRayon("mots");
    bibliotheque.showModal();
    bibliotheque.scrollTop = 0;
}

// rayon : mots, questions, creees ou grilles
function choisirRayon(rayon) {
    bibliotheque.querySelector(`[name=biblio_rayon][value=${rayon}]`).checked = true;
    ["mots", "questions", "creees", "grilles"].forEach(nom => document.getElementById("biblio_" + nom).hidden = nom != rayon);
}

// Montre aussi ce que le joueur n'a pas encore joué
function devoiler(rayon) {
    devoiles.add(rayon);
    if (rayon == "mots") {
        showMots();
    } else if (rayon == "questions") {
        showQuestions(biblio_lettres.querySelector("[aria-pressed=true]").textContent);
    } else {
        showGrilles();
    }
    bibliotheque.querySelector("[name=biblio_rayon]:checked").focus({preventScroll: true}); // le bouton utilisé vient de disparaître
}

/* Mots et définitions */

var mots_visibles = []; // mots que le joueur peut lire
var mots_filtres = []; // ceux de la lettre ou de la recherche
var page_mots = 0;

function showMots() {
    var joues = new Set(parties_jouees.flatMap(p => p.mots.map(m => m.mot)));
    mots_visibles = game.mots.filter(m => devoiles.has("mots") || joues.has(normaliser(m.mot)));
    var nombre = game.mots.length - mots_visibles.length;
    biblio_mots_devoiler.hidden = biblio_caches.hidden = nombre == 0;
    biblio_caches.textContent = `Mots cachés : ${nombre} sur ${game.mots.length}. Un mot apparaît ici quand vous terminez une grille qui le contient.`;

    creerLettres(biblio_mots_lettres, ["Tous", ...ALPHABET], choisirLettreMots);
    var initiales = new Set(mots_visibles.map(m => normaliser(m.mot)[0]));
    [...biblio_mots_lettres.children].slice(1).forEach(bouton => bouton.disabled = !initiales.has(bouton.textContent));
    choisirLettreMots("Tous");
}

function choisirLettreMots(lettre) {
    biblio_recherche.value = "";
    filtrerMots(lettre, m => lettre == "Tous" || normaliser(m.mot)[0] == lettre);
}

// Cherche dans tous les mots et leurs définitions, sans tenir compte des accents
function chercherMot(texte) {
    var cherche = normaliser(texte);
    filtrerMots("Tous", m => normaliser(m.mot).includes(cherche) || normaliser(m.definition).includes(cherche));
}

function filtrerMots(lettre, garder) {
    marquerLettre(biblio_mots_lettres, lettre);
    mots_filtres = mots_visibles.filter(garder);
    page_mots = 0;
    biblio_compte.hidden = mots_visibles.length == 0; // tout est caché : le message en dessous suffit
    biblio_compte.textContent = mots_filtres.length == 0 ? "Aucun mot trouvé" : (lettre == "Tous" ? "" : `Lettre ${lettre} : `) + compter(mots_filtres.length, "mot");
    showPageMots();
}

function showPageMots() {
    var pages = Math.ceil(mots_filtres.length / MOTS_PAR_PAGE);
    biblio_liste.replaceChildren(...mots_filtres.slice(page_mots * MOTS_PAR_PAGE, (page_mots + 1) * MOTS_PAR_PAGE).map(function(m) {
        var ligne = document.createElement("li");
        ligne.append(creerElement("strong", m.mot), creerElement("span", m.definition));
        return ligne;
    }));
    biblio_pages.hidden = pages < 2;
    biblio_page.textContent = `Page ${page_mots + 1} sur ${pages}`;
    biblio_precedente.disabled = page_mots == 0;
    biblio_suivante.disabled = page_mots == pages - 1;
}

function changerPage(pas) {
    page_mots += pas;
    showPageMots();
    biblio_liste.scrollIntoView();
    // Au bout, le bouton utilisé ne sert plus : l'autre prend le focus
    (pas > 0 && biblio_suivante.disabled ? biblio_precedente : pas < 0 && biblio_precedente.disabled ? biblio_suivante : document.activeElement).focus({preventScroll: true});
}

/* Boutons de lettres, pour les mots et les questions */

var ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

function creerLettres(groupe, lettres, action) {
    if (groupe.firstChild) {
        return;
    }
    groupe.append(...lettres.map(function(lettre) {
        var bouton = creerElement("button", lettre, "biblio_lettre");
        bouton.type = "button";
        bouton.onclick = () => action(lettre);
        return bouton;
    }));
}

function marquerLettre(groupe, lettre) {
    [...groupe.children].forEach(bouton => bouton.setAttribute("aria-pressed", bouton.textContent == lettre));
}

/* Questions par lettre */

function showQuestions(lettre) {
    creerLettres(biblio_lettres, ALPHABET, showQuestions);
    marquerLettre(biblio_lettres, lettre);

    var questions = game.questions.filter(q => q.reponse == lettre);
    var visibles = questions.filter(q => devoiles.has("questions") || questions_vues.has(getCleQuestion(q)));
    var cachees = questions.length - visibles.length;
    biblio_questions_liste.replaceChildren(...visibles.map(creerLigneQuestion));
    biblio_questions_compte.textContent = `Lettre ${lettre} : ` + (cachees == 0 ? `${compter(questions.length, "question")}.`
        : `${compter(visibles.length, "question")} sur ${questions.length}. Celles qui ne vous ont pas encore été posées restent cachées.`);
    biblio_questions_devoiler.hidden = cachees == 0;
}

// La question, ce qu'il faut compléter, puis la réponse avec sa lettre en couleur
function creerLigneQuestion(q) {
    var ligne = document.createElement("li");
    ligne.append(creerTexteMarque("span", q.question, /\*(.+?)\*/, "u"));
    if (q.propos) {
        ligne.append(creerElement("span", q.propos, "biblio_propos"));
    }
    ligne.append(creerTexteMarque("strong", q.explication, /\[(.+?)\]/, "mark"));
    return ligne;
}

// Met dans une balise chaque passage repéré par le motif
function creerTexteMarque(balise, texte, motif, marque) {
    var element = document.createElement(balise);
    element.append(...texte.split(motif).map((morceau, i) => i % 2 ? creerElement(marque, morceau) : morceau));
    return element;
}

/* Grilles créées et grilles du jeu */

function showCreees() {
    var lignes = [];
    creation.grilles.forEach(function(grille, i) {
        if (grille.mots.length == 0) {
            return;
        }
        var manque = grille.mots.filter(m => !m.definition).length;
        var etat = manque ? `${compter(manque, "définition")} à écrire` : estJouable(grille) ? "prête à jouer" : "2 mots au moins pour jouer";
        var ligne = creerLigneGrille(grille, grille.titre, `${compter(grille.mots.length, "mot")}, ${etat}`);
        var bouton = creerElement("button", "Continuer cette grille", "grillou-btn");
        bouton.type = "button";
        bouton.onclick = () => continuerGrille(i);
        ligne.append(bouton);
        lignes.push(ligne);
    });
    biblio_creees.replaceChildren(...lignes);
    if (lignes.length == 0) {
        biblio_creees.append(creerElement("p", "Aucune grille pour le moment. Le mode création sert à en construire."));
    }
}

function continuerGrille(id) {
    if (id != creation.ouverte) {
        ouvrirGrille(id);
    }
    bibliotheque.close();
    switchMode("making");
}

var NIVEAUX_GRILLE = ["", "Facile", "Moyen", "Difficile"];

// Les grilles jouées, la dernière d'abord, puis celles du jeu que le joueur n'a pas encore terminées. Les filtres choisis s'appliquent aux deux
function showGrilles() {
    var statut = biblio_filtres.querySelector("[name=biblio_statut]:checked").value;
    var niveau = biblio_filtres.querySelector("[name=biblio_niveau]:checked").value;
    var garder = (grille, finale) => !niveau || (finale ? niveau == "finale" : grille.niveau == niveau);
    var finies = new Set(parties_jouees.map(getClePartie));
    // Le niveau n'était pas enregistré avec les premières parties : il est repris dans la grille, si elle existe encore
    var niveaux = new Map([...game.grilles, ...creation.grilles].map(g => [getClePartie(g), g.niveau]));
    var commencees = new Set(en_cours.map(r => r.cle));
    var lignes = [];

    parties_jouees.map(p => ({...p, niveau: p.niveau || niveaux.get(getClePartie(p))})).filter(p => statut != "restantes" && garder(p, p.finale)).forEach(function(p) {
        var resultat = p.finale ? `${compter(p.trouves, "mot")} sur ${p.mots.length}` : compter(p.score, "point")
            + (p.trouves < p.mots.length ? `, ${compter(p.trouves, "mot")} sur ${p.mots.length}` : "");
        var date = new Date(p.date).toLocaleDateString("fr-FR", {day: "numeric", month: "long", year: "numeric"});
        lignes.push(creerLigneGrille(p, p.finale ? `Finale : ${p.titre}` : p.titre, (!p.finale && p.niveau ? NIVEAUX_GRILLE[p.niveau] + ". " : "")
            + (commencees.has(getClePartie(p)) ? "En cours. " : "")
            + (p.parties > 1 ? `Meilleur résultat : ${resultat}. ${p.parties} parties, la dernière le ${date}` : `${resultat}, le ${date}`)));
    });

    var restantes = 0;
    [game.grilles, game.finales].forEach(liste => liste.forEach(function(grille, i) {
        if (finies.has(getClePartie(grille))) {
            return;
        }
        restantes++;
        var finale = liste == game.finales;
        if (statut == "jouees" || !garder(grille, finale)) {
            return;
        }
        var etat = (finale ? "" : NIVEAUX_GRILLE[grille.niveau] + ". ") + (commencees.has(getClePartie(grille)) ? "En cours" : "Pas encore jouée");
        if (devoiles.has("grilles")) {
            lignes.push(creerLigneGrille(grille, finale ? `Finale : ${grille.titre}` : grille.titre, etat));
            return;
        }
        // Le titre d'une finale est son thème : il reste caché aussi
        var ligne = creerElement("div", finale ? `Finale ${i + 1}` : grille.titre, "biblio_grille cachee");
        ligne.append(creerElement("small", etat));
        lignes.push(ligne);
    }));

    var total = game.grilles.length + game.finales.length;
    biblio_grilles_liste.replaceChildren(...lignes);
    biblio_grilles_vide.hidden = lignes.length > 0;
    biblio_grilles_compte.textContent = `Grilles du jeu terminées : ${total - restantes} sur ${total}.`
        + (restantes ? " Une grille montre ses mots quand vous l'avez terminée." : "");
    biblio_grilles_devoiler.hidden = restantes == 0 || devoiles.has("grilles");
}

// Une grille à déplier : son dessin, puis ses mots et leurs définitions
function creerLigneGrille(grille, titre, etat) {
    var ligne = creerElement("details", "", "biblio_grille");
    var nom = creerElement("span", titre);
    nom.append(creerElement("small", etat));
    var resume = document.createElement("summary");
    resume.append(nom);

    ligne.append(resume, creerDessinGrille(grille, true), creerListeMots(grille));
    return ligne;
}

// Sans les réponses, les cases restent jaunes et vides
function creerDessinGrille(grille, reponses) {
    var dessin = creerElement("div", "", "biblio_dessin");
    dessin.setAttribute("aria-hidden", "true"); // la liste des mots dit la même chose
    dessin.append(...occuper(grille.mots).map(c => c.numero != null
        ? creerElement("span", c.numero + 1, "cell_number " + grille.mots[c.numero].orientation)
        : creerElement("span", reponses ? c.lettre : "", !c.lettre ? "" : reponses ? "cell_white" : "cell_yellow")));
    return dessin;
}

function creerListeMots(grille) {
    var liste = creerElement("ol", "", "biblio_mots");
    liste.append(...grille.mots.map(function(m) {
        var element = document.createElement("li");
        element.append(creerElement("strong", `${m.mot} ${m.orientation == "h" ? "→" : "↓"}`));
        if (m.definition) {
            element.append(creerElement("span", m.definition));
        }
        return element;
    }));
    return liste;
}
