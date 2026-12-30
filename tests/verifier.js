/*
 * Contrôle les données du jeu, les règles de placement, le code des grilles et la liste des fichiers gardés hors ligne.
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
["outils", "placement", "mes_grilles", "creation", "data/questions", "data/mots", "data/grilles", "data/finales"]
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

test("sw.js : PRECACHE contient tous les fichiers du jeu, et aucun autre", function() {
    const precache = vm.runInNewContext(lire("sw.js") + "\nPRECACHE", {self: {addEventListener() {}}});
    // La casse compte sur un serveur, pas sous Windows : les noms viennent donc du disque
    const presents = ["./", "./index.html", "./Manifest.webmanifest"];
    (function parcourir(dossier) {
        fs.readdirSync(path.join(RACINE, dossier), {withFileTypes: true}).forEach(f => f.isDirectory() ? parcourir(`${dossier}/${f.name}`) : presents.push(`./${dossier}/${f.name}`));
    })("src");
    assert.deepEqual([...precache].sort(), presents.sort());
    [...lire("index.html").matchAll(/(?:src|href)=['"](\.\/[^'"]+)/g)].forEach(([, fichier]) => assert.ok(precache.includes(fichier), fichier));
});
