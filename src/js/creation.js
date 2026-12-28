/*
 * Mode création : construire une grille au doigt, à la souris ou au clavier.
 * On touche une case, on écrit un mot ou on prend une idée de game.mots, et le mot se place tout seul.
 *
 * Les grilles créées ont le même format que game.grilles et sont enregistrées dans le navigateur (localStorage) à chaque changement.
 * Une position (y, x) est celle de la première lettre, de 0 à 8 ; une case affichée est à (y+1, x+1), voir caseDuMot.
 */
var CREATION = {
    taille: 9, // lettres par ligne et par colonne ; la grille affichée a une case de plus, pour les numéros
    mots: 10, // nombre conseillé
    idees: 12,
    cle: "grillou_grilles"
};

var creation = {
    grilles: null, // grilles créées, lues par chargerCreations
    ouverte: 0, // place de la grille ouverte
    historique: [], // états précédents des mots, pour annuler
    saisie: null, // mot en préparation, voir nouvelleSaisie
    idees: [],
    hasard: {}, // change l'ordre des idées
    message: "",
    panne: "", // enregistrement refusé par le navigateur
    glisse: null,
    clavier_vu: false // le clavier du téléphone a réduit l'écran, voir suivreClavier
};

function nouvelleSaisie() {
    return {
        mot: "",
        definition: "",
        definition_auto: false, // vient de la base de mots, donc remplaçable
        y: 0,
        x: 0,
        orientation: "h",
        placee: false,
        ancre: null, // case touchée, par laquelle le mot doit passer
        sens_choisi: false,
        fixe: false, // position choisie à la main
        idee: false,
        index: null // place du mot modifié, null pour un nouveau mot
    };
}

/* Grilles enregistrées */

function chargerCreations() {
    if (creation.grilles) {
        return;
    }
    try {
        var donnees = JSON.parse(localStorage.getItem(CREATION.cle));
        creation.grilles = donnees.grilles;
        creation.ouverte = donnees.ouverte;
    } catch (erreur) {
        // Rien d'enregistré, ou stockage refusé par le navigateur
    }
    if (!Array.isArray(creation.grilles) || creation.grilles.length == 0) {
        creation.grilles = [];
        ajouterGrille();
    }
    if (!creation.grilles[creation.ouverte]) {
        creation.ouverte = 0;
    }
}

function enregistrerCreations() {
    try {
        localStorage.setItem(CREATION.cle, JSON.stringify({ouverte: creation.ouverte, grilles: creation.grilles}));
        creation.panne = "";
    } catch (erreur) {
        creation.panne = "Le navigateur refuse d'enregistrer : copiez le code de la grille avant de quitter.";
    }
}

function getCreation() {
    return creation.grilles[creation.ouverte];
}

function ajouterGrille(grille) {
    var numero = 1;
    while (creation.grilles.some(g => g.titre == "Ma grille " + numero)) {
        numero++;
    }
    creation.grilles.push(grille || {titre: "Ma grille " + numero, niveau: 1, mots: []});
    creation.ouverte = creation.grilles.length - 1;
}

function estJouable(grille) {
    return grille.mots.length >= 2 && grille.mots.every(m => m.definition);
}

/* Règles de placement */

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

/* Mot en préparation */

// Cases occupées par les autres mots de la grille
function getAutresCases() {
    return occuper(getCreation().mots, creation.saisie.index);
}

function getPlaces() {
    var s = creation.saisie;
    return s.mot.length < 2 || s.mot.length > CREATION.taille ? [] : chercherPlaces(s.mot, getAutresCases(), s.ancre);
}

