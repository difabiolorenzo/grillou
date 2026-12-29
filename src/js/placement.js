/*
 * Règles de placement des mots dans une grille : cases occupées, places permises et croisements.
 * Une position (y, x) est celle de la première lettre, de 0 à 8 ; une case affichée est à (y+1, x+1), voir caseDuMot.
 */

// Case affichée [ligne, colonne] de la lettre j ; j = -1 donne la case du numéro
function caseDuMot(m, j) {
    return m.orientation == "h" ? [m.y + 1, m.x + 1 + j] : [m.y + 1 + j, m.x + 1];
}

// Contenu de chaque case : lettre, sens des mots qui y passent, numéro (place du mot), et fin (case juste après un mot). Le mot à la place sauf est ignoré
function occuper(mots, sauf) {
    var cases = Array.from({length: (CREATION.taille + 1) ** 2}, () => ({lettre: "", h: false, v: false, numero: null, fin: false}));
    mots.forEach(function(m, i) {
        if (i === sauf) {
            return;
        }
        for (var j = 0; j < m.mot.length; j++) {
            var c = cases[rang(caseDuMot(m, j))];
            c.lettre = m.mot[j];
            c[m.orientation] = true;
        }
        cases[rang(caseDuMot(m, -1))].numero = i;
        var fin = caseDuMot(m, m.mot.length);
        if (Math.max(...fin) <= CREATION.taille) {
            cases[rang(fin)].fin = true;
        }
    });
    return cases;
}

function rang([li, col]) {
    return li * (CREATION.taille + 1) + col;
}

// Vérifie une place : erreur (texte ou ""), cases en conflit, croisements, et cases qui longent un autre mot
function verifierPlace(m, cases) {
    var resultat = {erreur: "", conflits: [], croisements: 0, voisins: 0};
    var longueur = m.mot.length;
    var pas = m.orientation == "h" ? 1 : CREATION.taille + 1;
    var cote = m.orientation == "h" ? CREATION.taille + 1 : 1;
    var depart = rang([m.y + 1, m.x + 1]);

    function refuser(erreur, place) {
        resultat.erreur = resultat.erreur || erreur;
        resultat.conflits.push(place);
    }

    if ((m.orientation == "h" ? m.x : m.y) + longueur > CREATION.taille) {
        resultat.erreur = "Le mot sort de la grille.";
        return resultat;
    }

    var numero = cases[depart - pas];
    if (numero.lettre) {
        refuser("Le numéro du mot tomberait sur une lettre.", depart - pas);
    } else if (numero.numero != null) {
        refuser("Deux numéros tomberaient sur la même case.", depart - pas);
    }

    for (var j = 0; j < longueur; j++) {
        var place = depart + j * pas;
        var c = cases[place];
        if (c.numero != null) {
            refuser("Le mot passerait sur un numéro.", place);
        } else if (c[m.orientation]) {
            refuser("Le mot en recouvrirait un autre.", place);
        } else if (c.lettre && c.lettre != m.mot[j]) {
            refuser(`Au croisement, il faut la lettre ${c.lettre}.`, place);
        } else if (c.fin) {
            refuser("Le mot toucherait la fin d'un autre mot.", place);
        } else if (c.lettre) {
            resultat.croisements++;
        } else if (cases[place - cote].lettre || (cases[place + cote] && cases[place + cote].lettre)) {
            resultat.voisins++;
        }
    }

    var fin = (m.orientation == "h" ? m.x : m.y) + longueur < CREATION.taille ? cases[depart + longueur * pas] : null;
    if (fin && fin.lettre) {
        refuser("La fin du mot toucherait un autre mot.", depart + longueur * pas);
    }
    return resultat;
}

// Places valables d'un mot, la meilleure d'abord
function chercherPlaces(mot, cases, ancre) {
    var places = [];
    ["h", "v"].forEach(function(orientation) {
        var h = orientation == "h";
        var reste = CREATION.taille - mot.length;
        // Avec une case touchée, seules les places qui passent par elle sont essayées
        var [y1, y2] = !ancre ? [0, h ? 8 : reste] : h ? [ancre.y, ancre.y] : [Math.max(0, ancre.y - mot.length + 1), Math.min(reste, ancre.y)];
        var [x1, x2] = !ancre ? [0, h ? reste : 8] : h ? [Math.max(0, ancre.x - mot.length + 1), Math.min(reste, ancre.x)] : [ancre.x, ancre.x];
        for (var y = y1; y <= y2; y++) {
            for (var x = x1; x <= x2; x++) {
                var place = {mot: mot, y: y, x: x, orientation: orientation};
                var resultat = verifierPlace(place, cases);
                if (!resultat.erreur) {
                    var milieu = (mot.length - 1) / 2;
                    var ecart = Math.abs(y + (h ? 0 : milieu) - 4) + Math.abs(x + (h ? milieu : 0) - 4);
                    place.croisements = resultat.croisements;
                    place.score = resultat.croisements * 10 - resultat.voisins * 5 - ecart / 10;
                    places.push(place);
                }
            }
        }
    });
    return places.sort((a, b) => b.score - a.score);
}
