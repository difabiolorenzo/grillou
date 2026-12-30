/*
 * Écran « Comment jouer » du menu principal : trois scènes animées, sur une petite grille faite avec les cases du jeu.
 * Sur un écran étroit, une scène à la fois, choisie dans #aide_choix, qui recommence toute seule. Sur un écran large, les trois côte à côte, jouées l'une après l'autre.
 * #aide_lecture met en pause, arrête ou recommence les scènes. Arrêtées, elles le restent quand on change de scène.
 * Animations désactivées : chaque scène montre une image fixe, celle de son étape « fixe ».
 */
var AIDE_MOTS = [
    {mot: "SAUT", y: 0, x: 2, orientation: "v"},
    {mot: "ILOT", y: 2, x: 0, orientation: "v"},
    {mot: "JEU", y: 2, x: 5, orientation: "v"},
    {mot: "LETTRE", y: 3, x: 0, orientation: "h"}
];
var AIDE_LETTRE = "T";
var AIDE_MOT = 3; // place de LETTRE, le mot deviné dans la deuxième scène

// etapes : liste de [attente en ms, action]. La scène garde sa dernière image pendant AIDE_PAUSE
var AIDE_PAUSE = 3000;
var AIDE_SCENES = [
    {
        debut: function(scene) {
            showAideReponse(scene, false);
        },
        etapes: [
            [2200, scene => showAideReponse(scene, true)],
            [300, scene => ouvrirAideLettre(scene, "revele")]
        ],
        fixe: 2
    },
    {
        debut: function(scene) {
            ouvrirAideLettre(scene);
            scene.querySelector(".aide_texte").textContent = "Choisissez un mot avec un T";
            showAideReponse(scene, false);
            AIDE_MOTS.forEach((data, id) => getAideNumero(scene, id).classList.toggle("possible", data.mot.includes(AIDE_LETTRE)));
        },
        etapes: [
            [1800, function(scene) {
                scene.querySelectorAll(".possible").forEach(numero => numero.classList.remove("possible"));
                scene.querySelector(".aide_grille").classList.add("focus");
                getAideNumero(scene, AIDE_MOT).classList.add("en_jeu");
                getAideCases(scene, AIDE_MOT).forEach(cell => cell.classList.add("en_jeu"));
                scene.querySelector(".aide_texte").textContent = "Le facteur l'apporte, l'alphabet la range";
            }],
            [2600, function(scene) {
                ouvrirAideMot(scene, AIDE_MOT);
                showAideReponse(scene, true);
            }]
        ],
        fixe: 1
    },
    {
        debut: function(scene) {
            ouvrirAideLettre(scene);
            ouvrirAideMot(scene, AIDE_MOT, true);
            showAidePoints(scene, false);
        },
        etapes: [
            [1800, scene => ouvrirAideMot(scene, 0)],
            [1500, scene => ouvrirAideMot(scene, 1)],
            [1500, scene => ouvrirAideMot(scene, 2)],
            [900, scene => showAidePoints(scene, true)]
        ],
        fixe: 1
    }
];

var aide_etat = "lecture"; // lecture, pause ou arret
var aide_suite = []; // étapes qui restent à jouer
var aide_attente = null;
var aide_depart = 0; // début de l'attente en cours
var aide_reste = 0; // ms à attendre avant la prochaine étape
var aide_figees = []; // animations arrêtées par la pause
var aide_large = matchMedia("(min-width: 900px)");

function openAide() {
    aide.showModal();
    aide_etat = "lecture";
    choisirScene(0);
}

function getScenes() {
    return [...aide.querySelectorAll(".aide_scene")];
}

// Scène affichée sur un écran étroit
function choisirScene(rang) {
    aide.dataset.scene = rang;
    aide.querySelector(`[name=aide_rang][value="${rang}"]`).checked = true;
    getScenes().forEach((scene, i) => scene.classList.toggle("choisie", i == rang));
    aide_precedent.hidden = rang == 0;
    aide_suivant.hidden = rang == AIDE_SCENES.length - 1;
    aide_jouer.classList.toggle("derniere", rang == AIDE_SCENES.length - 1);
    aide.scrollTop = 0;
    lancerAide();
}

function changerScene(sens) {
    choisirScene(+aide.dataset.scene + sens);
    // Un bouton qui disparaît perd le focus : il passe à l'autre
    if (document.activeElement == document.body || document.activeElement.hidden) {
        (sens > 0 ? aide_jouer : aide_suivant).focus();
    }
}

// Remet les scènes au début, puis les joue, sauf si le joueur les a arrêtées
function lancerAide() {
    clearTimeout(aide_attente);
    if (!aide.open) {
        return;
    }
    aide_figees.forEach(animation => animation.cancel());
    aide_figees = [];
    var scenes = getScenes();
    scenes.forEach(preparerScene);
    aide_lecture.hidden = getVitesse() == 0;
    if (getVitesse() == 0) {
        scenes.forEach((scene, i) => AIDE_SCENES[i].etapes.slice(0, AIDE_SCENES[i].fixe).forEach(([ms, action]) => action(scene)));
        return;
    }

    var jouees = aide_large.matches ? [0, 1, 2] : [+aide.dataset.scene];
    aide_suite = jouees.flatMap(i => [...AIDE_SCENES[i].etapes.map(([ms, action]) => [ms, () => action(scenes[i])]), [i == jouees.at(-1) ? AIDE_PAUSE : 0, () => {}]]);
    aide_reste = aide_suite[0][0];
    if (aide_etat != "arret") {
        aide_etat = "lecture";
        avancerAide();
    }
    showAideLecture();
}

