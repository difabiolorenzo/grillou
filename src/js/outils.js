/*
 * Petites fonctions utilisées par plusieurs écrans : texte, éléments, fenêtres et copie d'un code.
 */

/* Texte */

// Seulement les lettres, en majuscules et sans accent
function normaliser(texte) {
    return texte.replace(/œ/gi, "oe").replace(/æ/gi, "ae").normalize("NFD").replace(/[^a-z]/gi, "").toUpperCase();
}

function compter(nombre, nom) {
    return `${nombre} ${nom}${nombre > 1 ? "s" : ""}`;
}

/* Éléments et fenêtres */

function creerElement(balise, texte, classe) {
    var element = document.createElement(balise);
    element.textContent = texte;
    element.className = classe || "";
    return element;
}

function secouer(elements) {
    if (getVitesse() == 0) {
        return;
    }
    elements.forEach(function(element) {
        element.classList.remove("secoue");
        void element.offsetWidth;
        element.classList.add("secoue");
        element.addEventListener("animationend", () => element.classList.remove("secoue"), {once: true});
    });
}

// Un toucher en dehors ferme une fenêtre là où closedby n'existe pas (Safari)
function fermerEnDehors() {
    if ("closedBy" in HTMLDialogElement.prototype) {
        return;
    }
    document.querySelectorAll("dialog[closedby=any]").forEach(function(fenetre) {
        var dehors = function(event) {
            var r = fenetre.getBoundingClientRect();
            return event.clientY < r.top || event.clientY > r.bottom || event.clientX < r.left || event.clientX > r.right;
        };
        var appui = false;
        fenetre.addEventListener("pointerdown", event => appui = dehors(event));
        fenetre.addEventListener("pointerup", function(event) {
            if (appui && dehors(event)) {
                fenetre.close();
            }
        });
    });
}

// Raccourci d'annulation : "annuler" (Ctrl+Z), "refaire" (Ctrl+Y ou Ctrl+Maj+Z), ou ""
function getRaccourciAnnulation(event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) {
        return "";
    }
    var touche = event.key.toLowerCase();
    return touche == "z" ? (event.shiftKey ? "refaire" : "annuler") : touche == "y" && !event.shiftKey ? "refaire" : "";
}

/* Code d'une grille : copie, et champ pour l'importer */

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