// Cherche la meilleure place du mot écrit, en bougeant le moins possible
function placerSaisie() {
    var s = creation.saisie;
    var places = getPlaces();
    var meilleure = null;
    var note = -Infinity;
    places.forEach(function(p) {
        var n = p.score;
        if (s.placee && p.y == s.y && p.x == s.x && p.orientation == s.orientation) {
            n += s.fixe ? 1000 : 5;
        }
        if (s.ancre && p.y == s.ancre.y && p.x == s.ancre.x) {
            n += 100;
        }
        if (p.orientation == s.orientation) {
            n += s.sens_choisi ? 500 : 1;
        }
        if (n > note) {
            note = n;
            meilleure = p;
        }
    });

    if (meilleure) {
        s.y = meilleure.y;
        s.x = meilleure.x;
        s.orientation = meilleure.orientation;
        s.placee = true;
    } else if (s.ancre && s.mot) {
        // Aucune place : le mot reste sur la case touchée, avec l'explication
        s.y = s.ancre.y;
        s.x = s.ancre.x;
        s.placee = true;
    } else if (!s.fixe || !s.mot) {
        s.placee = false;
    }
}

// Ce qui empêche d'ajouter le mot, ou ""
function getErreurSaisie() {
    var s = creation.saisie;
    if (s.mot.length > CREATION.taille) {
        return `${CREATION.taille} lettres au maximum : ce mot en a ${s.mot.length}.`;
    }
    if (getCreation().mots.some((m, i) => i != s.index && m.mot == s.mot)) {
        return "Ce mot est déjà dans la grille.";
    }
    if (s.mot.length < 2) {
        return "";
    }
    return s.placee ? verifierPlace(s, getAutresCases()).erreur : "Aucune place libre pour ce mot dans la grille.";
}

function ecrireMot(texte) {
    var s = creation.saisie;
    s.mot = normaliser(texte);
    s.idee = false;
    if (!s.definition || s.definition_auto) {
        var connu = game.mots.find(m => normaliser(m.mot) == s.mot);
        s.definition = connu ? connu.definition : "";
        s.definition_auto = connu != undefined;
        creation_definition.value = s.definition;
    }
    creation.message = "";
    placerSaisie();
    showCreation();
}

function ecrireDefinition(texte) {
    creation.saisie.definition = texte.trim();
    creation.saisie.definition_auto = false;
}

function prendreIdee(idee) {
    var s = creation.saisie;
    Object.assign(s, {mot: idee.mot, definition: idee.definition, definition_auto: true, y: idee.y, x: idee.x, orientation: idee.orientation, placee: true, idee: true, fixe: false, sens_choisi: false});
    creation_mot.value = s.mot;
    creation_definition.value = s.definition;
    creation.message = "";
    showCreation();
}

function changerSens() {
    var s = creation.saisie;
    s.orientation = s.orientation == "h" ? "v" : "h";
    s.sens_choisi = true;
    s.fixe = false;
    if (s.mot && !s.ancre && s.placee) {
        // Sans case touchée, le mot tourne autour de sa première lettre s'il le peut
        s.fixe = getPlaces().some(p => p.y == s.y && p.x == s.x && p.orientation == s.orientation);
    }
    creation.message = "";
    var sens = s.orientation;
    placerSaisie();
    if (s.mot.length >= 2 && s.orientation != sens) {
        creation.message = sens == "h" ? "Pas de place à l'horizontale ici." : "Pas de place à la verticale ici.";
    }
    showCreation();
}

function changerPlace() {
    var s = creation.saisie;
    var places = getPlaces();
    var actuelle = places.findIndex(p => p.y == s.y && p.x == s.x && p.orientation == s.orientation);
    var p = places[(actuelle + 1) % places.length];
    Object.assign(s, {y: p.y, x: p.x, orientation: p.orientation, placee: true, fixe: true, sens_choisi: false});
    creation.message = "";
    showCreation();
}

