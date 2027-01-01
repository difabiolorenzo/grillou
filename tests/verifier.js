/*
 * Contrôle les données du jeu, les règles de placement, le code des grilles, le jeu à plusieurs et la liste des fichiers gardés hors ligne.
 * À lancer avec Node, sans rien installer : node tests/verifier.js
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const test = require("node:test");
const vm = require("vm");

const RACINE = path.join(__dirname, "..");
const lire = fichier => fs.readFileSync(path.join(RACINE, fichier), "utf8");

// Les fichiers du jeu sont des scripts à portée globale : ils sont chargés ensemble, comme dans la page
const jeu = vm.createContext({game: {}, addEventListener() {}});
["outils", "placement", "mes_grilles", "creation", "partie", "club/joueurs", "club/regles", "club/manches", "club/grille_club", "club/bilan", "grille", "selection", "bibliotheque", "reprise", "data/questions", "data/mots", "data/grilles", "data/finales"]
    .forEach(nom => vm.runInContext(lire(`src/js/${nom}.js`), jeu, {filename: nom + ".js"}));
const {questions, mots, grilles, finales} = jeu.game;

const doublons = liste => liste.filter((valeur, i) => liste.indexOf(valeur) != i);
const nu = mot => jeu.normaliser(mot);

test("questions : une lettre, mise entre crochets dans l'explication", function() {
    questions.forEach(function(q) {
        assert.match(q.reponse, /^[A-Z]$/, q.question);
        assert.ok(["question", "question_propos", "question_cache", "question_clavier"].includes(q.type), q.question);
        assert.equal(q.type == "question_propos", Boolean(q.propos), `propos : ${q.question}`);
        const lettres = [...q.explication.matchAll(/\[(.+?)\]/g)].flatMap(m => [...nu(m[1])]);
        assert.ok(lettres.length > 0 && lettres.every(l => l == q.reponse), `${q.question} : ${q.explication}`);
    });
    assert.deepEqual(doublons(questions.map(q => q.question + (q.propos || ""))), []);
});

test("base de mots : 2 à 9 lettres, une définition qui ne donne pas le mot, un niveau", function() {
    mots.forEach(function(m) {
        assert.ok(nu(m.mot).length >= 2 && nu(m.mot).length <= 9, m.mot);
        assert.ok(m.definition && !nu(m.definition).includes(nu(m.mot)), `définition de ${m.mot}`);
        assert.ok([1, 2, 3].includes(m.niveau), `niveau de ${m.mot}`);
    });
    assert.deepEqual(doublons(mots.map(m => nu(m.mot))), []);
});

test("grilles et finales : places et croisements valables", function() {
    [...grilles, ...finales].forEach(function(grille) {
        assert.doesNotThrow(() => jeu.lireGrille(grille), grille.titre);
        assert.ok(grille.mots.every(m => m.mot == nu(m.mot)), `${grille.titre} : majuscules sans accent`);
        assert.deepEqual(doublons(grille.mots.map(m => m.mot)), [], grille.titre);
    });
    grilles.forEach(function(grille) {
        assert.ok([1, 2, 3].includes(grille.niveau), grille.titre);
        assert.ok(jeu.estJouable(grille), `${grille.titre} : une définition manque`);
    });
    finales.forEach(function(finale) {
        const lettres = new Set(finale.mots.flatMap(m => [...m.mot]));
        assert.equal(new Set(finale.lettres).size, 8, finale.titre);
        assert.ok(finale.lettres.every(l => lettres.has(l)), `${finale.titre} : une lettre à ouvrir n'est pas dans la grille`);
    });
});

test("placement : les mauvaises places sont refusées", function() {
    const chat = {mot: "CHAT", y: 2, x: 2, orientation: "h"};
    const erreur = (mot, y, x, orientation) => jeu.verifierPlace({mot, y, x, orientation}, jeu.occuper([chat])).erreur;
    assert.equal(erreur("THE", 2, 5, "v"), ""); // croise le T
    assert.equal(erreur("LOUP", 6, 0, "h"), "");
    assert.match(erreur("LOUP", 2, 5, "v"), /il faut la lettre T/);
    assert.match(erreur("LOUP", 0, 6, "h"), /sort de la grille/);
    assert.match(erreur("CHATS", 2, 2, "h"), /Deux numéros/);
    assert.match(erreur("LOUP", 0, 1, "v"), /sur un numéro/);
    assert.match(erreur("LOUP", 2, 6, "v"), /fin d'un autre mot/);
});

test("code d'une grille : copié puis importé, il redonne la même grille", function() {
    const code = grilles.map(jeu.getCode).join(",\n");
    assert.equal(jeu.lireGrilles(code).map(jeu.getCode).join(",\n"), code);
    ["", "bonjour", "{\"titre\":\"x\"}", code.slice(0, -20)].forEach(faux => assert.throws(() => jeu.lireGrilles(faux)));
});

/* Jeu à plusieurs */

