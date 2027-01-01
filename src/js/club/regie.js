/*
 * Mode club : régie, pour animer une partie devant un public. L'interrupteur du menu principal l'active ; sans lui, rien de tout cela n'apparaît.
 * La fenêtre publique est le même jeu, voir publique.js : elle ne montre que la grille et le texte du bandeau (question, sa réponse une fois jugée, ou définition).
 * L'opérateur garde le jeu dans sa fenêtre. Tant que la fenêtre publique est ouverte, et pendant toute une partie à plusieurs, il y voit en plus #regie_verdict, sous la question (la réponse, bonne ou mauvaise), et #regie (temps, annulation, grille grisée). Les lettres, les cases et le champ de réponse sont cachés : c'est lui qui juge.
 * À plusieurs, pendant une manche, la disposition est à part : voir « À plusieurs, pendant une manche » dans club.css, et rangerOutils().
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
    FENETRE_LARGE.addEventListener("change", () => game.partie && rangerOutils());
    document.addEventListener("keydown", raccourciRegie);
    document.addEventListener("keydown", raccourciJoueur);

    // Tout changement de la grille ou de l'affichage part aussitôt
    var observateur = new MutationObserver(envoyerGrille);
    observateur.observe(game_grid_placeholder, {subtree: true, childList: true, attributes: true, attributeOldValue: true});
    observateur.observe(definition_placeholder, {subtree: true, childList: true, characterData: true});
    observateur.observe(definition_reponse, {attributes: true, attributeFilter: ["class"]});
    [partie_infos, regie_joueurs, bilan].forEach(zone => observateur.observe(zone, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"]}));
    observateur.observe(game_view, {attributes: true, attributeFilter: ["style", "data-grisee"]});
    observateur.observe(document.body, {attributes: true, attributeFilter: ["class"]});
    observateur.observe(document.documentElement, {attributes: true, attributeFilter: ["data-contraste", "data-animations"]});
}

function changerClub(actif) {
    changerReglage("club", actif);
    if (!actif) {
        fermerPublic();
    }
    showMenu(); // « Reprendre » n'est pas le même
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

// À plusieurs : manche, temps, ce qui se passe, joueurs et classement. L'état d'un joueur vient de son bouton, où son score monte point par point
function getMessageClub() {
    var club = game.partie_club;
    if (!club) {
        return null;
    }
    var etape = game.partie.etape;
    var fin = etape == "fin";
    var etat = fin ? getBilan() : null;
    return {
        manche: game.partie.finale ? `${partie_titre.textContent}, ${compter(game.partie.trouves.size, "mot")} sur ${game.grille_en_cours.length}` : `Manche ${club.manche + 1} sur ${club.manches.length}`,
        temps: partie_chrono.classList.contains("actif") ? partie_temps.textContent : null,
        urgent: partie_chrono.classList.contains("urgent"),
        phrase: etape == "saut" ? `${getJoueurEnMain().nom} tente le Grand saut` : partie_etape.textContent,
        joueurs: !club.affichage.points || !estAPlusieurs() ? [] : [...regie_joueurs.children].filter(bouton => !bouton.hidden).map(bouton => ({
            nom: bouton.firstElementChild.textContent,
            score: bouton.lastElementChild.textContent,
            classe: bouton.classList.contains("en_main") ? "en_main" : bouton.classList.contains("trompe") ? "trompe" : "",
            etat: !bouton.classList.contains("en_main") ? (bouton.classList.contains("trompe") ? "erreur" : "") : {reponse: "répond", choix: "choisit", mot: "cherche", saut: "Grand saut"}[etape]
        })),
        // Le gagnant s'affiche toujours ; les autres, seulement avec le classement
        bilan: !fin || (!etat.finie && !club.affichage.classement) ? null : {...etat, lignes: club.affichage.classement ? etat.lignes : etat.lignes.slice(0, 1)}
    };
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
        message.club = getMessageClub();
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
    regie_griser.checked = modification_griser.checked = reglages.griser;
    game_view.dataset.grisee = reglages.griser && ["question", "reponse"].includes(game.partie?.etape);
    if (!game.partie) {
        return;
    }
    showJoueursRegie();
    rangerOutils();
    showBilan();
    if (!affichee) {
        return;
    }

    var etape = game.partie.etape;
    var lettre = etape == "question" || etape == "reponse";
    var attente = estAPlusieurs() && etape == "question"; // personne n'a encore la main : rien à juger
    var reponse = lettre ? game.question_en_cours.reponse
        : etape == "mot" ? game.grille_en_cours[game.mot_en_cours].mot
        : "";
    // À plusieurs, le mot reste affiché une fois jugé
    var visible = reponse || (estAPlusieurs() && etape == "suite" && game.mot_en_cours != null ? game.grille_en_cours[game.mot_en_cours].mot : "");
    regie_reponse.hidden = !visible;
    regie_reponse.lastElementChild.textContent = visible;
    regie_reponse.style.setProperty("--signes", visible.length);
    definition_reponse.style.setProperty("--signes_explication", Math.max(...definition_explication.textContent.split(" ").map(mot => mot.length)));
    game_view.dataset.etape = etape;
    var bilan_affiche = !bilan.hidden;
    regie_personne.hidden = !estAPlusieurs() || !lettre || (!attente && getRegles().rapide);
    regie_bon.hidden = !reponse || attente;
    regie_faux.hidden = (!reponse && etape != "saut") || attente;
    regie_correction.hidden = !estAPlusieurs();
    regie_modification.hidden = game.partie_club == null;
    regie_correction.disabled = etape == "attente";
    partie_boutons.hidden = reponse != "" || etape == "saut"; // « Passer » et « Abandonner » : « Mauvaise réponse » suffit

    var chrono = partie_chrono.classList.contains("actif");
    // Un bouton sans effet reste à sa place, grisé
    regie_pause.hidden = regie_temps.hidden = getRegles().sans_chrono || bilan_affiche;
    regie_pause.disabled = regie_temps.disabled = !chrono;
    regie_pause.textContent = game.partie.pause ? "Reprendre" : "Pause";

    regie_annuler.disabled = !peutAnnuler();
    regie_refaire.disabled = !peutRefaire();

    // Au Grand saut et en finale, un appui sur un mot le compte comme trouvé
    var libre = etape == "saut" || etape == "finale";
    var aide = !estAPlusieurs() ? "" : {question: "Cliquez sur le joueur qui prend la main.", choix: "Cliquez sur le numéro choisi, ici ou dans la grille.", sauteur: "Cliquez sur le joueur qui tente le Grand saut."}[etape] || "";
    regie_verdict.hidden = !visible && !libre && !aide;
    regie_aide.hidden = !libre && !aide;
    regie_aide.textContent = aide || "Cliquez sur les mots trouvés.";
    regie_grille.hidden = bilan_affiche || (libre && !estAPlusieurs()); // à plusieurs, il reste pour que rien ne bouge
    regie_mots.replaceChildren(...(libre ? getMotsRestants() : []).map(function(id) {
        var bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "grillou-btn";
        bouton.textContent = `${id + 1}. ${game.grille_en_cours[id].mot}`;
        bouton.onclick = () => donnerReponse(game.grille_en_cours[id].mot);
        return bouton;
    }));
}

// À plusieurs, dans une fenêtre large, les commandes rares vont dans la barre du haut
var FENETRE_LARGE = matchMedia("(width >= 1000px) and (aspect-ratio > 1/1)");

function rangerOutils() {
    var barre = estAPlusieurs() && FENETRE_LARGE.matches;
    if (barre == (regie_annuler.parentElement == regie_commandes)) {
        var outils = [regie_annuler, regie_refaire, regie_correction, regie_modification];
        barre ? bouton_public.before(...outils) : regie_commandes.append(...outils);
    }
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