// Déplace le mot sans le laisser sortir de la grille ; renvoie true s'il a bougé
function deplacerSaisie(y, x) {
    var s = creation.saisie;
    var borne = (valeur, longueur) => Math.max(0, Math.min(CREATION.taille - Math.min(longueur, CREATION.taille), valeur));
    y = borne(y, s.orientation == "v" ? s.mot.length : 1);
    x = borne(x, s.orientation == "h" ? s.mot.length : 1);
    if (y == s.y && x == s.x) {
        return false;
    }
    Object.assign(s, {y: y, x: x, ancre: null, fixe: true, sens_choisi: false});
    creation.message = "";
    showCreation();
    return true;
}

function viderSaisie(message) {
    creation.saisie = nouvelleSaisie();
    creation.message = message || "";
    creation_mot.value = "";
    creation_definition.value = "";
    showCreation();
}

/* Changements de la grille */

function memoriser() {
    creation.historique.push(JSON.stringify(getCreation().mots));
}

function annulerChangement() {
    getCreation().mots = JSON.parse(creation.historique.pop());
    enregistrerCreations();
    viderSaisie("Dernier changement annulé.");
}

function validerSaisie() {
    var s = creation.saisie;
    if (s.mot.length < 2 || getErreurSaisie()) {
        secouer([creation_mot]);
        return;
    }
    // Entrée dans le mot : on passe d'abord à la définition si elle manque
    if (!s.definition && document.activeElement == creation_mot) {
        creation_definition.focus();
        return;
    }
    memoriser();
    var mot = {mot: s.mot, y: s.y, x: s.x, orientation: s.orientation, definition: s.definition};
    var mots = getCreation().mots;
    mots.splice(s.index == null ? mots.length : s.index, s.index == null ? 0 : 1, mot);
    enregistrerCreations();
    // À la souris ou au clavier, on enchaîne ; au doigt, le clavier se ferme pour montrer la grille
    matchMedia("(pointer: fine)").matches ? creation_mot.focus() : document.activeElement.blur();
    viderSaisie(`${s.mot} ${s.index == null ? "ajouté" : "modifié"}.` + (s.definition ? "" : " Sa définition reste à écrire."));
}

function supprimerMot() {
    memoriser();
    var [mot] = getCreation().mots.splice(creation.saisie.index, 1);
    enregistrerCreations();
    viderSaisie(`${mot.mot} supprimé.`);
}

function modifierMot(id) {
    var m = getCreation().mots[id];
    creation.saisie = Object.assign(nouvelleSaisie(), m, {index: id, placee: true, fixe: true});
    creation_mot.value = m.mot;
    creation_definition.value = m.definition;
    creation.message = "";
    showCreation();
    creation_grille.scrollIntoView({block: "nearest"});
}

function jouerCreation() {
    var grille = getCreation();
    if (creation.saisie.mot) {
        creation.message = "Terminez ou annulez d'abord le mot en cours.";
    } else if (grille.mots.length < 2) {
        creation.message = "Placez au moins 2 mots pour jouer.";
    } else if (!estJouable(grille)) {
        modifierMot(grille.mots.findIndex(m => !m.definition));
        creation.message = `Il manque la définition de ${creation.saisie.mot}.`;
    } else {
        switchMode("game", "perso_" + creation.ouverte);
        return;
    }
    showCreation();
}

/* Grille : toucher, glisser, clavier */

function toucherCase(li, col) {
    var s = creation.saisie;
    var c = getAutresCases()[rang([li, col])];
    if (li + col == 0) {
        return;
    }
    if (c.numero != null) {
        if (s.mot && s.index == null) {
            creation.message = "Terminez ou annulez d'abord le mot en cours.";
            showCreation();
        } else {
            modifierMot(c.numero);
        }
        return;
    }
    if (s.ancre && s.ancre.y == li - 1 && s.ancre.x == col - 1) {
        changerSens();
        return;
    }

    // Une case du bord ne porte que des numéros : le mot part de la case voisine
    var bord = li == 0 ? "v" : col == 0 ? "h" : "";
    s.ancre = {y: Math.max(li - 1, 0), x: Math.max(col - 1, 0)};
    s.fixe = false;
    s.sens_choisi = bord != "";
    if (bord) {
        s.orientation = bord;
    } else if (c.h != c.v) {
        s.orientation = c.h ? "v" : "h"; // croise le mot déjà là
    }
    if (s.idee && s.index == null) {
        // Une idée non ajoutée laisse la place aux idées de la nouvelle case
        s.mot = s.definition = creation_mot.value = creation_definition.value = "";
        s.idee = false;
    }
    creation.message = "";
    placerSaisie();
    showCreation();
}

