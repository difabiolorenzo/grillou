/*
 * Mode club : régie, pour animer une partie devant un public. L'interrupteur du menu principal l'active ; sans lui, rien de tout cela n'apparaît.
 * La fenêtre publique est le même jeu, voir publique.js : elle ne montre que la grille et le texte du bandeau (question ou définition).
 * L'opérateur garde le jeu dans sa fenêtre. Tant que la fenêtre publique est ouverte, il y voit en plus #regie : les réponses et ses commandes.
 * Les deux fenêtres se parlent par postMessage, qui marche aussi sans serveur. Seuls le contenu affiché de la grille et ce texte sont envoyés, jamais une réponse.
 */
var fenetre_publique = null;
var grille_envoyee = null; // dernier tableau #game_grid envoyé, pour reconnaître une nouvelle grille

// Animations qu'une case peut rejouer sans changer d'aspect
var ANIMATIONS_CASE = ["revele", "vague", "manque", "manque_retour"];

// Message venu du même jeu. Ouvertes depuis un fichier, deux pages n'ont pas d'origine à comparer
function estDuJeu(event) {
    return location.protocol == "file:" || event.origin == self.origin;
}

function initRegie() {
    addEventListener("message", function(event) {
        if (!reglages.club || !estDuJeu(event) || event.data?.type != "bonjour") {
            return;
        }
        // La fenêtre publique se signale aussi quand l'une des deux pages a été rechargée
        if (event.source != fenetre_publique || event.data.vide) {
            fenetre_publique = event.source;
            grille_envoyee = null;
            envoyerGrille([]);
            showRegie();
        }
    });
    setInterval(function() {
        if (fenetre_publique?.closed) {
            fenetre_publique = null;
            showRegie();
        }
    }, 1000);

    showRegie();

    // Tout changement de la grille ou de l'affichage part aussitôt
    var observateur = new MutationObserver(envoyerGrille);
    observateur.observe(game_grid_placeholder, {subtree: true, childList: true, attributes: true, attributeOldValue: true});
    observateur.observe(definition_placeholder, {subtree: true, childList: true, characterData: true});
    observateur.observe(game_view, {attributes: true, attributeFilter: ["style", "data-grisee"]});
    observateur.observe(document.body, {attributes: true, attributeFilter: ["class"]});
    observateur.observe(document.documentElement, {attributes: true, attributeFilter: ["data-contraste", "data-animations"]});
}

function changerClub(actif) {
    changerReglage("club", actif);
    if (!actif) {
        fermerPublic();
    }
    showRegie();
}

function fermerPublic() {
    fenetre_publique?.close();
    fenetre_publique = null;
}

function ouvrirPublic() {
    if (fenetre_publique && !fenetre_publique.closed) {
        fermerPublic();
    } else {
        fenetre_publique = window.open(location.href.split(/[?#]/)[0] + "?vue=publique", "grillou_public", "popup,width=1280,height=720");
        if (!fenetre_publique) {
            partie_etape.textContent = "Fenêtre bloquée : autorisez les pop-ups pour ce jeu";
        }
    }
    showRegie();
}

// changements : liste de MutationRecord
function envoyerGrille(changements) {
    if (!fenetre_publique || fenetre_publique.closed) {
        return;
    }
    var visible = game.mode == "game";
    var message = {
        type: "grille",
        visible: visible,
        finale: document.body.classList.contains("finale"),
        contraste: document.documentElement.dataset.contraste,
        animations: document.documentElement.dataset.animations
    };
    if (visible) {
        // Le passage souligné d'une question est le seul élément du texte
        message.texte = [...definition_question.childNodes].map(n => ({texte: n.textContent, souligne: n.nodeType == 1}));
        message.propos = definition_propos.textContent;
        message.lettre = game.partie.etape == "question";
        message.grisee = game_view.dataset.grisee == "true";
        var cases = [...game_grid.querySelectorAll("td > div")];
        message.classe = game_grid.className;
        message.nouvelle = game_grid != grille_envoyee;
        message.cases = cases.map(cell => ({
            classe: cell.className,
            style: cell.getAttribute("style") || "",
            texte: cell.textContent,
            possible: cell.querySelector("button:enabled") != null
        }));
        // Une animation relancée retire puis remet sa classe : à l'arrivée, rien n'a changé
        message.rejouer = [...new Set(changements.filter(c => c.attributeName == "class"
            && ANIMATIONS_CASE.some(nom => c.target.classList.contains(nom) && !(c.oldValue || "").split(" ").includes(nom))
        ).map(c => cases.indexOf(c.target)))];
        grille_envoyee = game_grid;
    }
    fenetre_publique.postMessage(message, "*");
}

// Panneau de l'opérateur, selon l'étape de la partie
function showRegie() {
    var ouverte = fenetre_publique != null;
    club_actif.checked = reglages.club;
    bouton_public.hidden = !reglages.club;
    bouton_public.setAttribute("aria-pressed", ouverte);
    bouton_public.textContent = ouverte ? "Fermer la fenêtre publique" : "Fenêtre publique";
    regie.hidden = !ouverte;
    document.body.classList.toggle("en_regie", ouverte);
    regie_griser.checked = reglages.griser;
    game_view.dataset.grisee = reglages.griser && game.partie?.etape == "question";
    if (!ouverte || !game.partie) {
        return;
    }

    var etape = game.partie.etape;
    var reponse = etape == "question" ? game.question_en_cours.reponse
        : etape == "mot" ? game.grille_en_cours[game.mot_en_cours].mot
        : "";
    regie_reponse.hidden = !reponse;
    regie_reponse.lastElementChild.textContent = reponse;
    regie_bon.hidden = !reponse;
    regie_faux.hidden = !reponse && etape != "saut";

    var chrono = partie_chrono.classList.contains("actif");
    regie_pause.hidden = regie_temps.hidden = !chrono;
    regie_pause.textContent = game.partie.pause ? "Reprendre" : "Pause";

    // Pendant une animation d'attente, rien à annuler
    regie_annuler.hidden = etape == "attente" || game.partie.historique.length < 2;

    // Au Grand saut et en finale, un appui sur un mot le compte comme trouvé
    var libre = etape == "saut" || etape == "finale";
    regie_aide.hidden = !libre;
    regie_grille.hidden = libre; // la place sert aux mots
    regie_mots.replaceChildren(...(libre ? getMotsRestants() : []).map(function(id) {
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "grillou-btn";
        bouton.textContent = `${id + 1}. ${game.grille_en_cours[id].mot}`;
        bouton.onclick = () => donnerReponse(game.grille_en_cours[id].mot);
        return bouton;
    }));
}

function validerRegie() {
    game.partie.etape == "question" ? bonneLettre() : bonMot();
}

function changerPause() {
    if (game.partie.pause) {
        startChrono(game.partie.temps);
        return;
    }
    clearInterval(game.partie.chrono);
    game.partie.pause = true;
    showRegie();
}

function ajouterTemps() {
    game.partie.temps += 10;
    showChrono();
}