// Attend le temps qui reste, puis joue la première étape de aide_suite
function avancerAide() {
    aide_depart = performance.now();
    aide_attente = setTimeout(function() {
        aide_suite.shift()[1]();
        if (aide_suite.length == 0) {
            lancerAide();
            return;
        }
        aide_reste = aide_suite[0][0];
        avancerAide();
    }, aide_reste);
}

/* Commandes : pause ou lecture, arrêter, recommencer */

// La pause fige aussi les cases en mouvement ; la lecture reprend au même endroit
function changerLecture() {
    if (aide_etat == "lecture") {
        clearTimeout(aide_attente);
        aide_reste = Math.max(0, aide_reste - (performance.now() - aide_depart));
        aide_figees = aide.getAnimations({subtree: true}).filter(animation => animation.effect.target.closest(".aide_scene"));
        aide_figees.forEach(animation => animation.pause());
        aide_etat = "pause";
    } else {
        aide_figees.forEach(animation => animation.play());
        aide_figees = [];
        aide_etat = "lecture";
        avancerAide();
    }
    showAideLecture();
}

// Retour à la première image, sans repartir
function arreterAide() {
    aide_etat = "arret";
    lancerAide();
}

function recommencerAide() {
    aide_etat = "lecture";
    lancerAide();
}

function showAideLecture() {
    var nom = aide_etat == "lecture" ? "Pause" : "Lecture";
    aide_pause.dataset.etat = aide_etat;
    aide_pause.title = nom;
    aide_pause.setAttribute("aria-label", nom);
}

function jouerDepuisAide() {
    aide.close();
    openSelection();
}

/* Dessin d'une scène */

function preparerScene(scene, rang) {
    var grille = scene.querySelector(".aide_grille");
    var cases = new Map();
    grille.classList.remove("focus");
    grille.replaceChildren();
    var poser = function(li, col, classe, texte) {
        var cell = document.createElement("span");
        cell.className = classe;
        cell.style.gridArea = `${li + 1} / ${col + 1}`;
        cell.textContent = texte;
        grille.append(cell);
        return cell;
    };
    AIDE_MOTS.forEach(function(data, id) {
        poser(...caseDuMot(data, -1), "cell_number " + data.orientation, id + 1).dataset.numero = id;
        [...data.mot].forEach(function(lettre, j) {
            var [li, col] = caseDuMot(data, j);
            var cle = `${li}_${col}`;
            if (!cases.has(cle)) {
                cases.set(cle, poser(li, col, "cell_yellow", ""));
                cases.get(cle).dataset.case = cle;
            }
        });
    });
    AIDE_SCENES[rang].debut(scene);
}

function getAideNumero(scene, id) {
    return scene.querySelector(`[data-numero="${id}"]`);
}

function getAideCases(scene, id) {
    var data = AIDE_MOTS[id];
    return [...data.mot].map((lettre, j) => scene.querySelector(`[data-case="${caseDuMot(data, j).join("_")}"]`));
}

function ouvrirAideCase(cell, lettre, rang, animation) {
    cell.className = `cell_white ${animation || ""} ${cell.classList.contains("en_jeu") ? "en_jeu" : ""}`;
    cell.style.setProperty("--i", rang);
    cell.textContent = lettre;
}

// animation : « revele » pour retourner les cases, comme displayLetter
function ouvrirAideLettre(scene, animation) {
    var cases = new Set();
    AIDE_MOTS.forEach((data, id) => getAideCases(scene, id).forEach((cell, j) => data.mot[j] == AIDE_LETTRE && cases.add(cell)));
    [...cases].forEach((cell, i) => ouvrirAideCase(cell, AIDE_LETTRE, i, animation));
}

// Une vague orange traverse le mot, comme displayWord
function ouvrirAideMot(scene, id, sans_vague) {
    getAideCases(scene, id).forEach((cell, j) => ouvrirAideCase(cell, AIDE_MOTS[id].mot[j], j, sans_vague ? "" : "vague"));
}

function showAideReponse(scene, visible) {
    scene.querySelector(".aide_reponse").classList.toggle("cachee", !visible);
}

// Au Grand saut réussi, les points en jeu rejoignent les points gagnés
function showAidePoints(scene, reussi) {
    var gagnes = AIDE_MOTS[AIDE_MOT].mot.length;
    var en_jeu = AIDE_MOTS.reduce((total, data) => total + data.mot.length, 0) - gagnes;
    var [garde, risque] = scene.querySelectorAll(".saut_points b");
    garde.textContent = reussi ? gagnes + en_jeu : gagnes;
    risque.textContent = reussi ? 0 : en_jeu;
    garde.parentElement.classList.toggle("gain", reussi);
}

aide_large.addEventListener("change", () => lancerAide());
mouvement_reduit.addEventListener("change", () => lancerAide());