function initCreation() {
    var html = "";
    for (var i = 0; i <= CREATION.taille; i++) {
        for (var j = 0; j <= CREATION.taille; j++) {
            html += `<button type="button" class="creation_case" data-li="${i}" data-col="${j}" tabindex="${i == 1 && j == 1 ? 0 : -1}"></button>`;
        }
    }
    creation_grille.innerHTML = html;

    creation_grille.addEventListener("click", function(event) {
        var bouton = event.target.closest(".creation_case");
        if (!bouton) {
            return; // fin d'un glissement
        }
        toucherCase(+bouton.dataset.li, +bouton.dataset.col);
        // Au doigt aussi, sauf pour un mot à modifier : le clavier intégré cacherait sa définition
        if (event.pointerType == "mouse" || (tactile.matches && creation.saisie.index == null)) {
            creation_mot.focus();
        }
    });

    creation_grille.addEventListener("keydown", function(event) {
        var pas = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[event.key];
        var bouton = event.target;
        if (pas) {
            event.preventDefault();
            var voisin = creation_grille.querySelector(`[data-li="${+bouton.dataset.li + pas[0]}"][data-col="${+bouton.dataset.col + pas[1]}"]`);
            if (voisin) {
                bouton.tabIndex = -1;
                voisin.tabIndex = 0;
                voisin.focus();
            }
        } else if (/^\p{L}$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
            creation_mot.focus(); // la lettre s'écrit dans le champ
        }
    });

    document.addEventListener("keydown", raccourciCreation);

    // Le mot en préparation se déplace en le faisant glisser
    creation_grille.addEventListener("pointerdown", function(event) {
        var bouton = event.target.closest(".en_saisie");
        var s = creation.saisie;
        if (bouton && event.isPrimary) {
            creation.glisse = {px: event.clientX, py: event.clientY, y: s.y, x: s.x};
        }
    });
    creation_grille.addEventListener("pointermove", function(event) {
        var g = creation.glisse;
        if (!g || !event.isPrimary) {
            return;
        }
        var cote = creation_grille.children[1].offsetLeft - creation_grille.children[0].offsetLeft;
        if (deplacerSaisie(g.y + Math.round((event.clientY - g.py) / cote), g.x + Math.round((event.clientX - g.px) / cote))) {
            creation_grille.setPointerCapture(event.pointerId);
        }
    });
    ["pointerup", "pointercancel"].forEach(nom => creation_grille.addEventListener(nom, () => creation.glisse = null));

    // Clavier du téléphone, pour la définition. Le délai laisse finir le toucher en cours avant que l'écran ne bouge
    ["focus", "blur"].forEach(nom => creation_definition.addEventListener(nom, () => setTimeout(suivreClavier, 100)));
    visualViewport.addEventListener("resize", suivreClavier);
}

