/*
 * Grille de jeu : choix dans la liste, dessin des cases, lettres et mots découverts, et texte du bandeau.
 * Le déroulement de la partie est dans partie.js.
 */

/* Grille choisie */

// Remplit la liste des grilles, avec celles du mode création, et garde le choix en cours
function fillGridChoice(choix) {
    choix = choix || choix_grille.value;
    choix_grille.replaceChildren();
    var niveaux = ["", "facile", "moyen", "difficile"];
    for (var i=0; i<game.grilles.length; i++) {
        if (game.grilles[i].mots.length > 0) {
            choix_grille.add(new Option(`${game.grilles[i].titre} (${niveaux[game.grilles[i].niveau]})`, i));
        }
    }
    chargerCreations();
    creation.grilles.forEach(function(grille, i) {
        if (estJouable(grille)) {
            choix_grille.add(new Option(`${grille.titre} (${niveaux[grille.niveau]})`, "perso_" + i));
        }
    });
    for (var i=0; i<game.finales.length; i++) {
        choix_grille.add(new Option(`Finale ${i+1}`, "finale_" + i));
    }
    choix_grille.value = choix;
    if (choix_grille.selectedIndex < 0) {
        choix_grille.selectedIndex = 0;
    }
}

function startGameGrid() {
    createGameGrid(10, 10);
    startPartie();
}

// Finale choisie dans la liste, ou undefined si c'est une grille ordinaire
function getSelectedFinale() {
    return choix_grille.value.startsWith("finale_") ? game.finales[choix_grille.value.slice(7)] : undefined;
}

// Grille choisie dans la liste, telle qu'elle est enregistrée
function getSelectedGrille() {
    return choix_grille.value.startsWith("perso_") ? creation.grilles[choix_grille.value.slice(6)] : getSelectedFinale() || game.grilles[choix_grille.value];
}

// Mots de la grille choisie. Ceux d'une grille créée sont copiés, et leur définition devient du HTML sûr pour le bandeau
function getSelectedWords() {
    if (choix_grille.value.startsWith("perso_")) {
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

    for (var i=0; i<game.grille_en_cours.length; i++) {
        var word_data = game.grille_en_cours[i];
        var word = word_data.mot;
        var x = word_data.x;
        var y = word_data.y;
        var orientation = word_data.orientation;

        if (orientation == "h") {
            var cell_number = document.getElementById(`cell_${y+1}_${x}`);
            cell_number.innerHTML = `<button class="grid_number" aria-label="Choisir le mot ${i+1}" onclick="choisirMot(${i})" disabled>${i+1}</button>`;
            cell_number.className = "cell_number h";
        } else {
            var cell_number = document.getElementById(`cell_${y}_${x+1}`);
            cell_number.innerHTML = `<button class="grid_number" aria-label="Choisir le mot ${i+1}" onclick="choisirMot(${i})" disabled>${i+1}</button>`;
            cell_number.className = "cell_number v";
        }

        for (var j=0; j<word.length; j++) {
            if (orientation == "h") {
                var cell = document.getElementById(`cell_${y+1}_${x+1+j}`);
            } else {
                var cell = document.getElementById(`cell_${y+1+j}_${x+1}`);
            }

            cell.className = "cell_yellow";
            cell.innerHTML = "";

            // La grille se construit par anneaux, du centre (case 5, 5) vers les bords
            var li = orientation == "h" ? y+1 : y+1+j;
            var col = orientation == "h" ? x+1+j : x+1;
            cell.style.setProperty("--anneau", Math.max(Math.abs(li-5), Math.abs(col-5)));
        }
    }
}

// Cases d'un mot de la grille en cours, de la première à la dernière lettre
function getWordCells(id) {
    var data = game.grille_en_cours[id];
    var cells = [];
    for (var j=0; j<data.mot.length; j++) {
        cells.push(document.getElementById(data.orientation == "h" ? `cell_${data.y+1}_${data.x+1+j}` : `cell_${data.y+1+j}_${data.x+1}`));
    }
    return cells;
}

// Renvoie le nombre de cases découvertes
function displayLetter(letter) {
    var word_data = game.grille_en_cours;
    var cell_to_display = [];

    for (var i=0; i<word_data.length; i++) {
        for (var j=0; j<word_data[i].mot.length; j++) {
            checkLetter(letter);
        }
    }
    return cell_to_display.length;

    function checkLetter(letter) {
        if (word_data[i].mot[j] != letter) {
            return;
        }
        
        if (word_data[i].orientation == "v") {
            var cell_id = `cell_${(word_data[i].y) + 1 + j}_${(word_data[i].x) + 1}`
        } else {
            var cell_id = `cell_${(word_data[i].y) + 1}_${(word_data[i].x) + 1 + j}`
        }

        var cell_html = document.getElementById(cell_id);

        // Case déjà découverte, ou commune à deux mots
        if (cell_html.classList.contains("cell_white")) {
            return;
        }

        // Les lettres se retournent l'une après l'autre
        cell_html.style.setProperty("--i", cell_to_display.length);
        cell_to_display.push(cell_id);

        cell_html.className = "cell_white revele";
        cell_html.innerHTML = "<a class=\"grid_letter\">" + word_data[i].mot[j] + "</a>";
    }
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