const creerBrouillon = (...noms) => {
    const brouillon = jeu.creerBrouillon();
    jeu.changerJoueurs(brouillon, noms);
    return brouillon;
};
const noms = joueurs => joueurs.map(j => j.nom).join(" ");
const continuent = brouillon => brouillon.manches.map(m => m.continuent).join(" ");

test("joueurs : noms vides, en double ou trop nombreux refusés", function() {
    assert.equal(jeu.verifierNom("Inès", ["Noé"]), "");
    assert.match(jeu.verifierNom("  ", []), /Écrivez/);
    assert.match(jeu.verifierNom(" ines ", ["Inès"]), /déjà/);
    assert.equal(jeu.verifierNom("INÈS", ["Inès"], 0), ""); // renommé sur place
    assert.match(jeu.verifierNom("Zoé", [..."abcdefgh"]), /8 joueurs/);
});

test("classement : les points, puis le premier arrivé à son score", function() {
    const [ines, camille, noe] = ["Inès", "Camille", "Noé"].map(jeu.creerJoueur);
    const joueurs = [ines, camille, noe];
    assert.equal(noms(jeu.classerJoueurs(joueurs)), "Inès Camille Noé");
    jeu.changerScore(joueurs, noe, 7);
    jeu.changerScore(joueurs, camille, 4);
    jeu.changerScore(joueurs, camille, 7);
    jeu.changerScore(joueurs, ines, 5);
    assert.equal(noms(jeu.classerJoueurs(joueurs)), "Noé Camille Inès");
    jeu.changerScore(joueurs, noe, 7); // rien ne change, il garde sa place
    assert.equal(noms(jeu.classerJoueurs(joueurs)), "Noé Camille Inès");
});

test("Grand saut manqué : points partagés, ou tous à chaque adversaire en jeu", function() {
    const joueurs = ["Inès", "Camille", "Noé", "Lucas"].map(jeu.creerJoueur);
    joueurs[3].manche_arret = 1;
    jeu.donnerPointsSautManque(joueurs, joueurs[0], 15, true);
    assert.deepEqual(joueurs.map(j => j.score), [0, 8, 8, 0]); // 7,5 arrondi au-dessus
    jeu.donnerPointsSautManque(joueurs, joueurs[1], 10, false);
    assert.deepEqual(joueurs.map(j => j.score), [10, 8, 18, 0]);
});

test("manches : chacune perd au moins un joueur, jusqu'au gagnant", function() {
    const attendu = {2: "1", 3: "2 1", 4: "3 2 1", 5: "3 2 1", 6: "3 2 1", 7: "4 2 1", 8: "4 2 1"};
    Object.entries(attendu).forEach(([nombre, liste]) => assert.equal(continuent(creerBrouillon(..."abcdefgh".slice(0, nombre))), liste));
    for (let n = 2; n <= 8; n++) {
        for (let k = 1; k < n; k++) {
            const liste = [n, ...jeu.calculerContinuent(n, k)];
            assert.ok(liste.every((x, i) => i == 0 || x < liste[i-1]) && liste.at(-1) == 1, `${n} joueurs, ${k} manches : ${liste}`);
        }
    }
    const brouillon = creerBrouillon(..."abcdef");
    brouillon.manches[0].grille = "7";
    jeu.changerContinuent(brouillon, 0, 9);
    assert.equal(continuent(brouillon), "5 2 1");
    jeu.changerContinuent(brouillon, 0, 1);
    assert.equal(continuent(brouillon), "3 2 1");
    jeu.changerJoueurs(brouillon, ["a", "b"]);
    assert.equal(continuent(brouillon), "1");
    assert.equal(brouillon.manches[0].grille, "7");
});

