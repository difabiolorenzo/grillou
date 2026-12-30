/*
 * Grille de jeu : grille choisie, dessin des cases, lettres et mots découverts, et texte du bandeau.
 * Le déroulement de la partie est dans partie.js.
 */

/* Grille choisie */

// La grille choisie est dans game.choix : sa place dans game.grilles, « perso_ » et sa place dans creation.grilles, ou « finale_ » et sa place dans game.finales
function getGrille(choix) {
    var [genre, place] = choix.split("_");
    return genre == "perso" ? creation.grilles[place] : genre == "finale" ? game.finales[place] : game.grilles[choix];
}

function getTitreGrille(choix) {
    return choix.startsWith("finale_") ? `Finale ${+choix.slice(7) + 1}` : getGrille(choix).titre;
}

// Relit les grilles créées, puis revient à la première grille si celle qui est choisie n'existe plus ou n'est plus jouable
function verifierChoix() {
    chargerCreations();
    var grille = getGrille(game.choix);
    if (!grille || (game.choix.startsWith("perso_") && !estJouable(grille))) {
        game.choix = "0";
    }
}

// Le choix retient la place d'une grille créée, qui change quand on en supprime : revenir alors à la première grille
function oublierChoix() {
    if (game.choix.startsWith("perso_")) {
        game.choix = "0";
    }
}

function startGameGrid() {
    partie_titre.textContent = getTitreGrille(game.choix);
    createGameGrid(10, 10);
    startPartie();
}

// Finale choisie, ou undefined si c'est une grille ordinaire
function getSelectedFinale() {
    return game.choix.startsWith("finale_") ? getGrille(game.choix) : undefined;
}

// Grille choisie, telle qu'elle est enregistrée
function getSelectedGrille() {
    return getGrille(game.choix);
}

// Mots de la grille choisie. Ceux d'une grille créée sont copiés, et leur définition devient du HTML sûr pour le bandeau
function getSelectedWords() {
    if (game.choix.startsWith("perso_")) {
        return getSelectedGrille().mots.map(m => ({...m, definition: m.definition.replace(/&/g, "&amp;").replace(/</g, "&lt;")}));
    }
    return getSelectedGrille().mots.slice();
}

/* Cases */

function createGameGrid(li, col) {
    var table_html = "<table id=\"game_grid\" class=\"construction\">";
    for (var i=0; i < (li); i++) {
        table_html += "<tr>";
        for (var j=0; j < (col); j++) {
            table_html += `<td><div id="cell_${i}_${j}" class="grid_cell"></div></td>`;
        }
        table_html += "</tr>";
    }
    table_html += "</table>";
    game_grid_placeholder.innerHTML = table_html;

    fillGameGrid();
}

function fillGameGrid() {
    game.grille_en_cours = getSelectedWords();

    game.grille_en_cours.forEach(function(mot, i) {
        var cell_number = getCell(caseDuMot(mot, -1));
        cell_number.innerHTML = `<button class="grid_number" aria-label="Choisir le mot ${i+1}" onclick="choisirMot(${i})" disabled>${i+1}</button>`;
        cell_number.className = "cell_number " + mot.orientation;

        for (var j=0; j<mot.mot.length; j++) {
            var [li, col] = caseDuMot(mot, j);
            var cell = getCell([li, col]);
            cell.className = "cell_yellow";
            // La grille se construit par anneaux, du centre (case 5, 5) vers les bords
            cell.style.setProperty("--anneau", Math.max(Math.abs(li-5), Math.abs(col-5)));
        }
    });
}

function getCell([li, col]) {
    return document.getElementById(`cell_${li}_${col}`);
}

// Cases d'un mot de la grille en cours, de la première à la dernière lettre
function getWordCells(id) {
    var mot = game.grille_en_cours[id];
    return [...mot.mot].map((lettre, j) => getCell(caseDuMot(mot, j)));
}

// Renvoie le nombre de cases découvertes
function displayLetter(letter) {
    var nombre = 0;
    game.grille_en_cours.forEach((mot, id) => getWordCells(id).forEach(function(cell, j) {
        // Case déjà découverte, ou commune à deux mots
        if (mot.mot[j] != letter || cell.classList.contains("cell_white")) {
            return;
        }
        // Les lettres se retournent l'une après l'autre
        cell.style.setProperty("--i", nombre);
        nombre++;
        cell.className = "cell_white revele";
        cell.innerHTML = "<a class=\"grid_letter\">" + letter + "</a>";
    }));
    return nombre;
}

// Découvre un mot entier : une vague orange le traverse
function displayWord(id) {
    var cells = getWordCells(id);
    if (cells.every(cell => cell.classList.contains("cell_white"))) {
        return;
    }
    cells.forEach(function(cell, j) {
        cell.className = "cell_white vague en_jeu";
        cell.style.setProperty("--i", j);
        cell.innerHTML = "<a class=\"grid_letter\">" + game.grille_en_cours[id].mot[j] + "</a>";
    });
}

/* Bandeau */

// Affiche un texte dans le bandeau : la réponse est cachée et le bandeau s'ouvre de nouveau
function showBanner(texte, propos, lettre, explication) {
    definition_question.innerHTML = texte;
    definition_propos.textContent = propos || "";
    definition_propos.hidden = !propos;
    definition_lettre.textContent = lettre || "";
    definition_explication.innerHTML = explication || "";

    definition_reponse.className = "hided";
    definition_find.className = "displayed";
    void definition_find.offsetWidth;
    definition_find.classList.add("entre");
}