// Raccourcis clavier, à garder identiques à la liste #creation_raccourcis
function raccourciCreation(event) {
    if (game.mode != "making" || creation_reglages.open || event.isComposing) {
        return;
    }
    var s = creation.saisie;
    var ctrl = event.ctrlKey || event.metaKey;
    var dans_mot = document.activeElement == creation_mot;
    var fleche = {ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[event.key];
    var action = null;

    if (ctrl && fleche && s.placee && s.mot) {
        action = () => deplacerSaisie(s.y + fleche[0], s.x + fleche[1]);
    } else if (ctrl && event.key == "Enter") {
        action = jouerCreation;
    } else if (ctrl && event.key == "Delete" && s.index != null) {
        action = supprimerMot;
    } else if (ctrl && !event.shiftKey && event.key.toLowerCase() == "z" && !s.mot && s.index == null && creation.historique.length > 0) {
        // Pendant la saisie, Ctrl+Z garde son rôle habituel dans le champ
        action = annulerChangement;
    } else if (event.key == "Escape") {
        action = function() {
            viderSaisie();
            creation_mot.focus();
        };
    } else if (dans_mot && !ctrl && event.key == " ") {
        action = !event.shiftKey ? changerSens : getPlaces().length > 1 ? changerPlace : () => {};
    } else if (dans_mot && !ctrl && fleche && fleche[0] && creation.idees.length > 0) {
        var actuelle = s.idee ? creation.idees.findIndex(idee => idee.mot == s.mot) : fleche[0] > 0 ? -1 : 0;
        action = () => prendreIdee(creation.idees[(actuelle + fleche[0] + creation.idees.length) % creation.idees.length]);
    }

    if (action) {
        event.preventDefault();
        action();
        var idee = creation_idees.querySelector("[aria-pressed=true]");
        if (idee) {
            idee.scrollIntoView({block: "nearest", inline: "nearest"});
        }
    }
}

// Pendant l'écriture d'une définition, l'écran se resserre : le mot et sa définition en haut, la grille juste en dessous
function suivreClavier() {
    var ouvert = document.activeElement == creation_definition && tactile.matches;
    // Une page affichée dans une autre ne voit pas le clavier du téléphone : sa place est alors estimée
    var visible = visualViewport.height < screen.height * .65;
    if (ouvert && !visible && creation.clavier_vu) {
        creation_definition.blur(); // clavier refermé avec le bouton retour du téléphone
        return;
    }
    creation.clavier_vu = ouvert && visible;
    making_view.classList.toggle("definition", ouvert);
    if (ouvert) {
        making_view.style.setProperty("--vue", (visible ? visualViewport.height : screen.height * .45) + "px");
        window.scrollTo(0, 0);
    } else {
        making_view.style.removeProperty("--vue");
    }
}

/* Affichage */

function openCreation() {
    chargerCreations();
    if (!creation_grille.firstChild) {
        initCreation();
    }
    if (!creation.saisie) {
        creation.saisie = nouvelleSaisie();
    }
    showCreation();
}

function showCreation() {
    var grille = getCreation();
    var s = creation.saisie;
    var erreur = getErreurSaisie();

    showCreationGrille();

    creation_titre.textContent = grille.titre;
    creation_retour.disabled = creation.historique.length == 0;
    showIdees();
    creation_message.textContent = erreur || creation.panne || creation.message || getConseil();
    creation_message.classList.toggle("erreur", erreur != "");

    // Actions sur le mot en préparation
    var actif = s.mot != "" || s.index != null;
    creation_details.hidden = !actif;
    creation_valider.hidden = !actif;
    creation_sens.textContent = s.orientation == "h" ? "Sens →" : "Sens ↓";
    creation_sens.setAttribute("aria-label", s.orientation == "h" ? "Sens horizontal, changer" : "Sens vertical, changer");
    var places = getPlaces().length;
    creation_place.disabled = places < 2;
    creation_place.textContent = places > 1 ? `Autre place (${places})` : "Autre place";
    creation_supprimer.hidden = s.index == null;
    creation_valider.textContent = s.index == null ? "Ajouter" : "Enregistrer";
    creation_valider.disabled = s.mot.length < 2 || erreur != "";

    creation_compte.textContent = `${grille.mots.length} sur ${CREATION.mots}`;
    creation_liste.replaceChildren(...grille.mots.map(function(m, i) {
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = i == s.index ? "choisi" : "";
        bouton.onclick = () => modifierMot(i);
        [["b", i + 1], ["strong", `${m.mot} ${m.orientation == "h" ? "→" : "↓"}`], ["span", m.definition || "Définition à écrire"]].forEach(function([balise, texte]) {
            var element = document.createElement(balise);
            element.textContent = texte;
            bouton.append(element);
        });
        bouton.lastChild.className = m.definition ? "" : "manque";
        var ligne = document.createElement("li");
        ligne.append(bouton);
        return ligne;
    }));
}

function getConseil() {
    var s = creation.saisie;
    if (s.mot.length > 1) {
        var croisements = verifierPlace(s, getAutresCases()).croisements;
        return (croisements ? compter(croisements, "croisement") + ". " : "") + "Glissez le mot dans la grille pour le déplacer.";
    }
    if (s.ancre && creation.idees.length == 0) {
        return "Aucune idée pour cette case. Écrivez un mot ou touchez une autre case.";
    }
    if (s.ancre) {
        return "Écrivez un mot ou prenez une idée. Touchez encore la case pour changer de sens.";
    }
    return getCreation().mots.length == 0
        ? "Touchez une case, puis écrivez un mot ou prenez une idée."
        : "Touchez une lettre pour la croiser, ou un numéro pour modifier son mot.";
}

function showCreationGrille() {
    var s = creation.saisie;
    var cases = getAutresCases();
    var mots = getCreation().mots;
    var conflits = s.placee ? verifierPlace(s, cases).conflits : [];

    var apercu = {};
    if (s.placee) {
        for (var j = 0; j < s.mot.length; j++) {
            var [li, col] = caseDuMot(s, j);
            if (Math.max(li, col) <= CREATION.taille) {
                apercu[rang([li, col])] = s.mot[j];
            }
        }
    }
    var numero_apercu = s.placee ? rang(caseDuMot(s, -1)) : -1;
    var ancre = s.ancre ? rang([s.ancre.y + 1, s.ancre.x + 1]) : -1;

    [...creation_grille.children].forEach(function(bouton, i) {
        var c = cases[i];
        var texte = "";
        var classe = "";
        var nom = `Ligne ${bouton.dataset.li}, colonne ${bouton.dataset.col}`;
        if (apercu[i]) {
            texte = apercu[i];
            classe = "en_saisie";
        } else if (i == numero_apercu) {
            texte = (s.index == null ? mots.length : s.index) + 1;
            classe = `cell_number ${s.orientation} en_saisie`;
        } else if (c.numero != null) {
            texte = c.numero + 1;
            classe = "cell_number " + mots[c.numero].orientation;
            nom = `Modifier le mot ${texte}, ${mots[c.numero].mot}`;
        } else if (c.lettre) {
            texte = c.lettre;
            classe = "cell_white";
        } else if (bouton.dataset.li == 0 || bouton.dataset.col == 0) {
            classe = "bord";
        }
        if (i == ancre && !s.mot) {
            classe += " ancre " + s.orientation;
        }
        if (conflits.includes(i)) {
            classe += " conflit";
        }
        bouton.className = "creation_case " + classe;
        bouton.textContent = texte;
        bouton.setAttribute("aria-label", c.numero != null || !texte ? nom : `${nom}, ${texte}`);
    });
}

/* Idées de mots */

// Idées du niveau de la grille, ou de tous les niveaux avec tous (quand il y en a trop peu)
function chercherIdees(tous) {
    var s = creation.saisie;
    var grille = getCreation();
    var cases = getAutresCases();
    var idees = [];
    game.mots.forEach(function(donnees) {
        var mot = normaliser(donnees.mot);
        if (!mot.startsWith(s.mot) || mot == s.mot || (!tous && donnees.niveau > grille.niveau) || grille.mots.some(m => m.mot == mot)) {
            return;
        }
        var places = chercherPlaces(mot, cases, s.ancre);
        if (s.sens_choisi) {
            places = places.filter(p => p.orientation == s.orientation);
        }
        if (places.length == 0 || (!s.ancre && grille.mots.length > 0 && places[0].croisements == 0)) {
            return;
        }
        if (!(mot in creation.hasard)) {
            creation.hasard[mot] = Math.random() * 9;
        }
        idees.push(Object.assign(places[0], {definition: donnees.definition, note: places[0].score + mot.length + creation.hasard[mot]}));
    });
    return idees.sort((a, b) => b.note - a.note).slice(0, CREATION.idees);
}

function showIdees() {
    var s = creation.saisie;
    // Une idée essayée laisse les autres affichées, pour comparer
    if (!s.idee) {
        creation.idees = s.index != null ? [] : chercherIdees();
        if (s.index == null && creation.idees.length < 4) {
            creation.idees = chercherIdees(true);
        }
        creation_idees.scrollLeft = 0;
    }
    creation_idees.hidden = creation.idees.length == 0;
    creation_idees.replaceChildren(...creation.idees.map(function(idee) {
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "creation_idee";
        bouton.textContent = `${idee.mot} ${idee.orientation == "h" ? "→" : "↓"}`;
        bouton.title = idee.definition;
        bouton.setAttribute("aria-pressed", s.idee && s.mot == idee.mot);
        bouton.onclick = () => prendreIdee(idee);
        return bouton;
    }));
    if (creation.idees.length == CREATION.idees) {
        var autres = document.createElement("button");
        autres.type = "button";
        autres.className = "creation_idee autres";
        autres.textContent = "Autres idées";
        autres.onclick = function() {
            creation.hasard = {};
            if (s.idee) {
                viderIdee();
            }
            showCreation();
        };
        creation_idees.append(autres);
    }
}

// Retire l'idée essayée sans perdre la case touchée
function viderIdee() {
    Object.assign(creation.saisie, {mot: "", definition: "", idee: false, placee: false});
    creation_mot.value = creation_definition.value = "";
}

/* Fenêtre de la grille : titre, niveau, autres grilles, partage */

function openReglages() {
    ouvrirImport("creation", false);
    showReglages();
    creation_reglages.showModal();
}

function showReglages(message) {
    var grille = getCreation();
    creation_nom.value = grille.titre;
    creation_niveaux.querySelector(`[value="${grille.niveau}"]`).checked = true;
    creation_info.textContent = message || "";
    creation_retirer.textContent = "Supprimer cette grille";
    creation_retirer.disabled = creation.grilles.length == 1 && grille.mots.length == 0; // rien à supprimer
    creation_grilles.replaceChildren(...creation.grilles.map(function(g, i) {
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "grillou-btn" + (i == creation.ouverte ? " principal" : "");
        bouton.setAttribute("aria-pressed", i == creation.ouverte);
        bouton.textContent = `${g.titre} (${compter(g.mots.length, "mot")})`;
        bouton.onclick = () => ouvrirGrille(i);
        return bouton;
    }));
}

function changerTitre(texte) {
    getCreation().titre = texte.trim() || "Sans titre";
    enregistrerCreations();
    showCreation();
}

function changerNiveau(niveau) {
    getCreation().niveau = +niveau;
    enregistrerCreations();
    if (creation.saisie.idee) {
        viderIdee();
    }
    showCreation();
}

function ouvrirGrille(id, message) {
    creation.ouverte = id;
    creation.historique = [];
    enregistrerCreations();
    viderSaisie(message);
    creation_reglages.close();
}

function creerGrille() {
    ajouterGrille();
    ouvrirGrille(creation.ouverte);
}

// Demande un second appui, car une grille supprimée ne revient pas
function supprimerGrille() {
    if (creation_retirer.textContent != "Confirmer la suppression") {
        creation_retirer.textContent = "Confirmer la suppression";
        return;
    }
    creation.grilles.splice(creation.ouverte, 1);
    if (creation.grilles.length == 0) {
        ajouterGrille();
    }
    ouvrirGrille(Math.max(0, creation.ouverte - 1), "Grille supprimée.");
}

// Même présentation que src/js/data/grilles.js, pour y coller la grille
function getCode(grille) {
    var mots = grille.mots.map(m => "        " + JSON.stringify({mot: m.mot, y: m.y, x: m.x, orientation: m.orientation, definition: m.definition}));
    return `    {"titre":${JSON.stringify(grille.titre)},"niveau":${grille.niveau},"mots":[\n${mots.join(",\n")}\n    ]}`;
}

function copierCode() {
    copierTexte("creation", getCode(getCreation())).then(
        () => showInfo("Code copié. Importez-le dans Grillou sur un autre appareil."),
        () => showInfo("Copie refusée : sélectionnez le code et copiez-le.")
    );
}

function showInfo(message) {
    creation_info.textContent = message;
    creation_info.scrollIntoView({block: "nearest"});
}

// Champ du code d'une fenêtre, "creation" ou "parametres" : il reste caché tant qu'il ne sert pas
function ouvrirImport(fenetre, ouvert) {
    var champ = document.getElementById(fenetre + "_code");
    document.getElementById(fenetre + "_import").hidden = !ouvert;
    document.getElementById(fenetre + "_importer").setAttribute("aria-expanded", ouvert);
    champ.value = "";
    if (ouvert) {
        champ.focus();
    }
}

function copierTexte(fenetre, texte) {
    // Le presse-papiers moderne est refusé quand la page est ouverte depuis un fichier sur certains navigateurs
    var ancien = () => document.execCommand("copy") ? Promise.resolve() : Promise.reject();
    return (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).catch(function() {
        // Le code s'affiche, pour l'ancienne méthode ou une copie à la main
        ouvrirImport(fenetre, true);
        var champ = document.getElementById(fenetre + "_code");
        champ.value = texte;
        champ.select();
        return ancien().then(() => ouvrirImport(fenetre, false));
    });
}

function lireCode() {
    try {
        var grilles = lireGrilles(creation_code.value);
    } catch (erreur) {
        showInfo(erreur.message);
        return;
    }
    grilles.forEach(grille => ajouterGrille(grille));
    ouvrirGrille(creation.ouverte, grilles.length > 1 ? `${grilles.length} grilles ajoutées à vos grilles.` : "Grille ajoutée à vos grilles.");
}

// Lit une ou plusieurs grilles, séparées par des virgules, entre crochets ou non
function lireGrilles(texte) {
    try {
        var donnees = JSON.parse("[" + texte.slice(texte.indexOf("{"), texte.lastIndexOf("}") + 1) + "]");
    } catch (erreur) {
        donnees = [];
    }
    if (donnees.length == 0) {
        throw new Error("Ce code n'est pas celui d'une grille. Vérifiez qu'il est entier.");
    }
    return donnees.map(lireGrille);
}

// Contrôle une grille venue d'ailleurs avant de l'accepter
function lireGrille(donnees) {
    if (!Array.isArray(donnees.mots)) {
        throw new Error("Ce code ne contient pas de mots.");
    }
    var grille = {titre: String(donnees.titre || "Sans titre"), niveau: [1, 2, 3].includes(donnees.niveau) ? donnees.niveau : 1, mots: []};
    donnees.mots.forEach(function(m) {
        var mot = {mot: normaliser(String(m.mot)), y: m.y, x: m.x, orientation: m.orientation, definition: String(m.definition || "")};
        var valable = mot.mot.length >= 2 && ["h", "v"].includes(mot.orientation) && [mot.y, mot.x].every(n => Number.isInteger(n) && n >= 0 && n < CREATION.taille);
        var erreur = valable ? verifierPlace(mot, occuper(grille.mots)).erreur : "Sa position n'est pas valable.";
        if (erreur) {
            throw new Error(`Grille refusée à cause de ${mot.mot}. ${erreur}`);
        }
        grille.mots.push(mot);
    });
    return grille;
}