test("qualification : les meilleurs continuent et repartent de zéro", function() {
    jeu.lancerPartieClub(creerBrouillon("Inès", "Camille", "Noé"), ["1", "2", "3"], ["finale_4"]);
    const partie = jeu.game.partie_club;
    const [ines, camille, noe] = partie.joueurs;
    assert.equal(partie.manches.map(m => m.grille).join(" "), "1 2");
    assert.equal(partie.grille_finale, "finale_4");
    [[noe, 12], [ines, 20], [camille, 12]].forEach(([joueur, score]) => jeu.changerScore(partie.joueurs, joueur, score));
    assert.equal(noms(jeu.getQualifies(partie)), "Inès Noé"); // égalité : Noé y était avant Camille
    jeu.terminerManche(partie);
    assert.deepEqual([ines.score, noe.score, camille.score, camille.manche_arret], [0, 0, 12, 1]);
    jeu.changerScore(partie.joueurs, noe, 9);
    jeu.terminerManche(partie);
    assert.ok(partie.fini);
    assert.equal(noe.score, 9);
    assert.equal(noms(jeu.getClassementFinal(partie)), "Noé Inès Camille");
    jeu.game.partie_club = null;
});

test("tout le monde continue : les points s'ajoutent, et l'opérateur peut changer qui continue", function() {
    const brouillon = creerBrouillon("Inès", "Camille", "Noé");
    jeu.changerElimination(brouillon, false);
    brouillon.manches[1].grille = "1";
    jeu.lancerPartieClub(brouillon, ["1", "2", "3"], ["finale_4"]);
    const partie = jeu.game.partie_club;
    assert.equal(partie.manches.map(m => m.grille).join(" "), "2 1 3"); // jamais deux fois la même
    jeu.changerScore(partie.joueurs, partie.joueurs[1], 6);
    jeu.terminerManche(partie);
    assert.equal(jeu.getJoueursEnJeu(partie.joueurs).length, 3);
    assert.equal(partie.joueurs[1].score, 6);
    jeu.terminerManche(partie, partie.joueurs.slice(1));
    assert.equal(partie.joueurs[0].manche_arret, 2);
    jeu.game.partie_club = null;
});

test("l'opérateur fait continuer moins de joueurs : il en reste assez jusqu'au gagnant", function() {
    jeu.lancerPartieClub(creerBrouillon(..."abcdefgh"), ["1", "2", "3"], ["finale_0"]);
    const partie = jeu.game.partie_club;
    assert.equal(jeu.getMinimumQualifies(partie), 3);
    jeu.terminerManche(partie, partie.joueurs.slice(5));
    assert.equal(continuent(partie), "4 2 1");
    jeu.changerContinuent(partie.brouillon, 0, 7); // la partie lancée n'en dépend pas
    assert.equal(continuent(partie), "4 2 1");
    assert.equal(jeu.getMinimumQualifies(partie), 2);
    jeu.terminerManche(partie);
    assert.equal(noms(jeu.getJoueursEnJeu(partie.joueurs)), "f g");
    jeu.game.partie_club = null;
});

test("règles : un réglage changé personnalise le modèle, et le remettre y revient", function() {
    const regles = jeu.creerRegles("emission");
    assert.equal(jeu.getNomRegles(regles), "Émission");
    jeu.changerRegle(regles, "temps_mot", 15);
    assert.deepEqual(jeu.getReglagesChanges(regles), ["temps_mot"]);
    assert.equal(jeu.getNomRegles(regles), "Règles personnalisées");
    assert.equal(regles.modele, "emission");
    assert.equal(jeu.creerRegles("emission").valeurs.temps_mot, 10); // le modèle n'a pas bougé
    jeu.changerRegle(regles, "temps_mot", 10);
    assert.equal(jeu.getNomRegles(regles), "Émission");
    jeu.changerRegle(regles, "questions", 500);
    assert.equal(regles.valeurs.questions, 20);
});

