/*
 * Fenêtre publique du mode club : le même jeu, ouvert avec ?vue=publique. Elle ne montre que ce que la régie lui envoie, voir envoyerGrille (regie.js).
 */
var vue_publique = new URLSearchParams(location.search).get("vue") == "publique";

if (vue_publique) {
    document.documentElement.dataset.vue = "publique"; // lu par club.css
}

function initPublique() {
    document.title = "Grillou, écran public";
    menu_buttons.hidden = true; // en attendant une grille, seul le titre du jeu est affiché
    game_layout.inert = true;
    document.body.append(plein_ecran);
    plein_ecran.hidden = false;
    game_question.append(creerZone("p", "public_phrase"));
    game_view.append(creerZone("div", "public_joueurs"), creerZone("section", "public_bilan"));

    var vide = true;
    addEventListener("message", function(event) {
        if (event.source == opener && estDuJeu(event) && event.data?.type == "grille") {
            showPublique(event.data, vide);
            vide = false;
        }
    });
    var saluer = () => opener?.postMessage({type: "bonjour", vide: vide}, "*");
    saluer();
    setInterval(saluer, 1000);
}

function creerZone(balise, id) {
    var zone = creerElement(balise, "");
    zone.id = id;
    zone.hidden = true;
    return zone;
}

function showPublique(message, vide) {
    document.documentElement.dataset.contraste = message.contraste;
    document.documentElement.dataset.animations = message.animations;
    document.body.classList.toggle("finale", message.finale);
    menu_view.style.display = message.visible ? "none" : "";
    game_view.style.display = message.visible ? "" : "none";
    if (!message.visible) {
        return;
    }

    if (message.nouvelle || vide) {
        var tableau = document.createElement("table");
        tableau.id = "game_grid";
        for (var i=0; i<10; i++) {
            var ligne = tableau.insertRow();
            for (var j=0; j<10; j++) {
                ligne.insertCell().append(document.createElement("div"));
            }
        }
        game_grid_placeholder.replaceChildren(tableau);
    }
    game_grid.className = message.classe;
    game_view.dataset.grisee = message.grisee;
    showTextePublic(message);
    showReponsePublique(message.reponse);
    showClubPublic(message.club);

    // Seules les cases changées sont touchées, pour ne pas rejouer l'animation des autres
    game_grid.querySelectorAll("td > div").forEach(function(cell, i) {
        var donnees = message.cases[i];
        if (message.rejouer.includes(i)) {
            cell.classList.remove(...ANIMATIONS_CASE);
            void cell.offsetWidth;
        }
        if (cell.getAttribute("style") != donnees.style) {
            cell.setAttribute("style", donnees.style);
        }
        if (cell.className != donnees.classe) {
            cell.className = donnees.classe;
        }
        if (cell.textContent != donnees.texte) {
            var contenu = document.createElement(cell.classList.contains("cell_number") ? "button" : "a");
            contenu.className = cell.classList.contains("cell_number") ? "grid_number" : "grid_letter";
            contenu.textContent = donnees.texte;
            cell.replaceChildren(...(donnees.texte ? [contenu] : []));
        }
        var numero = cell.querySelector("button");
        if (numero) {
            numero.disabled = !donnees.possible;
        }
    });
}

/* Partie à plusieurs, voir getMessageClub (regie.js). club vaut null quand on joue seul */

function showClubPublic(club) {
    game_view.classList.toggle("public_club", club != null);
    game_view.classList.toggle("avec_joueurs", club != null && club.joueurs.length > 0);
    public_phrase.hidden = !club;
    public_joueurs.hidden = !club || club.joueurs.length == 0;
    public_bilan.hidden = !club?.bilan;
    if (!club) {
        return;
    }
    partie_etape.textContent = club.manche;
    partie_temps.textContent = club.temps ?? "";
    partie_chrono.classList.toggle("actif", club.temps != null);
    partie_chrono.classList.toggle("urgent", club.temps != null && club.urgent);
    public_phrase.textContent = club.phrase;
    public_joueurs.classList.toggle("serres", club.joueurs.length > 4);
    public_joueurs.replaceChildren(...club.joueurs.map(function(joueur) {
        var carte = creerElement("div", "", "public_joueur " + joueur.classe);
        carte.append(creerElement("span", joueur.nom), creerElement("em", joueur.etat), creerElement("b", joueur.score));
        return carte;
    }));
    if (club.bilan) {
        showBilanPublic(club);
    }
}

// Fin de la partie : le gagnant en grand, puis les autres
function showBilanPublic(club) {
    var bilan = club.bilan;
    var titre = creerElement("h2", bilan.finie ? `${bilan.lignes[0].nom} gagne !` : club.phrase, bilan.finie ? "gagnant" : "");
    if (bilan.finie && bilan.lignes[0].detail != "Gagne") {
        titre.append(creerElement("small", bilan.lignes[0].detail));
    }
    var liste = creerElement("ol", "");
    liste.append(...bilan.lignes.map(function(ligne, i) {
        var element = creerElement("li", "", ligne.continue ? "continue" : "");
        element.hidden = bilan.finie && i == 0; // déjà dans le titre
        element.append(creerElement("small", i + 1), creerElement("span", ligne.nom), creerElement("em", ligne.detail), creerElement("b", ligne.score));
        return element;
    }));
    public_bilan.style.setProperty("--lignes", bilan.lignes.length);
    public_bilan.replaceChildren(titre, liste);
    if (bilan.egalite && bilan.suivante) {
        public_bilan.append(creerElement("p", "À égalité, le premier arrivé à son score passe devant."));
    }
}

// Question ou définition ; le bandeau s'ouvre de nouveau à chaque nouveau texte
function showTextePublic(message) {
    game_view.dataset.lettre = message.lettre;
    var cle = JSON.stringify([message.texte, message.propos]);
    if (definition_find.dataset.cle == cle) {
        return;
    }
    showBanner("", message.propos);
    definition_find.dataset.cle = cle;
    showMorceaux(definition_question, message.texte, "definition_hiding");
}

// La réponse complète glisse sous la question une fois la lettre jugée ; reponse est vide avant
function showReponsePublique(reponse) {
    if (reponse) {
        definition_lettre.textContent = reponse.lettre;
        showMorceaux(definition_explication, reponse.explication, "definition_highlight");
    }
    definition_reponse.className = reponse ? "displayed" : "hided";
}

// id : style des passages soulignés
function showMorceaux(element, morceaux, id) {
    element.replaceChildren(...morceaux.map(function(morceau) {
        if (!morceau.souligne) {
            return morceau.texte;
        }
        var passage = document.createElement("span");
        passage.id = id;
        passage.textContent = morceau.texte;
        return passage;
    }));
}
