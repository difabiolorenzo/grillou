/*
 * Mode club : régie, pour animer une partie devant un public. L'interrupteur du menu principal l'active ; sans lui, rien de tout cela n'apparaît.
 * La fenêtre publique est le même jeu, voir publique.js : elle ne montre que la grille et le texte du bandeau (question, sa réponse une fois jugée, ou définition).
 * L'opérateur garde le jeu dans sa fenêtre. Tant que la fenêtre publique est ouverte, et pendant toute une partie à plusieurs, il y voit en plus #regie_verdict, sous la question (la réponse, bonne ou mauvaise), et #regie (temps, annulation, grille grisée). Les lettres, les cases et le champ de réponse sont cachés : c'est lui qui juge.
 * Les deux fenêtres se parlent par postMessage, qui marche aussi sans serveur. Seuls le contenu affiché de la grille et ce texte sont envoyés ; la réponse d'une question, seulement une fois la lettre jugée.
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
    document.addEventListener("keydown", raccourciRegie);
    document.addEventListener("keydown", raccourciJoueur);

    // Tout changement de la grille ou de l'affichage part aussitôt
    var observateur = new MutationObserver(envoyerGrille);
    observateur.observe(game_grid_placeholder, {subtree: true, childList: true, attributes: true, attributeOldValue: true});
    observateur.observe(definition_placeholder, {subtree: true, childList: true, characterData: true});
    observateur.observe(definition_reponse, {attributes: true, attributeFilter: ["class"]});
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
    var ouvrir = !fenetre_publique || fenetre_publique.closed;
    if (!ouvrir) {
        fermerPublic();
    } else {
        fenetre_publique = window.open(location.href.split(/[?#]/)[0] + "?vue=publique", "grillou_public", "popup,width=1280,height=720");
    }
    showRegie();
    if (ouvrir && !fenetre_publique) {
        partie_etape.textContent = preparation_bloquee.textContent = "Fenêtre bloquée : autorisez les pop-ups pour ce jeu";
    }
}

// Texte du bandeau, morceau par morceau : un passage souligné est le seul élément qu'il peut contenir
function getMorceaux(element) {
    return [...element.childNodes].map(n => ({texte: n.textContent, souligne: n.nodeType == 1}));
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
        message.texte = getMorceaux(definition_question);
        // Cachée, la réponse n'est pas envoyée
        message.reponse = definition_reponse.className == "displayed" ? {lettre: definition_lettre.textContent, explication: getMorceaux(definition_explication)} : null;
        message.propos = definition_propos.textContent;
        message.lettre = ["question", "reponse"].includes(game.partie.etape) || message.reponse != null; // le texte garde sa taille quand la réponse arrive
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
    preparation_ouvrir.textContent = ouverte ? "Fermer la fenêtre publique" : "Ouvrir la fenêtre publique";
    preparation_bloquee.textContent = "";
    var affichee = ouverte || game.partie_club != null; // à plusieurs, l'opérateur mène toujours la partie
    regie.hidden = !affichee;
    regie_verdict.hidden = true;
    partie_boutons.hidden = false;
    document.body.classList.toggle("en_regie", affichee);
    regie_griser.checked = reglages.griser;
    game_view.dataset.grisee = reglages.griser && ["question", "reponse"].includes(game.partie?.etape);
    if (!game.partie) {
        return;
    }
    showJoueursRegie();
    if (!affichee) {
        return;
    }

    var etape = game.partie.etape;
    var lettre = etape == "question" || etape == "reponse";
    var attente = estAPlusieurs() && etape == "question"; // personne n'a encore la main : rien à juger
    var reponse = lettre ? game.question_en_cours.reponse
        : etape == "mot" ? game.grille_en_cours[game.mot_en_cours].mot
        : "";
    regie_reponse.hidden = !reponse;
    regie_reponse.lastElementChild.textContent = reponse;
    regie_bon.hidden = !reponse || attente;
    regie_faux.hidden = (!reponse && etape != "saut") || attente;
    regie_correction.hidden = !estAPlusieurs();
    regie_correction.disabled = etape == "attente";
    partie_boutons.hidden = (reponse != "" && !(estAPlusieurs() && lettre)) || etape == "saut"; // « Passer » et « Abandonner » : « Mauvaise réponse » suffit

    var chrono = partie_chrono.classList.contains("actif");
    // Un bouton sans effet reste à sa place, grisé
    regie_pause.hidden = regie_temps.hidden = getRegles().sans_chrono;
    regie_pause.disabled = regie_temps.disabled = !chrono;
    regie_pause.textContent = game.partie.pause ? "Reprendre" : "Pause";

    regie_annuler.disabled = !peutAnnuler();
    regie_refaire.disabled = !peutRefaire();

    // Au Grand saut et en finale, un appui sur un mot le compte comme trouvé
    var libre = etape == "saut" || etape == "finale";
    regie_verdict.hidden = !reponse && !libre;
    regie_aide.hidden = !libre;
    regie_grille.hidden = libre; // aucune lettre à chercher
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
    game.partie.etape == "mot" ? bonMot() : bonneLettre();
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