test("partie.js : règles de la partie à plusieurs, sinon celles de l'écran de sélection", function() {
    jeu.reglages = {difficulte: 3, premier_mot: false, sans_chrono: true};
    assert.deepEqual({...jeu.getRegles()}, {questions: 12, temps_question: 15, temps_mot: 10, premier_mot: false, sans_chrono: true});
    const brouillon = creerBrouillon("Inès", "Noé");
    brouillon.regles = jeu.creerRegles("tour");
    jeu.lancerPartieClub(brouillon, ["1"], ["finale_0"]);
    const {temps_question, temps_mot, premier_mot, sans_chrono} = jeu.getRegles();
    assert.deepEqual([temps_question, temps_mot, premier_mot, sans_chrono], [30, 15, true, false]);
    jeu.game.partie_club = null;
});

test("chacun son tour : le suivant passe les joueurs arrêtés et ceux qui se sont trompés", function() {
    jeu.lancerPartieClub(creerBrouillon("Inès", "Camille", "Noé", "Lucas"), ["1"], ["finale_0"]);
    const joueurs = jeu.game.partie_club.joueurs;
    joueurs[1].manche_arret = 1;
    assert.equal(jeu.getSuivant(null), 0);
    assert.equal(jeu.getSuivant(0), 2);
    joueurs[2].erreur = joueurs[3].erreur = true;
    assert.equal(jeu.getSuivant(0), 0);
    joueurs[0].erreur = true;
    assert.equal(jeu.getSuivant(0), null);
    jeu.game.partie_club = null;
});

test("points : au joueur qui a la main, ou à la partie quand on joue seul", function() {
    jeu.game.partie = {score: 3, main: 1};
    jeu.ajouterPoints(4);
    assert.equal(jeu.getScore(), 7);
    jeu.lancerPartieClub(creerBrouillon("Inès", "Noé"), ["1"], ["finale_0"]);
    jeu.ajouterPoints(5);
    assert.deepEqual([jeu.getScore(), jeu.game.partie.score, jeu.game.partie_club.joueurs[0].score], [5, 7, 0]);
    jeu.game.partie_club = jeu.game.partie = null;
});

test("mode club : le brouillon et les règles se retrouvent après un rechargement", function() {
    const memoire = {};
    jeu.localStorage = {getItem: cle => memoire[cle] ?? null, setItem: (cle, valeur) => memoire[cle] = valeur};
    const recharger = () => {
        jeu.memoire_club = null;
        jeu.chargerClub();
        return jeu.memoire_club;
    };
    let club = recharger();
    jeu.changerJoueurs(club.brouillon, ["Inès", "Camille", "Noé", "Lucas", "Jade", "Paul"]);
    jeu.changerContinuent(club.brouillon, 0, 4);
    club.brouillon.manches[1].grille = "7";
    club.brouillon.grille_finale = "finale_2";
    club.brouillon.affichage.points = false;
    jeu.changerRegle(club.brouillon.regles, "temps_question", 25);
    jeu.enregistrerRegles(club.brouillon.regles, "Club du jeudi");
    const avant = JSON.stringify(club);
    club = recharger();
    assert.equal(JSON.stringify(club), avant);
    assert.equal(jeu.getNomRegles(club.regles[0]), "Club du jeudi");
    assert.equal(continuent(club.brouillon), "4 2 1");
    ["pas du JSON", "[]", "{\"brouillon\":{\"noms\":[3,\"\"],\"manches\":[null],\"regles\":{\"modele\":\"toString\",\"valeurs\":{\"questions\":\"x\"}}}}"].forEach(function(faux) {
        memoire.grillou_club = faux;
        assert.deepEqual({...recharger().brouillon.regles.valeurs}, {...jeu.creerRegles("grillou").valeurs});
    });
});

