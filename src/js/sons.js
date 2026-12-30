/*
 * Sons du jeu, calculés par le navigateur (Web Audio) : aucun fichier son, aucune licence à suivre.
 * jouerSon("juste") joue un son de SONS. Options :
 * - nombre : nombre de cases ou de lettres, pour les sons qui suivent une vague ;
 * - rang : place du son dans une série ;
 * - retard : attente en secondes ;
 * - apres : attendre la fin du son précédent.
 * Hauteurs en numéros de notes (69 = la 440 Hz), temps en secondes. Le timbre est celui d'une lame de bois.
 */
var sortie_son = null; // {ctx, entree, bruit, groupe, fin}
var VOLUME_SONS = .8;
var PAS_POINTS = .085; // secondes entre deux points, pour le son et pour le score affiché
var GAMME = [75, 77, 79, 82, 84, 87, 89, 91, 94, 96]; // mi bémol, gamme de cinq notes

// Équilibre entre les sons : les grands moments dominent, sans saturer
var NIVEAUX = {
    victoire: .3, saut: .36, finale: .42, fin: .8, titre: 1.2, touche: 3.2, chrono: 2.6, lettre: 1.6, choix: 1.9,
    ouverte: 1.6, points: 1.6, volet: 2, question: 1.6, faux: 1.5, manque: 1.6, grille: 1.4, motfinale: 1.3, juste: 1.3, mot: 1, temps: 1
};

var SONS = {
    /* Habillage */
    titre: function(o) {
        [75, 79, 77, 82, 79, 84, 87].forEach(function(note, i) {
            o.note(i * .08, note, .26, .6, i / 4 - .75);
            o.choc(i * .08, 3000, .025, .08);
        });
    },
    volet: function(o) {
        o.souffle(0, 250, 1900, .55, .5);
        o.note(.42, 82, .1, .5);
    },

    /* Tour de jeu */
    question: function(o) {
        o.souffle(0, 450, 1300, .3, .28);
        o.note(.2, 75, .2, .5, -.2);
        o.note(.28, 82, .2, .6, .2);
    },
    touche: function(o) {
        o.note(0, 87, .1, .07);
        o.choc(0, 2600, .02, .12);
    },
    juste: function(o) {
        o.note(0, 82, .26, .5, -.3);
        o.note(.09, 79, .24, .5, .3);
        o.note(.18, 87, .32, 1);
    },
    faux: function(o) {
        o.sourd(0, 55, .13, .34);
        o.sourd(.17, 51, .26, .38);
    },
    chrono: function(o, options) {
        o.note(0, options.rang % 2 ? 79 : 84, .2, .09);
        o.choc(0, 1900, .025, .2);
    },
    temps: function(o) {
        o.note(0, 70, .3, 1);
        o.note(.02, 65, .26, 1.2);
        o.note(.24, 63, .32, 1.3);
        o.sourd(.24, 51, .6, .2);
    },

    /* Dans la grille */
    // Une note par anneau, aux mêmes moments que la construction de la grille (grid.css)
    grille: function(o) {
        var vitesse = getVitesse();
        if (vitesse > 0) {
            [63, 67, 70, 75, 79].forEach(function(note, i) {
                var t = (.45 + i * .21) * vitesse;
                o.note(t, note + 12, .2, .8, i % 2 ? .4 : -.4);
                o.choc(t, 2200 + i * 500, .05, .14);
            });
        }
        o.note(2 * vitesse, 87, .22, 1.1);
        o.note(2 * vitesse, 91, .16, 1.1);
    },
    lettre: function(o, options) {
        for (var i=0; i<options.nombre; i++) {
            var pan = (i % 3 - 1) * .4;
            o.choc(i * o.pas, 3600, .03, .16, pan);
            o.note(i * o.pas + .02, GAMME[Math.min(i, 9)], .24, .6, pan);
        }
    },
    choix: function(o) {
        o.note(0, 79, .2, .2);
        o.note(.07, 84, .2, .4);
    },
    mot: function(o, options) {
        for (var i=0; i<options.nombre; i++) {
            o.note(i * o.pas, GAMME[Math.min(i, 9)], .17, .35, i / options.nombre - .5);
            o.choc(i * o.pas, 4000, .02, .07);
        }
        [75, 79, 82, 91].forEach((note, j) => o.note(options.nombre * o.pas + .1, note, .2, 1.2, (j - 1.5) * .4));
    },
    points: function(o, options) {
        for (var i=0; i<options.nombre; i++) {
            o.note(i * PAS_POINTS, 87 + i, .15, .14);
        }
        o.note(options.nombre * PAS_POINTS, 94, .22, .5);
    },
    manque: function(o, options) {
        for (var i=0; i<options.nombre; i++) {
            o.note(i * o.pas, 72 - i * 2, .16, .16, i / options.nombre - .5);
            o.choc(i * o.pas, 900, .05, .2);
        }
        o.sourd(options.nombre * o.pas + .08, 50, .45, .3, 48);
    },

    /* Grands moments */
    saut: function(o) {
        o.souffle(0, 150, 2600, .5, .6);
        o.coup(.48, .75);
        o.accord(.48, [51, 58, 63, 67, 70], 1.1, .62);
        [75, 82, 87].forEach((note, i) => o.note(.62 + i * .1, note, .22, .9, i * .4 - .4));
    },
    finale: function(o) {
        o.coup(0, .5);
        o.accord(0, [51, 58, 63], .5, .4);
        o.accord(.34, [53, 60, 65], .5, .4);
        o.accord(.68, [55, 62, 67, 70], 1.2, .55);
        o.coup(.68, .6);
    },
    ouverte: function(o, options) {
        o.note(0, 79 + [0, 3, 5, 8, 12][options.rang % 5], .26, 1);
        o.note(.06, 91, .12, 1.1, .4);
    },
    motfinale: function(o) {
        o.note(0, 82, .24, .3, -.3);
        o.note(.07, 87, .24, .3);
        o.note(.14, 91, .3, .9, .3);
    },
    victoire: function(o) {
        [75, 75, 79, 82].forEach((note, i) => o.note(i * .15, note, .28, .35));
        o.coup(.68, .6);
        o.accord(.68, [51, 58, 63, 67, 70, 75], 1.8, .7);
        [87, 91, 94, 99].forEach((note, i) => o.note(.7 + i * .11, note, .2, 1.3, i * .4 - .6));
    },
    fin: function(o) {
        [79, 77, 75, 70].forEach((note, i) => o.note(i * .17, note, .24, .8));
        o.accord(.55, [51, 58, 63], 1, .25);
    }
};

