/*
 * Bibliothèque, ouverte depuis le menu principal : la base de mots, les grilles créées et les grilles jouées. Et la fenêtre des crédits.
 * Les grilles jouées sont enregistrées dans le navigateur (localStorage) à la fin d'une partie, quand toutes leurs lettres sont déjà dévoilées.
 * Un mot de la base présent dans une grille du jeu pas encore terminée reste caché, pour ne pas donner de réponse.
 */
var CLE_PARTIES = "grillou_parties";
var PARTIES_GARDEES = 100;

// Grilles terminées, la dernière jouée d'abord : {titre, finale, mots, parties, score, trouves, date}. score et trouves sont les meilleurs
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

/* Fenêtre */

function openBibliotheque() {
    chargerCreations();
    chargerParties();
    showMots();
    showCreees();
    showJouees();
    choisirRayon("mots");
    bibliotheque.showModal();
    bibliotheque.scrollTop = 0;
}

// rayon : mots, creees ou jouees
function choisirRayon(rayon) {
    bibliotheque.querySelector(`[name=biblio_rayon][value=${rayon}]`).checked = true;
    ["mots", "creees", "jouees"].forEach(nom => document.getElementById("biblio_" + nom).hidden = nom != rayon);
}

function creerElement(balise, texte, classe) {
    var element = document.createElement(balise);
    element.textContent = texte;
    element.className = classe || "";
    return element;
}

/* Mots et définitions */

// Mots des grilles du jeu que le joueur n'a pas encore terminées
function getMotsCaches() {
    var finies = new Set(parties_jouees.map(getClePartie));
    return new Set([...game.grilles, ...game.finales].filter(g => !finies.has(getClePartie(g))).flatMap(g => g.mots.map(m => m.mot)));
}

function showMots() {
    var caches = getMotsCaches();
    var visibles = game.mots.filter(m => !caches.has(normaliser(m.mot)));
    var nombre = game.mots.length - visibles.length;
    biblio_liste.replaceChildren(...visibles.map(function(m) {
        var ligne = document.createElement("li");
        ligne.append(creerElement("strong", m.mot), creerElement("span", m.definition));
        return ligne;
    }));
    biblio_caches.hidden = nombre == 0;
    biblio_caches.textContent = nombre > 1
        ? `${nombre} mots restent cachés : ils sont dans des grilles que vous n'avez pas encore terminées.`
        : "1 mot reste caché : il est dans une grille que vous n'avez pas encore terminée.";
    biblio_recherche.value = "";
    chercherMot("");
}

// Cherche dans les mots et les définitions, sans tenir compte des accents
function chercherMot(texte) {
    var cherche = normaliser(texte);
    var nombre = 0;
    [...biblio_liste.children].forEach(function(ligne) {
        ligne.hidden = ![...ligne.children].some(element => normaliser(element.textContent).includes(cherche));
        nombre += !ligne.hidden;
    });
    biblio_compte.textContent = nombre == 0 ? "Aucun mot trouvé" : compter(nombre, "mot");
}

/* Grilles créées et grilles jouées */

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

function showJouees() {
    biblio_jouees.replaceChildren(...parties_jouees.map(function(p) {
        var resultat = p.finale ? `${compter(p.trouves, "mot")} sur ${p.mots.length}` : compter(p.score, "point");
        var date = new Date(p.date).toLocaleDateString("fr-FR", {day: "numeric", month: "long", year: "numeric"});
        return creerLigneGrille(p, p.finale ? `Finale : ${p.titre}` : p.titre,
            p.parties > 1 ? `Meilleur résultat : ${resultat}. ${p.parties} parties, la dernière le ${date}` : `${resultat}, le ${date}`);
    }));
    if (parties_jouees.length == 0) {
        biblio_jouees.append(creerElement("p", "Aucune grille terminée pour le moment. Les grilles s'ajoutent ici à la fin d'une partie, avec leurs réponses."));
    }
}

// Une grille à déplier : son dessin, puis ses mots et leurs définitions
function creerLigneGrille(grille, titre, etat) {
    var ligne = creerElement("details", "", "biblio_grille");
    var nom = creerElement("span", titre);
    nom.append(creerElement("small", etat));
    var resume = document.createElement("summary");
    resume.append(nom);

    var dessin = creerElement("div", "", "biblio_dessin");
    dessin.setAttribute("aria-hidden", "true"); // la liste des mots dit la même chose
    dessin.append(...occuper(grille.mots).map(c => c.numero != null
        ? creerElement("span", c.numero + 1, "cell_number " + grille.mots[c.numero].orientation)
        : creerElement("span", c.lettre, c.lettre ? "cell_white" : "")));

    var liste = creerElement("ol", "", "biblio_mots");
    liste.append(...grille.mots.map(function(m) {
        var element = document.createElement("li");
        element.append(creerElement("strong", `${m.mot} ${m.orientation == "h" ? "→" : "↓"}`));
        if (m.definition) {
            element.append(creerElement("span", m.definition));
        }
        return element;
    }));
    ligne.append(resume, dessin, liste);
    return ligne;
}

/* Crédits */

async function openCredits() {
    credits.showModal();
    // La version vient du nom de la mémoire du jeu, voir sw.js : rien à afficher quand index.html est ouvert depuis un fichier
    try {
        var versions = (await caches.keys()).filter(nom => nom.startsWith("grillou-v")).map(nom => +nom.slice(9));
    } catch (erreur) {
        versions = [];
    }
    credits_version.hidden = versions.length == 0;
    credits_version.textContent = `Version ${Math.max(...versions)}`;
}