test("reprise d'une partie à plusieurs : joueurs et étape, et les grilles créées retrouvées à leur nouvelle place", function() {
    const memoire = {};
    jeu.localStorage = {getItem: cle => memoire[cle] ?? null, setItem: (cle, valeur) => memoire[cle] = valeur, removeItem: cle => delete memoire[cle]};
    jeu.partie_etape = {textContent: "Noé répond"};
    jeu.definition_question = {textContent: ""};
    jeu.partie_chrono = {classList: {contains: () => true}};
    jeu.game_grid = {querySelectorAll: () => []};
    const [a, b, c] = grilles.slice(0, 3).map((grille, i) => ({...grille, titre: "Créée " + i}));
    vm.runInContext("creation", jeu).grilles = [a, b, c];

    const brouillon = creerBrouillon("Inès", "Camille", "Noé");
    brouillon.manches.forEach((manche, i) => manche.grille = ["perso_2", ""][i]);
    jeu.lancerPartieClub(brouillon, ["perso_1"], ["finale_0"]);
    const club = jeu.game.partie_club;
    club.joueurs[2].score = 9;
    club.joueurs[0].erreur = true;
    const partie = {club, etape: "reponse", temps: 4, score: 0, points_saut: 0, liste_saut: false, questions: [questions[0]], trouves: new Set([1]), manques: new Set(), lettres: ["A"], main: 2, tour: 1, temps_question: 11, qualifies: [2, 0]};
    Object.assign(jeu.game, {choix: "perso_2", question_en_cours: questions[0], mot_en_cours: null, grille_en_cours: []});
    jeu.enregistrerClubEnCours(partie);

    vm.runInContext("creation", jeu).grilles = [b, c]; // la première est supprimée : les autres changent de place
    const reprise = jeu.getRepriseClub();
    assert.equal(reprise.choix, "perso_1");
    assert.deepEqual(reprise.partie_club.manches.map(m => m.grille).join(" "), "perso_1 perso_0");
    assert.equal(reprise.partie_club.brouillon.manches.map(m => m.grille).join(), "perso_1,"); // pour rejouer ; le hasard reste au hasard
    assert.equal(JSON.stringify(reprise.partie_club.joueurs), JSON.stringify(club.joueurs));
    ["etape", "temps", "main", "tour", "temps_question"].forEach(cle => assert.equal(reprise[cle], partie[cle], cle));
    assert.equal(JSON.stringify([reprise.qualifies, reprise.trouves, reprise.lettres]), "[[2,0],[1],[\"A\"]]");

    vm.runInContext("creation", jeu).grilles = [b]; // une grille de la partie n'existe plus
    assert.equal(jeu.getRepriseClub(), null);
    partie.etape = "fin";
    club.manche = club.manches.length - 1;
    club.finale = false;
    jeu.enregistrerClubEnCours(partie);
    assert.equal(memoire.grillou_club_en_cours, undefined); // partie finie : rien à reprendre
    jeu.game.partie_club = null;
});

test("sw.js : PRECACHE contient tous les fichiers du jeu, et aucun autre", function() {
    const precache = vm.runInNewContext(lire("src/js/version.js") + lire("sw.js") + "\nPRECACHE", {self: {addEventListener() {}}, importScripts() {}});
    // La casse compte sur un serveur, pas sous Windows : les noms viennent donc du disque
    const presents = ["./", "./index.html", "./Manifest.webmanifest"];
    (function parcourir(dossier) {
        fs.readdirSync(path.join(RACINE, dossier), {withFileTypes: true}).forEach(f => f.isDirectory() ? parcourir(`${dossier}/${f.name}`) : presents.push(`./${dossier}/${f.name}`));
    })("src");
    assert.deepEqual([...precache].sort(), presents.sort());
    [...lire("index.html").matchAll(/(?:src|href)=['"](\.\/[^'"]+)/g)].forEach(([, fichier]) => assert.ok(precache.includes(fichier), fichier));
});