// Secondes entre deux cases d'une vague, comme --decalage (base.css)
function getPasVague() {
    return .06 * Math.max(getVitesse(), .5);
}

function jouerSon(nom, options) {
    // Un navigateur refuse le son tant que le joueur n'a rien touché
    if (!reglages.sons || !window.AudioContext || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) {
        return;
    }
    sortie_son = sortie_son || creerSortieSon(new AudioContext());
    if (sortie_son.ctx.state != "running") {
        sortie_son.ctx.resume().catch(() => {});
    }
    programmerSon(sortie_son, nom, options || {});
}

// Fait taire les sons en cours et ceux qui sont prévus
function couperSons() {
    if (sortie_son) {
        sortie_son.groupe.gain.setTargetAtTime(0, sortie_son.ctx.currentTime, .02);
        ouvrirGroupe(sortie_son);
    }
}

function ouvrirGroupe(sortie) {
    sortie.groupe = sortie.ctx.createGain();
    sortie.groupe.connect(sortie.entree);
    sortie.fin = 0;
}

function programmerSon(sortie, nom, options) {
    var depart = sortie.ctx.currentTime + .02 + (options.retard || 0);
    if (options.apres) {
        depart = Math.max(depart, sortie.fin - .15);
    }
    var niveau = sortie.ctx.createGain();
    niveau.gain.value = NIVEAUX[nom];
    niveau.connect(sortie.groupe);
    var o = getInstruments(sortie, niveau, depart);
    SONS[nom](o, options);
    sortie.fin = Math.max(sortie.fin, o.fin);
}

// Sortie commune : un peu d'écho de salle, puis un limiteur contre la saturation
function creerSortieSon(ctx) {
    var alea = (function(graine) {
        return function() {
            graine = (graine * 16807) % 2147483647;
            return graine / 1073741824 - 1;
        };
    })(7);

    var longueur = Math.round(ctx.sampleRate * .7);
    var echo = ctx.createBuffer(2, longueur, ctx.sampleRate);
    for (var c=0; c<2; c++) {
        var valeurs = echo.getChannelData(c);
        for (var i=0; i<longueur; i++) {
            valeurs[i] = alea() * Math.pow(1 - i / longueur, 3.5);
        }
    }
    var bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    valeurs = bruit.getChannelData(0);
    for (var i=0; i<valeurs.length; i++) {
        valeurs[i] = alea();
    }

    var entree = ctx.createGain();
    var limite = ctx.createDynamicsCompressor();
    var salle = ctx.createConvolver();
    var retour = ctx.createGain();
    entree.gain.value = VOLUME_SONS;
    salle.buffer = echo;
    retour.gain.value = .13;
    limite.threshold.value = -9;
    limite.ratio.value = 12;
    limite.attack.value = .002;
    limite.release.value = .12;
    entree.connect(limite);
    entree.connect(salle).connect(retour).connect(limite);
    limite.connect(ctx.destination);

    var sortie = {ctx: ctx, entree: entree, bruit: bruit};
    ouvrirGroupe(sortie);
    return sortie;
}

