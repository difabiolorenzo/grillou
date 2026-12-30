<img src="images/banniere.png" alt="Le mot Grillou en cases jaunes, croisé par les mots quiz et mot. Une lettre ouvre un mot.">

# Grillou

Grillou est un jeu de lettres et de mots croisés en français, pour un joueur, dans le navigateur. Il fonctionne sur ordinateur, tablette et téléphone, et s'installe comme une application.

<img src="images/jeu-ordinateur.png" alt="Une partie sur ordinateur : la grille à gauche, la question, le score et le chrono à droite">

## Jouer

**Sans installation** : télécharger le projet et ouvrir `index.html` dans un navigateur. Aucun serveur n'est nécessaire.

**Installé** : le jeu doit venir d'une adresse en `https`, par exemple avec GitHub Pages. Après la première visite, il fonctionne sans réseau.

| Appareil | Pour installer |
|---|---|
| Android, Chrome | Menu ⋮, puis « Ajouter à l'écran d'accueil » |
| iPhone, iPad | Bouton Partager, puis « Sur l'écran d'accueil » |
| Ordinateur, Chrome ou Edge | Icône d'installation dans la barre d'adresse |

## Déroulement d'une partie

« Jouer » ouvre le choix de la grille et des règles : difficulté, premier mot offert, avec ou sans chrono. Une grille est déjà choisie, il suffit de lancer la partie.

1. Une question fait deviner une lettre. Une bonne réponse place cette lettre partout dans la grille.
2. Le joueur choisit un mot qui contient cette lettre et le trouve grâce à sa définition. Un mot rapporte un point par lettre.
3. À chaque question, le Grand saut permet de donner tous les mots restants, sans définition. Une seule erreur termine la grille.
4. L'objectif de points ouvre la finale : cinq lettres à ouvrir, un thème, et 70 secondes pour trouver tous les mots.

| La finale | Le mode création |
|---|---|
| <img src="images/finale-ordinateur.png" alt="La finale : une grille à thème, en violet et bleu"> | <img src="images/creation-ordinateur.png" alt="Le mode création : la grille en construction et des idées de mots"> |

L'écran « Comment jouer » du menu principal montre ces étapes en trois scènes animées.

Les sons, le contraste et les animations se règlent dans les paramètres.

## Sur téléphone

La grille, la question et les lettres à toucher tiennent sur un seul écran. Pour écrire un mot, un clavier intégré prend leur place.

<p align="center">
<img src="images/jeu-telephone.png" width="30%" alt="Une question sur téléphone, avec les 26 lettres à toucher">
<img src="images/mot-telephone.png" width="30%" alt="La définition d'un mot, le reste de la grille pâlit">
<img src="images/creation-telephone.png" width="30%" alt="Le mode création sur téléphone">
</p>

## Créer ses grilles

Le mode création aide à construire une grille : toucher une case, écrire un mot ou prendre une idée dans la base de plus de 600 mots, et le mot se place tout seul. Les grilles sont enregistrées dans le navigateur, sur l'appareil. Pour les garder ailleurs ou les passer à quelqu'un, copier leur code et l'importer dans Grillou sur l'autre appareil.

## Jouer devant un public

Sur ordinateur, l'interrupteur « Mode club », en bas du menu principal, ajoute au mode jeu le bouton « Fenêtre publique ». Il ouvre une seconde fenêtre avec la grille et la question ou la définition, à placer sur une télévision ou un projecteur. L'opérateur garde les réponses et les commandes sur son écran.

## Bibliothèque

La bibliothèque du menu principal montre les mots et leurs définitions, les questions qui font deviner chaque lettre, les grilles créées et les grilles du jeu. Ce qui n'a pas encore été joué y reste caché, avec un bouton pour tout montrer.

## Développement

HTML, CSS et JavaScript, sans framework, sans dépendance et sans étape de compilation.

| Où | Quoi |
|---|---|
| `index.html` | Toute l'interface |
| `src/js/` | Un fichier par écran ou par sujet : menu, partie, grille, création, bibliothèque, paramètres, sons, clavier tactile… |
| `src/js/club/` | Mode club : régie, fenêtre publique et annulation |
| `src/js/data/` | Questions, mots, grilles et finales |
| `src/css/` | Styles : base et éléments communs, puis un fichier par écran |
| `src/font/`, `src/icones/` | Police et icônes |
| `images/` | Bannière et captures de cette page |
| `tests/verifier.js` | Contrôle des données, du placement des mots et de la liste hors ligne : `node tests/verifier.js` |
| `sw.js`, `Manifest.webmanifest` | Installation et jeu sans réseau |

Pour tester l'installation sur son ordinateur, lancer un serveur dans le dossier, par exemple `python -m http.server`, puis ouvrir `http://localhost:8000`.

Après chaque changement d'un fichier du jeu, augmenter `VERSION` dans `src/js/version.js`. Sans cela, les joueurs qui ont déjà ouvert le jeu gardent l'ancienne version. Un nouveau fichier doit aussi être ajouté à la liste `PRECACHE`.

## Utilisation de l'IA

Grillou est développé avec l'aide d'outils d'intelligence artificielle. L'auteur a créé le prototype d'origine, dirige le projet et fait les choix.

- **Claude** (Anthropic) : code, design, sons, questions, définitions et grilles.
- **Antigravity** (Google) : une partie des questions, des mots et des définitions, relus et en partie réécrits ensuite avec Claude.

## Licences

La police [Montserrat](https://github.com/JulietaUla/Montserrat) est distribuée sous licence SIL Open Font License 1.1, dont le texte est dans `src/font/Montserrat/OFL.txt`.