// Instruments qui jouent dans vers ; leurs temps sont comptés à partir de depart
function getInstruments(sortie, vers, depart) {
    var ctx = sortie.ctx;
    var hauteur = note => 440 * Math.pow(2, (note - 69) / 12);

    // Volume qui monte vite puis s'éteint, à une place entre la gauche (-1) et la droite (1)
    function enveloppe(t, attaque, duree, force, pan) {
        var gain = ctx.createGain();
        var place = ctx.createStereoPanner();
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.exponentialRampToValueAtTime(force, t + attaque);
        gain.gain.exponentialRampToValueAtTime(.0001, t + duree);
        place.pan.value = pan || 0;
        gain.connect(place).connect(vers);
        o.fin = Math.max(o.fin, t + duree);
        return gain;
    }

    function onde(type, frequence, t, duree, cible, arrivee) {
        var source = ctx.createOscillator();
        source.type = type;
        source.frequency.setValueAtTime(frequence, t);
        if (arrivee) {
            source.frequency.exponentialRampToValueAtTime(arrivee, t + duree);
        }
        source.connect(cible);
        source.start(t);
        source.stop(t + duree + .02);
    }

    function souffler(t, duree, cible) {
        var source = ctx.createBufferSource();
        source.buffer = sortie.bruit;
        source.loop = true;
        source.connect(cible);
        source.start(t, t % 1);
        source.stop(t + duree + .02);
    }

    var o = {
        fin: depart,
        pas: getPasVague(),

        // Lame de bois, une octave sous la note écrite
        note: function(t, note, force, duree, pan) {
            var f = hauteur(note - 12);
            duree = Math.min(duree, .55);
            onde("sine", f, depart + t, duree, enveloppe(depart + t, .003, duree, force * 1.3, pan));
            onde("sine", f * 3.93, depart + t, duree * .3, enveloppe(depart + t, .002, duree * .3, force * .35, pan));
            o.choc(t, f * 5, .03, force * .3, pan);
        },
        // Bruit filtré très court
        choc: function(t, frequence, duree, force, pan) {
            var filtre = ctx.createBiquadFilter();
            filtre.type = "bandpass";
            filtre.frequency.value = Math.min(frequence, 12000);
            filtre.Q.value = 1.4;
            filtre.connect(enveloppe(depart + t, .002, duree, force, pan));
            souffler(depart + t, duree, filtre);
        },
        // Souffle qui monte et passe de gauche à droite
        souffle: function(t, bas, haut, duree, force) {
            t += depart;
            var filtre = ctx.createBiquadFilter();
            var gain = ctx.createGain();
            var place = ctx.createStereoPanner();
            filtre.type = "bandpass";
            filtre.Q.value = .8;
            filtre.frequency.setValueAtTime(bas, t);
            filtre.frequency.exponentialRampToValueAtTime(haut, t + duree);
            gain.gain.setValueAtTime(.0001, t);
            gain.gain.linearRampToValueAtTime(force, t + duree * .6);
            gain.gain.linearRampToValueAtTime(0, t + duree);
            place.pan.setValueAtTime(-.5, t);
            place.pan.linearRampToValueAtTime(.5, t + duree);
            filtre.connect(gain).connect(place).connect(vers);
            souffler(t, duree, filtre);
            o.fin = Math.max(o.fin, t + duree);
        },
        // Grosse caisse
        coup: function(t, force) {
            onde("sine", 130, depart + t, .4, enveloppe(depart + t, .003, .4, force), 42);
            o.choc(t, 900, .04, force * .4);
        },
        // Orgue doux
        accord: function(t, notes, duree, force) {
            t += depart;
            notes.forEach(function(note, i) {
                var filtre = ctx.createBiquadFilter();
                filtre.type = "lowpass";
                filtre.frequency.setValueAtTime(700, t);
                filtre.frequency.exponentialRampToValueAtTime(1500, t + .06);
                filtre.frequency.exponentialRampToValueAtTime(500, t + duree);
                filtre.connect(enveloppe(t, .02, duree, force / Math.sqrt(notes.length), (i / (notes.length - 1) - .5) * .8));
                onde("triangle", hauteur(note), t, duree, filtre);
                onde("sine", hauteur(note) * 1.006, t, duree, filtre);
            });
        },
        // Note sourde, pour une erreur ; arrivee : note vers laquelle elle glisse
        sourd: function(t, note, duree, force, arrivee) {
            var filtre = ctx.createBiquadFilter();
            filtre.type = "lowpass";
            filtre.frequency.value = 420;
            filtre.connect(enveloppe(depart + t, .006, duree, force));
            onde("triangle", hauteur(note), depart + t, duree, filtre, arrivee && hauteur(arrivee));
        }
    };
    return o;
}
